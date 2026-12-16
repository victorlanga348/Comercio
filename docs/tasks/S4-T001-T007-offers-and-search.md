# S4-T001–S4-T007 — Ofertas e pesquisa pública

Estado: DONE — validado pelo proprietário em 2026-12-16  
Origem: Sprint S4 (`docs/sprints/sprint-plan.md`), RF01–RF05, RF09, RF15, RF17 e proposta conjunta Antigravity + Codex aprovada em 2026-12-16.

## Objectivo

Implementar a modelação e API de ofertas de produtos por fornecedor (com origem declarada vs verificada, disponibilidade actual e histórico, capacidade, modalidades de venda e preço opcional), os CRUDs de suporte (`UnitOfMeasure`, `SalesModality`, `SupplierLocation` com `isPublic`, `SupplierSupplyArea`) e a pesquisa pública sem conta com filtros combináveis, paginação, allowlist estrita e prioridade nacional transparente.

## Decomposição executada

- `S4-T001`: Modelo Prisma (`OfferOrigin`, `AvailabilityStatus`, `SupplierLocation.isPublic`, `SalesModality`, `SupplierProduct`, `SupplierProductAvailabilityHistory`, `SupplierProductPrice`, `SupplierProductCapacity`, `SupplierProductModality`), migrações `20261216143046_sprint_04_offers_and_search` e `20261216152000_sprint_04_availability_one_open` (índice único parcial `WHERE effective_to IS NULL`), índices B-tree obrigatórios e `pg_trgm` + 3 índices GIN condicionais a privilégios (confirmados activos no PostgreSQL local).
- `S4-T002`: CRUDs de `UnitOfMeasure`, `SalesModality`, `SupplierLocation` (`isPublic`) e `SupplierSupplyArea`, e filtro `isPublic: true` em `SupplierService.publicProfile`.
- `S4-T003` e `S4-T004`: Módulo `offers/` (`OffersController`, `PublicOffersController`, `AdminOfferOriginController`, `OffersService`, `public-offer.serializer.ts`) com isolamento por fornecedor, bloqueio `FOR UPDATE` e histórico transaccional de disponibilidade sob concorrência, reposição de `verifiedOrigin` ao alterar `declaredOrigin`, verificação administrativa de origem e allowlist pública estrita (sem `notes`, `reason` ou `changedByUserId`).
- `S4-T005`: Módulo `search/` (`SearchController`, `SearchService`, `SearchOffersQueryDto`) com `GET /api/public/search`, expansão hierárquica de categorias e localidades públicas, ordenação `national-priority-v1` (sem ocultar ofertas importadas compatíveis) e `updated-at-desc-v1`.
- `S4-T006`: Testes unitários, integração HTTP contra PostgreSQL local (`offers.integration.spec.ts`, `search.integration.spec.ts`), medição de latência com 60 ofertas (`43.23 ms`) e validação Docker Compose.
- `S4-T007`: Documentação de contratos API, modelo de dados, rastreabilidade, backlog e relatório de execução.

## Decisões aplicadas (aprovadas pelo proprietário)

- Prefixo de rotas `/api/...` consistente com S1–S3.
- Cardinalidade `UNIQUE(supplierId, productId)` com arquivamento suave (`archivedAt`).
- `verifiedOrigin` nullable, atribuível apenas por `ADMIN` e limpa quando `declaredOrigin` é alterada.
- Preço opcional com `currency` ISO-4217 obrigatório e `isPublic` explícito (`false` por defeito).
- `SupplierLocation.isPublic` (`false` por defeito) obrigatório para exposição em perfil público e filtro `locationId`.
- Paginação por `page` e `pageSize` (máximo 50).

## Fora de escopo

- Fluxo documental de verificação e object storage privado (S5).
- Denúncias e moderação (S6).
- Frontend web e interfaces finais (S7).
- Motor externo de pesquisa e seed de negócio sem dataset aprovado.

## TDD e evidências

- `RED`: falhas confirmadas antes da implementação em `catalog.service.spec.ts` + `supplier.service.spec.ts` (`S4-T002`), `offers.service.spec.ts` (`S4-T003`/`S4-T004`) e `search.service.spec.ts` (`S4-T005`).
- `GREEN`: implementações mínimas nos módulos `catalog/`, `suppliers/`, `offers/` e `search/`.
- `REFACTOR`: serializador público partilhado (`public-offer.serializer.ts`), escape de wildcards `LIKE` em `SearchService`, `rankingPolicy` explícita por modo de ordenação e bloqueio de mutações de ofertas em fornecedores suspensos.
- Regressão: `prisma:validate` PASS; `lint` PASS; `build` (backend e frontend) PASS; `npm test` PASS (17 suites, 57 testes contra PostgreSQL local; `src/common/http-origins.spec.ts` não descoberta pelo Jest devido a atributo `ReparsePoint` do OneDrive no ambiente Windows); latência de pesquisa em 60 ofertas: `43.23 ms`; Docker Compose (`DOCKER_BUILDKIT=0` devido a `ReparsePoint` do OneDrive): PASS (`database` e `backend` `healthy`, `GET /api/health` → `200`).
- Revisão final Codex: PASS após remediação de `F1` (allowlist sem `notes`/`reason`), `F2` (`FOR UPDATE` + índice único parcial) e `F3` (descrição exacta de `pg_trgm`) — modelo `gpt-5.6-luna`.
