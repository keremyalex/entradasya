CREATE TYPE "PaymentStatus" AS ENUM ('APPROVED', 'REJECTED');

CREATE TABLE "payment_transactions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "order_id" UUID NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "currency" CHAR(3) NOT NULL,
  "card_last_four" CHAR(4) NOT NULL,
  "status" "PaymentStatus" NOT NULL,
  "rejection_reason" VARCHAR(120),
  "processed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payment_transactions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payment_transactions_order_id_key" UNIQUE ("order_id"),
  CONSTRAINT "payment_transactions_amount_check" CHECK ("amount" > 0),
  CONSTRAINT "payment_transactions_currency_check" CHECK ("currency" = 'BOB'),
  CONSTRAINT "payment_transactions_last_four_check" CHECK ("card_last_four" ~ '^[0-9]{4}$'),
  CONSTRAINT "payment_transactions_rejection_check" CHECK (
    ("status" = 'APPROVED' AND "rejection_reason" IS NULL) OR
    ("status" = 'REJECTED' AND "rejection_reason" IS NOT NULL)
  )
);

CREATE INDEX "payment_transactions_status_processed_at_idx"
  ON "payment_transactions"("status", "processed_at");
