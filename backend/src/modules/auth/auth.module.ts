import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { CryptoService } from '@/common/security/crypto.service';
import { PrismaService } from '@/common/prisma/prisma.service';
import { AuthController } from './auth.controller';
import { JwtAuthGuard, RolesGuard, ScopeService } from './auth.guards';
import { AuthService, IOtpSender, MockOtpSender } from './auth.service';
import { IAuthStore, InMemoryAuthStore, PrismaAuthStore } from './auth.store';

@Global()
@Module({
  imports: [JwtModule.register({})],
  controllers: [AuthController],
  providers: [
    CryptoService,
    JwtAuthGuard,
    RolesGuard,
    ScopeService,
    {
      provide: IOtpSender,
      useClass: MockOtpSender,
    },
    {
      provide: IAuthStore,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) => {
        if (process.env.SKIP_DB_CONNECT === 'true') {
          return new InMemoryAuthStore();
        }
        return new PrismaAuthStore(prisma);
      },
    },
    AuthService,
  ],
  exports: [
    JwtModule,
    CryptoService,
    JwtAuthGuard,
    RolesGuard,
    ScopeService,
    IAuthStore,
    IOtpSender,
    AuthService,
  ],
})
export class AuthModule {}
