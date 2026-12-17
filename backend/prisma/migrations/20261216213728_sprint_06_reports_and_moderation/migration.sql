-- CreateEnum
CREATE TYPE "ReportReason" AS ENUM ('FALSE_OR_MISLEADING_INFO', 'IMPERSONATION_OR_FRAUD', 'INACTIVE_OR_UNREACHABLE', 'FOOD_SAFETY_OR_QUALITY', 'PROHIBITED_OR_ILLEGAL_PRODUCT', 'PRICE_OR_ORIGIN_MISREPRESENTATION', 'ABUSE_OR_HARASSMENT', 'OTHER');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('SUBMITTED', 'TRIAGED', 'UNDER_INVESTIGATION', 'AWAITING_RESPONSE', 'RESOLVED', 'DISMISSED', 'DUPLICATE', 'ABUSIVE', 'CLOSED');

-- CreateEnum
CREATE TYPE "ReportSeverity" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "InvestigationStatus" AS ENUM ('OPEN', 'PAUSED', 'CONCLUDED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ReportResponseAuthorType" AS ENUM ('REPORTER', 'SUPPLIER', 'MODERATOR');

-- CreateEnum
CREATE TYPE "ReportResponseType" AS ENUM ('CLARIFICATION_REQUEST', 'SUPPLIER_RESPONSE', 'REPORTER_FOLLOW_UP', 'MODERATOR_NOTE');

-- CreateEnum
CREATE TYPE "ModerationActionType" AS ENUM ('TRIAGE', 'START_INVESTIGATION', 'PAUSE_INVESTIGATION', 'RESUME_INVESTIGATION', 'REQUEST_RESPONSE', 'NO_ACTION', 'WARNING', 'REQUEST_CORRECTION', 'SUSPEND_SUPPLIER', 'REACTIVATE_SUPPLIER', 'DISMISS', 'MARK_DUPLICATE', 'MARK_ABUSIVE', 'CLOSE');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('REPORT_RECEIVED', 'RESPONSE_REQUESTED', 'REPORT_DECIDED', 'SUPPLIER_SUSPENDED', 'SUPPLIER_REACTIVATED');

-- CreateTable
CREATE TABLE "reports" (
    "id" UUID NOT NULL,
    "reporter_id" UUID NOT NULL,
    "supplier_id" UUID NOT NULL,
    "reason" "ReportReason" NOT NULL,
    "description" VARCHAR(2000) NOT NULL,
    "severity" "ReportSeverity" NOT NULL DEFAULT 'MEDIUM',
    "status" "ReportStatus" NOT NULL DEFAULT 'SUBMITTED',
    "assigned_to_id" UUID,
    "dedupe_key" VARCHAR(64) NOT NULL,
    "cooldown_until" TIMESTAMP(3) NOT NULL,
    "duplicate_of_id" UUID,
    "moderator_summary" VARCHAR(1000),
    "resolution_summary" VARCHAR(1000),
    "supplier_notified_at" TIMESTAMP(3),
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "triaged_at" TIMESTAMP(3),
    "resolved_at" TIMESTAMP(3),
    "closed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "report_evidence" (
    "id" UUID NOT NULL,
    "report_id" UUID NOT NULL,
    "stored_file_id" UUID NOT NULL,
    "submitted_by_id" UUID NOT NULL,
    "description" VARCHAR(500),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "report_evidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "investigations" (
    "id" UUID NOT NULL,
    "report_id" UUID NOT NULL,
    "assigned_to_id" UUID,
    "status" "InvestigationStatus" NOT NULL DEFAULT 'OPEN',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "summary" VARCHAR(1500),
    "outcome" VARCHAR(500),
    "opened_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paused_at" TIMESTAMP(3),
    "concluded_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "investigations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "report_responses" (
    "id" UUID NOT NULL,
    "report_id" UUID NOT NULL,
    "investigation_id" UUID,
    "author_user_id" UUID NOT NULL,
    "author_type" "ReportResponseAuthorType" NOT NULL,
    "response_type" "ReportResponseType" NOT NULL,
    "body" VARCHAR(2000) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "report_responses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "moderation_actions" (
    "id" UUID NOT NULL,
    "report_id" UUID,
    "investigation_id" UUID,
    "supplier_id" UUID NOT NULL,
    "acted_by_id" UUID NOT NULL,
    "action_type" "ModerationActionType" NOT NULL,
    "from_report_status" "ReportStatus",
    "to_report_status" "ReportStatus",
    "from_supplier_status" "SupplierStatus",
    "to_supplier_status" "SupplierStatus",
    "reason" VARCHAR(1000) NOT NULL,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "moderation_actions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "recipient_user_id" UUID NOT NULL,
    "type" "NotificationType" NOT NULL,
    "report_id" UUID,
    "supplier_id" UUID,
    "title" VARCHAR(160) NOT NULL,
    "body" VARCHAR(1000) NOT NULL,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "read_at" TIMESTAMP(3),

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "reports_reporter_id_created_at_idx" ON "reports"("reporter_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "reports_supplier_id_status_created_at_idx" ON "reports"("supplier_id", "status", "created_at" DESC);

-- CreateIndex
CREATE INDEX "reports_status_severity_created_at_idx" ON "reports"("status", "severity", "created_at");

-- CreateIndex
CREATE INDEX "reports_assigned_to_id_status_idx" ON "reports"("assigned_to_id", "status");

-- CreateIndex
CREATE INDEX "reports_dedupe_key_status_idx" ON "reports"("dedupe_key", "status");

-- CreateIndex
CREATE INDEX "reports_reporter_id_supplier_id_reason_cooldown_until_idx" ON "reports"("reporter_id", "supplier_id", "reason", "cooldown_until" DESC);

-- CreateIndex
CREATE INDEX "report_evidence_report_id_created_at_idx" ON "report_evidence"("report_id", "created_at");

-- CreateIndex
CREATE INDEX "report_evidence_stored_file_id_idx" ON "report_evidence"("stored_file_id");

-- CreateIndex
CREATE INDEX "investigations_report_id_is_active_created_at_idx" ON "investigations"("report_id", "is_active", "created_at");

-- CreateIndex
CREATE INDEX "report_responses_report_id_created_at_idx" ON "report_responses"("report_id", "created_at");

-- CreateIndex
CREATE INDEX "moderation_actions_report_id_created_at_idx" ON "moderation_actions"("report_id", "created_at");

-- CreateIndex
CREATE INDEX "moderation_actions_supplier_id_created_at_idx" ON "moderation_actions"("supplier_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "notifications_recipient_user_id_is_read_created_at_idx" ON "notifications"("recipient_user_id", "is_read", "created_at" DESC);

-- CreateIndex
CREATE INDEX "notifications_recipient_user_id_created_at_idx" ON "notifications"("recipient_user_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_reporter_id_fkey" FOREIGN KEY ("reporter_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_assigned_to_id_fkey" FOREIGN KEY ("assigned_to_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_duplicate_of_id_fkey" FOREIGN KEY ("duplicate_of_id") REFERENCES "reports"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_evidence" ADD CONSTRAINT "report_evidence_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "reports"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_evidence" ADD CONSTRAINT "report_evidence_stored_file_id_fkey" FOREIGN KEY ("stored_file_id") REFERENCES "stored_files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_evidence" ADD CONSTRAINT "report_evidence_submitted_by_id_fkey" FOREIGN KEY ("submitted_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "investigations" ADD CONSTRAINT "investigations_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "reports"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "investigations" ADD CONSTRAINT "investigations_assigned_to_id_fkey" FOREIGN KEY ("assigned_to_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_responses" ADD CONSTRAINT "report_responses_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "reports"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_responses" ADD CONSTRAINT "report_responses_investigation_id_fkey" FOREIGN KEY ("investigation_id") REFERENCES "investigations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_responses" ADD CONSTRAINT "report_responses_author_user_id_fkey" FOREIGN KEY ("author_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "moderation_actions" ADD CONSTRAINT "moderation_actions_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "reports"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "moderation_actions" ADD CONSTRAINT "moderation_actions_investigation_id_fkey" FOREIGN KEY ("investigation_id") REFERENCES "investigations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "moderation_actions" ADD CONSTRAINT "moderation_actions_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "moderation_actions" ADD CONSTRAINT "moderation_actions_acted_by_id_fkey" FOREIGN KEY ("acted_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipient_user_id_fkey" FOREIGN KEY ("recipient_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "reports"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Enforce at most one active investigation per report
CREATE UNIQUE INDEX "investigations_one_active_per_report_idx" ON "investigations"("report_id") WHERE "is_active" = true;

-- Enforce append-only protection against UPDATE on report evidence, responses, and moderation actions
CREATE OR REPLACE FUNCTION "prevent_moderation_history_update"()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Registo histórico de moderação e denúncia não pode ser alterado após criação.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "report_evidence_no_update" ON "report_evidence";
CREATE TRIGGER "report_evidence_no_update"
  BEFORE UPDATE ON "report_evidence"
  FOR EACH ROW EXECUTE FUNCTION "prevent_moderation_history_update"();

DROP TRIGGER IF EXISTS "report_responses_no_update" ON "report_responses";
CREATE TRIGGER "report_responses_no_update"
  BEFORE UPDATE ON "report_responses"
  FOR EACH ROW EXECUTE FUNCTION "prevent_moderation_history_update"();

DROP TRIGGER IF EXISTS "moderation_actions_no_update" ON "moderation_actions";
CREATE TRIGGER "moderation_actions_no_update"
  BEFORE UPDATE ON "moderation_actions"
  FOR EACH ROW EXECUTE FUNCTION "prevent_moderation_history_update"();

-- Ensure optional pg_trgm GIN indexes remain intact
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
