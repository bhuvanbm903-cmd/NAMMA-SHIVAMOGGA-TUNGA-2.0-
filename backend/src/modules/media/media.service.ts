import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { HttpStatus, Injectable } from '@nestjs/common';
import { MediaKind, MediaStage, VirusScanStatus } from '@prisma/client';
import * as crypto from 'node:crypto';
import { v4 as uuidv4 } from 'uuid';
import { BilingualHttpException } from '@/common/errors/api-error';

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_IMAGES_PER_COMPLAINT = 5;
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB
export const MAX_VIDEO_DURATION_SEC = 30;

export abstract class IVirusScanner {
  abstract scanBuffer(buffer: Buffer): Promise<VirusScanStatus>;
}

@Injectable()
export class MockVirusScanner extends IVirusScanner {
  async scanBuffer(buffer: Buffer): Promise<VirusScanStatus> {
    // Detects standard EICAR test string if passed in security tests
    if (buffer.toString('utf8').includes('EICAR-STANDARD-ANTIVIRUS-TEST-FILE')) {
      return 'infected';
    }
    return 'clean';
  }
}

export abstract class IObjectStorage {
  abstract createPresignedUploadUrl(key: string, contentType: string): Promise<string>;
  abstract createPresignedReadUrl(key: string, ttlSeconds: number): Promise<string>;
  abstract putObject(key: string, buffer: Buffer, contentType: string): Promise<void>;
  abstract getObject(key: string): Promise<Buffer | null>;
}

@Injectable()
export class S3ObjectStorage extends IObjectStorage {
  private readonly s3: S3Client;
  private readonly bucket: string;

  constructor() {
    super();
    this.bucket = process.env.S3_BUCKET ?? 'shivamogga-media';
    this.s3 = new S3Client({
      region: process.env.S3_REGION ?? 'ap-south-1',
      endpoint: process.env.S3_ENDPOINT ?? 'http://localhost:9000',
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== 'false',
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY ?? 'minioadmin',
        secretAccessKey: process.env.S3_SECRET_KEY ?? 'minioadmin',
      },
    });
  }

  createPresignedUploadUrl(key: string, contentType: string): Promise<string> {
    return getSignedUrl(
      this.s3,
      new PutObjectCommand({ Bucket: this.bucket, Key: key, ContentType: contentType }),
      { expiresIn: 300 },
    );
  }

  createPresignedReadUrl(key: string, ttlSeconds: number): Promise<string> {
    return getSignedUrl(
      this.s3,
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      { expiresIn: ttlSeconds },
    );
  }

  async putObject(key: string, buffer: Buffer, contentType: string): Promise<void> {
    await this.s3.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: contentType,
      }),
    );
  }

  async getObject(key: string): Promise<Buffer | null> {
    try {
      const res = await this.s3.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      );
      if (!res.Body) return null;
      const bytes = await res.Body.transformToByteArray();
      return Buffer.from(bytes);
    } catch {
      return null;
    }
  }
}

@Injectable()
export class InMemoryObjectStorage extends IObjectStorage {
  private readonly objects = new Map<string, { buffer: Buffer; contentType: string }>();

  async createPresignedUploadUrl(key: string): Promise<string> {
    return `https://minio.local/presigned-put/${encodeURIComponent(key)}?expires=300`;
  }

  async createPresignedReadUrl(key: string, ttlSeconds: number): Promise<string> {
    return `https://minio.local/presigned-get/${encodeURIComponent(key)}?expires=${ttlSeconds}`;
  }

  async putObject(key: string, buffer: Buffer, contentType: string): Promise<void> {
    this.objects.set(key, { buffer, contentType });
  }

  async getObject(key: string): Promise<Buffer | null> {
    return this.objects.get(key)?.buffer ?? null;
  }
}

export interface DetectedFileType {
  mimeType: string;
  mediaKind: MediaKind;
}

export function detectMagicFileType(buf: Buffer): DetectedFileType | null {
  if (buf.length < 4) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mimeType: 'image/jpeg', mediaKind: 'image' };
  }
  // PNG: 89 50 4E 47
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { mimeType: 'image/png', mediaKind: 'image' };
  }
  // WebP: RIFF....WEBP
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mimeType: 'image/webp', mediaKind: 'image' };
  }
  // MP4: ....ftyp
  if (buf.length >= 8 && buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    return { mimeType: 'video/mp4', mediaKind: 'video' };
  }
  // WAV: RIFF....WAVE
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WAVE'
  ) {
    return { mimeType: 'audio/wav', mediaKind: 'audio' };
  }
  // OGG: OggS
  if (buf.subarray(0, 4).toString('ascii') === 'OggS') {
    return { mimeType: 'audio/ogg', mediaKind: 'audio' };
  }
  // MP3: ID3 or FF FB
  if (
    buf.subarray(0, 3).toString('ascii') === 'ID3' ||
    (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)
  ) {
    return { mimeType: 'audio/mpeg', mediaKind: 'audio' };
  }
  return null;
}

/**
 * Strips JPEG APP1 (EXIF) metadata segments for public copies.
 */
export function stripExifFromJpeg(buf: Buffer): Buffer {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) {
    return buf;
  }
  const chunks: Buffer[] = [buf.subarray(0, 2)];
  let offset = 2;
  while (offset + 4 <= buf.length) {
    if (buf[offset] !== 0xff) {
      chunks.push(buf.subarray(offset));
      break;
    }
    const marker = buf[offset + 1];
    if (marker === 0xda || marker === 0xd9) {
      chunks.push(buf.subarray(offset));
      break;
    }
    const segLen = buf.readUInt16BE(offset + 2);
    // Skip APP1 (0xE1) EXIF segment
    if (marker !== 0xe1) {
      chunks.push(buf.subarray(offset, offset + 2 + segLen));
    }
    offset += 2 + segLen;
  }
  return Buffer.concat(chunks);
}

export interface StoredMediaMetadata {
  id: string;
  complaintId: string;
  uploadedById: string;
  stage: MediaStage;
  mediaKind: MediaKind;
  objectKeyOriginal: string;
  objectKeyPublic: string | null;
  objectKeyThumb: string | null;
  mimeType: string;
  sizeBytes: number;
  durationSec: number | null;
  sha256: string;
  exifStripped: boolean;
  virusScanStatus: VirusScanStatus;
  captureLat: number | null;
  captureLng: number | null;
  createdAt: Date;
}

@Injectable()
export class MediaService {
  constructor(
    private readonly storage: IObjectStorage,
    private readonly virusScanner: IVirusScanner,
  ) {}

  async createPresignedUpload(params: {
    complaintId: string;
    stage: MediaStage;
    contentType: string;
  }): Promise<{ objectKey: string; uploadUrl: string; expiresInSeconds: number }> {
    const objectKey = `private/${params.complaintId}/${params.stage}/${uuidv4()}`;
    const uploadUrl = await this.storage.createPresignedUploadUrl(
      objectKey,
      params.contentType,
    );
    return { objectKey, uploadUrl, expiresInSeconds: 300 };
  }

  async processVerifiedUpload(params: {
    complaintId: string;
    uploadedById: string;
    stage: MediaStage;
    existingMedia: StoredMediaMetadata[];
    fileBuffer: Buffer;
    durationSec?: number;
    captureLat?: number;
    captureLng?: number;
  }): Promise<StoredMediaMetadata> {
    const detected = detectMagicFileType(params.fileBuffer);
    if (!detected) {
      throw new BilingualHttpException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'UNSUPPORTED_MEDIA_TYPE',
        'Invalid or unsupported binary file format',
        'ಅಮಾನ್ಯ ಅಥವಾ ಬೆಂಬಲವಿಲ್ಲದ ಫೈಲ್ ಸ್ವರೂಪ',
      );
    }

    const scanResult = await this.virusScanner.scanBuffer(params.fileBuffer);
    if (scanResult === 'infected') {
      throw new BilingualHttpException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'MALWARE_DETECTED',
        'Uploaded media failed security virus scan',
        'ಅಪ್‌ಲೋಡ್ ಮಾಡಿದ ಫೈಲ್ ವೈರಸ್ ಪರೀಕ್ಷೆಯಲ್ಲಿ ವಿಫಲವಾಗಿದೆ',
      );
    }

    const sizeBytes = params.fileBuffer.length;
    const sameStage = params.existingMedia.filter((m) => m.stage === params.stage);

    if (detected.mediaKind === 'image') {
      if (sizeBytes > MAX_IMAGE_BYTES) {
        throw new BilingualHttpException(
          HttpStatus.PAYLOAD_TOO_LARGE,
          'IMAGE_TOO_LARGE',
          'Image exceeds 10 MB limit',
          'ಚಿತ್ರದ ಗಾತ್ರ 10 MB ಮೀರಿದೆ',
        );
      }
      if (sameStage.some((m) => m.mediaKind === 'video')) {
        throw new BilingualHttpException(
          HttpStatus.CONFLICT,
          'MEDIA_MIX_CONFLICT',
          'Cannot attach images when a video is already attached',
          'ವಿಡಿಯೋ ಇರುವಾಗ ಹೆಚ್ಚುವರಿ ಚಿತ್ರಗಳನ್ನು ಸೇರಿಸಲಾಗುವುದಿಲ್ಲ',
        );
      }
      const imgCount = sameStage.filter((m) => m.mediaKind === 'image').length;
      if (imgCount >= MAX_IMAGES_PER_COMPLAINT) {
        throw new BilingualHttpException(
          HttpStatus.CONFLICT,
          'MAX_IMAGES_EXCEEDED',
          'Maximum 5 images allowed per complaint',
          'ಗರಿಷ್ಠ 5 ಚಿತ್ರಗಳಿಗೆ ಮಾತ್ರ ಅನುಮತಿ ಇದೆ',
        );
      }
    } else if (detected.mediaKind === 'video') {
      if (sizeBytes > MAX_VIDEO_BYTES) {
        throw new BilingualHttpException(
          HttpStatus.PAYLOAD_TOO_LARGE,
          'VIDEO_TOO_LARGE',
          'Video exceeds 50 MB limit',
          'ವಿಡಿಯೋ ಗಾತ್ರ 50 MB ಮೀರಿದೆ',
        );
      }
      if ((params.durationSec ?? 0) > MAX_VIDEO_DURATION_SEC) {
        throw new BilingualHttpException(
          HttpStatus.UNPROCESSABLE_ENTITY,
          'VIDEO_TOO_LONG',
          'Video duration exceeds 30 seconds limit',
          'ವಿಡಿಯೋ ಅವಧಿ 30 ಸೆಕೆಂಡ್ ಮೀರಿದೆ',
        );
      }
      if (sameStage.some((m) => m.mediaKind === 'image' || m.mediaKind === 'video')) {
        throw new BilingualHttpException(
          HttpStatus.CONFLICT,
          'MEDIA_MIX_CONFLICT',
          'Only 1 video (and no images) allowed per complaint',
          'ಕೇವಲ 1 ವಿಡಿಯೋ ಮಾತ್ರ ಅನುಮತಿಸಲಾಗಿದೆ',
        );
      }
    } else if (detected.mediaKind === 'audio') {
      if (sameStage.some((m) => m.mediaKind === 'audio')) {
        throw new BilingualHttpException(
          HttpStatus.CONFLICT,
          'MAX_VOICE_NOTES_EXCEEDED',
          'Only 1 voice note is allowed per complaint',
          'ಕೇವಲ 1 ಧ್ವನಿ ಟಿಪ್ಪಣಿಗೆ ಮಾತ್ರ ಅನುಮತಿ ಇದೆ',
        );
      }
    }

    const id = uuidv4();
    const objectKeyOriginal = `private/${params.complaintId}/${params.stage}/${id}`;
    const objectKeyPublic = `public/${params.complaintId}/${params.stage}/${id}`;
    const objectKeyThumb = `thumbs/${params.complaintId}/${params.stage}/${id}`;

    const publicBuffer =
      detected.mimeType === 'image/jpeg'
        ? stripExifFromJpeg(params.fileBuffer)
        : params.fileBuffer;

    await Promise.all([
      this.storage.putObject(objectKeyOriginal, params.fileBuffer, detected.mimeType),
      this.storage.putObject(objectKeyPublic, publicBuffer, detected.mimeType),
      this.storage.putObject(objectKeyThumb, publicBuffer.subarray(0, 1024), detected.mimeType),
    ]);

    return {
      id,
      complaintId: params.complaintId,
      uploadedById: params.uploadedById,
      stage: params.stage,
      mediaKind: detected.mediaKind,
      objectKeyOriginal,
      objectKeyPublic,
      objectKeyThumb,
      mimeType: detected.mimeType,
      sizeBytes,
      durationSec: params.durationSec ?? null,
      sha256: crypto.createHash('sha256').update(params.fileBuffer).digest('hex'),
      exifStripped: true,
      virusScanStatus: scanResult,
      captureLat: params.captureLat ?? null,
      captureLng: params.captureLng ?? null,
      createdAt: new Date(),
    };
  }

  getShortLivedOriginalUrl(objectKeyOriginal: string): Promise<string> {
    return this.storage.createPresignedReadUrl(objectKeyOriginal, 120);
  }
}
