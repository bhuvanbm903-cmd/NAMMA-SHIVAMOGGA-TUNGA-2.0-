import { Module } from '@nestjs/common';
import {
  InMemoryObjectStorage,
  IObjectStorage,
  IVirusScanner,
  MediaService,
  MockVirusScanner,
  S3ObjectStorage,
} from './media.service';

@Module({
  providers: [
    {
      provide: IVirusScanner,
      useClass: MockVirusScanner,
    },
    {
      provide: IObjectStorage,
      useFactory: () =>
        process.env.SKIP_DB_CONNECT === 'true'
          ? new InMemoryObjectStorage()
          : new S3ObjectStorage(),
    },
    MediaService,
  ],
  exports: [MediaService, IObjectStorage, IVirusScanner],
})
export class MediaModule {}
