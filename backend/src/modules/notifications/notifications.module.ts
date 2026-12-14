import { Module } from '@nestjs/common';
import { IntegrationsModule } from '../integrations/integrations.module';
import {
  IPushAdapter,
  MockPushAdapter,
  NotificationsService,
} from './notifications.service';

@Module({
  imports: [IntegrationsModule],
  providers: [
    { provide: IPushAdapter, useClass: MockPushAdapter },
    NotificationsService,
  ],
  exports: [NotificationsService, IPushAdapter],
})
export class NotificationsModule {}
