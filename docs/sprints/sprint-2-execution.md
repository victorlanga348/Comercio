# Execução da Sprint S2 — Catálogo e localização

Estado: DONE  
Origem: `docs/sprints/sprint-plan.md`, RF02, RF05, RF09, RF10 e DEC-14-01.

## Tarefa executada

### S2-T001 — Modelo relacional de catálogo e geografia

Implementado em `backend/prisma/schema.prisma`:

- categorias hierárquicas e activas;
- produtos centrais e unidades de medida;
- pedidos de inclusão de produtos com estado pendente/aprovado/rejeitado;
- províncias, distritos e localidades com hierarquia administrativa;
- instalações e áreas de fornecimento ligadas a fornecedores.

Migração aplicada na base PostgreSQL local:
`20261214135432_sprint_02_catalog_location`.

### S2-T002 — API inicial do catálogo

- leitura pública de categorias, produtos e localidades;
- escrita administrativa de categorias, produtos e localidades;
- pedidos autenticados de inclusão de produtos;
- validação de DTOs e auditoria das alterações administrativas.

## Limites

Ofertas, origem por oferta, disponibilidade, filtros públicos e pesquisa permanecem na S4. A revisão/aprovação operacional de pedidos será aprofundada nas tarefas administrativas seguintes.

## Evidências

| Validação | Resultado |
|---|---|
| `npm exec prisma validate` | PASS |
| `npm exec prisma migrate dev -- --name sprint_02_catalog_location` | PASS — aplicada em `comecio-db` |
| Teste unitário do serviço de catálogo | PASS — 2 testes |
| Teste HTTP real de catálogo e aprovação | PASS — `201/201/200/200/200` |
| `rtk npm --prefix backend test -- --runInBand src/catalog/catalog.integration.spec.ts` | PASS — 3 testes HTTP contra PostgreSQL local |
| Backend build | PASS |
| `rtk npm --prefix backend run prisma:validate` | PASS |
| `rtk npm --prefix backend run prisma:seed` | PASS — seed existente de papéis/permissões; não foram inventados dados de catálogo |
| Revisão/agência agy | BLOCKED — timeout após 2 minutos; ficheiro parcial foi revisto e corrigido pelo Codex |

## Pendências

- Aprovar um dataset inicial de categorias, produtos e localidades antes de criar seed de catálogo; a documentação actual só define tipos gerais e não valores concretos. Esta pendência não bloqueia o fecho do escopo técnico validado da S2.
- Repetir a validação em Docker quando o Docker Desktop estiver disponível.

## Resultado do marco

Os critérios técnicos da S2 foram satisfeitos, incluindo catálogo, localização, pedidos, autorização e testes HTTP contra PostgreSQL local. O proprietário validou a S2 em 2026-12-15. A sprint fica DONE; seed de dados de negócio e validação em Docker permanecem trabalho futuro.
