# S3-T001–T005 — Gestão de fornecedores

Estado: DONE  
Origem: Sprint S3, RF03–RF07, RF11 e RF18; proposta aprovada pelo proprietário em 2026-12-15.

## Objectivo

Permitir registo, submissão, gestão isolada e publicação aprovada de fornecedores, preservando privacidade e auditoria.

## Escopo

- perfis e estados de fornecedores;
- tipos de fornecedor sem seed de negócio;
- contactos com autorização de publicação;
- submissão, aprovação, rejeição, suspensão e reactivação;
- pedidos de alteração crítica;
- instalações (`SupplierLocation`) e áreas de fornecimento (`SupplierSupplyArea`) no modelo Prisma e nas leituras de fornecedor (CRUD dedicado transferido para a S4);
- membros existentes;
- testes unitários e HTTP reais contra PostgreSQL.

Ficam fora: ofertas, preços, capacidade por produto, disponibilidade e CRUD dedicado de unidades, instalações e áreas (S4); verificação documental (S5); interface final (S7); integrações externas e seeds de negócio. O hardening pós-revisão, a validação Docker e o fecho documental pré-S4 estão registados em [S3-T006](S3-T006-pre-s4-close.md).

## Dependências e riscos

S0, S1 e S2 concluídas. Os estados de verificação detalhados permanecem na S5. O perfil público usa allowlist para evitar exposição acidental.

## Critérios de aceitação

- publicação inicial nunca é automática;
- fornecedor só gere o próprio âmbito;
- perfil público mostra apenas fornecedores `APPROVED` e contactos autorizados;
- alterações críticas ficam pendentes;
- mutações administrativas e gestão assistida deixam auditoria;
- testes, build, Prisma validate e regressão passam.

## TDD e evidências

RED: testes de serviço e HTTP falham antes da implementação.  
GREEN: implementação mínima por fatia.  
REFACTOR: políticas de estado, autorização e serialização isoladas sem regressão.

