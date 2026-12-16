-- CreateEnum
CREATE TYPE "OfferOrigin" AS ENUM ('NATIONAL', 'IMPORTED', 'MIXED', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "AvailabilityStatus" AS ENUM ('AVAILABLE', 'UNAVAILABLE', 'UNKNOWN');

-- DropIndex
DROP INDEX "supplier_locations_location_id_idx";

-- AlterTable
ALTER TABLE "supplier_locations" ADD COLUMN     "is_public" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "sales_modalities" (
    "id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "slug" VARCHAR(140) NOT NULL,
    "description" VARCHAR(300),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sales_modalities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_products" (
    "id" UUID NOT NULL,
    "supplier_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "declared_origin" "OfferOrigin" NOT NULL,
    "verified_origin" "OfferOrigin",
    "verified_origin_by_id" UUID,
    "verified_origin_at" TIMESTAMP(3),
    "availability_status" "AvailabilityStatus" NOT NULL DEFAULT 'UNKNOWN',
    "notes" VARCHAR(500),
    "archived_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "supplier_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_product_availability_history" (
    "id" UUID NOT NULL,
    "supplier_product_id" UUID NOT NULL,
    "status" "AvailabilityStatus" NOT NULL,
    "effective_from" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "effective_to" TIMESTAMP(3),
    "changed_by_user_id" UUID,
    "reason" VARCHAR(300),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "supplier_product_availability_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_product_prices" (
    "id" UUID NOT NULL,
    "supplier_product_id" UUID NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "is_public" BOOLEAN NOT NULL DEFAULT false,
    "valid_from" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "valid_to" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "supplier_product_prices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_product_capacities" (
    "id" UUID NOT NULL,
    "supplier_product_id" UUID NOT NULL,
    "quantity" DECIMAL(14,3) NOT NULL,
    "unit_id" UUID NOT NULL,
    "notes" VARCHAR(300),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "supplier_product_capacities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_product_modalities" (
    "supplier_product_id" UUID NOT NULL,
    "modality_id" UUID NOT NULL,

    CONSTRAINT "supplier_product_modalities_pkey" PRIMARY KEY ("supplier_product_id","modality_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "sales_modalities_name_key" ON "sales_modalities"("name");

-- CreateIndex
CREATE UNIQUE INDEX "sales_modalities_slug_key" ON "sales_modalities"("slug");

-- CreateIndex
CREATE INDEX "supplier_products_product_id_availability_status_archived_a_idx" ON "supplier_products"("product_id", "availability_status", "archived_at");

-- CreateIndex
CREATE INDEX "supplier_products_declared_origin_availability_status_archi_idx" ON "supplier_products"("declared_origin", "availability_status", "archived_at");

-- CreateIndex
CREATE INDEX "supplier_products_supplier_id_archived_at_idx" ON "supplier_products"("supplier_id", "archived_at");

-- CreateIndex
CREATE INDEX "supplier_products_updated_at_idx" ON "supplier_products"("updated_at");

-- CreateIndex
CREATE UNIQUE INDEX "supplier_products_supplier_id_product_id_key" ON "supplier_products"("supplier_id", "product_id");

-- CreateIndex
CREATE INDEX "supplier_product_availability_history_supplier_product_id_e_idx" ON "supplier_product_availability_history"("supplier_product_id", "effective_from" DESC);

-- CreateIndex
CREATE INDEX "supplier_product_prices_supplier_product_id_is_public_valid_idx" ON "supplier_product_prices"("supplier_product_id", "is_public", "valid_from" DESC);

-- CreateIndex
CREATE INDEX "supplier_product_capacities_supplier_product_id_idx" ON "supplier_product_capacities"("supplier_product_id");

-- CreateIndex
CREATE INDEX "supplier_product_modalities_modality_id_supplier_product_id_idx" ON "supplier_product_modalities"("modality_id", "supplier_product_id");

-- CreateIndex
CREATE INDEX "supplier_locations_location_id_is_public_idx" ON "supplier_locations"("location_id", "is_public");

-- CreateIndex
CREATE INDEX "supplier_locations_supplier_id_is_public_idx" ON "supplier_locations"("supplier_id", "is_public");

-- AddForeignKey
ALTER TABLE "supplier_products" ADD CONSTRAINT "supplier_products_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_products" ADD CONSTRAINT "supplier_products_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_products" ADD CONSTRAINT "supplier_products_verified_origin_by_id_fkey" FOREIGN KEY ("verified_origin_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_product_availability_history" ADD CONSTRAINT "supplier_product_availability_history_supplier_product_id_fkey" FOREIGN KEY ("supplier_product_id") REFERENCES "supplier_products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_product_availability_history" ADD CONSTRAINT "supplier_product_availability_history_changed_by_user_id_fkey" FOREIGN KEY ("changed_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_product_prices" ADD CONSTRAINT "supplier_product_prices_supplier_product_id_fkey" FOREIGN KEY ("supplier_product_id") REFERENCES "supplier_products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_product_capacities" ADD CONSTRAINT "supplier_product_capacities_supplier_product_id_fkey" FOREIGN KEY ("supplier_product_id") REFERENCES "supplier_products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_product_capacities" ADD CONSTRAINT "supplier_product_capacities_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "units_of_measure"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_product_modalities" ADD CONSTRAINT "supplier_product_modalities_supplier_product_id_fkey" FOREIGN KEY ("supplier_product_id") REFERENCES "supplier_products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_product_modalities" ADD CONSTRAINT "supplier_product_modalities_modality_id_fkey" FOREIGN KEY ("modality_id") REFERENCES "sales_modalities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Optional PostgreSQL pg_trgm indexes for ILIKE search performance when extension privileges allow
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_trgm;
  CREATE INDEX IF NOT EXISTS "products_name_trgm_idx" ON "products" USING GIN ("name" gin_trgm_ops);
  CREATE INDEX IF NOT EXISTS "categories_name_trgm_idx" ON "categories" USING GIN ("name" gin_trgm_ops);
  CREATE INDEX IF NOT EXISTS "suppliers_display_name_trgm_idx" ON "suppliers" USING GIN ("display_name" gin_trgm_ops);
EXCEPTION
  WHEN insufficient_privilege OR undefined_file OR feature_not_supported THEN
    RAISE NOTICE 'pg_trgm extension unavailable; skipping trigram GIN indexes.';
END
$$;
