import { PaymentStatus, PaymentTransaction } from './payment-transaction';

export const PAYMENTS_REPOSITORY = Symbol('PAYMENTS_REPOSITORY');

export interface CreatePaymentData {
  orderId: string;
  amount: number;
  currency: string;
  cardLastFour: string;
  status: PaymentStatus;
  rejectionReason: string | null;
}

export interface PaymentsRepository {
  findByOrder(orderId: string): Promise<PaymentTransaction | null>;
  create(data: CreatePaymentData): Promise<PaymentTransaction>;
}
