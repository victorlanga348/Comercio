# S7-T001–S7-T010 — Interface e operação

Estado: DONE — validado pelo proprietário em 2026-12-17  
Origem: Sprint S7 (`docs/sprints/sprint-plan.md`), `DEC-12-01`, RF01–RF20 e proposta conjunta Antigravity + Codex aprovada em 2026-12-17.

## Objectivo

Entregar a interface web responsiva e acessível em `frontend/` (área pública sem conta, perfis e ofertas com disclaimer, área autenticada do fornecedor/denunciante, painel administrativo e de moderação, centro de notificações, Skeleton Screens `DEC-12-01` e modo de manutenção com aviso e previsão) integrada sem mocks sobre endpoints reais em `backend/`.

## Decomposição executada

- `S7-T001`: Enablers de backend (`roles` em `/api/auth/me` e `/api/auth/login`, `GET /api/suppliers/mine`, `PATCH /api/catalog/categories/:id` e `PATCH /api/catalog/products/:id`, módulo `admin/` com `MaintenanceSetting` via migração `20261217150151_sprint_07_maintenance_setting` preservando os 3 índices `pg_trgm`, `MaintenanceGuard` com bypass exclusivo `ADMIN`, `/api/system/maintenance`, `/api/admin/suppliers`, `/api/admin/catalog/*` e `/api/admin/users*`).
- `S7-T002`: Dependências mínimas (`react-router-dom`, `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`), proxy Vite `/api` (`VITE_API_TARGET`), `vercel.json` SPA rewrite, cliente HTTP tipado com `credentials: 'include'` (zero sessão em `localStorage`), tokens CSS relativos (`%`/`rem`/`clamp()`), `ToastContext`, `ConfirmModal`, `Skeleton`, `FieldError`, `MaintenanceGate` e `AppLayout`.
- `S7-T003`–`S7-T004`: Área pública (`SearchPage`, `SupplierProfilePage`, `OfferDetailPage`, `AuthPages`) com política transparente `national-priority-v1`, Skeleton Screens e `verification.disclaimer`.
- `S7-T005`: `SupplierWorkspacePage` (`/fornecedor`), `MyReportsPage` (`/denuncias`) e `NotificationsPage` (`/notificacoes`).
- `S7-T006`–`S7-T008`: `AdminDashboardPage` (`/admin`) para `MODERATOR`/`ADMIN` (fornecedores, catálogo, verificação, moderação, utilizadores e manutenção).
- `S7-T009`–`S7-T010`: Higiene de acessibilidade/unidades relativas (zero `alert`/`confirm`/`prompt`, zero `px` fixos em layout/tipografia), testes backend e Vitest + RTL, documentação e revisão Codex.

## Fora de escopo

- Auditorias formais de segurança/acessibilidade, E2E avançado, rate limit distribuído, antivírus e backups/recuperação (S8).
- Preparação de produção e piloto Maputo/Matola (S9).
