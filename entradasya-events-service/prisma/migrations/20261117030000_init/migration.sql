CREATE TYPE "EventStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'CANCELLED');
CREATE TYPE "CapacityOperationType" AS ENUM ('RESERVATION', 'RELEASE');

CREATE TABLE "events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organizer_id" UUID NOT NULL,
    "name" VARCHAR(180) NOT NULL,
    "description" TEXT NOT NULL,
    "starts_at" TIMESTAMPTZ(3) NOT NULL,
    "venue_name" VARCHAR(180) NOT NULL,
    "venue_address" VARCHAR(255) NOT NULL,
    "city" VARCHAR(120) NOT NULL,
    "cover_image_path" VARCHAR(500),
    "sector_map_path" VARCHAR(500),
    "status" "EventStatus" NOT NULL DEFAULT 'DRAFT',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "sectors" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "event_id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" TEXT NOT NULL,
    "price" DECIMAL(12,2) NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'BOB',
    "capacity" INTEGER NOT NULL,
    "available_capacity" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "sectors_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "sectors_capacity_check" CHECK ("capacity" > 0),
    CONSTRAINT "sectors_available_capacity_check" CHECK ("available_capacity" >= 0 AND "available_capacity" <= "capacity"),
    CONSTRAINT "sectors_price_check" CHECK ("price" >= 0)
);

CREATE TABLE "capacity_operations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "order_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "sector_id" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "type" "CapacityOperationType" NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "capacity_operations_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "capacity_operations_quantity_check" CHECK ("quantity" > 0)
);

CREATE INDEX "events_status_starts_at_idx" ON "events"("status", "starts_at");
CREATE INDEX "events_organizer_id_idx" ON "events"("organizer_id");
CREATE UNIQUE INDEX "sectors_event_id_name_key" ON "sectors"("event_id", "name");
CREATE INDEX "sectors_event_id_active_idx" ON "sectors"("event_id", "active");
CREATE UNIQUE INDEX "capacity_operations_order_id_type_key" ON "capacity_operations"("order_id", "type");
CREATE INDEX "capacity_operations_event_id_sector_id_idx" ON "capacity_operations"("event_id", "sector_id");

ALTER TABLE "sectors" ADD CONSTRAINT "sectors_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "capacity_operations" ADD CONSTRAINT "capacity_operations_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "capacity_operations" ADD CONSTRAINT "capacity_operations_sector_id_fkey" FOREIGN KEY ("sector_id") REFERENCES "sectors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
