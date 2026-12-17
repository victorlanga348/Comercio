# Execução da Sprint S7 — Interface e operação

Estado: DONE — validado pelo proprietário em 2026-12-17  
Origem: `docs/sprints/sprint-plan.md`, `DEC-12-01`, `RF19` e proposta aprovada em 2026-12-17.

## Implementado nesta etapa

- **Enablers no backend (`S7-T001`):**
  - Migração `20261217150151_sprint_07_maintenance_setting` (`maintenance_settings`) aplicada ao PostgreSQL local preservando os 3 índices GIN `pg_trgm`.
  - `SessionGuard` e `AuthService.login` passam a expor `roles` em `/api/auth/me` e `/api/auth/login` através de helper partilhado `session-token.util.ts`.
  - `GET /api/suppliers/mine`, `PATCH /api/catalog/categories/:categoryId`, `PATCH /api/catalog/products/:productId` e novo módulo `admin/` (`SystemController`, `AdminController`, `AdminService`, `MaintenanceGuard` com resposta `503 MAINTENANCE_MODE` e bypass exclusivo de `ADMIN`).
- **Interface web em `frontend/` (`S7-T002`–`S7-T010`):**
  - Router (`react-router-dom`), cliente HTTP tipado com `credentials: 'include'`, `VITE_API_TARGET`/`VITE_API_URL` (zero URLs hardcoded e zero sessão em `localStorage`), proxy local `/api` em `vite.config.ts` e `vercel.json`.
  - Design system relativo em `styles/tokens.css` e `styles/app.css` sem `px` fixos para layout ou tipografia (`%`, `rem`, `clamp()`), Skeleton Screens (`DEC-12-01`), toasts animados, validação inline customizada (`noValidate`), `ConfirmModal` (zero `alert`/`confirm`/`prompt`), `MaintenanceGate` e `AppLayout` acessível.
  - Fluxos reais: pesquisa pública transparente (`national-priority-v1`), perfil público e oferta com disclaimer, login/registo com sanitização de redireccionamento, área do fornecedor, denúncias autenticadas com evidências, notificações internas e painel operacional/administrativo (`MODERATOR`/`ADMIN`).

## Limites preservados

Auditorias formais de segurança/acessibilidade, E2E avançado, rate limit distribuído, antivírus em uploads e backups/WAL permanecem na S8. Produção e piloto Maputo/Matola permanecem na S9. Docker Compose na S7 permanece `NOT_RUN` (validado na S4).

## Evidências

| Validação | Resultado |
|---|---|
| TDD `RED` inicial (`admin.service.spec.ts`) | PASS — falha esperada (`TS2307`) confirmada antes da implementação |
| Testes unitários + integração backend (`npm --prefix backend test`) | PASS — 29 suites, 90 testes contra PostgreSQL local (`SEARCH_BENCHMARK_60_OFFERS_MS=67.52`) |
| `npm --prefix backend run prisma:validate` | PASS |
| `npm --prefix backend run lint` | PASS |
| `npm --prefix backend run build` | PASS |
| Testes frontend Vitest + RTL (`npm --prefix frontend test`) | PASS — 1 ficheiro, 6 testes comportamentais (`SearchPage`, `SupplierProfilePage`, `LoginPage`, `MaintenanceGate`, `NotificationsPage`/`ConfirmModal`, sanitização open-redirect e limpeza `401` em download) |
| Build frontend (`npm --prefix frontend run build`) | PASS — `tsc -b && vite build` (`40 modules`) |
| Higiene CSS/JS em `frontend/src` | PASS — zero `alert`/`confirm`/`prompt`, zero `localStorage`, zero `px` fixos fora de borda `1px` |
| Docker Compose (`S7`) | NOT_RUN — validação Docker executada na S4 |
| Revisão independente Codex | PASS — 4 achados iniciais (open-redirect, `401` em `downloadPrivateFile`, proxy `vite.config.ts` sem URL hardcoded e cobertura de testes S7) remediados e revalidados (`gpt-5.6-luna`) |

## Estado

Sprint S7 validada pelo proprietário em 2026-12-17; pronta para transição para a Sprint S8 mediante aprovação da proposta correspondente.
