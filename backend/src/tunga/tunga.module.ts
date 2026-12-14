import { Global, Module } from '@nestjs/common';
import { MediaModule } from '@/modules/media/media.module';
import { TungaApiController } from './api/tunga-api.controller';
import { ShivamoggaGisRouterService } from './gis/shivamogga-gis.service';
import {
  InMemoryRateLimiter,
  IRateLimiter,
  RedisRateLimiter,
  TungaAuthSecurityService,
} from './security/tunga-security.service';
import { TungaGrievanceService } from './services/tunga-grievance.service';
import {
  IApnsAdapter,
  IPiiBlurProcessor,
  IVoiceTranscriber,
  MockApnsAdapter,
  MockPiiBlurProcessor,
  MockVoiceTranscriber,
} from './workers/tunga-workers.service';

@Global()
@Module({
  imports: [MediaModule],
  controllers: [TungaApiController],
  providers: [
    ShivamoggaGisRouterService,
    {
      provide: IRateLimiter,
      useFactory: () =>
        process.env.SKIP_DB_CONNECT === 'true'
          ? new InMemoryRateLimiter()
          : new RedisRateLimiter(),
    },
    TungaAuthSecurityService,
    { provide: IVoiceTranscriber, useClass: MockVoiceTranscriber },
    { provide: IPiiBlurProcessor, useClass: MockPiiBlurProcessor },
    { provide: IApnsAdapter, useClass: MockApnsAdapter },
    TungaGrievanceService,
  ],
  exports: [
    ShivamoggaGisRouterService,
    TungaAuthSecurityService,
    TungaGrievanceService,
    IApnsAdapter,
  ],
})
export class TungaModule {}
