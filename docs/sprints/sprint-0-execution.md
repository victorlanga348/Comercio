# Execução da Sprint S0 — Fundação do projecto

Estado: DONE  
Origem: sprint-plan.md, confirmação do proprietário do projecto e execução local desta sprint.

## Decisões registadas

- DEC-13-02: frontend React + Vite + TypeScript confirmado para esta execução.
- Mantemos NestJS, PostgreSQL, Prisma, REST/JSON e Docker.
- Ainda não implementamos funcionalidades de negócio.

## Concluído

- Criámos frontend/ com Vite, React, TypeScript, .env.example, Dockerfile e uma página técnica inicial.
- Criámos backend/ com NestJS, ConfigModule, bootstrap, endpoint GET /api/health, teste unitário e Dockerfile.
- Criámos configuração inicial do Prisma e PostgreSQL; o modelo de identidade começou na Sprint 1.
- Criámos docker-compose.yml com PostgreSQL e serviço backend, healthcheck e volume local.
- Configurámos TypeScript, Jest, variáveis de ambiente, .gitignore e documentação de arranque.

## Evidências

| Evidência | Resultado |
|---|---|
| npm --prefix frontend run build | PASS |
| npm --prefix backend run build | PASS |
| npm --prefix backend test -- --passWithNoTests | PASS — 1 teste |
| npm --prefix backend run prisma:validate | PASS |
| npm --prefix backend audit --omit=dev --audit-level=high | PASS — 0 vulnerabilidades de produção altas |
| docker compose config | PASS |
| GET http://localhost:3000/api/health | PASS — serviço respondeu status: ok |
| Verificação de .env local | PASS — nenhum .env privado criado/versionado |
| rtk npm --prefix frontend run build | PASS — validação S0-T005 em 2026-12-15 |
| rtk npm --prefix backend run build | PASS — validação S0-T005 em 2026-12-15 |
| rtk npm --prefix backend test -- --runInBand | PASS — 5 suites, 14 testes, validação S0-T005 em 2026-12-15 |
| rtk npm --prefix backend run prisma:validate | PASS — validação S0-T005 em 2026-12-15 |
| rtk docker compose config | PASS — validação S0-T005 em 2026-12-15 |
| agy em modo plan | BLOCKED — expirou após 60 segundos sem resposta verificável |

## Pendências da S0

- Confirmar a decisão final sobre pipeline GitHub Actions.
- Escolher e documentar o alojamento e o object storage; não foram aprovados fornecedores externos.
- Definir a política de ambientes e segredos para staging/produção.
- Rever a composição final do Docker para produção.
- Criar o DER físico e o schema de domínio na Sprint 1; está fora do escopo de fecho da S0.
- Confirmar decisões operacionais de pipeline, alojamento, object storage, ambientes e Docker de produção antes do uso em staging/produção.
- Validação explícita do proprietário recebida em 2026-12-15.

## Definition of Done

Os critérios técnicos locais da fundação foram satisfeitos, as validações foram repetidas e a revisão do proprietário foi concluída em 2026-12-15. A Sprint S0 fica DONE. As decisões operacionais de staging/produção permanecem registadas como pendências futuras e não bloqueiam o fecho da fundação local.
