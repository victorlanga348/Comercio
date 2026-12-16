# Execução da Sprint S3 — Gestão de fornecedores

Estado: DONE  
Origem: `docs/sprints/sprint-plan.md`, RF03–RF07, RF11, RF18 e proposta aprovada em 2026-12-15.

## Implementado nesta etapa

- `SupplierService` e `SupplierController` para criação, gestão, submissão, aprovação e rejeição;
- perfis públicos com allowlist e `404` para fornecedores não aprovados;
- contactos com visibilidade explícita;
- pedidos de alteração crítica para fornecedores aprovados, com revisão administrativa;
- suspensão e reactivação administrativas com motivo;
- CRUD de contactos e associação/remoção de tipos;
- tipos de fornecedor, atribuições e pedidos de alteração no Prisma, sem seed de negócio;
- auditoria transaccional para mutações S3;
- migração `20261215151255_sprint_03_supplier_management` aplicada ao PostgreSQL local;
- testes unitários e HTTP reais.

## Limites preservados

Ofertas, preços, capacidades, modalidades por oferta e disponibilidade permanecem na S4. Verificação documental permanece na S5. Interface permanece na S7.

## Fecho técnico-documental pré-S4 (`S3-T006`)

Após o fecho funcional da S3, foi executado o pacote de hardening e reconciliação `S3-T006` (ver [../tasks/S3-T006-pre-s4-close.md](../tasks/S3-T006-pre-s4-close.md)):

- protecção CSRF global (`CsrfOriginGuard` via `Origin`/`Referer`/`Sec-Fetch-Site`), validação estrita de `CORS_ORIGIN` (`http-origins.ts`) e `ValidationPipe` com `forbidNonWhitelisted: true`;
- `AuthRateLimitGuard` com limite de entradas e evicção em memória;
- login, registo e revisões em transacção atómica com auditoria e mapeamento uniforme de erros Prisma (`P2002`/`P2003`);
- configuração de ESLint 10 no backend (`backend/eslint.config.mjs`);
- reprodutibilidade Docker: `.env.example` na raiz, `backend/.dockerignore`, `npm ci` / `npm ci --omit=dev` no `backend/Dockerfile` e healthcheck do `backend` em `docker-compose.yml` sem fallbacks;
- transferência explícita para S4 (CRUD de unidades, instalações e áreas) e S8 (mitigação de timing oracle no login, rate limit distribuído e auditoria formal de segurança).

## Evidências

| Validação | Resultado |
|---|---|
| RED inicial do teste de serviço | PASS — falhou por serviço ausente |
| Testes S3 unitários | PASS — 5 testes, incluindo estados e revisão de alterações |
| Teste HTTP S3 contra PostgreSQL local | PASS — fluxo principal, tipos, contactos, alterações, estados, conflitos e validação |
| Regressão backend completa (`S3-T006`) | PASS — 14 suites, 48 testes (unitários + HTTP reais contra PostgreSQL local) |
| `npm --prefix backend run lint` | PASS — ESLint 10 sem erros |
| `npm --prefix backend run prisma:validate` | PASS |
| `npm --prefix backend run build` | PASS |
| `npm --prefix frontend run build` | PASS |
| Migração Prisma S3 | PASS — aplicada localmente |
| `docker compose config --quiet` | PASS — variáveis `.env` obrigatórias validadas sem fallbacks |
| `docker compose up --build -d --wait` + `/api/health` | PASS — `npm ci` limpo, `database` e `backend` `healthy`, resposta `200 {"status":"ok","service":"directorio-server"}`, `docker compose down` limpo |
| Revisão agy inicial | PASS parcial — identificou falhas de estado, concorrência, auditoria e cobertura |
| Revisão agy pós-correcção | PASS — confirmação final após guardas atómicas, testes isolados e alinhamento documental |

## Estado

A implementação técnica da S3 foi validada pelo proprietário em 2026-12-15. O pacote adicional de hardening, validação Docker real e reconciliação documental (`S3-T006`) foi validado pelo proprietário em 2026-12-16. S3 e `S3-T006` ficam `DONE`; próxima etapa: proposta formal da Sprint S4.
