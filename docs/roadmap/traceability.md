# Matriz de rastreabilidade

Estado: MIXED; cada linha regista o estado da implementação e da evidência correspondente. Origem: documento mestre, secções 6, 10–15 e 21.

| Etapa | Decisão | Requisito | Documentação | Tarefa | Sprint | Implementação | Teste | Evidência |
|---|---|---|---|---|---|---|---|---|
| 10 | DEC-10-01 acesso básico gratuito | RF01, RF03 | product/PRD.md; business-rules.md | TASK-009 | S7/S9 | PENDING | TEST-ACCEPT-01 | NOT_RUN |
| 11 | DEC-11-01 denúncias autenticadas | RF13, RF14, RF15 | administration/reports-and-moderation.md; integrations/api-contracts.md; sprints/sprint-6-execution.md | S6-T001–S6-T010 | S6 | DONE | TEST-MOD-01 | PASS local (26 suites/83 testes, lint, build) + revisão Codex PASS; proprietário validou em 2026-12-17 |
| 12 | DEC-12-01 Skeleton Screens/manutenção | RF19 | product/search-and-discovery.md; operations/observability.md; sprints/sprint-7-execution.md | S7-T001–S7-T010 | S7 | DONE | TEST-UX-01 | PASS local (Vitest/RTL 6/6 testes, frontend build, backend 29 suites/90 testes) + revisão Codex PASS; proprietário validou em 2026-12-17 |
| 13 | DEC-13-01 stack e monólito modular | RF01–RF20; NFR01–NFR09 | architecture/*; integrations/* | TASK-002/TASK-004/TASK-007 | S0–S8 | IN_PROGRESS | TEST-INT-01 | PARTIAL — validação local S0–S7 (unitários, HTTP, PostgreSQL e Vitest/RTL); falta S8 |
| Sprint 0 | DEC-13-02 frontend React + Vite | NFR01, NFR04, NFR09 | architecture/stack.md; operations/DEV_STARTUP.md | S0-T001–S0-T005 | S0 | DONE | TEST-S0-01 | PASS local; revisão agy BLOCKED; proprietário validou em 2026-12-15 |
| 14 | DEC-14-01 relacional/3FN/integridade | RF04, RF05, RF09, RF15, RF17; NFR03/NFR06/NFR07 | architecture/data-model.md; database-design.md | S1-T001/S4-T001/S5-T002/S6-T002/S7-T001 | S1–S7 | DONE (S1–S7 aplicados) | TEST-DATA-01 | PASS migrações S1–S7 aplicadas localmente; S7 validada pelo proprietário em 2026-12-17 |
| 9 | DEC-09-01 identidade e acesso | RF06, RF11 | integrations/authentication.md; administration/roles-and-permissions.md | S1-T002/S1-T003 | S1 | DONE | TEST-AUTH-01/TEST-AUTHZ-01 | PASS unitário e HTTP local; Docker validado em `S3-T006`; proprietário validou em 2026-12-15 |
| 13 | DEC-13-03 auditoria operacional | RF15 | administration/audit-log.md | S1-T004/S4-T003/S5-T005/S6-T006 | S1–S6 | DONE (S1–S6 registados) | TEST-AUDIT-01 | PASS local — eventos S1–S6 registados; proprietário validou em 2026-12-17 |
| 14 | DEC-14-01 catálogo e geografia | RF02, RF05, RF09, RF10 | product/product-catalog.md; architecture/data-model.md | S2-T001/S2-T002/S2-T003 | S2 | DONE | TEST-CATALOG-01 | PASS unitário e HTTP local; seed de catálogo futuro por falta de dataset aprovado; proprietário validou em 2026-12-15 |
| 16 | DEC-16-01 gestão de fornecedores aprovada | RF03–RF07, RF11, RF18 | product/supplier-management.md; administration/supplier-approval.md; architecture/data-model.md | S3-T001–S3-T006 | S3 | DONE | TEST-SUPPLIER-01 | PASS local (14 suites/48 testes, lint, build) + PASS Docker Compose (`npm ci`, healthchecks, `/api/health`); S3 validada em 2026-12-15; `S3-T006` validado em 2026-12-16 |
| 5.4/11.4–12 | DEC-16-02 ofertas, origem e pesquisa pública | RF01–RF05, RF09, RF15, RF17; NFR02/NFR03/NFR05 | product/origin-classification.md; product/search-and-discovery.md; integrations/api-contracts.md; sprints/sprint-4-execution.md | S4-T001–S4-T007 | S4 | DONE | TEST-OFFERS-01/TEST-SEARCH-01 | PASS local (17 suites/57 testes, lint, build, benchmark 60 ofertas `43.23 ms`) + PASS Docker Compose + revisão Codex PASS; proprietário validou em 2026-12-16 |
| 8 | DEC-16-03 verificação proporcional e revalidação | RF08, RF12, RF15; NFR02/NFR03 | product/verification-model.md; administration/verification-workflow.md; sprints/sprint-5-execution.md | S5-T001–S5-T008 | S5 | DONE | TEST-VERIF-01 | PASS local (22 suites/71 testes, lint, build) + revisão Codex PASS; object storage cloud adiado em `REQUIRED_ACTIONS.md`; proprietário validou em 2026-12-16 |
| 15 | DEC-15-01 MVP/piloto/lançamento | RF01–RF20 | product/roadmap.md; roadmap/master-plan.md | TASK-008/TASK-010 | S8/S9 | PENDING | quality/quality-gates.md | NOT_RUN |

## Cadeia operacional

`ETAPA -> DECISÃO -> REQUISITO -> DOCUMENTAÇÃO -> TAREFA -> SPRINT -> IMPLEMENTAÇÃO -> TESTE -> EVIDÊNCIA`.

As linhas acima são a ligação documental e de planeamento; não afirmam que tarefas, sprints, implementação ou testes foram executados. Etapas 1–9 e decisões individuais não recuperadas permanecem `PENDING` até anexação dos registos originais.
