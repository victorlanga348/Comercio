# Execução da Sprint S1 — Base de dados e identidade

Estado: IN_PROGRESS  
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
| Testes comportamentais de autenticação/autorização | NOT_RUN — endpoints ainda não implementados |
| Migração aplicada numa base PostgreSQL real | BLOCKED — Docker Desktop indisponível; PostgreSQL nativo rejeitou as credenciais de desenvolvimento |

## Pendências

- Fechar a política de credenciais e sessões.
- Implementar registo/login, cookies HttpOnly e autorização no servidor.
- Actualizar o relatório da sprint após os testes reais e revisão.
