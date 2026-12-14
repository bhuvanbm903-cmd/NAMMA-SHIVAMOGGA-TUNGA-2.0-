import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Res,
  Sse,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Response } from 'express';
import { BilingualHttpException } from '@/common/errors/api-error';
import { IObjectStorage } from '@/modules/media/media.service';
import { TUNGA_35_WARDS, TUNGA_AGENCIES, TungaAgencyId } from '../gis/shivamogga-gis.data';
import { ShivamoggaGisRouterService } from '../gis/shivamogga-gis.service';
import { TungaAuthSecurityService } from '../security/tunga-security.service';
import { TungaGrievanceService } from '../services/tunga-grievance.service';

class TungaSignupOtpDto {
  @IsString() @MinLength(3) username!: string;
  @IsString() @MinLength(10) mobileNumber!: string;
}

class TungaSignupDto {
  @IsString() @MinLength(2) fullName!: string;
  @IsString() @MinLength(3) username!: string;
  @IsString() @MinLength(10) mobileNumber!: string;
  @IsString() @MinLength(6) otp!: string;
  @IsString() @MinLength(8) password!: string;
  @IsString() @MinLength(8) confirmPassword!: string;
  @IsOptional() @IsEnum(['kn', 'en', 'hi']) preferredLocale?: 'kn' | 'en' | 'hi';
  @IsOptional() @IsString() deviceId?: string;
  @IsOptional() @IsString() deviceName?: string;
  @IsOptional() @IsEnum(['IOS', 'ANDROID', 'WEB', 'ADMIN_WEB']) devicePlatform?: 'IOS' | 'ANDROID' | 'WEB' | 'ADMIN_WEB';
}

class TungaRegisterDto {
  @IsString() @MinLength(3) username!: string;
  @IsString() @MinLength(8) password!: string;
  @IsOptional() @IsString() fullName?: string;
  @IsOptional() @IsString() mobileNumber?: string;
  @IsOptional() @IsEnum(['kn', 'en', 'hi']) preferredLocale?: 'kn' | 'en' | 'hi';
  @IsOptional() @IsString() deviceId?: string;
  @IsOptional() @IsEnum(['IOS', 'ANDROID', 'WEB', 'ADMIN_WEB']) devicePlatform?: 'IOS' | 'ANDROID' | 'WEB' | 'ADMIN_WEB';
}

class TungaLoginDto {
  @IsString() @IsNotEmpty() username!: string;
  @IsString() @IsNotEmpty() password!: string;
  @IsOptional() @IsString() totpCode?: string;
  @IsOptional() @IsString() deviceId?: string;
  @IsOptional() @IsString() deviceName?: string;
  @IsOptional() @IsEnum(['IOS', 'ANDROID', 'WEB', 'ADMIN_WEB']) devicePlatform?: 'IOS' | 'ANDROID' | 'WEB' | 'ADMIN_WEB';
}

class TungaForgotOtpDto {
  @IsString() @IsNotEmpty() usernameOrMobile!: string;
}

class TungaResetPasswordDto {
  @IsString() @IsNotEmpty() usernameOrMobile!: string;
  @IsString() @MinLength(6) otp!: string;
  @IsString() @MinLength(8) newPassword!: string;
  @IsString() @MinLength(8) confirmPassword!: string;
}

class TungaChangePasswordDto {
  @IsString() @IsNotEmpty() currentPassword!: string;
  @IsString() @MinLength(8) newPassword!: string;
  @IsString() @MinLength(8) confirmPassword!: string;
}

class TungaReportLostDto {
  @IsOptional() @IsString() deviceId?: string;
}

class TungaBlockUserDto {
  @IsString() @MinLength(4) reason!: string;
}

class TungaRecoverDto {
  @IsString() @IsNotEmpty() username!: string;
  @IsString() @IsNotEmpty() recoveryKey!: string;
  @IsString() @MinLength(8) newPassword!: string;
}

class TungaRefreshDto {
  @IsString() @IsNotEmpty() refreshToken!: string;
}

class TungaPrecheckDto {
  @IsLatitude() lat!: number;
  @IsLongitude() lng!: number;
  @IsString() @IsNotEmpty() category!: string;
  @IsString() @IsNotEmpty() title!: string;
  @IsString() @IsNotEmpty() description!: string;
}

class TungaCreateGrievanceDto {
  @IsLatitude() lat!: number;
  @IsLongitude() lng!: number;
  @IsString() @IsNotEmpty() category!: string;
  @IsString() @IsNotEmpty() title!: string;
  @IsString() @IsNotEmpty() description!: string;
  @IsString() @IsNotEmpty() addressText!: string;
  @IsOptional() @IsString() landmark?: string;
  @IsOptional() @IsBoolean() isAnonymous?: boolean;
  @IsOptional() @IsString() voiceTranscript?: string;
  @IsOptional() @IsEnum(['kn', 'en', 'hi']) detectedLanguage?: 'kn' | 'en' | 'hi';
  @IsOptional() @IsString() beforeStorageKey?: string;
}

class TungaPresignDto {
  @IsString() @IsNotEmpty() contentType!: string;
  @IsOptional() @IsString() stage?: 'BEFORE' | 'AFTER_PROOF';
}

class TungaVerifyClosureDto {
  @IsInt() @Min(1) @Max(5) rating!: number;
}

class TungaReopenDto {
  @IsString() @MinLength(4) reason!: string;
}

class TungaSyncBatchItemDto {
  @IsString() @IsNotEmpty() idempotencyKey!: string;
  @IsLatitude() lat!: number;
  @IsLongitude() lng!: number;
  @IsString() @IsNotEmpty() category!: string;
  @IsString() @IsNotEmpty() title!: string;
  @IsString() @IsNotEmpty() description!: string;
  @IsString() @IsNotEmpty() addressText!: string;
}

class TungaSyncBatchDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TungaSyncBatchItemDto)
  items!: TungaSyncBatchItemDto[];
}

class TungaOfficialStatusDto {
  @IsEnum(['IN_PROGRESS']) status!: 'IN_PROGRESS';
}

class TungaSubmitProofDto {
  @IsString() @IsNotEmpty() storageKey!: string;
  @IsLatitude() exifLat!: number;
  @IsLongitude() exifLng!: number;
  @IsDateString() exifCapturedAt!: string;
  @IsBoolean() captureAttestationValid!: boolean;
  @IsString() @MinLength(4) remarks!: string;
  @IsOptional() @IsString() commissionerOverrideReason?: string;
  @IsOptional() @IsString() apnsToken?: string;
}

class TungaReassignAgencyDto {
  @IsString() @IsNotEmpty() targetAgencyId!: TungaAgencyId;
  @IsString() @MinLength(4) reason!: string;
}

class TungaBroadcastDto {
  @IsString() @IsNotEmpty() agencyId!: TungaAgencyId;
  @IsArray() targetWardIds!: string[];
  @IsEnum(['INFO', 'WARNING', 'FLOOD_ALERT', 'OUTAGE']) severity!: 'INFO' | 'WARNING' | 'FLOOD_ALERT' | 'OUTAGE';
  @IsString() @IsNotEmpty() titleEn!: string;
  @IsString() @IsNotEmpty() titleKn!: string;
  @IsString() @IsNotEmpty() titleHi!: string;
  @IsString() @IsNotEmpty() bodyEn!: string;
  @IsString() @IsNotEmpty() bodyKn!: string;
  @IsString() @IsNotEmpty() bodyHi!: string;
  @IsDateString() expiresAt!: string;
}

class TungaMonsoonDto {
  @IsBoolean() enabled!: boolean;
}

class TungaLiveActivityDto {
  @IsString() @IsNotEmpty() apnsLiveActivityToken!: string;
}

class TungaConsentDto {
  @IsString() @IsNotEmpty() version!: string;
}

@ApiTags('tunga2')
@Controller()
export class TungaApiController {
  constructor(
    private readonly authSecurity: TungaAuthSecurityService,
    private readonly grievanceService: TungaGrievanceService,
    private readonly gisRouter: ShivamoggaGisRouterService,
    private readonly objectStorage: IObjectStorage,
  ) {}

  // --- Auth & Security ---
  @Post('auth/signup/otp')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send one-time mobile verification OTP for sign up' })
  signupOtp(@Body() dto: TungaSignupOtpDto) {
    return this.authSecurity.requestSignupOtp(dto);
  }

  @Post('auth/signup')
  @ApiOperation({ summary: 'Sign up with full name, unique username, mobile OTP, and >=8 char password' })
  signup(@Body() dto: TungaSignupDto) {
    return this.authSecurity.signupCitizen(dto);
  }

  @Post('auth/register')
  @ApiOperation({ summary: 'Register citizen with Argon2id password + 12-char recovery key' })
  register(@Body() dto: TungaRegisterDto) {
    return this.authSecurity.registerCitizen(dto);
  }

  @Post('auth/login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login with username & password (+ increasing delay after 5 fails, TOTP for Admin Web)' })
  login(@Body() dto: TungaLoginDto) {
    return this.authSecurity.login(dto);
  }

  @Post('auth/forgot-password/otp')
  @HttpCode(HttpStatus.OK)
  forgotPasswordOtp(@Body() dto: TungaForgotOtpDto) {
    return this.authSecurity.requestForgotPasswordOtp(dto.usernameOrMobile);
  }

  @Post('auth/forgot-password/reset')
  @HttpCode(HttpStatus.OK)
  forgotPasswordReset(@Body() dto: TungaResetPasswordDto) {
    return this.authSecurity.resetPasswordWithOtp(dto);
  }

  @Post('auth/change-password')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  async changePassword(
    @Headers('authorization') authHeader: string | undefined,
    @Body() dto: TungaChangePasswordDto,
  ) {
    const actor = await this.authSecurity.verifyBearerToken(authHeader);
    return this.authSecurity.changePassword({
      userId: actor.userId,
      currentSessionId: actor.sessionId,
      ...dto,
    });
  }

  @Post('auth/recover')
  @HttpCode(HttpStatus.OK)
  recover(@Body() dto: TungaRecoverDto) {
    return this.authSecurity.recoverWithKey(dto);
  }

  @Post('auth/tunga-refresh')
  @HttpCode(HttpStatus.OK)
  refreshTunga(@Body() dto: TungaRefreshDto) {
    return this.authSecurity.refresh(dto.refreshToken);
  }

  @Get('auth/sessions')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List active logged-in devices for current user' })
  async listSessions(@Headers('authorization') authHeader?: string) {
    const actor = await this.authSecurity.verifyBearerToken(authHeader);
    return this.authSecurity.listUserSessions(actor.userId, actor.sessionId);
  }

  @Delete('auth/sessions/:sessionId')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Log out a specific logged-in device' })
  async logoutDevice(
    @Param('sessionId') sessionId: string,
    @Headers('authorization') authHeader?: string,
  ) {
    const actor = await this.authSecurity.verifyBearerToken(authHeader);
    return this.authSecurity.logoutSpecificDevice(actor.userId, sessionId);
  }

  @Post('auth/devices/report-lost')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  async reportLost(
    @Headers('authorization') authHeader: string | undefined,
    @Body() dto: TungaReportLostDto,
  ) {
    const actor = await this.authSecurity.verifyBearerToken(authHeader);
    return this.authSecurity.reportLostPhone(actor.userId, dto.deviceId);
  }

  @Post('auth/tunga-logout')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  async logoutCurrent(@Headers('authorization') authHeader?: string) {
    const actor = await this.authSecurity.verifyBearerToken(authHeader);
    return this.authSecurity.logout(actor.sessionId);
  }

  @Post('auth/logout-all')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  async logoutAll(@Headers('authorization') authHeader?: string) {
    const actor = await this.authSecurity.verifyBearerToken(authHeader);
    return this.authSecurity.logoutAll(actor.userId);
  }

  @Delete('admin/users/:userId/sessions/:sessionId')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Admin: instantly revoke any user/officer device session' })
  async adminRevokeDevice(
    @Param('userId') userId: string,
    @Param('sessionId') sessionId: string,
    @Headers('authorization') authHeader?: string,
  ) {
    const actor = await this.authSecurity.verifyBearerToken(authHeader);
    this.assertAdmin(actor.role);
    return this.authSecurity.adminRevokeDevice(userId, sessionId);
  }

  @Post('admin/users/:userId/block')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Admin: block user account for abuse and terminate all sessions' })
  async adminBlockUser(
    @Param('userId') userId: string,
    @Headers('authorization') authHeader: string | undefined,
    @Body() dto: TungaBlockUserDto,
  ) {
    const actor = await this.authSecurity.verifyBearerToken(authHeader);
    this.assertAdmin(actor.role);
    return this.authSecurity.adminBlockUser(userId, dto.reason);
  }

  @Put('users/me/dpdp-consent')
  @ApiBearerAuth()
  async updateConsent(
    @Headers('authorization') authHeader: string | undefined,
    @Body() dto: TungaConsentDto,
  ) {
    const actor = await this.authSecurity.verifyBearerToken(authHeader);
    return this.authSecurity.updateDpdpConsent(actor.userId, dto.version);
  }

  @Delete('users/me/tunga')
  @ApiBearerAuth()
  async deleteMe(@Headers('authorization') authHeader?: string) {
    const actor = await this.authSecurity.verifyBearerToken(authHeader);
    return this.authSecurity.anonymizeAndDeleteAccount(actor.userId);
  }

  // --- Citizen Grievances ---
  @Post('grievances/precheck')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '150m spatial + multilingual semantic duplicate precheck' })
  precheck(@Body() dto: TungaPrecheckDto) {
    return this.grievanceService.precheckDuplicates(dto);
  }

  @Post('grievances')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Submit Shivamogga grievance with PostGIS ward resolution + AI triage' })
  async createGrievance(
    @Headers('authorization') authHeader: string | undefined,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() dto: TungaCreateGrievanceDto,
  ) {
    const actor = await this.authSecurity.verifyBearerToken(authHeader);
    return this.grievanceService.createGrievance({
      actorId: actor.userId,
      actorRole: actor.role,
      ...dto,
      idempotencyKey,
    });
  }

  @Get('grievances/feed')
  feed(
    @Query('wardId') wardId?: string,
    @Query('status') status?: string,
    @Query('cursor') cursor?: string,
  ) {
    return this.grievanceService.getFeed({ wardId, status, cursor });
  }

  @Get('grievances/:id')
  getOne(@Param('id') id: string) {
    return this.grievanceService.getGrievanceOrThrow(id);
  }

  @Post('grievances/:id/upvote')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  async upvote(
    @Param('id') id: string,
    @Headers('authorization') authHeader?: string,
  ) {
    const actor = await this.authSecurity.verifyBearerToken(authHeader);
    return this.grievanceService.upvote(id, actor.userId);
  }

  @Post('grievances/:id/verify-closure')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  async verifyClosure(
    @Param('id') id: string,
    @Headers('authorization') authHeader: string | undefined,
    @Body() dto: TungaVerifyClosureDto,
  ) {
    const actor = await this.authSecurity.verifyBearerToken(authHeader);
    return this.grievanceService.verifyClosure({
      id,
      citizenId: actor.userId,
      rating: dto.rating,
    });
  }

  @Post('grievances/:id/reopen')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  async reopen(
    @Param('id') id: string,
    @Headers('authorization') authHeader: string | undefined,
    @Body() dto: TungaReopenDto,
  ) {
    const actor = await this.authSecurity.verifyBearerToken(authHeader);
    return this.grievanceService.reopenByCitizen({
      id,
      citizenId: actor.userId,
      reason: dto.reason,
    });
  }

  @Post('media/presign')
  @ApiBearerAuth()
  async presign(
    @Headers('authorization') authHeader: string | undefined,
    @Body() dto: TungaPresignDto,
  ) {
    await this.authSecurity.verifyBearerToken(authHeader);
    const key = `private/${dto.stage ?? 'BEFORE'}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const uploadUrl = await this.objectStorage.createPresignedUploadUrl(
      key,
      dto.contentType,
    );
    return { storageKey: key, uploadUrl, expiresInSeconds: 300 };
  }

  @Post('sync/batch')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  async syncBatch(
    @Headers('authorization') authHeader: string | undefined,
    @Body() dto: TungaSyncBatchDto,
  ) {
    const actor = await this.authSecurity.verifyBearerToken(authHeader);
    return this.grievanceService.syncOfflineBatch({
      actorId: actor.userId,
      actorRole: actor.role,
      items: dto.items,
    });
  }

  // --- Official Operations ---
  @Get('official/inbox')
  @ApiBearerAuth()
  async officialInbox(@Headers('authorization') authHeader?: string) {
    const actor = await this.authSecurity.verifyBearerToken(authHeader);
    if (actor.role === 'CITIZEN') {
      throw new BilingualHttpException(
        HttpStatus.FORBIDDEN,
        'RBAC_FORBIDDEN',
        'Official role required',
        'ಅಧಿಕಾರಿ ಪಾತ್ರ ಅಗತ್ಯವಿದೆ',
      );
    }
    return this.grievanceService.getOfficialInbox(actor);
  }

  @Patch('official/grievances/:id/status')
  @ApiBearerAuth()
  async patchStatus(
    @Param('id') id: string,
    @Headers('authorization') authHeader: string | undefined,
    @Body() dto: TungaOfficialStatusDto,
  ) {
    const actor = await this.authSecurity.verifyBearerToken(authHeader);
    return this.grievanceService.updateOfficialStatus({
      id,
      actorId: actor.userId,
      actorRole: actor.role,
      actorAgencyId: actor.agencyId,
      actorWardIds: actor.assignedWardIds,
      toStatus: dto.status,
    });
  }

  @Post('official/grievances/:id/submit-proof')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  async submitProof(
    @Param('id') id: string,
    @Headers('authorization') authHeader: string | undefined,
    @Body() dto: TungaSubmitProofDto,
  ) {
    const actor = await this.authSecurity.verifyBearerToken(authHeader);
    return this.grievanceService.submitProofOfWork({
      id,
      actorId: actor.userId,
      actorRole: actor.role,
      actorWardIds: actor.assignedWardIds,
      ...dto,
    });
  }

  @Post('official/grievances/:id/reassign-agency')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  async reassignAgency(
    @Param('id') id: string,
    @Headers('authorization') authHeader: string | undefined,
    @Body() dto: TungaReassignAgencyDto,
  ) {
    const actor = await this.authSecurity.verifyBearerToken(authHeader);
    return this.grievanceService.reassignAgency({
      id,
      actorId: actor.userId,
      actorRole: actor.role,
      targetAgencyId: dto.targetAgencyId,
      reason: dto.reason,
    });
  }

  // --- ICCC / Commissioner Analytics ---
  private assertAdmin(role: string) {
    if (role !== 'COMMISSIONER' && role !== 'SUPER_ADMIN') {
      throw new BilingualHttpException(
        HttpStatus.FORBIDDEN,
        'ADMIN_FORBIDDEN',
        'Commissioner or Super Admin role required',
        'ಆಯುಕ್ತರು ಅಥವಾ ಸೂಪರ್ ಅಡ್ಮಿನ್ ಪಾತ್ರ ಅಗತ್ಯವಿದೆ',
      );
    }
  }

  @Get('admin/analytics/wards/leaderboard')
  @ApiBearerAuth()
  async leaderboard(@Headers('authorization') authHeader?: string) {
    const actor = await this.authSecurity.verifyBearerToken(authHeader);
    this.assertAdmin(actor.role);
    return this.grievanceService.getWardsLeaderboard();
  }

  @Get('admin/analytics/agencies/sla')
  @ApiBearerAuth()
  async agencySla(@Headers('authorization') authHeader?: string) {
    const actor = await this.authSecurity.verifyBearerToken(authHeader);
    this.assertAdmin(actor.role);
    return this.grievanceService.getAgencySlaAnalytics();
  }

  @Get('admin/analytics/heatmap')
  @ApiBearerAuth()
  async heatmap(@Headers('authorization') authHeader?: string) {
    const actor = await this.authSecurity.verifyBearerToken(authHeader);
    this.assertAdmin(actor.role);
    return this.grievanceService.getHeatmapGeoJson();
  }

  @Post('admin/broadcasts')
  @ApiBearerAuth()
  async createBroadcast(
    @Headers('authorization') authHeader: string | undefined,
    @Body() dto: TungaBroadcastDto,
  ) {
    const actor = await this.authSecurity.verifyBearerToken(authHeader);
    this.assertAdmin(actor.role);
    return this.grievanceService.createBroadcast({ ...dto, isPinned: true });
  }

  @Post('admin/monsoon-mode')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  async toggleMonsoon(
    @Headers('authorization') authHeader: string | undefined,
    @Body() dto: TungaMonsoonDto,
  ) {
    const actor = await this.authSecurity.verifyBearerToken(authHeader);
    this.assertAdmin(actor.role);
    this.gisRouter.monsoonModeEnabled = dto.enabled;
    return { monsoonModeEnabled: this.gisRouter.monsoonModeEnabled };
  }

  @Get('admin/exports/audit')
  @ApiBearerAuth()
  async exportAudit(
    @Headers('authorization') authHeader: string | undefined,
    @Query('format') format: 'csv' | 'pdf' = 'csv',
    @Res() res: Response,
  ) {
    const actor = await this.authSecurity.verifyBearerToken(authHeader);
    this.assertAdmin(actor.role);
    const out = this.grievanceService.exportAudit(format);
    if (format === 'pdf') {
      res.setHeader('Content-Type', 'application/pdf');
      res.send(out);
      return;
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.send(out);
  }

  // --- Civic Utilities & Public Directory ---
  @Get('wards')
  listWards() {
    return TUNGA_35_WARDS;
  }

  @Get('wards/:id/scorecard')
  wardScorecard(@Param('id') id: string) {
    const w = TUNGA_35_WARDS.find((x) => x.wardId === id) ?? TUNGA_35_WARDS[11];
    return {
      wardId: w.wardId,
      nameEn: w.nameEn,
      nameKn: w.nameKn,
      resolutionPct: w.resolutionPct,
      nodalOfficerName: w.nodalOfficerName,
      smcZone: w.smcZone,
    };
  }

  @Get('wards/:id/water-schedule')
  waterSchedule(@Param('id') id: string) {
    const w = TUNGA_35_WARDS.find((x) => x.wardId === id) ?? TUNGA_35_WARDS[11];
    return {
      wardId: w.wardId,
      waterZone: w.waterZone,
      ...w.waterSchedule,
    };
  }

  @Get('agencies/helplines')
  helplines() {
    return Object.values(TUNGA_AGENCIES);
  }

  @Get('broadcasts/active')
  activeBroadcasts() {
    return this.grievanceService.listActiveBroadcasts();
  }

  // --- Real-Time SSE, iOS Live Activities & Prometheus Metrics ---
  @Sse('stream/grievances/:id')
  streamGrievance(@Param('id') id: string) {
    return this.grievanceService.streamGrievance(id);
  }

  @Post('ios/live-activity-token')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  async registerLiveActivity(
    @Headers('authorization') authHeader: string | undefined,
    @Body() dto: TungaLiveActivityDto,
  ) {
    const actor = await this.authSecurity.verifyBearerToken(authHeader);
    this.authSecurity.registerIosLiveActivityToken(
      actor.sessionId,
      dto.apnsLiveActivityToken,
    );
    return { registered: true };
  }

  @Get('metrics')
  metrics(@Res() res: Response) {
    res.setHeader('Content-Type', 'text/plain; version=0.0.4');
    res.send(this.grievanceService.getPrometheusMetrics());
  }
}
