# Execução da Sprint S4 — Ofertas e pesquisa pública

Estado: DONE — validado pelo proprietário em 2026-12-16  
Origem: `docs/sprints/sprint-plan.md`, RF01–RF05, RF09, RF15, RF17 e proposta aprovada em 2026-12-16.

## Implementado nesta etapa

- Migrações Prisma `20261216143046_sprint_04_offers_and_search` e `20261216152000_sprint_04_availability_one_open` aplicadas ao PostgreSQL local (`OfferOrigin`, `AvailabilityStatus`, `SupplierLocation.isPublic`, `SalesModality`, `SupplierProduct`, `SupplierProductAvailabilityHistory` com índice único parcial `WHERE effective_to IS NULL`, `SupplierProductPrice`, `SupplierProductCapacity`, `SupplierProductModality`, índices B-tree obrigatórios e 3 índices GIN `pg_trgm` condicionais a privilégio de extensão, confirmados activos no PostgreSQL local).
- CRUDs de `UnitOfMeasure` (`/api/catalog/units`), `SalesModality` (`/api/catalog/sales-modalities`), `SupplierLocation` com `isPublic` (`/api/suppliers/:supplierId/locations`) e `SupplierSupplyArea` (`/api/suppliers/:supplierId/supply-areas`), além do filtro `isPublic: true` em `SupplierService.publicProfile`.
- Módulo `offers/` (`/api/suppliers/:supplierId/offers`, `/api/public/offers/:offerId`, `/api/offers/:offerId/origin-verification`) com isolamento de fornecedor, bloqueio `FOR UPDATE` + histórico transaccional de disponibilidade sob concorrência, distinção entre origem declarada e verificada, preço opcional com `isPublic`, capacidade, modalidades e allowlist pública estrita (sem `notes`, `reason` ou `changedByUserId`).
- Módulo `search/` (`GET /api/public/search`) sem exigência de conta, filtros combináveis (`q`, `supplierId`, `productId`, `categoryId`, `locationId`, `supplyAreaLocationId`, `origin`, `availability`), paginação (`page`, `pageSize` ≤ 50), prioridade nacional transparente (`national-priority-v1`) sem ocultar ofertas importadas e ordenação alternativa `updatedAt` (`updated-at-desc-v1`).
- Documentação de contratos API (`docs/integrations/api-contracts.md`), modelo de dados (`docs/architecture/data-model.md`) e tarefa `S4-T001–S4-T007`.

## Limites preservados

Verificação documental e object storage privado permanecem na S5. Denúncias e moderação permanecem na S6. Interface web final permanece na S7. Não foram adicionados seeds de negócio sem dataset aprovado.

## Evidências

| Validação | Resultado |
|---|---|
| RED inicial (`S4-T002`, `S4-T003/004`, `S4-T005`) | PASS — falhas esperadas confirmadas antes da implementação |
| Testes unitários S4 (`catalog`, `suppliers`, `offers`, `search`) | PASS — 4 suites, 21 testes |
| Testes HTTP S4 (`offers.integration.spec.ts`, `search.integration.spec.ts`) | PASS — ciclo completo, allowlist estrita sem `notes`/`reason`, histórico concorrente (`Promise.all`), filtros, paginação e prioridade nacional contra PostgreSQL local |
| Medição de pesquisa (60 ofertas) | PASS — `43.23 ms` (`SEARCH_BENCHMARK_60_OFFERS_MS=43.23`) |
| Regressão backend (`npm --prefix backend test`) | PASS — 17 suites, 57 testes (`src/common/http-origins.spec.ts` ignorada pelo walker Jest por atributo `ReparsePoint` do OneDrive) |
| `npm --prefix backend run prisma:validate` | PASS |
| `npm --prefix backend run lint` | PASS |
| `npm --prefix backend run build` | PASS |
| `npm --prefix frontend run build` | PASS |
| Migrações Prisma S4 (`20261216143046` + `20261216152000`) | PASS — aplicadas localmente; índice único parcial e `pg_trgm` + 3 GIN confirmados no PostgreSQL local (`pg_trgm` condicional a privilégios noutros ambientes) |
| Docker Compose (`DOCKER_BUILDKIT=0`, build + healthchecks + `/api/health` + `down`) | PASS — `comercio-database-1` e `comercio-backend-1` `healthy`, `200 {"status":"ok","service":"directorio-server"}` |
| Revisão independente Codex | PASS — `F1`/`F2`/`F3` inicialmente reportados foram corrigidos e revalidados (`PASS` em modo read-only, modelo `gpt-5.6-luna`) |

## Estado

A Sprint S4 (`S4-T001`–`S4-T007`) foi validada pelo proprietário em 2026-12-16 e fica `DONE`. Próxima etapa: proposta formal da Sprint S5 (Verificação documental).
