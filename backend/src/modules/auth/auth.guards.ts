import {
  CanActivate,
  ExecutionContext,
  HttpStatus,
  Injectable,
  SetMetadata,
  createParamDecorator,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { RoleCode } from '@prisma/client';
import { Request } from 'express';
import { BilingualHttpException } from '@/common/errors/api-error';
import { AuthenticatedActor } from './auth.types';

export const ROLES_KEY = 'required_roles';
export const Roles = (...roles: RoleCode[]) => SetMetadata(ROLES_KEY, roles);

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedActor => {
    const req = ctx.switchToHttp().getRequest<Request & { user?: AuthenticatedActor }>();
    if (!req.user) {
      throw new BilingualHttpException(
        HttpStatus.UNAUTHORIZED,
        'UNAUTHORIZED',
        'Authentication required',
        'ದೃಢೀಕರಣ ಅಗತ್ಯವಿದೆ',
      );
    }
    return req.user;
  },
);

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request & { user?: AuthenticatedActor }>();
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new BilingualHttpException(
        HttpStatus.UNAUTHORIZED,
        'MISSING_TOKEN',
        'Bearer access token is required',
        'ಬೇರರ್ ಪ್ರವೇಶ ಟೋಕನ್ ಅಗತ್ಯವಿದೆ',
      );
    }

    const token = authHeader.slice(7).trim();
    try {
      const payload = await this.jwtService.verifyAsync<AuthenticatedActor>(token, {
        secret:
          process.env.JWT_ACCESS_SECRET ??
          'dev_access_secret_replace_in_production_32',
      });
      req.user = payload;
      return true;
    } catch {
      throw new BilingualHttpException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_ACCESS_TOKEN',
        'Access token is invalid or expired',
        'ಪ್ರವೇಶ ಟೋಕನ್ ಅಮಾನ್ಯವಾಗಿದೆ ಅಥವಾ ಅವಧಿ ಮುಗಿದಿದೆ',
      );
    }
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<RoleCode[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) return true;

    const req = context.switchToHttp().getRequest<Request & { user?: AuthenticatedActor }>();
    const userRoles = req.user?.roles ?? [];
    const allowed = requiredRoles.some((r) => userRoles.includes(r));
    if (!allowed) {
      throw new BilingualHttpException(
        HttpStatus.FORBIDDEN,
        'ROLE_FORBIDDEN',
        'Insufficient role privileges for this operation',
        'ಈ ಕ್ರಿಯೆಗೆ ಅಗತ್ಯವಾದ ಅಧಿಕಾರ ನಿಮಗಿಲ್ಲ',
      );
    }
    return true;
  }
}

@Injectable()
export class ScopeService {
  /**
   * Enforces BOTH role and ward/zone/department scope on every protected query or mutation.
   * A ward engineer can NEVER read or mutate another ward's private complaint data.
   */
  assertCanAccessComplaint(
    actor: AuthenticatedActor,
    target: {
      citizenId: string;
      wardId: string;
      zoneId: string;
      departmentId: string;
    },
  ): void {
    // City-wide executive / ICCC roles
    if (
      actor.roles.some((r) =>
        ['commissioner', 'super_admin', 'operator'].includes(r),
      )
    ) {
      return;
    }

    // Citizen owner
    if (actor.roles.includes('citizen') && actor.userId === target.citizenId) {
      return;
    }

    // Check active officer postings for exact scope match
    const hasScopedPosting = actor.postings.some((p) => {
      if (p.role === 'dept_head') {
        return p.departmentId === target.departmentId;
      }
      if (p.role === 'zonal_officer') {
        return (
          p.departmentId === target.departmentId && p.zoneId === target.zoneId
        );
      }
      if (p.role === 'engineer' || p.role === 'field_worker') {
        return (
          p.departmentId === target.departmentId && p.wardId === target.wardId
        );
      }
      return false;
    });

    if (!hasScopedPosting) {
      throw new BilingualHttpException(
        HttpStatus.FORBIDDEN,
        'SCOPE_FORBIDDEN',
        'Access denied: resource lies outside your assigned ward, zone, or department scope',
        'ಪ್ರವೇಶ ನಿರಾಕರಿಸಲಾಗಿದೆ: ಈ ದೂರು ನಿಮ್ಮ ವಾರ್ಡ್, ವಲಯ ಅಥವಾ ವಿಭಾಗದ ವ್ಯಾಪ್ತಿಯಲ್ಲಿಲ್ಲ',
      );
    }
  }
}
