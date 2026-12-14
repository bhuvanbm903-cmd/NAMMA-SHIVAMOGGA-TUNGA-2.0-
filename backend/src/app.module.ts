import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { loadAppConfig } from './common/config/app.config';
import { HealthController } from './common/health/health.controller';
import { PrismaModule } from './common/prisma/prisma.module';
import { AdminModule } from './modules/admin/admin.module';
import { AlertsModule } from './modules/alerts/alerts.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { AssignmentModule } from './modules/assignment/assignment.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { ComplaintsModule } from './modules/complaints/complaints.module';
import { DepartmentsModule } from './modules/departments/departments.module';
import { FeedbackModule } from './modules/feedback/feedback.module';
import { GeoModule } from './modules/geo/geo.module';
import { IntegrationsModule } from './modules/integrations/integrations.module';
import { MediaModule } from './modules/media/media.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { RolesModule } from './modules/roles/roles.module';
import { SlaEscalationModule } from './modules/sla-escalation/sla-escalation.module';
import { UsersModule } from './modules/users/users.module';
import { WorkflowModule } from './modules/workflow/workflow.module';
import { TungaModule } from './tunga/tunga.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [loadAppConfig],
    }),
    EventEmitterModule.forRoot(),
    PrismaModule,
    AuthModule,
    UsersModule,
    RolesModule,
    GeoModule,
    DepartmentsModule,
    CategoriesModule,
    ComplaintsModule,
    MediaModule,
    WorkflowModule,
    AssignmentModule,
    SlaEscalationModule,
    NotificationsModule,
    AlertsModule,
    FeedbackModule,
    AnalyticsModule,
    IntegrationsModule,
    AuditModule,
    AdminModule,
    TungaModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
