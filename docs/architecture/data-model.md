# Modelo de dados lógico e físico

Estado: IN_PROGRESS (S1–S5 implementadas em `backend/prisma/schema.prisma`; S6 pendente).  
Origem: Etapa 14, tabela de domínios e migrações `sprint_01_identity` a `sprint_05_verification`.

## Implementado em Prisma / PostgreSQL (S1–S5)

- **Identidade e autorização (S1):** `users`, `user_sessions`, `roles`, `permissions`, `user_roles`, `role_permissions`, `audit_logs`.
- **Catálogo e geografia (S2):** `categories`, `units_of_measure`, `products`, `product_requests`, `administrative_locations`.
- **Fornecedores (S3 + S4):** `suppliers`, `supplier_memberships`, `supplier_locations` (com `is_public`, padrão `false`), `supplier_supply_areas`, `supplier_types`, `supplier_type_assignments`, `supplier_contacts` (com `is_public`), `supplier_change_requests`.
- **Ofertas e pesquisa (S4 — migrações `20261216143046_sprint_04_offers_and_search` e `20261216152000_sprint_04_availability_one_open`):**
  - enums `OfferOrigin` (`NATIONAL`, `IMPORTED`, `MIXED`, `UNKNOWN`) e `AvailabilityStatus` (`AVAILABLE`, `UNAVAILABLE`, `UNKNOWN`);
  - `sales_modalities`, `supplier_products` (`UNIQUE(supplier_id, product_id)`, `declared_origin`, `verified_origin`, `availability_status`, `archived_at`), `supplier_product_availability_history` (com índice único parcial `supplier_product_availability_one_open_idx` garantindo no máximo 1 entrada aberta `WHERE effective_to IS NULL`), `supplier_product_prices`, `supplier_product_capacities`, `supplier_product_modalities`;
  - índices compostos B-tree obrigatórios e 3 índices GIN `pg_trgm` opcionais (`products_name_trgm_idx`, `categories_name_trgm_idx`, `suppliers_display_name_trgm_idx`), criados condicionalmente quando o papel PostgreSQL tem privilégio `CREATE EXTENSION` (confirmados activos no PostgreSQL local).
- **Verificação e ficheiros privados (S5 — migrações `20261216204415_sprint_05_verification` e `20261216211000_sprint_05_restore_trgm_and_immutability`):**
  - enums `VerificationStatus`, `VerificationDocumentType`, `VerificationCheckResult`, `VerificationDecisionType`;
  - `stored_files` (`storage_key` UUID único, `checksum_sha256`, `mime_type`, `size_bytes`);
  - `verification_cases` (com índice único parcial `verification_cases_one_active_per_supplier_idx` garantindo no máximo 1 caso activo `WHERE is_active = true`), `verification_documents`, `verification_checks` e `verification_decisions` (protegidas contra `UPDATE` por trigger PostgreSQL `BEFORE UPDATE`, preservando `ON DELETE CASCADE`, e restaurando os 3 índices GIN `pg_trgm` condicionais).

## Domínios pendentes (S6–S7)

- Denúncias, moderação e notificações: `reports`, `report_evidence`, `investigations`, `report_responses`, `moderation_actions`, `notifications` (S6–S7).

UUID é o identificador técnico padrão e 3FN é aplicada ao modelo transaccional.
