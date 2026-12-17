# Denúncias e moderação

Estado: APPROVED / IMPLEMENTED (S6 DONE — validado pelo proprietário em 2026-12-17).  
Origem: Etapa 11, secção 8, `DEC-11-01` e aprovação S6 em 2026-12-16.

Exijo login para denúncias e registo motivo, descrição, evidências, estado, responsável e histórico. Devemos investigar, responder e decidir de forma auditável e prever controlo de abusos/repetição. A nossa plataforma não promete garantia absoluta. A formulação “denúncias públicas sem conta” da proposta de sprints entra em conflito com a decisão aprovada da Etapa 11 e fica rejeitada até nova aprovação explícita.

## Regras aprovadas para a Sprint S6 (`S6-T001`)

- **Autenticação obrigatória (`DEC-11-01`):** qualquer tentativa não autenticada de submeter ou consultar denúncias, evidências ou moderação devolve `401 Unauthorized`.
- **Motivos fechados (`ReportReason`):** `FALSE_OR_MISLEADING_INFO`, `IMPERSONATION_OR_FRAUD`, `INACTIVE_OR_UNREACHABLE`, `FOOD_SAFETY_OR_QUALITY`, `PROHIBITED_OR_ILLEGAL_PRODUCT`, `PRICE_OR_ORIGIN_MISREPRESENTATION`, `ABUSE_OR_HARASSMENT`, `OTHER`.
- **Estados e transições:**
  - Denúncia (`ReportStatus`): `SUBMITTED → TRIAGED → UNDER_INVESTIGATION ↔ AWAITING_RESPONSE → RESOLVED → CLOSED`, com saídas controladas para `DISMISSED`, `DUPLICATE` e `ABUSIVE`.
  - Investigação (`InvestigationStatus`): `OPEN ↔ PAUSED → CONCLUDED | CANCELLED` (no máximo 1 investigação activa por denúncia).
- **Isolamento e visibilidade por actor:**
  - **Denunciante:** consulta apenas as suas próprias denúncias (`reason` submetido, descrição e severidade), anexos sem `storageKey`, os seus próprios comentários (`REPORTER_FOLLOW_UP`), estado/histórico resumido (`moderationHistory` sem `ModerationAction.reason`) e o desfecho permitido (`resolutionSummary`); nunca acede a pedidos ou resumos dirigidos ao fornecedor (`CLARIFICATION_REQUEST`, `moderatorSummary`), justificações internas (`ModerationAction.reason`), identidade de moderadores, notas internas (`Investigation.summary`, `MODERATOR_NOTE`), respostas brutas do fornecedor ou dados privados do fornecedor.
  - **Fornecedor alvo (`OWNER`/`MANAGER` activos):** nunca vê identidade do denunciante (`reporterId`/nome/e-mail), descrição bruta do denunciante, notas internas de investigação nem descarrega evidências privadas (`404`). Vê apenas denúncias notificadas (`supplierNotifiedAt IS NOT NULL`) com `reason`, `status`, `moderatorSummary`, `resolutionSummary`, contagem/existência de evidências e respostas permitidas; só responde quando `status = AWAITING_RESPONSE`. Denúncias inexistentes, de outro fornecedor ou não notificadas devolvem `404`.
  - **Moderador / Administrador (`MODERATOR` / `ADMIN`):** triagem, investigação, solicitação de resposta, moderação, download autorizado de evidências (`nosniff`, `private, no-store`), suspensão operacional de fornecedor e impacto documental opcional; apenas `ADMIN` executa `REACTIVATE_SUPPLIER` (reactivação operacional de fornecedor suspenso).
- **Evidências privadas (`ReportEvidence`):** até `5` anexos por denúncia, reutilizando `StorageModule` (`5 MB`, `application/pdf`, `image/jpeg`, `image/png`, validação de magic bytes e SHA-256 verificado via `timingSafeEqual` na descarga). Registos em `report_evidence`, `report_responses` e `moderation_actions` são append-only (protegidos contra `UPDATE` por trigger PostgreSQL).
- **Controlo de abuso e repetição:**
  - Rate limit: máximo `5` denúncias por hora por `reporterId` (`429 Too Many Requests`).
  - Deduplicação activa (`dedupeKey` normalizada) e cooldown de `24` horas por `reporterId + supplierId + reason` (`409 Conflict`), validados atomicamente em transacção.
  - Sinalização de reutilização de ficheiros (`StoredFile.checksumSha256`) visível à moderação (`reusedInOtherReportsCount`), sem bloqueio automático cego.
- **Suspensão vs verificação documental:** `SUSPEND_SUPPLIER` transita `Supplier.status` (`APPROVED → SUSPENDED`) preservando todos os dados e ocultando perfil/ofertas/pesquisa públicos (`404`/excluído); `VerificationCase.status` só é alterado mediante decisão explícita com impacto documental (`SUSPEND_VERIFICATION` ou `REOPEN_VERIFICATION`).
- **Notificações internas mínimas (`Notification`):** persistência transaccional (`REPORT_RECEIVED`, `RESPONSE_REQUESTED`, `REPORT_DECIDED`, `SUPPLIER_SUSPENDED`, `SUPPLIER_REACTIVATED`) com consulta e marcação de leitura por destinatário (`GET /api/notifications`, `POST /api/notifications/:notificationId/read`).
