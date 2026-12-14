# Execução da Sprint S2 — Catálogo e localização

Estado: IN_PROGRESS  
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
| Backend build | PASS |

## Pendências

- Criar seed de geografia e catálogo inicial aprovado.
- Implementar revisão administrativa de pedidos de produto.
- Testar endpoints públicos e administrativos contra PostgreSQL real.
