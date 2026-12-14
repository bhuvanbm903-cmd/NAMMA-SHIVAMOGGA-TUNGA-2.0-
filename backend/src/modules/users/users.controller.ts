import { Controller, Delete, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CryptoService } from '@/common/security/crypto.service';
import { CurrentUser, JwtAuthGuard } from '../auth/auth.guards';
import { IAuthStore } from '../auth/auth.store';
import { AuthenticatedActor } from '../auth/auth.types';

@ApiTags('users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('users')
export class UsersController {
  constructor(
    private readonly authStore: IAuthStore,
    private readonly cryptoService: CryptoService,
  ) {}

  @Get('me')
  @ApiOperation({ summary: 'Get authenticated profile and active scope postings' })
  async getProfile(@CurrentUser() actor: AuthenticatedActor) {
    const user = await this.authStore.findUserById(actor.userId);
    return {
      id: actor.userId,
      name: user?.name ?? 'User',
      preferredLang: actor.preferredLang,
      roles: actor.roles,
      postings: actor.postings,
    };
  }

  @Get('me/export')
  @ApiOperation({ summary: 'DPDP Act 2023 personal data export' })
  async exportMyData(@CurrentUser() actor: AuthenticatedActor) {
    const user = await this.authStore.findUserById(actor.userId);
    return {
      exportedAtUtc: new Date().toISOString(),
      dpdpConsentVersion: user?.dpdpConsentVersion ?? null,
      dpdpConsentedAt: user?.dpdpConsentedAt ?? null,
      profile: user
        ? {
            id: user.id,
            name: user.name,
            phone: this.cryptoService.decryptText(user.phoneEncrypted),
            preferredLang: user.preferredLang,
          }
        : null,
      postings: actor.postings,
    };
  }

  @Delete('me')
  @ApiOperation({ summary: 'DPDP Act 2023 account erasure request' })
  async deleteMyAccount(@CurrentUser() actor: AuthenticatedActor) {
    await this.authStore.softDeleteUser(actor.userId);
    return {
      erased: true,
      erasedAtUtc: new Date().toISOString(),
    };
  }
}
