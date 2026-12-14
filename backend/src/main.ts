import { register } from 'tsconfig-paths';

if (__filename.endsWith('.js')) {
  register({ baseUrl: __dirname, paths: { '@/*': ['*'] } });
}

import { INestApplication, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { loadAppConfig } from './common/config/app.config';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { RequestIdInterceptor } from './common/interceptors/request-id.interceptor';

export function configureApp(app: INestApplication): void {
  const cfg = loadAppConfig();

  app.use(helmet());
  app.enableCors({
    origin: cfg.corsOrigins,
    credentials: true,
  });

  app.setGlobalPrefix('api/v1');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new RequestIdInterceptor());

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Shivamogga Civic Grievance Platform API')
    .setDescription(
      'Production modular-monolith REST API (/api/v1) for Shivamogga City civic grievance redressal, spatial routing, SLA escalation, and admin analytics.',
    )
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);
  SwaggerModule.setup('docs', app, document);
}

async function bootstrap() {
  const cfg = loadAppConfig();
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  await app.listen(cfg.port, '0.0.0.0');
}

if (require.main === module) {
  void bootstrap();
}
