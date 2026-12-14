import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
} from 'class-validator';

export class RequestOtpDto {
  @ApiProperty({ example: '+919845012345' })
  @IsString()
  @Matches(/^(\+91)?[6-9]\d{9}$/, {
    message: 'Phone must be a valid 10-digit Indian mobile number',
  })
  phone!: string;
}

export class VerifyOtpDto {
  @ApiProperty({ example: '+919845012345' })
  @IsString()
  @Matches(/^(\+91)?[6-9]\d{9}$/)
  phone!: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/)
  otp!: string;

  @ApiPropertyOptional({ example: 'Ananya Kulkarni' })
  @IsOptional()
  @IsString()
  @Length(2, 100)
  name?: string;

  @ApiPropertyOptional({ enum: ['kn', 'en'], default: 'kn' })
  @IsOptional()
  @IsEnum(['kn', 'en'])
  preferredLang?: 'kn' | 'en';

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  dpdpConsentAccepted?: boolean;
}

export class StaffLoginDto {
  @ApiProperty({ example: 'engineer.w12@shivamogga.example' })
  @IsEmail()
  email!: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @IsNotEmpty()
  password!: string;

  @ApiProperty({ example: '654321' })
  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/)
  totpCode!: string;
}

export class RefreshTokenDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  refreshToken!: string;
}

export class LogoutDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  refreshToken!: string;
}
