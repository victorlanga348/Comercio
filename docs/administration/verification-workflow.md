# Fluxo de verificação

Estado: APPROVED / IMPLEMENTED (S5 DONE). Origem: secção 8 e proposta S5 aprovada em 2026-12-16.

## Estados e máquina de transições (`VerificationStatus`)

Estados: `REGISTERED`, `DOCUMENTS_SUBMITTED`, `UNDER_REVIEW`, `VERIFIED`, `PENDING_UPDATE`, `SUSPENDED`, `REJECTED`.

- Regra de unicidade: no máximo **1 caso activo** por fornecedor (`verification_cases_one_active_per_supplier_idx`, `WHERE is_active = true`).
- Submissão documental (`SUBMIT`): `REGISTERED` | `DOCUMENTS_SUBMITTED` | `PENDING_UPDATE` | `REJECTED` → `DOCUMENTS_SUBMITTED` (fornecedor `OWNER`/`MANAGER` ou verificador `ADMIN`/`MODERATOR`).
- Início de análise (`START_REVIEW`): `DOCUMENTS_SUBMITTED` | `PENDING_UPDATE` → `UNDER_REVIEW` (`ADMIN`/`MODERATOR`).
- Registo de checks individuais (`verification_checks`): permitido apenas enquanto o caso está em `UNDER_REVIEW` (com bloqueio `FOR UPDATE`); registos de checks e decisões são append-only e protegidos contra `UPDATE` na base de dados por trigger PostgreSQL.
- Decisões administrativas/de moderação (`ADMIN`/`MODERATOR`, com bloqueio `FOR UPDATE`):
  - `APPROVE`: `UNDER_REVIEW` → `VERIFIED`
  - `REQUEST_UPDATE`: `DOCUMENTS_SUBMITTED` | `UNDER_REVIEW` | `VERIFIED` → `PENDING_UPDATE`
  - `REJECT`: `DOCUMENTS_SUBMITTED` | `UNDER_REVIEW` | `PENDING_UPDATE` → `REJECTED`
  - `SUSPEND`: `DOCUMENTS_SUBMITTED` | `UNDER_REVIEW` | `VERIFIED` | `PENDING_UPDATE` → `SUSPENDED`
  - `REOPEN`: `DOCUMENTS_SUBMITTED` | `UNDER_REVIEW` | `VERIFIED` | `PENDING_UPDATE` | `SUSPENDED` | `REJECTED` → `PENDING_UPDATE`

## Reabertura automática por alterações críticas

- Ao aprovar um `SupplierChangeRequest` em fornecedor `APPROVED` que altere `displayName` ou `legalName`, `SupplierService.reviewChange` invoca `VerificationService.reopenForCriticalChangeInTx` na mesma transacção.
- Apenas casos nos estados `VERIFIED`, `UNDER_REVIEW` ou `DOCUMENTS_SUBMITTED` são reabertos automaticamente para `PENDING_UPDATE` (casos `SUSPENDED`, `REJECTED`, `REGISTERED` ou já `PENDING_UPDATE` são preservados).
- Enquanto `VerificationCase.status = PENDING_UPDATE`, o fornecedor `APPROVED` mantém visibilidade pública com aviso `PENDING_UPDATE`, salvo decisão explícita de suspensão operacional (`Supplier.status = SUSPENDED`).
