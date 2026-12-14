import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseFloatPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { CurrentUser, JwtAuthGuard, Roles, RolesGuard } from '../auth/auth.guards';
import { AuthenticatedActor } from '../auth/auth.types';
import {
  AddCommentDto,
  AssignComplaintDto,
  CreateComplaintDto,
  HoldComplaintDto,
  OfflineBatchSyncDto,
  RateComplaintDto,
  RejectComplaintDto,
  ReopenComplaintDto,
  ResolveComplaintDto,
  TransferComplaintDto,
  TransitionVersionDto,
  UploadMediaDto,
} from './complaints.dto';
import { ComplaintsService } from './complaints.service';

@ApiTags('complaints')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('complaints')
export class ComplaintsController {
  constructor(private readonly complaintsService: ComplaintsService) {}

  @Post()
  @Roles('citizen')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({ summary: 'Create complaint with spatial routing, SLA, and Idempotency-Key' })
  create(
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: CreateComplaintDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.complaintsService.createComplaint({
      actor,
      dto,
      idempotencyKey,
      requestId: req.requestId ?? 'req-create',
    });
  }

  @Get('duplicates')
  @Roles('citizen', 'operator', 'engineer', 'super_admin')
  @ApiOperation({ summary: 'Check open duplicate complaints of same category within 50m' })
  checkDuplicates(
    @Query('categoryId') categoryId: string,
    @Query('lat', ParseFloatPipe) lat: number,
    @Query('lng', ParseFloatPipe) lng: number,
  ) {
    return this.complaintsService.checkDuplicates(categoryId, lat, lng);
  }

  @Get('mine')
  @Roles('citizen')
  @ApiOperation({ summary: 'List citizen complaints with cursor pagination' })
  listMine(
    @CurrentUser() actor: AuthenticatedActor,
    @Query('cursor') cursor?: string,
  ) {
    return this.complaintsService.listMine(actor, cursor);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get complaint detail (role and ward/zone/dept scope enforced)' })
  getDetail(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedActor,
  ) {
    return this.complaintsService.getDetailForActor(id, actor);
  }

  @Post(':id/media')
  @ApiOperation({ summary: 'Upload and verify complaint media (magic bytes, size, EXIF strip)' })
  uploadMedia(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: UploadMediaDto,
  ) {
    return this.complaintsService.uploadMedia(id, actor, dto);
  }

  @Post(':id/comments')
  @ApiOperation({ summary: 'Add comment on complaint' })
  addComment(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: AddCommentDto,
  ) {
    return this.complaintsService.commentComplaint(id, actor, dto);
  }

  @Post(':id/support')
  @Roles('citizen')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Support/upvote an existing neighborhood complaint' })
  async support(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedActor,
  ) {
    const supportCount = await this.complaintsService.supportComplaint(id, actor);
    return { supportCount };
  }

  @Post(':id/confirm')
  @Roles('citizen')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Confirm resolved complaint (owner only)' })
  confirm(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: TransitionVersionDto,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.complaintsService.executeTransition({
      complaintId: id,
      action: 'CONFIRM',
      actor,
      expectedVersion: dto.expectedVersion,
      requestId: req.requestId ?? 'req-confirm',
    });
  }

  @Post(':id/reopen')
  @Roles('citizen')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reopen resolved complaint with evidence within 7-day window' })
  reopen(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: ReopenComplaintDto,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.complaintsService.executeTransition({
      complaintId: id,
      action: 'REOPEN',
      actor,
      expectedVersion: dto.expectedVersion,
      requestId: req.requestId ?? 'req-reopen',
      reopenDto: dto,
    });
  }

  @Post(':id/rate')
  @Roles('citizen')
  @ApiOperation({ summary: 'Submit 1-5 star rating feedback' })
  rate(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: RateComplaintDto,
  ) {
    return this.complaintsService.rateComplaint(id, actor, dto);
  }
}

@ApiTags('officer')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('field_worker', 'engineer', 'zonal_officer', 'dept_head', 'commissioner', 'operator', 'super_admin')
@Controller('officer/complaints')
export class OfficerComplaintsController {
  constructor(private readonly complaintsService: ComplaintsService) {}

  @Get()
  @ApiOperation({ summary: 'List scoped officer complaint queue' })
  queue(
    @CurrentUser() actor: AuthenticatedActor,
    @Query('cursor') cursor?: string,
  ) {
    return this.complaintsService.listOfficerQueue(actor, cursor);
  }

  @Post(':id/accept')
  @HttpCode(HttpStatus.OK)
  accept(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: TransitionVersionDto,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.complaintsService.executeTransition({
      complaintId: id,
      action: 'START_PROGRESS',
      actor,
      expectedVersion: dto.expectedVersion,
      requestId: req.requestId ?? 'req-accept',
    });
  }

  @Post(':id/assign')
  @Roles('engineer', 'zonal_officer', 'dept_head', 'commissioner', 'operator', 'super_admin')
  @HttpCode(HttpStatus.OK)
  assign(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: AssignComplaintDto,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.complaintsService.executeTransition({
      complaintId: id,
      action: 'ASSIGN',
      actor,
      expectedVersion: dto.expectedVersion,
      requestId: req.requestId ?? 'req-assign',
      assignDto: dto,
    });
  }

  @Post(':id/transfer')
  @HttpCode(HttpStatus.OK)
  transfer(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: TransferComplaintDto,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.complaintsService.executeTransition({
      complaintId: id,
      action: 'TRANSFER',
      actor,
      expectedVersion: dto.expectedVersion,
      requestId: req.requestId ?? 'req-transfer',
      transferDto: dto,
    });
  }

  @Post(':id/hold')
  @Roles('engineer', 'zonal_officer', 'dept_head', 'commissioner', 'super_admin')
  @HttpCode(HttpStatus.OK)
  hold(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: HoldComplaintDto,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.complaintsService.executeTransition({
      complaintId: id,
      action: 'HOLD',
      actor,
      expectedVersion: dto.expectedVersion,
      requestId: req.requestId ?? 'req-hold',
      holdDto: dto,
    });
  }

  @Post(':id/resume')
  @Roles('engineer', 'zonal_officer', 'dept_head', 'commissioner', 'super_admin')
  @HttpCode(HttpStatus.OK)
  resume(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: TransitionVersionDto,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.complaintsService.executeTransition({
      complaintId: id,
      action: 'RESUME',
      actor,
      expectedVersion: dto.expectedVersion,
      requestId: req.requestId ?? 'req-resume',
    });
  }

  @Post(':id/reject')
  @Roles('engineer', 'zonal_officer', 'dept_head', 'commissioner', 'super_admin')
  @HttpCode(HttpStatus.OK)
  reject(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: RejectComplaintDto,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.complaintsService.executeTransition({
      complaintId: id,
      action: 'REJECT',
      actor,
      expectedVersion: dto.expectedVersion,
      requestId: req.requestId ?? 'req-reject',
      rejectDto: dto,
    });
  }

  @Post(':id/resolve')
  @HttpCode(HttpStatus.OK)
  resolve(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: ResolveComplaintDto,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.complaintsService.executeTransition({
      complaintId: id,
      action: 'RESOLVE',
      actor,
      expectedVersion: dto.expectedVersion,
      requestId: req.requestId ?? 'req-resolve',
      resolveDto: dto,
    });
  }

  @Post('offline-sync')
  @HttpCode(HttpStatus.OK)
  offlineSync(
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: OfflineBatchSyncDto,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.complaintsService.offlineBatchSync(
      actor,
      dto,
      req.requestId ?? 'req-offline-sync',
    );
  }
}
