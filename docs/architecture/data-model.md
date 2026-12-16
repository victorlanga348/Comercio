# Modelo de dados lógico e físico

Estado: IN_PROGRESS (S1–S4 implementadas em `backend/prisma/schema.prisma`; S5–S6 pendentes).  
Origem: Etapa 14, tabela de domínios e migrações `sprint_01_identity` a `sprint_04_offers_and_search`.

## Implementado em Prisma / PostgreSQL (S1–S4)

- **Identidade e autorização (S1):** `users`, `user_sessions`, `roles`, `permissions`, `user_roles`, `role_permissions`, `audit_logs`.
- **Catálogo e geografia (S2):** `categories`, `units_of_measure`, `products`, `product_requests`, `administrative_locations`.
- **Fornecedores (S3 + S4):** `suppliers`, `supplier_memberships`, `supplier_locations` (com `is_public`, padrão `false`), `supplier_supply_areas`, `supplier_types`, `supplier_type_assignments`, `supplier_contacts` (com `is_public`), `supplier_change_requests`.
- **Ofertas e pesquisa (S4 — migrações `20261216143046_sprint_04_offers_and_search` e `20261216152000_sprint_04_availability_one_open`):**
  - enums `OfferOrigin` (`NATIONAL`, `IMPORTED`, `MIXED`, `UNKNOWN`) e `AvailabilityStatus` (`AVAILABLE`, `UNAVAILABLE`, `UNKNOWN`);
  - `sales_modalities`, `supplier_products` (`UNIQUE(supplier_id, product_id)`, `declared_origin`, `verified_origin`, `availability_status`, `archived_at`), `supplier_product_availability_history` (com índice único parcial `supplier_product_availability_one_open_idx` garantindo no máximo 1 entrada aberta `WHERE effective_to IS NULL`), `supplier_product_prices`, `supplier_product_capacities`, `supplier_product_modalities`;
  - índices compostos B-tree obrigatórios e 3 índices GIN `pg_trgm` opcionais (`products_name_trgm_idx`, `categories_name_trgm_idx`, `suppliers_display_name_trgm_idx`), criados condicionalmente quando o papel PostgreSQL tem privilégio `CREATE EXTENSION` (confirmados activos no PostgreSQL local).

## Domínios pendentes (S5–S6)

- Verificação e ficheiros: `verification_*`, `stored_files` (S5).
- Denúncias, moderação e notificações: `reports`, `report_evidence`, `investigations`, `report_responses`, `moderation_actions`, `notifications` (S6–S7).

UUID é o identificador técnico padrão e 3FN é aplicada ao modelo transaccional.
