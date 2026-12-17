# S6-T001–S6-T010 — Denúncias e moderação

Estado: DONE — validado pelo proprietário em 2026-12-17  
Origem: Sprint S6 (`docs/sprints/sprint-plan.md`), `DEC-11-01`, RF13, RF14, RF15 e proposta conjunta Antigravity + Codex aprovada em 2026-12-16.

## Objectivo

Implementar o ciclo auditável de denúncias autenticadas (`401` sem sessão), evidências privadas, investigação, direito de resposta restrito, decisões de moderação com suspensão/reactivação operacional sem eliminação de dados, separação entre `Supplier.status` e `VerificationCase.status`, controlo de abuso/repetição e notificações internas mínimas persistidas.

## Decomposição executada

- `S6-T001`: Formalização das regras e contratos normativos em `docs/administration/reports-and-moderation.md`.
- `S6-T002`: Schema Prisma (`ReportReason`, `ReportStatus`, `ReportSeverity`, `InvestigationStatus`, `ReportResponseAuthorType`, `ReportResponseType`, `ModerationActionType`, `NotificationType`, `Report`, `ReportEvidence`, `Investigation`, `ReportResponse`, `ModerationAction`, `Notification`) e migração PostgreSQL `20261216213728_sprint_06_reports_and_moderation` com índice único parcial `investigations_one_active_per_report_idx`, triggers `BEFORE UPDATE` append-only em `report_evidence`, `report_responses` e `moderation_actions`, e preservação dos 3 índices GIN `pg_trgm`.
- `S6-T003`: Máquina de estados de denúncia/investigação, normalização e `dedupeKey` (`moderation-state-machine.ts`).
- `S6-T004`: Submissão autenticada (`401` sem sessão) e upload/download privado de evidências via `StorageModule` (`validateReportEvidenceUpload`, até 5 anexos, `5 MB`, magic bytes + SHA-256).
- `S6-T005`: Consulta isolada por actor (`report-serializers.ts`) e direito de resposta do fornecedor em `AWAITING_RESPONSE`.
- `S6-T006`: Triagem, investigação, pedido de esclarecimento e decisão de moderação com `FOR UPDATE`, `ModerationAction` e `AuditLog`.
- `S6-T007`: Integração operacional com `Supplier.status` (`APPROVED ↔ SUSPENDED`) mantendo separação com `VerificationCase.status` via `VerificationService.applyModerationImpactInTx`.
- `S6-T008`: Controlo transaccional via `pg_advisory_xact_lock` de rate limit (`5/h` → `429`), duplicado activo (`409`), cooldown `24 h` (`409`) e sinalização de reutilização por `checksumSha256`.
- `S6-T009`: Persistência transaccional e endpoints mínimos de `Notification` (`GET /api/notifications`, `POST /api/notifications/:notificationId/read`).
- `S6-T010`: Testes TDD unitários e de integração HTTP + PostgreSQL reais (`reports-moderation.integration.spec.ts`), documentação em revisão e revisão Codex.

## TDD e evidências

- `RED`: falhas confirmadas antes da implementação em `moderation-state-machine.spec.ts`, `report-serializers.spec.ts` e `moderation.service.spec.ts`.
- `GREEN`: implementações em `moderation/`, `storage/private-file-storage.port.ts`, `verification/verification.service.ts` e `app.module.ts` (`3/3` suites unitárias, `11/11` testes).
- `REFACTOR` + regressão completa: `prisma:validate` PASS; `lint` PASS; `nest build` PASS; `frontend build` PASS; `npm test` PASS (**26/26 suites, 83/83 testes** contra PostgreSQL local).
- Revisão final Codex (`gpt-5.6-luna`): 2 achados técnicos iniciais e 1 precisão documental remediados e validados (`PASS`).

## Fora de escopo

- Interfaces web e centro completo de notificações (S7).
- Notificações externas (e-mail/SMS) e filas assíncronas (S7+).
- Antivírus, rate limit distribuído e auditoria formal de segurança (S8).
- Escolha/credenciais de object storage cloud de produção (`docs/external-actions/REQUIRED_ACTIONS.md`).
