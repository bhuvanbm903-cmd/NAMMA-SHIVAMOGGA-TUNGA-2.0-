import { Module } from '@nestjs/common';
import { PrismaService } from '@/common/prisma/prisma.service';
import { GeoService, IGeoStore, InMemoryGeoStore, PrismaGeoStore } from './geo.service';

@Module({
  providers: [
    {
      provide: IGeoStore,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) =>
        process.env.SKIP_DB_CONNECT === 'true'
          ? new InMemoryGeoStore()
          : new PrismaGeoStore(prisma),
    },
    GeoService,
  ],
  exports: [IGeoStore, GeoService],
})
export class GeoModule {}
