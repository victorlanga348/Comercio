# Directório Nacional de Fornecedores Alimentares de Moçambique

Estado: S0 DONE; S1 DONE; S2 DONE; S3 DONE (`S3-T006` DONE); S4 DONE; S5 DONE; S6 DONE.  
Origem: decisões aprovadas das Etapas 1–15 e plano de 10 sprints adoptado como guia sequencial (`docs/sprints/sprint-plan.md`, com datas e capacidade pendentes de aprovação).

Este repositório contém a fundação técnica, a identidade, o catálogo/localização, a gestão de fornecedores, as ofertas/pesquisa pública, a verificação documental e as denúncias/moderação (S0–S6) concluídos no escopo validado. A Sprint S7 (interface e operação) é a etapa seguinte após aprovação da proposta correspondente. A documentação oficial está em [docs/README.md](docs/README.md).

## Estrutura

- `frontend/`: frontend React + Vite + TypeScript.
- `backend/`: backend NestJS + TypeScript.
- `backend/prisma/`: schema Prisma e modelo relacional do projecto.
- `docs/`: requisitos, decisões, rastreabilidade, qualidade e operação.

## Arranque

Consultar [docs/operations/DEV_STARTUP.md](docs/operations/DEV_STARTUP.md). Os módulos de autenticação, catálogo/localização, fornecedores, ofertas, pesquisa pública, verificação documental e denúncias/moderação estão implementados no backend; a interface web final e os painéis operacionais continuam na Sprint S7.
