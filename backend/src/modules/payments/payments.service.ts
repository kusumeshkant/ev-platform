import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Razorpay from 'razorpay';
import { createHmac } from 'crypto';
import { WalletService } from '../wallet/wallet.service';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly razorpay: Razorpay;
  private readonly webhookSecret: string;

  constructor(
    private config: ConfigService,
    private walletService: WalletService,
  ) {
    this.razorpay = new Razorpay({
      key_id: config.get('RAZORPAY_KEY_ID'),
      key_secret: config.get('RAZORPAY_KEY_SECRET'),
    });
    this.webhookSecret = config.get('RAZORPAY_KEY_SECRET', '');
  }

  async createOrder(userId: string, amount: number) {
    if (amount < 10 || amount > 10000) {
      throw new BadRequestException('Amount must be between ₹10 and ₹10,000');
    }
    const order = await this.razorpay.orders.create({
      amount: amount * 100,
      currency: 'INR',
      notes: { userId },
    });
    return { orderId: order.id, amount, currency: 'INR', keyId: this.config.get('RAZORPAY_KEY_ID') };
  }

  async verifyAndCredit(
    userId: string,
    razorpayOrderId: string,
    razorpayPaymentId: string,
    razorpaySignature: string,
    amount: number,
  ) {
    const expected = createHmac('sha256', this.webhookSecret)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');

    if (expected !== razorpaySignature) {
      throw new BadRequestException('Invalid payment signature');
    }

    await this.walletService.creditWallet(userId, amount, razorpayPaymentId, razorpayOrderId);
    return { message: 'Wallet credited successfully' };
  }
}
