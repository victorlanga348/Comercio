-- CreateEnum
CREATE TYPE "SupplierChangeRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "supplier_types" (
    "id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" VARCHAR(300),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "supplier_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_type_assignments" (
    "supplier_id" UUID NOT NULL,
    "supplier_type_id" UUID NOT NULL,

    CONSTRAINT "supplier_type_assignments_pkey" PRIMARY KEY ("supplier_id","supplier_type_id")
);

-- CreateTable
CREATE TABLE "supplier_contacts" (
    "id" UUID NOT NULL,
    "supplier_id" UUID NOT NULL,
    "label" VARCHAR(80) NOT NULL,
    "value" VARCHAR(200) NOT NULL,
    "is_public" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "supplier_contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_change_requests" (
    "id" UUID NOT NULL,
    "supplier_id" UUID NOT NULL,
    "requested_by_id" UUID NOT NULL,
    "reviewed_by_id" UUID,
    "status" "SupplierChangeRequestStatus" NOT NULL DEFAULT 'PENDING',
    "before_data" JSONB NOT NULL,
    "after_data" JSONB NOT NULL,
    "review_notes" VARCHAR(500),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_at" TIMESTAMP(3),

    CONSTRAINT "supplier_change_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "supplier_types_name_key" ON "supplier_types"("name");

-- CreateIndex
CREATE INDEX "supplier_contacts_supplier_id_is_public_idx" ON "supplier_contacts"("supplier_id", "is_public");

-- CreateIndex
CREATE INDEX "supplier_change_requests_supplier_id_status_created_at_idx" ON "supplier_change_requests"("supplier_id", "status", "created_at");

-- AddForeignKey
ALTER TABLE "supplier_type_assignments" ADD CONSTRAINT "supplier_type_assignments_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_type_assignments" ADD CONSTRAINT "supplier_type_assignments_supplier_type_id_fkey" FOREIGN KEY ("supplier_type_id") REFERENCES "supplier_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_contacts" ADD CONSTRAINT "supplier_contacts_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_change_requests" ADD CONSTRAINT "supplier_change_requests_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_change_requests" ADD CONSTRAINT "supplier_change_requests_requested_by_id_fkey" FOREIGN KEY ("requested_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_change_requests" ADD CONSTRAINT "supplier_change_requests_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
