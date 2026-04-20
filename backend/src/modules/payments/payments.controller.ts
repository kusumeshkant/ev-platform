import { Controller, Post, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsString, Min, Max } from 'class-validator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PaymentsService } from './payments.service';

class CreateOrderDto {
  @ApiProperty({ example: 200 })
  @IsNumber()
  @Min(10)
  @Max(10000)
  amount: number;
}

class VerifyPaymentDto {
  @ApiProperty() @IsString() razorpayOrderId: string;
  @ApiProperty() @IsString() razorpayPaymentId: string;
  @ApiProperty() @IsString() razorpaySignature: string;
  @ApiProperty() @IsNumber() amount: number;
}

@ApiTags('Payments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('payments')
export class PaymentsController {
  constructor(private paymentsService: PaymentsService) {}

  @Post('order')
  createOrder(@CurrentUser() user: { id: string }, @Body() dto: CreateOrderDto) {
    return this.paymentsService.createOrder(user.id, dto.amount);
  }

  @Post('verify')
  verify(@CurrentUser() user: { id: string }, @Body() dto: VerifyPaymentDto) {
    return this.paymentsService.verifyAndCredit(
      user.id, dto.razorpayOrderId, dto.razorpayPaymentId, dto.razorpaySignature, dto.amount,
    );
  }
}
