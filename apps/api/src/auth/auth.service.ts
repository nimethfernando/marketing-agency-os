import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { AuthUser } from '../common/decorators';
import { PrismaService } from '../prisma/prisma.service';
import { JwtPayload } from './jwt-auth.guard';

// Used to keep response time constant when the email does not exist.
export const BCRYPT_ROUNDS = 12;
const DUMMY_HASH = bcrypt.hashSync('timing-safe-dummy-password', BCRYPT_ROUNDS);

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  get ttlSeconds() {
    return Number(this.config.get('JWT_TTL_SECONDS') ?? 43200);
  }

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
    const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok || !user.isActive) throw new UnauthorizedException('Invalid email or password');

    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    return { token: await this.sign(user.id, user.tokenVersion), user: this.toAuthUser(user) };
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { id: true, email: true, name: true, platformRole: true, lastLoginAt: true },
    });
    return user;
  }

  async changePassword(user: AuthUser, currentPassword: string, newPassword: string) {
    const record = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    if (!(await bcrypt.compare(currentPassword, record.passwordHash))) {
      throw new UnauthorizedException('Current password is incorrect');
    }
    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await bcrypt.hash(newPassword, BCRYPT_ROUNDS), tokenVersion: { increment: 1 } },
    });
    return this.sign(updated.id, updated.tokenVersion);
  }

  private sign(userId: string, tokenVersion: number) {
    const payload: JwtPayload = { sub: userId, tv: tokenVersion };
    return this.jwt.signAsync(payload);
  }

  private toAuthUser(u: AuthUser): AuthUser {
    return { id: u.id, email: u.email, name: u.name, platformRole: u.platformRole };
  }
}
