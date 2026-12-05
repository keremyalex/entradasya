import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';

import { PaymentsService } from '../../application/payments.service';
import { InternalApiKeyGuard } from './auth/internal-api-key.guard';
import { ProcessPaymentDto } from './dto/process-payment.dto';
import { presentPayment } from './payments.presenter';

@Controller('internal/payments')
@UseGuards(InternalApiKeyGuard)
export class InternalPaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post()
  async process(@Body() input: ProcessPaymentDto) {
    return presentPayment(await this.payments.process(input));
  }

  @Get('orders/:orderId')
  async findByOrder(@Param('orderId', ParseUUIDPipe) orderId: string) {
    return presentPayment(await this.payments.findByOrder(orderId));
  }
}
