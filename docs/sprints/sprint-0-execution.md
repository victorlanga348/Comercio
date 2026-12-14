# Execução da Sprint S0 — Fundação do projecto

Estado: IN_PROGRESS  
Origem: sprint-plan.md, confirmação do proprietário do projecto e execução local desta sprint.

## Decisões registadas

- DEC-13-02: frontend React + Vite + TypeScript confirmado para esta execução.
- Mantemos NestJS, PostgreSQL, Prisma, REST/JSON e Docker.
- Ainda não implementamos funcionalidades de negócio.

## Concluído

- Criámos UX/ com Vite, React, TypeScript, .env.example, Dockerfile e uma página técnica inicial.
- Criámos server/ com NestJS, ConfigModule, bootstrap, endpoint GET /api/health, teste unitário e Dockerfile.
- Criámos configuração inicial do Prisma e PostgreSQL, sem modelo de domínio antes da Sprint 1.
- Criámos docker-compose.yml com PostgreSQL e serviço backend, healthcheck e volume local.
- Configurámos TypeScript, Jest, variáveis de ambiente, .gitignore e documentação de arranque.

## Evidências

| Evidência | Resultado |
|---|---|
| npm --prefix UX run build | PASS |
| npm --prefix server run build | PASS |
| npm --prefix server test -- --passWithNoTests | PASS — 1 teste |
| npm --prefix server run prisma:validate | PASS |
| npm --prefix server audit --omit=dev --audit-level=high | PASS — 0 vulnerabilidades de produção altas |
| docker compose config | PASS |
| GET http://localhost:3000/api/health | PASS — serviço respondeu status: ok |
| Verificação de .env local | PASS — nenhum .env privado criado/versionado |

## Pendências da S0

- Confirmar a decisão final sobre pipeline GitHub Actions.
- Escolher e documentar o alojamento e o object storage; não foram aprovados fornecedores externos.
- Definir a política de ambientes e segredos para staging/produção.
- Rever a composição final do Docker para produção.
- Criar o DER físico e o schema de domínio na Sprint 1.
- Executar revisão do proprietário e mudar para DONE somente depois da aprovação.

## Definition of Done

Ainda não atingida: a fundação compila e arranca, mas a revisão formal e as decisões operacionais pendentes ainda não foram fechadas. A Sprint S0 permanece IN_PROGRESS.
