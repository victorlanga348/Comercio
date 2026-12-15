# Execução da Sprint S1 — Base de dados e identidade

Estado: DONE
Origem: `docs/sprints/sprint-plan.md`, RF06, RF11, RF15 e documentação de arquitectura.

## Objectivo

Estabelecer a base relacional da identidade, sessões, papéis, permissões, membros de fornecedores e auditoria, sem antecipar o catálogo e as ofertas das sprints seguintes.

## Tarefa executada

### S1-T001 — Modelo relacional mínimo de identidade e autorização

Incluído em `backend/prisma/schema.prisma`:

- utilizadores com email único, hash de password, estado e timestamps;
- sessões com hash de token, expiração, revogação e relação ao utilizador;
- papéis, permissões e relações N:N;
- fornecedores e membros com papel e estado de associação;
- auditoria com actor, acção, entidade, resultado e snapshots opcionais.

As relações usam UUID, chaves únicas, índices, `NOT NULL` por padrão do Prisma e `onDelete` explícito. O campo `passwordHash` não aceita passwords em texto simples por contrato de persistência.

### S1-T002 — Registo, login e sessão HttpOnly

Implementado em `backend/src/auth/`:

- registo com email normalizado, validação de DTO e password hash com `scrypt`;
- login com mensagem de erro uniforme e rejeição de utilizadores suspensos;
- token de sessão aleatório, persistido apenas como hash SHA-256;
- cookie `HttpOnly`, `SameSite=Lax` e `Secure` em produção;
- limitação básica de tentativas por IP e rota;
- guard de sessão para `/auth/me` e logout com revogação persistida.
- auditoria de registos, logins e adição de membros sem passwords ou tokens.

## Decisões e limites

- O primeiro modelo usa apenas estados necessários para a identidade e associação; estados de verificação, catálogo, ofertas e denúncias serão definidos nas respectivas sprints.
- A matriz fina de permissões, delegação e separação de funções continua pendente de aprovação em `docs/administration/roles-and-permissions.md`.
- Recuperação de conta, MFA e política final de expiração de sessão continuam pendentes, conforme `docs/integrations/authentication.md`.
- A migração versionada foi aplicada numa base PostgreSQL real; os testes HTTP de autenticação continuam no próximo incremento da S1.

## Evidências

| Validação | Resultado |
|---|---|
| `npm --prefix backend run prisma:generate` | PASS |
| `npm exec prisma validate` com `backend/.env` local | PASS |
| `npm exec prisma migrate dev -- --name sprint_01_identity` com `backend/.env` local | PASS — base `comecio-db` sincronizada |
| `npm test` | PASS — 3 suites, 10 testes |
| Verificação HTTP real do ciclo de sessão | PASS — `201 → 200 → 200 → 200 → 401` |
| Migração aplicada numa base PostgreSQL real | BLOCKED — Docker Desktop indisponível; PostgreSQL nativo rejeitou as credenciais de desenvolvimento |
| `rtk npm --prefix backend test -- --runInBand` | PASS — 6 suites, 18 testes, validação S1-T003 em 2026-12-15 |
| `rtk npm --prefix backend run build` | PASS — validação S1-T003 em 2026-12-15 |
| `rtk npm --prefix backend run prisma:validate` | PASS — validação S1-T003 em 2026-12-15 |
| `rtk npm --prefix backend run prisma:seed` | PASS — papéis e permissões iniciais criados/actualizados em PostgreSQL local |
| `GET http://localhost:3000/api/health` | PASS — serviço respondeu `200` durante validação S1-T003 |
| `rtk npm --prefix backend test -- --runInBand src/auth/auth.integration.spec.ts` | PASS — registo `201`, login `200`, `/me` `200`, logout `200`, `/me` posterior `401` contra PostgreSQL local |
| Testes HTTP com Docker Desktop | BLOCKED — Docker Desktop indisponível nesta execução |
| Revisão agy somente leitura | BLOCKED — timeout de 60 segundos sem resposta verificável |

## Pendências

- Executar a mesma validação em Docker quando o Docker Desktop estiver disponível.
- Repetir a validação HTTP dentro do Docker quando o Docker Desktop estiver disponível.
- Confirmar política final de expiração de sessão, recuperação de conta e MFA em tarefas futuras; continuam fora do escopo desta sprint.

## Resultado do marco

A implementação base da S1, incluindo autorização actual, cobertura do `SessionGuard` e teste HTTP completo com PostgreSQL local, foi validada pelo proprietário em 2026-12-15. A Sprint S1 fica DONE no escopo aprovado. Recuperação de conta, MFA, política definitiva de expiração e repetição em Docker ficam registadas como trabalho futuro.
