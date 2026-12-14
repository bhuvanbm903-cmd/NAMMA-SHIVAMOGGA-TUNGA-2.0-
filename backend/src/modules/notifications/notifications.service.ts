import { Injectable } from '@nestjs/common';
import { LanguageCode, NotificationChannel, NotificationStatus } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';
import { IComplaintsStore } from '@/modules/complaints/complaints.store';
import { ISmsGatewayAdapter } from '@/modules/integrations/integrations.module';

export abstract class IPushAdapter {
  abstract sendPush(params: {
    userId: string;
    title: string;
    body: string;
  }): Promise<void>;
}

@Injectable()
export class MockPushAdapter extends IPushAdapter {
  public readonly sentPushes: { userId: string; title: string; body: string }[] = [];

  async sendPush(params: { userId: string; title: string; body: string }): Promise<void> {
    this.sentPushes.push(params);
  }
}

export interface QueuedNotification {
  id: string;
  userId: string;
  channel: NotificationChannel;
  language: LanguageCode;
  title: string;
  body: string;
  status: NotificationStatus;
  retryCount: number;
  lastError: string | null;
}

@Injectable()
export class NotificationsService {
  public readonly records: QueuedNotification[] = [];
  public readonly deadLetterQueue: QueuedNotification[] = [];

  constructor(
    private readonly complaintsStore: IComplaintsStore,
    private readonly pushAdapter: IPushAdapter,
    private readonly smsAdapter: ISmsGatewayAdapter,
  ) {}

  async dispatchFromOutbox(): Promise<{ published: number; deadLettered: number }> {
    const events = await this.complaintsStore.listUnpublishedOutbox(50);
    let published = 0;
    let deadLettered = 0;

    for (const evt of events) {
      const citizenId = String(evt.payload.citizenId ?? '');
      const ticketNumber = String(evt.payload.ticketNumber ?? evt.aggregateId);
      const lang = (evt.payload.language === 'en' ? 'en' : 'kn') as LanguageCode;

      if (citizenId) {
        const title =
          lang === 'kn'
            ? `ಶಿವಮೊಗ್ಗ ನಾಗರಿಕ ಸೇವೆ: ${ticketNumber}`
            : `Shivamogga Civic Update: ${ticketNumber}`;
        const body =
          lang === 'kn'
            ? `ನಿಮ್ಮ ದೂರು ಸ್ಥಿತಿ ನವೀಕರಿಸಲಾಗಿದೆ (${evt.eventType})`
            : `Complaint lifecycle event: ${evt.eventType}`;

        const ok = await this.deliverWithRetries({
          userId: citizenId,
          channel: 'push',
          language: lang,
          title,
          body,
        });
        if (!ok) deadLettered += 1;
      }

      await this.complaintsStore.markOutboxPublished(evt.id);
      published += 1;
    }

    return { published, deadLettered };
  }

  async deliverWithRetries(params: {
    userId: string;
    channel: NotificationChannel;
    language: LanguageCode;
    title: string;
    body: string;
    phoneNumber?: string;
    maxRetries?: number;
  }): Promise<boolean> {
    const maxRetries = params.maxRetries ?? 3;
    const item: QueuedNotification = {
      id: uuidv4(),
      userId: params.userId,
      channel: params.channel,
      language: params.language,
      title: params.title,
      body: params.body,
      status: 'queued',
      retryCount: 0,
      lastError: null,
    };
    this.records.push(item);

    while (item.retryCount < maxRetries) {
      try {
        if (params.channel === 'push') {
          await this.pushAdapter.sendPush({
            userId: params.userId,
            title: params.title,
            body: params.body,
          });
        } else if (params.channel === 'sms' && params.phoneNumber) {
          await this.smsAdapter.sendSms({
            toPhone: params.phoneNumber,
            message: params.body,
            language: params.language,
          });
        }
        item.status = 'sent';
        return true;
      } catch (err) {
        item.retryCount += 1;
        item.lastError = err instanceof Error ? err.message : 'Delivery error';
        item.status = 'failed';
      }
    }

    item.status = 'dead_letter';
    this.deadLetterQueue.push(item);
    return false;
  }
}
