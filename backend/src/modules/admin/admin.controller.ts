import {
  Body,
  Controller,
  Get,
  Header,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { AlertSeverity, PriorityLevel, RoleCode } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Response } from 'express';
import { IAlertsStore } from '../alerts/alerts.module';
import { AnalyticsService } from '../analytics/analytics.module';
import { IAssignmentLookup, InMemoryAssignmentLookup } from '../assignment/assignment.service';
import { JwtAuthGuard, Roles, RolesGuard } from '../auth/auth.guards';
import { AuthService } from '../auth/auth.service';
import { ICatalogStore } from '../categories/categories.module';
import { IComplaintsStore } from '../complaints/complaints.store';
import { GeoService } from '../geo/geo.service';

class AdminCreateStaffDto {
  @ApiProperty() @IsString() @Matches(/^(\+91)?[6-9]\d{9}$/) phone!: string;
  @ApiProperty() @IsEmail() email!: string;
  @ApiProperty() @IsString() @IsNotEmpty() name!: string;
  @ApiProperty() @IsString() @MinLength(10) password!: string;
  @ApiProperty({ enum: RoleCode }) @IsEnum(RoleCode) role!: RoleCode;
  @ApiProperty() @IsString() @IsNotEmpty() departmentId!: string;
  @ApiProperty() @IsOptional() @IsString() wardId?: string;
  @ApiProperty() @IsOptional() @IsString() zoneId?: string;
}

class AdminUpsertDepartmentDto {
  @ApiProperty() @IsString() @IsNotEmpty() id!: string;
  @ApiProperty() @IsString() @IsNotEmpty() code!: string;
  @ApiProperty() @IsString() @IsNotEmpty() nameEn!: string;
  @ApiProperty() @IsString() @IsNotEmpty() nameKn!: string;
  @ApiProperty() @IsOptional() @IsString() helpline?: string;
}

class AdminUpsertCategoryDto {
  @ApiProperty() @IsString() @IsNotEmpty() id!: string;
  @ApiProperty() @IsString() @IsNotEmpty() departmentId!: string;
  @ApiProperty() @IsString() @IsNotEmpty() code!: string;
  @ApiProperty() @IsString() @IsNotEmpty() nameEn!: string;
  @ApiProperty() @IsString() @IsNotEmpty() nameKn!: string;
  @ApiProperty({ enum: PriorityLevel }) @IsEnum(PriorityLevel) defaultPriority!: PriorityLevel;
}

class WardGeoImportItemDto {
  @ApiProperty() @IsInt() wardNumber!: number;
  @ApiProperty() @IsString() @IsNotEmpty() zoneId!: string;
  @ApiProperty() @IsString() @IsNotEmpty() nameEn!: string;
  @ApiProperty() @IsString() @IsNotEmpty() nameKn!: string;
  @ApiProperty() @IsArray() ring!: [number, number][];
  @ApiProperty() @IsNumber() centroidLat!: number;
  @ApiProperty() @IsNumber() centroidLng!: number;
}

class AdminImportWardsDto {
  @ApiProperty({ type: [WardGeoImportItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WardGeoImportItemDto)
  wards!: WardGeoImportItemDto[];
}

class AdminCreateAlertDto {
  @ApiProperty({ enum: AlertSeverity }) @IsEnum(AlertSeverity) severity!: AlertSeverity;
  @ApiProperty() @IsString() @IsNotEmpty() titleEn!: string;
  @ApiProperty() @IsString() @IsNotEmpty() titleKn!: string;
  @ApiProperty() @IsString() @IsNotEmpty() bodyEn!: string;
  @ApiProperty() @IsString() @IsNotEmpty() bodyKn!: string;
  @ApiProperty() @IsDateString() expiresAt!: string;
}

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('commissioner', 'super_admin')
@Controller('admin')
export class AdminController {
  constructor(
    private readonly authService: AuthService,
    private readonly catalogStore: ICatalogStore,
    private readonly geoService: GeoService,
    private readonly alertsStore: IAlertsStore,
    private readonly analyticsService: AnalyticsService,
    private readonly complaintsStore: IComplaintsStore,
    private readonly assignmentLookup: IAssignmentLookup,
  ) {}

  @Post('users/staff')
  @ApiOperation({ summary: 'Create staff account + active officer posting (Admin only)' })
  async createStaff(@Body() dto: AdminCreateStaffDto) {
    const res = await this.authService.adminCreateStaffAccount({
      phone: dto.phone,
      email: dto.email,
      name: dto.name,
      password: dto.password,
      posting: {
        role: dto.role,
        departmentId: dto.departmentId,
        wardId: dto.wardId ?? null,
        zoneId: dto.zoneId ?? null,
      },
    });
    if (this.assignmentLookup instanceof InMemoryAssignmentLookup) {
      this.assignmentLookup.registerPosting({
        postingId: `post-${res.user.id}`,
        officerId: res.user.id,
        role: dto.role,
        departmentId: dto.departmentId,
        wardId: dto.wardId ?? null,
        zoneId: dto.zoneId ?? null,
        effectiveFrom: new Date(Date.now() - 60_000),
        effectiveTo: null,
      });
    }
    return {
      userId: res.user.id,
      email: res.user.email,
      totpProvisioningSecret: res.totpSecret,
    };
  }

  @Post('departments')
  upsertDepartment(@Body() dto: AdminUpsertDepartmentDto) {
    return this.catalogStore.upsertDepartment({
      id: dto.id,
      code: dto.code,
      nameEn: dto.nameEn,
      nameKn: dto.nameKn,
      helpline: dto.helpline ?? null,
    });
  }

  @Post('categories')
  upsertCategory(@Body() dto: AdminUpsertCategoryDto) {
    return this.catalogStore.upsertCategory(dto);
  }

  @Post('wards/import')
  async importWards(@Body() dto: AdminImportWardsDto) {
    const imported = [];
    for (const w of dto.wards) {
      imported.push(await this.geoService.upsertWard(w));
    }
    return { importedCount: imported.length, wards: imported };
  }

  @Post('alerts')
  createAlert(@Body() dto: AdminCreateAlertDto) {
    return this.alertsStore.createAlert({
      departmentId: null,
      zoneId: null,
      wardId: null,
      severity: dto.severity,
      titleEn: dto.titleEn,
      titleKn: dto.titleKn,
      bodyEn: dto.bodyEn,
      bodyKn: dto.bodyKn,
      startsAt: new Date(),
      expiresAt: new Date(dto.expiresAt),
    });
  }

  @Get('analytics')
  analytics() {
    return this.analyticsService.getCitySummary();
  }

  @Get('exports/csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  exportCsv() {
    return this.analyticsService.exportCsv();
  }

  @Get('exports/pdf')
  async exportPdf(@Res() res: Response) {
    const buf = await this.analyticsService.exportPdfSummaryBuffer();
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="shivamogga-audit.pdf"');
    res.send(buf);
  }

  @Get('audit-logs')
  auditSearch(@Query('entityId') entityId?: string) {
    return this.complaintsStore.listAuditLogs(entityId);
  }
}
