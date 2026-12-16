-- Restore optional PostgreSQL pg_trgm GIN indexes dropped during S5 Prisma migration generation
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

-- Enforce append-only protection against UPDATE on historical verification checks and decisions
CREATE OR REPLACE FUNCTION "prevent_verification_history_update"()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Histórico de verificação não pode ser alterado após registo.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "verification_checks_no_update" ON "verification_checks";
CREATE TRIGGER "verification_checks_no_update"
  BEFORE UPDATE ON "verification_checks"
  FOR EACH ROW EXECUTE FUNCTION "prevent_verification_history_update"();

DROP TRIGGER IF EXISTS "verification_decisions_no_update" ON "verification_decisions";
CREATE TRIGGER "verification_decisions_no_update"
  BEFORE UPDATE ON "verification_decisions"
  FOR EACH ROW EXECUTE FUNCTION "prevent_verification_history_update"();
