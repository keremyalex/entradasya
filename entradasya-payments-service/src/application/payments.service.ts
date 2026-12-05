import { Inject, Injectable } from '@nestjs/common';

import {
  PaymentStatus,
  PaymentTransaction,
} from '../domain/payment-transaction';
import { PAYMENTS_REPOSITORY } from '../domain/payments.repository';
import type { PaymentsRepository } from '../domain/payments.repository';
import {
  InvalidPaymentDataError,
  PaymentAlreadyExistsError,
  PaymentConflictError,
  PaymentNotFoundError,
} from './errors/payments.errors';

export interface ProcessPaymentInput {
  orderId: string;
  amount: number;
  currency: string;
  payment: {
    cardNumber: string;
    cardHolder: string;
    expiryMonth: number;
    expiryYear: number;
    cvv: string;
  };
}

@Injectable()
export class PaymentsService {
  constructor(
    @Inject(PAYMENTS_REPOSITORY)
    private readonly payments: PaymentsRepository,
  ) {}

  async process(input: ProcessPaymentInput): Promise<PaymentTransaction> {
    const existing = await this.payments.findByOrder(input.orderId);
    if (existing) return this.validateIdempotentResult(existing, input);

    this.validatePayment(input);
    const cardLastFour = input.payment.cardNumber.slice(-4);
    const rejected = cardLastFour === '0000';

    try {
      return await this.payments.create({
        orderId: input.orderId,
        amount: input.amount,
        currency: input.currency,
        cardLastFour,
        status: rejected ? PaymentStatus.REJECTED : PaymentStatus.APPROVED,
        rejectionReason: rejected ? 'TEST_CARD_REJECTED' : null,
      });
    } catch (error) {
      if (!(error instanceof PaymentAlreadyExistsError)) throw error;
      const concurrent = await this.payments.findByOrder(input.orderId);
      if (!concurrent) throw error;
      return this.validateIdempotentResult(concurrent, input);
    }
  }

  async findByOrder(orderId: string): Promise<PaymentTransaction> {
    const transaction = await this.payments.findByOrder(orderId);
    if (!transaction) throw new PaymentNotFoundError();
    return transaction;
  }

  private validateIdempotentResult(
    transaction: PaymentTransaction,
    input: Pick<ProcessPaymentInput, 'amount' | 'currency'>,
  ): PaymentTransaction {
    if (
      transaction.amount !== input.amount ||
      transaction.currency !== input.currency
    ) {
      throw new PaymentConflictError();
    }
    return transaction;
  }

  private validatePayment(input: ProcessPaymentInput): void {
    if (input.currency !== 'BOB') {
      throw new InvalidPaymentDataError('La v1 solo permite pagos en BOB.');
    }
    const now = new Date();
    const expiryEnd = new Date(
      input.payment.expiryYear,
      input.payment.expiryMonth,
      0,
      23,
      59,
      59,
      999,
    );
    if (expiryEnd < now) {
      throw new InvalidPaymentDataError('La tarjeta de prueba está vencida.');
    }
  }
}
