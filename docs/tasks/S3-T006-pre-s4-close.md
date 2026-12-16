# S3-T006 — Fecho técnico-documental pré-S4

Estado: DONE — validado pelo proprietário em 2026-12-16  
Origem: proposta conjunta Antigravity + Codex aprovada pelo proprietário em 2026-12-16; continuidade de [S3-T001–T005](S3-T001-T005-supplier-management.md).

## Objectivo

Fechar tecnicamente o pacote de hardening pós-S3 antes do arranque da Sprint S4, validar a pilha completa contra PostgreSQL local e Docker Compose sem fallbacks, organizar o histórico em commits atómicos e eliminar inconsistências documentais entre `README.md` e `docs/`.

## Escopo incluído

- Hardening de pedido HTTP e autenticação:
  - `CsrfOriginGuard` global para mutações com `Origin`, `Referer` e `Sec-Fetch-Site`;
  - validação estrita de `CORS_ORIGIN` (`src/common/http-origins.ts`);
  - `ValidationPipe` global com `forbidNonWhitelisted: true`;
  - `AuthRateLimitGuard` em memória com limite de entradas e evicção;
  - registo, login e revisões administrativas com auditoria transaccional e mapeamento consistente de erros Prisma (`P2002`/`P2003`);
  - cookie de sessão com flag `Secure` condicional a produção.
- Qualidade e lint:
  - configuração de ESLint 10 (`backend/eslint.config.mjs`) e `npm run lint` verde.
- Reprodutibilidade Docker:
  - `.env.example` na raiz para variáveis obrigatórias do Docker Compose sem fallbacks;
  - `backend/.dockerignore` (exclui `node_modules`, `dist`, `coverage`, `.env*`, logs e `prisma/migrations` do contexto de build);
  - `backend/Dockerfile` com `npm ci` e `npm ci --omit=dev`;
  - `docker-compose.yml` com healthcheck do `backend` usando `process.env.PORT` injectado do `.env` (sem fallback) contra `/api/health`.
- Reconciliação documental em `README.md`, `sprint-plan.md`, `sprint-3-execution.md`, `S3-T001-T005-supplier-management.md`, `backlog.md`, `traceability.md`, `DEV_STARTUP.md`, `authentication.md` e `security-architecture.md`.

## Explicitamente fora de escopo (adiado com registo)

- **Timing oracle em `AuthService.login`:** comparação `scrypt` dummy quando o utilizador não existe fica adiada para **S8** por decisão explícita do proprietário.
- **Rate limit distribuído:** mantido em memória por processo; solução distribuída (Redis/gateway) fica para **S8**/operação.
- **CRUD de `UnitOfMeasure`, `SupplierLocation` e `SupplierSupplyArea`:** modelos já presentes no Prisma e nas leituras de fornecedor; endpoints de escrita dedicados transitam para a especificação da **S4**.
- **Ofertas, origem por oferta, disponibilidade e pesquisa pública:** pertencem à **Sprint S4**.
- **Refactor em 4 camadas (`domain/application/infrastructure/presentation`):** mantido o monólito modular actual; avaliação na **S4**/**S8**.
- **Frontend e serviço `frontend` no Compose:** permanecem na fundação S0 até à **S7**.
- **Auditoria formal de segurança (`docs/audits/security.md`):** permanece `NOT_RUN` até à **S8**.

## Critérios de aceitação

- `prisma:validate`, `lint`, `build` (backend e frontend) e todas as 14 suites Jest (48 testes, incluindo 3 suites HTTP contra PostgreSQL local) passam.
- `docker compose config --quiet`, `docker compose up --build -d --wait` (com `database` e `backend` em estado `healthy`) e `GET /api/health` (`200`) passam sem fallbacks de ambiente.
- Zero ficheiros `.env` reais, tokens ou credenciais versionados; commits atómicos segundo a estratégia aprovada (Opção A).
- Documentação e rastreabilidade sem contradições conhecidas.
- Revisão independente do Codex (`codex exec -s read-only`) executada após o fecho dos commits.

## Evidências

| Validação | Comando / Alvo | Resultado | Observações |
|---|---|---|---|
| Prisma schema | `npm --prefix backend run prisma:validate` | PASS | Schema válido |
| Lint backend | `npm --prefix backend run lint` | PASS | ESLint 10 sem erros |
| Build backend | `npm --prefix backend run build` | PASS | `nest build` limpo |
| Build frontend | `npm --prefix frontend run build` | PASS | `tsc -b && vite build` limpo |
| Regressão backend + HTTP | `npm --prefix backend test` | PASS | 14 suites, 48 testes (PostgreSQL local) |
| Config Compose | `docker compose config --quiet` | PASS | Variáveis `.env` validadas sem fallbacks |
| Build & runtime Docker | `docker compose up --build -d --wait` + `/api/health` | PASS | `npm ci` limpo; `database` e `backend` `healthy`; `200 {"status":"ok","service":"directorio-server"}`; `docker compose down` limpo |
| Revisão inicial Codex | `codex exec -s read-only --ephemeral -` | PASS | Auditoria pré-S4 e alinhamento da proposta (modelo `gpt-5.6-luna`) |
| Revisão final Codex | `codex exec -s read-only --ephemeral -` | PASS | Verificou working tree, commits, ausência de segredos/`.env`, Docker (`npm ci`, healthcheck sem fallback, `docker compose config`) e consistência documental (modelo `gpt-5.6-luna`) |
