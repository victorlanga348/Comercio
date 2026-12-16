# Execução da Sprint S5 — Verificação

Estado: DONE — validado pelo proprietário em 2026-12-16  
Origem: `docs/sprints/sprint-plan.md`, RF08, RF12, RF15 e proposta aprovada em 2026-12-16.

## Implementado nesta etapa

- Migrações Prisma `20261216204415_sprint_05_verification` e `20261216211000_sprint_05_restore_trgm_and_immutability` aplicadas ao PostgreSQL local (`StoredFile`, `VerificationCase` com índice único parcial `WHERE is_active = true`, `VerificationDocument`, `VerificationCheck` e `VerificationDecision` com trigger `BEFORE UPDATE`, e restauração condicional dos 3 índices GIN `pg_trgm`).
- Módulo `storage/` (`PrivateFileStoragePort` + `LocalPrivateFileStorageAdapter` com chaves UUID, SHA-256 verificado na descarga, limite `5 MB`, validação MIME + magic bytes e guarda contra symlinks/sobrescrita).
- Módulo `verification/` (`/api/suppliers/:supplierId/verification`, `/api/suppliers/:supplierId/verification/documents`, `/api/verification/cases*`, `/api/verification/documents/:documentId/download`) com autorização estrita (`OWNER`/`MANAGER` vs `ADMIN`/`MODERATOR`), bloqueio `FOR UPDATE` em submissões/checks (`UNDER_REVIEW` obrigatório)/decisões, histórico append-only e auditoria transaccional.
- Reabertura automática para `PENDING_UPDATE` em `SupplierService.reviewChange` ao aprovar alterações críticas em `displayName`/`legalName` (sem reabrir casos `SUSPENDED`/`REJECTED`).
- Projecção pública com `verification: { status, verifiedAt, disclaimer }` em `GET /api/suppliers/:id`, `GET /api/public/offers/:id` e `GET /api/public/search`, sem expor documentos, motivos internos, checks ou `storageKey`.

## Limites preservados

Denúncias e moderação permanecem na S6. Interface web final permanece na S7. Escolha, credenciais e retenção de object storage de produção ficam registadas como pendência externa em `docs/external-actions/REQUIRED_ACTIONS.md`.

## Evidências

| Validação | Resultado |
|---|---|
| RED inicial (`storage/`, `verification-state-machine`, `verification.service`) | PASS — falhas esperadas confirmadas antes da implementação |
| Testes unitários S5 (`storage`, `verification-state-machine`, `verification.service`) | PASS — 3 suites, 8 testes (mais asserções adicionadas em `supplier.service.spec.ts` e `offers.service.spec.ts`) |
| Teste HTTP S5 contra PostgreSQL local (`verification.integration.spec.ts`) | PASS — upload privado, download autorizado, isolamento de notas, aprovação por `MODERATOR`, disclaimer nos 3 endpoints públicos, reabertura crítica e decisões concorrentes |
| Regressão backend completa (`npm --prefix backend test`) | PASS — 22 suites, 71 testes contra PostgreSQL local |
| `npm --prefix backend run prisma:validate` | PASS |
| `npm --prefix backend run lint` | PASS |
| `npm --prefix backend run build` | PASS |
| `npm --prefix frontend run build` | PASS |
| Migrações Prisma S5 (`20261216204415` + `20261216211000`) | PASS — aplicadas localmente; 7 migrações actualizadas e 3 índices `pg_trgm` restaurados |
| Docker Compose (`S5`) | NOT_RUN — alteração limitada a backend/storage local; validação Docker executada na S4 |
| Revisão independente Codex | PASS — 5 achados iniciais remediados e revalidados (`PASS` em modo read-only, modelo `gpt-5.6-luna`) |

## Estado

Sprint S5 validada pelo proprietário em 2026-12-16; pronta para transição para a Sprint S6 mediante aprovação da proposta correspondente.
