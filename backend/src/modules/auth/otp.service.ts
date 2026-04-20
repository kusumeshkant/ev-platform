import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Twilio from 'twilio';

@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);
  private readonly client: Twilio.Twilio;
  private readonly from: string;
  private readonly isDev: boolean;

  constructor(private config: ConfigService) {
    this.isDev = config.get('NODE_ENV') !== 'production';
    this.from = config.get<string>('TWILIO_PHONE_NUMBER', '');
    if (!this.isDev) {
      this.client = Twilio(
        config.get('TWILIO_ACCOUNT_SID'),
        config.get('TWILIO_AUTH_TOKEN'),
      );
    }
  }

  generateCode(length = 6): string {
    const min = Math.pow(10, length - 1);
    const max = Math.pow(10, length) - 1;
    return String(Math.floor(min + Math.random() * (max - min + 1)));
  }

  async sendOtp(phone: string, code: string): Promise<void> {
    if (this.isDev) {
      this.logger.debug(`[DEV] OTP for ${phone}: ${code}`);
      return;
    }
    await this.client.messages.create({
      body: `Your EV Platform OTP is ${code}. Valid for 5 minutes.`,
      from: this.from,
      to: phone,
    });
  }
}
