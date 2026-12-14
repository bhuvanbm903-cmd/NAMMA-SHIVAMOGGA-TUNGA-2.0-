import { Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';
import * as crypto from 'node:crypto';
import { authenticator } from 'otplib';

@Injectable()
export class CryptoService {
  private getEncryptionKey(): Buffer {
    const hex = (
      process.env.PHONE_ENCRYPTION_KEY ??
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'
    ).slice(0, 64);
    return Buffer.from(hex, 'hex');
  }

  private getHmacKey(): string {
    return process.env.PHONE_HMAC_KEY ?? 'dev_phone_hmac_key_replace_in_prod';
  }

  normalizePhone(phone: string): string {
    const digits = phone.replace(/[^\d+]/g, '');
    if (digits.startsWith('+91') && digits.length === 13) return digits;
    if (digits.length === 10) return `+91${digits}`;
    return digits;
  }

  hmacPhone(phone: string): string {
    const normalized = this.normalizePhone(phone);
    return crypto
      .createHmac('sha256', this.getHmacKey())
      .update(normalized)
      .digest('hex');
  }

  encryptText(plain: string): string {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.getEncryptionKey(), iv);
    const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
  }

  decryptText(payload: string): string {
    const [ivHex, tagHex, dataHex] = payload.split(':');
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      this.getEncryptionKey(),
      Buffer.from(ivHex, 'hex'),
    );
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const dec = Buffer.concat([
      decipher.update(Buffer.from(dataHex, 'hex')),
      decipher.final(),
    ]);
    return dec.toString('utf8');
  }

  hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  hashOtp(otp: string, phoneHmac: string): string {
    return crypto
      .createHmac('sha256', this.getHmacKey())
      .update(`${phoneHmac}:${otp}`)
      .digest('hex');
  }

  verifyOtpHash(otp: string, phoneHmac: string, expectedHash: string): boolean {
    const actual = Buffer.from(this.hashOtp(otp, phoneHmac), 'hex');
    const expected = Buffer.from(expectedHash, 'hex');
    if (actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(actual, expected);
  }

  async hashPassword(password: string): Promise<string> {
    return argon2.hash(password, { type: argon2.argon2id });
  }

  async verifyPassword(hash: string, password: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, password);
    } catch {
      return false;
    }
  }

  generateTotpSecret(): string {
    return authenticator.generateSecret();
  }

  verifyTotp(token: string, secret: string): boolean {
    return authenticator.verify({ token, secret });
  }
}
