export enum PaymentStatus {
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export interface PaymentTransaction {
  id: string;
  orderId: string;
  amount: number;
  currency: string;
  cardLastFour: string;
  status: PaymentStatus;
  rejectionReason: string | null;
  processedAt: Date;
}
