# Backlog geral

Estado: PROPOSED; proposta de execução baseada no documento mestre. Sem estimativas aprovadas.
Origem: pendências das secções 23–24 e fases do roadmap.

| ID | Tipo | Item | Depende de | Estado |
|---|---|---|---|---|
| TASK-S0-001 | Fundação | Configurar UX React/Vite, server NestJS, TypeScript e estrutura modular. | DEC-13-02 | DONE |
| TASK-S0-002 | Fundação | Configurar PostgreSQL, Prisma, Docker, Compose e variáveis de ambiente. | TASK-S0-001 | DONE |
| TASK-S0-003 | Qualidade | Configurar build, teste de saúde, Jest, Prisma validate e gates iniciais. | TASK-S0-001/TASK-S0-002 | DONE |
| TASK-S0-004 | Documentação | Registar arranque, evidências e pendências da Sprint 0. | TASK-S0-001–003 | DONE |
| S0-T005 | Fecho | Revalidar a fundação, actualizar evidências e preparar S0 para validação do proprietário. | TASK-S0-001–004 | DONE |
| TASK-001 | Produto | Recuperar Etapas 1–10 e completar rastreabilidade. | acesso aos registos | BLOCKED |
| TASK-002 | Arquitectura | Fechar DER físico, dicionário e schema Prisma. | TASK-001 | DONE |
| TASK-003 | Segurança | Matriz de papéis, permissões e fluxos de sessão. | TASK-002 | DONE |
| S1-T003 | Fecho | Revalidar identidade, sessões, autorização e auditoria; documentar limites e pendências. | TASK-002/TASK-003 | DONE |
| S2-T003 | Fecho | Validar catálogo, localização, pedidos e autorização por HTTP; preparar o fecho documental da S2. | TASK-004 | DONE |
| S3-T001–S3-T005 | Fecho | Implementar e validar gestão de fornecedores, estados, privacidade, auditoria e alterações críticas. | S2-T003 | DONE — proprietário validou em 2026-12-15 |
| S3-T006 | Fecho | Hardening HTTP/CSRF/transacções, ESLint, Docker (`npm ci` + healthcheck) e sincronização documental pré-S4. | S3-T001–S3-T005 | DONE — proprietário validou em 2026-12-16 |
| S4-T001–S4-T007 | Sprint 4 | Ofertas, origem declarada/verificada, disponibilidade com histórico, CRUD de unidades/modalidades/instalações/áreas e pesquisa pública paginada. | S3-T006 | DONE — proprietário validou em 2026-12-16 |
| S5-T001–S5-T008 | Sprint 5 | Verificação documental privada, casos, checks/decisões, reabertura crítica e projecção pública com aviso. | S4-T001–S4-T007 | DONE — proprietário validou em 2026-12-16 |
| S6-T001–S6-T010 | Sprint 6 | Denúncias autenticadas, evidências privadas, investigação, respostas, moderação, suspensão/reactivação, controlo de abuso e notificações internas. | S5-T001–S5-T008 | DONE — proprietário validou em 2026-12-17 |
| S7-T001–S7-T010 | Sprint 7 | Enablers backend (`auth/me`, `suppliers/mine`, `admin/*`, manutenção `503`), frontend público, área do fornecedor, painel admin/moderação, notificações, Skeleton Screens e testes Vitest/RTL. | S6-T001–S6-T010 | DONE — proprietário validou em 2026-12-17 |
| TASK-004 | Backend | Módulos de fornecedores, catálogo, ofertas e origem. | TASK-002 | DONE — S2/S3/S4 validadas pelo proprietário em 2026-12-16 |
| TASK-005 | Frontend | Pesquisa pública, filtros e perfis responsivos. | TASK-004 | DONE — interface pública, fornecedor e administração validadas em 2026-12-17 |
| TASK-006 | Backend | Verificação, denúncias, moderação e auditoria. | TASK-003/TASK-004 | DONE — verificação S5 e denúncias/moderação S6 validadas em 2026-12-17 |
| TASK-007 | Operação | Object storage público/privado, ambientes e pipeline. | TASK-002 | BACKLOG |
| TASK-008 | Qualidade | Testes funcional, integração, segurança (inclui timing oracle no login, rate limit distribuído e auditoria formal), integridade e recuperação. | TASK-004–007 | BACKLOG |
| TASK-009 | Produto | Termos, privacidade, critérios e suporte. | validação legal | BLOCKED |
| TASK-010 | Lançamento | Piloto Maputo/Matola, medição e correcções. | TASK-008/009 | BACKLOG |
