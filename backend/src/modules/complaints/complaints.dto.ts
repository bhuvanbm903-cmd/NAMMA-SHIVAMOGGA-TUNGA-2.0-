import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PriorityLevel } from '@prisma/client';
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
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class CreateComplaintDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  categoryId!: string;

  @ApiProperty({ example: 'Pothole near Sample Vidyanagar Cross' })
  @IsString()
  @Length(5, 180)
  title!: string;

  @ApiProperty({ example: 'Road surface crater causing traffic slowdown.' })
  @IsString()
  @Length(10, 2000)
  description!: string;

  @ApiProperty({ example: '3rd Cross, Vidyanagar, Shivamogga' })
  @IsString()
  @Length(4, 300)
  addressText!: string;

  @ApiProperty({ example: 13.9365 })
  @IsLatitude()
  latitude!: number;

  @ApiProperty({ example: 75.581 })
  @IsLongitude()
  longitude!: number;

  @ApiPropertyOptional({ enum: PriorityLevel })
  @IsOptional()
  @IsEnum(PriorityLevel)
  priority?: PriorityLevel;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isAnonymous?: boolean;
}

export class AddCommentDto {
  @ApiProperty()
  @IsString()
  @Length(2, 1000)
  body!: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isInternal?: boolean;
}

export class RateComplaintDto {
  @ApiProperty({ minimum: 1, maximum: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(0, 500)
  comment?: string;
}

export class TransitionVersionDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  expectedVersion!: number;
}

export class AssignComplaintDto extends TransitionVersionDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  assigneeId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reason?: string;
}

export class TransferComplaintDto extends TransitionVersionDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  targetAssigneeId!: string;

  @ApiProperty()
  @IsString()
  @Length(4, 500)
  reason!: string;
}

export class HoldComplaintDto extends TransitionVersionDto {
  @ApiProperty()
  @IsString()
  @Length(4, 500)
  reason!: string;

  @ApiProperty({ example: '2026-12-20T10:00:00.000Z' })
  @IsDateString()
  reviewDate!: string;
}

export class RejectComplaintDto extends TransitionVersionDto {
  @ApiProperty()
  @IsString()
  @Length(5, 500)
  reason!: string;
}

export class ResolveComplaintDto extends TransitionVersionDto {
  @ApiProperty({ example: 13.9366 })
  @IsLatitude()
  afterPhotoLat!: number;

  @ApiProperty({ example: 75.5811 })
  @IsLongitude()
  afterPhotoLng!: number;

  @ApiProperty({ description: 'Base64 encoded binary image payload for verification' })
  @IsString()
  @IsNotEmpty()
  afterPhotoBase64!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  remarks?: string;
}

export class ReopenComplaintDto extends TransitionVersionDto {
  @ApiProperty()
  @IsString()
  @Length(5, 500)
  reason!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  evidenceBase64!: string;
}

export class UploadMediaDto {
  @ApiProperty({ enum: ['before', 'after', 'evidence', 'voice_note'] })
  @IsEnum(['before', 'after', 'evidence', 'voice_note'])
  stage!: 'before' | 'after' | 'evidence' | 'voice_note';

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  fileBase64!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  durationSec?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsLatitude()
  captureLat?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsLongitude()
  captureLng?: number;
}

export class OfflineBatchActionItemDto {
  @ApiProperty()
  @IsUUID()
  complaintId!: string;

  @ApiProperty({ enum: ['START_PROGRESS', 'RESOLVE'] })
  @IsEnum(['START_PROGRESS', 'RESOLVE'])
  action!: 'START_PROGRESS' | 'RESOLVE';

  @ApiProperty()
  @IsInt()
  @Min(1)
  expectedVersion!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsLatitude()
  afterPhotoLat?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsLongitude()
  afterPhotoLng?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  afterPhotoBase64?: string;
}

export class OfflineBatchSyncDto {
  @ApiProperty({ type: [OfflineBatchActionItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OfflineBatchActionItemDto)
  actions!: OfflineBatchActionItemDto[];
}
