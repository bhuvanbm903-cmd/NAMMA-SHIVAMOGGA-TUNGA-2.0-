import { Controller, Get, ParseFloatPipe, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { IAlertsStore } from '../alerts/alerts.module';
import { ICatalogStore } from '../categories/categories.module';
import { GeoService } from '../geo/geo.service';
import { IComplaintsStore } from './complaints.store';

@ApiTags('public')
@Controller('public')
export class PublicController {
  constructor(
    private readonly catalogStore: ICatalogStore,
    private readonly geoService: GeoService,
    private readonly complaintsStore: IComplaintsStore,
    private readonly alertsStore: IAlertsStore,
  ) {}

  @Get('categories')
  @ApiOperation({ summary: 'List active bilingual complaint categories & departments' })
  async categories() {
    const [departments, categories] = await Promise.all([
      this.catalogStore.listDepartments(),
      this.catalogStore.listCategories(),
    ]);
    return { departments, categories };
  }

  @Get('wards/lookup')
  @ApiOperation({ summary: 'Point-in-polygon ward and zone lookup by lat/lng' })
  lookupWard(
    @Query('lat', ParseFloatPipe) lat: number,
    @Query('lng', ParseFloatPipe) lng: number,
  ) {
    return this.geoService.resolveWardOrThrow(lat, lng);
  }

  @Get('complaints/nearby')
  @ApiOperation({ summary: 'List anonymised nearby complaints (no citizen PII)' })
  async nearby(
    @Query('lat', ParseFloatPipe) lat: number,
    @Query('lng', ParseFloatPipe) lng: number,
    @Query('radiusMeters') radiusRaw?: string,
  ) {
    const radiusMeters = Math.min(2000, Math.max(50, Number(radiusRaw ?? 500)));
    const rows = await this.complaintsStore.findNearbyPublic({ lat, lng, radiusMeters });
    // Strip citizenId and private fields
    return rows.map((c) => ({
      id: c.id,
      ticketNumber: c.ticketNumber,
      categoryId: c.categoryId,
      departmentId: c.departmentId,
      wardId: c.wardId,
      status: c.status,
      priority: c.priority,
      title: c.title,
      addressText: c.addressText,
      latitude: Number(c.latitude.toFixed(4)),
      longitude: Number(c.longitude.toFixed(4)),
      supportCount: c.supportCount,
      createdAt: c.createdAt,
    }));
  }

  @Get('alerts')
  @ApiOperation({ summary: 'List active bilingual city/ward civic alerts' })
  alerts() {
    return this.alertsStore.listActiveAlerts();
  }
}
