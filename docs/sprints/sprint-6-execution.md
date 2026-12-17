# Execução da Sprint S6 — Denúncias e moderação

Estado: DONE — validado pelo proprietário em 2026-12-17  
Origem: `docs/sprints/sprint-plan.md`, `DEC-11-01`, RF13, RF14, RF15 e proposta aprovada em 2026-12-16.

## Implementado nesta etapa

- Migração Prisma `20261216213728_sprint_06_reports_and_moderation` aplicada ao PostgreSQL local (`Report`, `ReportEvidence`, `Investigation` com índice único parcial `investigations_one_active_per_report_idx`, `ReportResponse`, `ModerationAction`, `Notification`, triggers `BEFORE UPDATE` em `report_evidence`, `report_responses` e `moderation_actions`, e preservação dos 3 índices GIN `pg_trgm`).
- Módulo `moderation/` (`ReportsController`, `SupplierReportsController`, `ModerationController`, `NotificationsController`, `ModerationService`, `moderation-state-machine.ts`, `report-serializers.ts`) com:
  - exigência estrita de sessão autenticada (`401` para anónimos);
  - isolamento rigoroso por actor (`REPORTER` sem notas internas nem identidade de moderadores; `SUPPLIER` apenas após notificação, sem identidade do denunciante, descrição bruta ou download de evidências; `MODERATOR`/`ADMIN` com visão completa);
  - até 5 anexos privados por denúncia via `StorageModule` (`5 MB`, magic bytes, SHA-256, `nosniff`, `private, no-store`) e detecção de reutilização por `checksumSha256`;
  - controlo transaccional via `pg_advisory_xact_lock` de rate limit (`5/h` → `429`), duplicado activo (`409`) e cooldown de `24 h` (`409`);
  - moderação transaccional (`FOR UPDATE`), suspensão operacional sem eliminação de dados (`MODERATOR`/`ADMIN`) vs reactivação (`ADMIN` apenas) e impacto documental opcional em `VerificationService.applyModerationImpactInTx`;
  - notificações internas persistidas (`Notification`) com leitura por destinatário e `AuditLog`.

## Limites preservados

Interface web, centro completo de notificações e preferências permanecem na S7. Envio de e-mail/SMS permanece fora de S6. Antivírus/rate limit distribuído e auditoria formal de segurança permanecem na S8. Docker Compose na S6 encontra-se `NOT_RUN` nesta ronda (validado em S4).

## Evidências

| Validação | Resultado |
|---|---|
| RED inicial (`moderation-state-machine`, `report-serializers`, `moderation.service`) | PASS — falhas esperadas confirmadas antes da implementação |
| Testes unitários S6 (`moderation-state-machine`, `report-serializers`, `moderation.service`) | PASS — 3 suites, 11 testes |
| Teste HTTP + PostgreSQL S6 (`reports-moderation.integration.spec.ts`) | PASS — `401` anónimo, duplicação/cooldown/rate limit, upload/download privado, isolamento por actor, suspensão/reactivação, triggers imutáveis, concorrência e notificações |
| Regressão backend completa (`npm --prefix backend test`) | PASS — 26 suites, 83 testes contra PostgreSQL local (`SEARCH_BENCHMARK_60_OFFERS_MS=39.73`) |
| `npm --prefix backend run prisma:validate` | PASS |
| `npm --prefix backend run lint` | PASS |
| `npm --prefix backend run build` | PASS |
| `npm --prefix frontend run build` | PASS |
| Migração Prisma S6 (`20261216213728_sprint_06_reports_and_moderation`) | PASS — 8 migrações actualizadas, 3 índices `*_trgm_idx`, `investigations_one_active_per_report_idx` e 3 triggers confirmados |
| Docker Compose (`S6`) | NOT_RUN — validação Docker executada na S4 |
| Revisão independente Codex | PASS — 2 achados iniciais (fuga potencial em `moderatorSummary`/`reason`/`resolutionSummary` + cobertura) e 1 precisão documental remediados e verificados (`gpt-5.6-luna`) |

## Estado

Sprint S6 validada pelo proprietário em 2026-12-17; pronta para transição para a Sprint S7 mediante aprovação da proposta correspondente.
