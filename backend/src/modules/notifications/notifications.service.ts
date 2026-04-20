import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Twilio from 'twilio';

export type NotificationType = 'ride_started' | 'ride_ended' | 'low_battery' | 'topup_success';

const TEMPLATES: Record<NotificationType, (data: Record<string, string>) => string> = {
  ride_started: (d) => `Your ride has started! Unlock code: ${d.code}. Ride safely.`,
  ride_ended:   (d) => `Ride completed. Duration: ${d.duration}. Fare: ₹${d.fare}. Thank you!`,
  low_battery:  (d) => `Vehicle ${d.vehicleId} battery is at ${d.battery}%. Please return to a hub.`,
  topup_success:(d) => `₹${d.amount} added to your wallet. New balance: ₹${d.balance}.`,
};

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly client: Twilio.Twilio | null = null;
  private readonly from: string;

  constructor(private config: ConfigService) {
    this.from = config.get('TWILIO_PHONE_NUMBER', '');
    if (config.get('NODE_ENV') === 'production') {
      this.client = Twilio(config.get('TWILIO_ACCOUNT_SID'), config.get('TWILIO_AUTH_TOKEN'));
    }
  }

  async send(phone: string, type: NotificationType, data: Record<string, string> = {}) {
    const body = TEMPLATES[type](data);

    if (!this.client) {
      this.logger.debug(`[DEV] SMS to ${phone}: ${body}`);
      return;
    }

    try {
      await this.client.messages.create({ body, from: this.from, to: phone });
    } catch (err) {
      this.logger.error(`Failed to send SMS to ${phone}`, err);
    }
  }
}
