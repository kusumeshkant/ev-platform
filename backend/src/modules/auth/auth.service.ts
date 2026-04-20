import { Injectable, BadRequestException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../common/prisma/prisma.service';
import { OtpService } from './otp.service';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private config: ConfigService,
    private otpService: OtpService,
  ) {}

  async sendOtp(phone: string): Promise<{ message: string }> {
    let user = await this.prisma.user.findUnique({ where: { phone } });
    if (!user) {
      user = await this.prisma.user.create({ data: { phone } });
      await this.prisma.wallet.create({ data: { userId: user.id } });
    }

    await this.prisma.otp.updateMany({
      where: { userId: user.id, used: false },
      data: { used: true },
    });

    const code = this.otpService.generateCode();
    const expirySeconds = this.config.get<number>('OTP_EXPIRY_SECONDS', 300);

    await this.prisma.otp.create({
      data: {
        userId: user.id,
        code,
        expiresAt: new Date(Date.now() + expirySeconds * 1000),
      },
    });

    await this.otpService.sendOtp(phone, code);
    return { message: 'OTP sent successfully' };
  }

  async verifyOtp(phone: string, code: string) {
    const user = await this.prisma.user.findUnique({ where: { phone } });
    if (!user) throw new UnauthorizedException('User not found');

    const otp = await this.prisma.otp.findFirst({
      where: { userId: user.id, code, used: false, expiresAt: { gt: new Date() } },
    });
    if (!otp) throw new BadRequestException('Invalid or expired OTP');

    await this.prisma.otp.update({ where: { id: otp.id }, data: { used: true } });

    return this.issueTokens(user);
  }

  async refreshTokens(token: string) {
    const stored = await this.prisma.refreshToken.findUnique({
      where: { token },
      include: { user: true },
    });

    if (!stored || stored.expiresAt < new Date()) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    await this.prisma.refreshToken.delete({ where: { id: stored.id } });
    return this.issueTokens(stored.user);
  }

  async logout(userId: string) {
    await this.prisma.refreshToken.deleteMany({ where: { userId } });
    return { message: 'Logged out' };
  }

  private async issueTokens(user: { id: string; phone: string; role: string }) {
    const payload = { sub: user.id, phone: user.phone, role: user.role };
    const accessToken = this.jwt.sign(payload, {
      secret: this.config.get('JWT_SECRET'),
      expiresIn: this.config.get('JWT_EXPIRES_IN', '15m'),
    });

    const refreshToken = uuidv4();
    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        token: refreshToken,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });

    return { accessToken, refreshToken, userId: user.id, role: user.role };
  }
}
