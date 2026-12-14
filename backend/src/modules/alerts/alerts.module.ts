import { Injectable, Module } from '@nestjs/common';
import { AlertSeverity } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';
import { PrismaService } from '@/common/prisma/prisma.service';

export interface AlertRecord {
  id: string;
  departmentId: string | null;
  zoneId: string | null;
  wardId: string | null;
  severity: AlertSeverity;
  titleEn: string;
  titleKn: string;
  bodyEn: string;
  bodyKn: string;
  startsAt: Date;
  expiresAt: Date;
  deletedAt: Date | null;
}

export abstract class IAlertsStore {
  abstract listActiveAlerts(now?: Date): Promise<AlertRecord[]>;
  abstract createAlert(input: Omit<AlertRecord, 'id' | 'deletedAt'>): Promise<AlertRecord>;
}

@Injectable()
export class PrismaAlertsStore extends IAlertsStore {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  listActiveAlerts(now = new Date()): Promise<AlertRecord[]> {
    return this.prisma.alert.findMany({
      where: { deletedAt: null, startsAt: { lte: now }, expiresAt: { gt: now } },
      orderBy: { createdAt: 'desc' },
    });
  }

  createAlert(input: Omit<AlertRecord, 'id' | 'deletedAt'>): Promise<AlertRecord> {
    return this.prisma.alert.create({ data: input });
  }
}

@Injectable()
export class InMemoryAlertsStore extends IAlertsStore {
  private readonly alerts: AlertRecord[] = [
    {
      id: 'alert-demo-1',
      departmentId: null,
      zoneId: null,
      wardId: null,
      severity: 'info',
      titleEn: 'Fictional Tunga Canal Maintenance Notice',
      titleKn: 'ತುಂಗಾ ಕಾಲುವೆ ನಿರ್ವಹಣಾ ಮಾಹಿತಿ (ಮಾದರಿ)',
      bodyEn: 'Scheduled desilting along Sample Ward 12 between 10:00 and 14:00 IST.',
      bodyKn: 'ಮಾದರಿ ವಾರ್ಡ್ 12 ರಲ್ಲಿ ಬೆಳಿಗ್ಗೆ 10 ರಿಂದ ಮಧ್ಯಾಹ್ನ 2 ರವರೆಗೆ ಹೂಳು ತೆಗೆಯುವ ಕಾರ್ಯ.',
      startsAt: new Date(Date.now() - 3600_000),
      expiresAt: new Date(Date.now() + 7 * 86400_000),
      deletedAt: null,
    },
  ];

  async listActiveAlerts(now = new Date()): Promise<AlertRecord[]> {
    return this.alerts.filter(
      (a) => !a.deletedAt && a.startsAt <= now && a.expiresAt > now,
    );
  }

  async createAlert(input: Omit<AlertRecord, 'id' | 'deletedAt'>): Promise<AlertRecord> {
    const rec: AlertRecord = { ...input, id: uuidv4(), deletedAt: null };
    this.alerts.unshift(rec);
    return rec;
  }
}

@Module({
  providers: [
    {
      provide: IAlertsStore,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) =>
        process.env.SKIP_DB_CONNECT === 'true'
          ? new InMemoryAlertsStore()
          : new PrismaAlertsStore(prisma),
    },
  ],
  exports: [IAlertsStore],
})
export class AlertsModule {}
