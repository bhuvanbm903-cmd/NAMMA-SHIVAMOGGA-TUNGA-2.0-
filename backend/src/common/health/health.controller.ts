import { Controller, Get, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { BilingualHttpException } from '../errors/api-error';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Liveness probe' })
  liveness() {
    return {
      status: 'ok',
      service: 'shivamogga-civic-backend',
      timezone: process.env.APP_TIMEZONE ?? 'Asia/Kolkata',
      timestampUtc: new Date().toISOString(),
    };
  }

  @Get('ready')
  @ApiOperation({ summary: 'Readiness probe checking PostgreSQL/PostGIS connectivity' })
  async readiness() {
    const dbOk =
      process.env.SKIP_DB_CONNECT === 'true'
        ? true
        : await this.prisma.pingDatabase();
    if (!dbOk) {
      throw new BilingualHttpException(
        HttpStatus.SERVICE_UNAVAILABLE,
        'DEPENDENCY_UNAVAILABLE',
        'Database connection is not ready',
        'ಡೇಟಾಬೇಸ್ ಸಂಪರ್ಕ ಸಿದ್ಧವಾಗಿಲ್ಲ',
      );
    }
    return {
      status: 'ready',
      database: process.env.SKIP_DB_CONNECT === 'true' ? 'skipped' : 'connected',
      timestampUtc: new Date().toISOString(),
    };
  }
}
