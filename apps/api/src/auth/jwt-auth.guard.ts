import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PlatformRole } from '@prisma/client';
import { ADMIN_ONLY_KEY, IS_PUBLIC_KEY, RequestWithUser } from '../common/decorators';
import { PrismaService } from '../prisma/prisma.service';

export const AUTH_COOKIE = 'maos_token';

export interface JwtPayload {
  sub: string;
  tv: number;
}

/**
 * Global guard. Accepts the httpOnly cookie (browser) or a Bearer token (scripts).
 * Re-checks the user on every request so deactivation / password changes take effect immediately.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) return true;

    const req = ctx.switchToHttp().getRequest<RequestWithUser>();
    const token = this.extractToken(req);
    if (!token) throw new UnauthorizedException('Not signed in');

    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(token);
    } catch {
      throw new UnauthorizedException('Session expired, please sign in again');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, name: true, platformRole: true, isActive: true, tokenVersion: true },
    });
    if (!user || !user.isActive || user.tokenVersion !== payload.tv) {
      throw new UnauthorizedException('Session is no longer valid');
    }
    req.user = { id: user.id, email: user.email, name: user.name, platformRole: user.platformRole };

    if (
      this.reflector.getAllAndOverride<boolean>(ADMIN_ONLY_KEY, targets) &&
      user.platformRole !== PlatformRole.ADMIN
    ) {
      throw new ForbiddenException('Administrator access required');
    }
    return true;
  }

  private extractToken(req: RequestWithUser): string | null {
    const cookie = (req.cookies as Record<string, string> | undefined)?.[AUTH_COOKIE];
    if (cookie) return cookie;
    const header = req.headers.authorization;
    if (header?.startsWith('Bearer ')) return header.slice(7);
    return null;
  }
}
