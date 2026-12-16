# S5-T001–S5-T008 — Verificação documental e revalidação

Estado: DONE — validado pelo proprietário em 2026-12-16  
Origem: Sprint S5 (`docs/sprints/sprint-plan.md`), RF08, RF12, RF15 e proposta conjunta Antigravity + Codex aprovada em 2026-12-16.

## Objectivo

Implementar o fluxo completo de verificação proporcional e auditável: armazenamento privado de documentos (`PrivateFileStoragePort` + adaptador local para dev/testes com verificação SHA-256 na descarga e guarda contra symlinks), casos de verificação com máquina de estados de 7 estados, checks individuais (restritos a `UNDER_REVIEW`) e decisões protegidas contra `UPDATE` por trigger PostgreSQL, reabertura automática perante alterações críticas de identidade (`SupplierChangeRequest`) e projecção pública sanitizada com aviso de que a verificação não constitui garantia absoluta.

## Decomposição executada

- `S5-T001`: Formalização da máquina de 7 estados e matriz de permissões (`docs/product/verification-model.md`, `docs/administration/verification-workflow.md`, `hasVerifierRole` em `authorization.ts`).
- `S5-T002`: Modelo Prisma (`VerificationStatus`, `VerificationDocumentType`, `VerificationCheckResult`, `VerificationDecisionType`, `StoredFile`, `VerificationCase`, `VerificationDocument`, `VerificationCheck`, `VerificationDecision`) e migrações `20261216204415_sprint_05_verification` + `20261216211000_sprint_05_restore_trgm_and_immutability` (índice único parcial `WHERE is_active = true`, triggers `BEFORE UPDATE` em `verification_checks`/`verification_decisions` e restauração condicional dos 3 índices GIN `pg_trgm`).
- `S5-T003`: Módulo `storage/` (`PrivateFileStoragePort`, `LocalPrivateFileStorageAdapter`, validação MIME/magic bytes/5 MB, SHA-256, chaves UUID seguras, `.gitignore` e `.dockerignore` actualizados).
- `S5-T004` e `S5-T005`: Módulo `verification/` (`SupplierVerificationController`, `VerificationController`, `VerificationService`, `verification-state-machine.ts`) com upload privado, descarga autenticada (`nosniff`, `private, no-store`), checks, decisões com bloqueio `FOR UPDATE` e auditoria transaccional.
- `S5-T006`: Integração em `SupplierService.reviewChange` para reabrir automaticamente casos em `VERIFIED`/`UNDER_REVIEW`/`DOCUMENTS_SUBMITTED` para `PENDING_UPDATE` ao aprovar alterações em `displayName`/`legalName` (preservando `SUSPENDED` e `REJECTED`).
- `S5-T007`: Projecção pública (`public-verification.serializer.ts`) integrada em `SupplierService.publicProfile` e `public-offer.serializer.ts` (reflectida em `GET /api/suppliers/:id`, `GET /api/public/offers/:id` e `GET /api/public/search`) sem documentos, motivos internos ou chaves.
- `S5-T008`: Testes TDD + integração HTTP contra PostgreSQL (`verification.integration.spec.ts`), documentação, registo de pendência de object storage de produção em `REQUIRED_ACTIONS.md` e revisão Codex.

## Fora de escopo

- Denúncias e moderação (S6).
- Frontend web e painéis finais (S7).
- Escolha, credenciais e SDK cloud de object storage de produção (registado em `REQUIRED_ACTIONS.md`).
- OCR, notificações externas e política definitiva de retenção/eliminação.

## TDD e evidências

- `RED`: falhas confirmadas antes da implementação em `local-private-file-storage.adapter.spec.ts`, `verification-state-machine.spec.ts` e `verification.service.spec.ts`.
- `GREEN`: implementações mínimas em `storage/`, `verification/`, `suppliers/` e `offers/`.
- `REFACTOR`: guarda de estado em `reopenForCriticalChangeInTx` preservando `SUSPENDED`/`REJECTED` e serialização partilhada do disclaimer público.
- Regressão pós-remediação final: `prisma:validate` PASS; `lint` PASS; `nest build` PASS; `npm test` PASS (**22/22 suites, 71/71 testes** contra PostgreSQL local, incluindo `http-origins.spec.ts` e `verification.integration.spec.ts`).
- Revisão final Codex: PASS após remediação de todos os 5 achados (migração `20261216211000`, `addCheck` em `UNDER_REVIEW`, SHA-256 na descarga, guarda `lstat`+`wx` no storage local e precisão documental) — modelo `gpt-5.6-luna`.
