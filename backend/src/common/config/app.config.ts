export interface AppConfig {
  nodeEnv: string;
  port: number;
  timezone: string;
  corsOrigins: string[];
  databaseUrl: string;
  redisUrl: string;
  s3Endpoint: string;
  s3Bucket: string;
  jwtAccessSecret: string;
  jwtRefreshSecret: string;
  jwtAccessTtl: string;
  jwtRefreshTtlDays: number;
  otpTtlSeconds: number;
  otpMaxAttempts: number;
  duplicateRadiusMeters: number;
  resolveProximityMeters: number;
  reopenWindowDays: number;
  autoCloseDays: number;
  maxHoldDays: number;
}

export function loadAppConfig(): AppConfig {
  return {
    nodeEnv: process.env.NODE_ENV ?? 'development',
    port: Number(process.env.PORT ?? 3000),
    timezone: process.env.APP_TIMEZONE ?? 'Asia/Kolkata',
    corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:5173')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    databaseUrl:
      process.env.DATABASE_URL ??
      'postgresql://shivamogga:shivamogga_dev_pass@localhost:5432/shivamogga_civic?schema=public',
    redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
    s3Endpoint: process.env.S3_ENDPOINT ?? 'http://localhost:9000',
    s3Bucket: process.env.S3_BUCKET ?? 'shivamogga-media',
    jwtAccessSecret:
      process.env.JWT_ACCESS_SECRET ?? 'dev_access_secret_replace_in_production_32',
    jwtRefreshSecret:
      process.env.JWT_REFRESH_SECRET ?? 'dev_refresh_secret_replace_in_production_32',
    jwtAccessTtl: process.env.JWT_ACCESS_TTL ?? '15m',
    jwtRefreshTtlDays: Number(process.env.JWT_REFRESH_TTL_DAYS ?? 30),
    otpTtlSeconds: Number(process.env.OTP_TTL_SECONDS ?? 300),
    otpMaxAttempts: Number(process.env.OTP_MAX_ATTEMPTS ?? 5),
    duplicateRadiusMeters: Number(process.env.DUPLICATE_RADIUS_METERS ?? 50),
    resolveProximityMeters: Number(process.env.RESOLVE_PROXIMITY_METERS ?? 100),
    reopenWindowDays: Number(process.env.REOPEN_WINDOW_DAYS ?? 7),
    autoCloseDays: Number(process.env.AUTO_CLOSE_DAYS ?? 7),
    maxHoldDays: Number(process.env.MAX_HOLD_DAYS ?? 14),
  };
}
