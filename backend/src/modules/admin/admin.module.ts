import { Module } from '@nestjs/common';
import { AlertsModule } from '../alerts/alerts.module';
import { AnalyticsModule } from '../analytics/analytics.module';
import { CategoriesModule } from '../categories/categories.module';
import { GeoModule } from '../geo/geo.module';
import { AdminController } from './admin.controller';

@Module({
  imports: [CategoriesModule, GeoModule, AlertsModule, AnalyticsModule],
  controllers: [AdminController],
})
export class AdminModule {}
