import { Global, Module } from '@nestjs/common';
import { PrismaService } from '@/common/prisma/prisma.service';
import { AlertsModule } from '../alerts/alerts.module';
import { CategoriesModule } from '../categories/categories.module';
import { GeoModule } from '../geo/geo.module';
import { MediaModule } from '../media/media.module';
import { SlaEscalationModule } from '../sla-escalation/sla-escalation.module';
import { WorkflowModule } from '../workflow/workflow.module';
import { ComplaintsController, OfficerComplaintsController } from './complaints.controller';
import { ComplaintsService } from './complaints.service';
import {
  IComplaintsStore,
  InMemoryComplaintsStore,
  PrismaComplaintsStore,
} from './complaints.store';
import { PublicController } from './public.controller';

@Global()
@Module({
  imports: [
    GeoModule,
    CategoriesModule,
    MediaModule,
    WorkflowModule,
    SlaEscalationModule,
    AlertsModule,
  ],
  controllers: [ComplaintsController, OfficerComplaintsController, PublicController],
  providers: [
    {
      provide: IComplaintsStore,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) =>
        process.env.SKIP_DB_CONNECT === 'true'
          ? new InMemoryComplaintsStore()
          : new PrismaComplaintsStore(prisma),
    },
    ComplaintsService,
  ],
  exports: [IComplaintsStore, ComplaintsService],
})
export class ComplaintsModule {}
