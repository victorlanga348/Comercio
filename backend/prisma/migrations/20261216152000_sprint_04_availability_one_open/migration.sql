-- Enforce at most one open availability history entry per offer under concurrent updates
CREATE UNIQUE INDEX IF NOT EXISTS "supplier_product_availability_one_open_idx"
  ON "supplier_product_availability_history"("supplier_product_id")
  WHERE "effective_to" IS NULL;
