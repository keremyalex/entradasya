import { PaymentTransaction } from '../../domain/payment-transaction';

export function presentPayment(transaction: PaymentTransaction) {
  return {
    id: transaction.id,
    orderId: transaction.orderId,
    amount: transaction.amount,
    currency: transaction.currency,
    last4: transaction.cardLastFour,
    status: transaction.status,
    rejectionReason: transaction.rejectionReason,
    processedAt: transaction.processedAt,
  };
}
