-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('REGISTERED', 'DOCUMENTS_SUBMITTED', 'UNDER_REVIEW', 'VERIFIED', 'PENDING_UPDATE', 'SUSPENDED', 'REJECTED');

-- CreateEnum
CREATE TYPE "VerificationDocumentType" AS ENUM ('IDENTITY', 'TAX_OR_LICENSE', 'ADDRESS_PROOF', 'ASSOCIATION_STATUTE', 'OTHER');

-- CreateEnum
CREATE TYPE "VerificationCheckResult" AS ENUM ('PENDING', 'PASS', 'FAIL', 'NOT_APPLICABLE');

-- CreateEnum
CREATE TYPE "VerificationDecisionType" AS ENUM ('SUBMIT', 'START_REVIEW', 'APPROVE', 'REJECT', 'REQUEST_UPDATE', 'SUSPEND', 'REOPEN');

-- DropIndex
DROP INDEX "categories_name_trgm_idx";

-- DropIndex
DROP INDEX "products_name_trgm_idx";

-- DropIndex
DROP INDEX "suppliers_display_name_trgm_idx";

-- CreateTable
CREATE TABLE "stored_files" (
    "id" UUID NOT NULL,
    "storage_key" VARCHAR(120) NOT NULL,
    "original_name" VARCHAR(255) NOT NULL,
    "mime_type" VARCHAR(120) NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "checksum_sha256" VARCHAR(64) NOT NULL,
    "created_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "stored_files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification_cases" (
    "id" UUID NOT NULL,
    "supplier_id" UUID NOT NULL,
    "status" "VerificationStatus" NOT NULL DEFAULT 'REGISTERED',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "assigned_to_id" UUID,
    "opened_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "submitted_at" TIMESTAMP(3),
    "review_started_at" TIMESTAMP(3),
    "resolved_at" TIMESTAMP(3),
    "reopened_at" TIMESTAMP(3),
    "reopen_reason" VARCHAR(500),
    "current_reason" VARCHAR(500),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "verification_cases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification_documents" (
    "id" UUID NOT NULL,
    "verification_case_id" UUID NOT NULL,
    "stored_file_id" UUID NOT NULL,
    "document_type" "VerificationDocumentType" NOT NULL,
    "submitted_by_id" UUID,
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "valid_until" TIMESTAMP(3),

    CONSTRAINT "verification_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification_checks" (
    "id" UUID NOT NULL,
    "verification_case_id" UUID NOT NULL,
    "verification_document_id" UUID,
    "code" VARCHAR(80) NOT NULL,
    "result" "VerificationCheckResult" NOT NULL,
    "notes" VARCHAR(500),
    "checked_by_id" UUID,
    "checked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "verification_checks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification_decisions" (
    "id" UUID NOT NULL,
    "verification_case_id" UUID NOT NULL,
    "decision_type" "VerificationDecisionType" NOT NULL,
    "from_status" "VerificationStatus" NOT NULL,
    "to_status" "VerificationStatus" NOT NULL,
    "reason" VARCHAR(500),
    "decided_by_id" UUID,
    "decided_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "verification_decisions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "stored_files_storage_key_key" ON "stored_files"("storage_key");

-- CreateIndex
CREATE INDEX "stored_files_created_at_idx" ON "stored_files"("created_at");

-- CreateIndex
CREATE INDEX "verification_cases_supplier_id_status_created_at_idx" ON "verification_cases"("supplier_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "verification_cases_status_updated_at_idx" ON "verification_cases"("status", "updated_at");

-- CreateIndex
CREATE INDEX "verification_documents_verification_case_id_submitted_at_idx" ON "verification_documents"("verification_case_id", "submitted_at");

-- CreateIndex
CREATE INDEX "verification_checks_verification_case_id_checked_at_idx" ON "verification_checks"("verification_case_id", "checked_at");

-- CreateIndex
CREATE INDEX "verification_decisions_verification_case_id_decided_at_idx" ON "verification_decisions"("verification_case_id", "decided_at");

-- AddForeignKey
ALTER TABLE "stored_files" ADD CONSTRAINT "stored_files_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_cases" ADD CONSTRAINT "verification_cases_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_cases" ADD CONSTRAINT "verification_cases_assigned_to_id_fkey" FOREIGN KEY ("assigned_to_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_documents" ADD CONSTRAINT "verification_documents_verification_case_id_fkey" FOREIGN KEY ("verification_case_id") REFERENCES "verification_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_documents" ADD CONSTRAINT "verification_documents_stored_file_id_fkey" FOREIGN KEY ("stored_file_id") REFERENCES "stored_files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_documents" ADD CONSTRAINT "verification_documents_submitted_by_id_fkey" FOREIGN KEY ("submitted_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_checks" ADD CONSTRAINT "verification_checks_verification_case_id_fkey" FOREIGN KEY ("verification_case_id") REFERENCES "verification_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_checks" ADD CONSTRAINT "verification_checks_verification_document_id_fkey" FOREIGN KEY ("verification_document_id") REFERENCES "verification_documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_checks" ADD CONSTRAINT "verification_checks_checked_by_id_fkey" FOREIGN KEY ("checked_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_decisions" ADD CONSTRAINT "verification_decisions_verification_case_id_fkey" FOREIGN KEY ("verification_case_id") REFERENCES "verification_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_decisions" ADD CONSTRAINT "verification_decisions_decided_by_id_fkey" FOREIGN KEY ("decided_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Enforce at most one active verification case per supplier
CREATE UNIQUE INDEX IF NOT EXISTS "verification_cases_one_active_per_supplier_idx"
  ON "verification_cases"("supplier_id")
  WHERE "is_active" = true;
