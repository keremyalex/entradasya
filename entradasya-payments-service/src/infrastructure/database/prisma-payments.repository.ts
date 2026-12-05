import { Injectable } from '@nestjs/common';

import {
  PaymentStatus,
  PaymentTransaction,
} from '../../domain/payment-transaction';
import {
  CreatePaymentData,
  PaymentsRepository,
} from '../../domain/payments.repository';
import { PaymentAlreadyExistsError } from '../../application/errors/payments.errors';
import {
  PaymentTransaction as PrismaPaymentTransaction,
  Prisma,
} from '../../generated/prisma/client';
import { PrismaService } from './prisma.service';

@Injectable()
export class PrismaPaymentsRepository implements PaymentsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByOrder(orderId: string): Promise<PaymentTransaction | null> {
    const transaction = await this.prisma.paymentTransaction.findUnique({
      where: { orderId },
    });
    return transaction ? this.toDomain(transaction) : null;
  }

  async create(data: CreatePaymentData): Promise<PaymentTransaction> {
    try {
      return this.toDomain(
        await this.prisma.paymentTransaction.create({ data }),
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new PaymentAlreadyExistsError();
      }
      throw error;
    }
  }

  private toDomain(transaction: PrismaPaymentTransaction): PaymentTransaction {
    return {
      ...transaction,
      amount: transaction.amount.toNumber(),
      status: transaction.status as PaymentStatus,
    };
  }
}
