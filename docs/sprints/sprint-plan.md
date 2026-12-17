# Plano de 10 sprints

Estado: EXECUTING (S0–S7 DONE; S8 próxima) — sequência adoptada como guia técnico; datas, durações, capacidade e responsáveis permanecem PENDENTES DE APROVAÇÃO.  
Origem: proposta de execução apresentada pelo proprietário do projecto, alinhada com as Etapas 1–15 e com o documento mestre.

Este plano organiza a execução desde a preparação do ambiente até ao piloto e à preparação da expansão nacional. Não define datas, durações, estimativas ou conclusão automática. Cada sprint só passa a `DONE` com critérios, revisão e evidências aprovadas.

## Visão geral

| Sprint | Designação | Resultado principal |
|---|---|---|
| S0 | Fundação do projecto | Ambiente, estrutura e configuração |
| S1 | Base de dados e identidade | Modelo de dados, autenticação e permissões |
| S2 | Catálogo e localização | Categorias, produtos e geografia |
| S3 | Gestão de fornecedores | Registo e gestão de perfis |
| S4 | Ofertas e pesquisa | Produtos, filtros e pesquisa pública |
| S5 | Verificação | Validação de fornecedores |
| S6 | Denúncias e moderação | Fiscalização e ocorrências |
| S7 | Interface e operação | Painéis e experiência pública |
| S8 | Segurança e qualidade | Testes, auditorias e optimização |
| S9 | Lançamento e piloto | Piloto Maputo/Matola e preparação da expansão |

O “MVP nacional” é uma formulação proposta. No Word, o lançamento aprovado começa com piloto concentrado em Maputo e Matola, podendo captar fornecedores de outras províncias; a expansão nacional ocorre depois de demonstrada capacidade operacional.

## Processo obrigatório de cada sprint

1. Definir o objectivo e os requisitos abrangidos.
2. Decompor o trabalho em tarefas de produto, frontend, backend, dados, segurança, testes e operação.
3. Registar a análise técnica, dependências e riscos.
4. Implementar somente após os requisitos e critérios estarem revistos.
5. Criar primeiro os testes comportamentais e confirmar a falha RED esperada.
6. Implementar o mínimo até obter GREEN.
7. Refactorizar com os testes aprovados e executar a regressão completa.
8. Verificar os critérios de aceitação e a Definition of Done.
9. Actualizar a documentação, a matriz de rastreabilidade e o backlog.
10. Obter aprovação da sprint antes de avançar.

## Sprint S0 — Fundação do projecto

Objectivo: preparar o ambiente de desenvolvimento e a estrutura do monólito modular.

Tarefas propostas: configurar TypeScript, frontend, NestJS, PostgreSQL, Prisma, Docker, variáveis de ambiente sem segredos, Git, documentação técnica, linting, formatação, pipeline e ambientes de desenvolvimento, staging e produção. Criar a estrutura `domain`, `application`, `infrastructure` e `presentation`.

Nota: o Word regista Next.js; a proposta actual indica React + Vite. Esta decisão frontend deve ser formalmente resolvida antes da implementação. Ver [../architecture/stack.md](../architecture/stack.md).

Critérios de aceitação: o ambiente inicia de forma reproduzível; serviços e variáveis estão documentados; a pipeline valida o projecto; nenhum segredo está versionado; a decisão frontend está resolvida.

## Sprint S1 — Base de dados e identidade

Objectivo: estabelecer o modelo relacional, identidade, sessões e permissões.

Tarefas propostas: produzir DER físico, dicionário de dados e schema Prisma; criar migrações, UUIDs, FK, `UNIQUE`, `CHECK`, `NOT NULL` e histórico; implementar registo, autenticação, sessões HttpOnly, utilizadores, papéis, permissões, membros de fornecedores, autorização no servidor, auditoria e transacções críticas.

Critérios de aceitação: migrações reproduzíveis; integridade validada; acesso entre fornecedores isolado; permissões testadas no servidor; auditoria regista actor, acção, entidade, data, resultado e alterações quando aplicável.

## Sprint S2 — Catálogo e localização

Objectivo: criar o catálogo central e a geografia necessária para pesquisa e gestão.

Tarefas propostas: implementar categorias, subcategorias, produtos, unidades, pedidos de inclusão, províncias, distritos, localidades, instalações e áreas de fornecimento; representar alimentos, bebidas legalmente permitidas, rações, sementes, mudas/plântulas, fertilizantes e outros produtos aprovados; implementar origem `Nacional`, `Importado`, `Misto` e `Desconhecido` ao nível da oferta; distinguir origem declarada de verificada.

Critérios de aceitação: catálogo só é alterado por permissões autorizadas; pedidos de novos produtos aguardam aprovação; relações geográficas e de origem preservam integridade e histórico.

## Sprint S3 — Gestão de fornecedores

Objectivo: permitir registo, submissão e gestão de fornecedores formais e informais.

Tarefas propostas: implementar registo e perfis empresariais/individuais; suportar produtores agrícolas e pecuários, pescado, cooperativas, associações, indústria, transformadores, grossistas, distribuidores, importadores e retalhistas; permitir várias actividades, produtos, membros, instalações e áreas; implementar capacidade, modalidades de venda, contactos autorizados, preços opcionais, submissões, actualizações sujeitas a aprovação e gestão assistida.

Critérios de aceitação: cada fornecedor gere somente o seu âmbito; publicação inicial depende de aprovação; dados privados não aparecem no perfil público; alterações críticas ficam pendentes de revalidação quando aplicável.

## Sprint S4 — Ofertas e pesquisa

Objectivo: permitir publicação de ofertas e descoberta pública sem conta.

Tarefas propostas: associar produtos a fornecedores através de ofertas; pesquisar por fornecedor, produto e categoria; filtrar por localização, categoria, produto e origem; gerir disponibilidade actual e histórico; implementar paginação, indexação e ordenação por relevância; aplicar prioridade transparente a ofertas nacionais sem ocultar importadas compatíveis.

Critérios de aceitação: visitante pesquisa sem conta; resultados distinguem declaração e verificação; contactos/localizações são autorizados; desempenho é medido com dados representativos.

## Sprint S5 — Verificação

Objectivo: implementar verificação proporcional e revalidação.

Tarefas propostas: submeter documentos em object storage privado; implementar casos, verificações, decisões, responsáveis, datas, motivos e histórico; implementar estados registado, documentação submetida, em verificação, verificado, pendente de actualização, suspenso e rejeitado; aprovar, rejeitar, pedir actualizações e reabrir validação para alterações críticas.

Critérios de aceitação: documentos sensíveis não são públicos; transições são validadas; decisões antigas são preservadas; cada decisão é auditável; o estado público não é apresentado como garantia absoluta.

## Sprint S6 — Denúncias e moderação

Objectivo: implementar investigação, moderação, suspensão e recuperação de perfis.

Tarefas propostas: implementar denúncias autenticadas; registar motivo, descrição, evidências, estado, responsável e histórico; investigar, responder e moderar; controlar denúncias abusivas/repetitivas; suspender e reactivar conforme gravidade e risco; auditar decisões e notificações.

Critérios de aceitação: utilizador não autenticado não abre denúncia; investigação tem histórico; suspensão não apaga dados; decisões e evidências respeitam permissões. A formulação “denúncias públicas sem conta” fica rejeitada por contrariar a decisão aprovada da Etapa 11.

## Sprint S7 — Interface e operação

Objectivo: disponibilizar interfaces públicas, de fornecedores e administrativas.

Tarefas propostas: construir interface pública, pesquisa, perfis, área de fornecedores e painel administrativo; gerir categorias, produtos, utilizadores, fornecedores, verificações e denúncias; implementar notificações internas; Skeleton Screens, erros, validação de formulários e modo de manutenção; validar responsividade, acessibilidade e controlo administrativo durante manutenção.

Critérios de aceitação: fluxos essenciais funcionam em dispositivos prioritários; carregamento e erro são claros; dados privados não são expostos; manutenção apresenta aviso e previsão quando conhecida.

## Sprint S8 — Segurança e qualidade

Objectivo: validar segurança, integridade, desempenho, acessibilidade e recuperação antes do piloto.

Tarefas propostas: executar testes unitários, integração e ponta a ponta; testar API, autenticação, autorização, isolamento, validação, regras, chaves, restrições, transacções, concorrência e estados; configurar backups, WAL/PITR, cópia externa, retenção e recuperação; medir pesquisa, carregamento, disponibilidade e erros; executar auditorias de segurança, privacidade, acessibilidade, integridade e documentação.

Critérios de aceitação: não existem vulnerabilidades críticas/altas conhecidas; fluxos essenciais passam; não é conhecido acesso indevido a dados privados; recuperação foi testada; integridade validada; suporte e moderação operacionais.

## Sprint S9 — Lançamento e piloto

Objectivo: preparar produção, executar o piloto em Maputo/Matola e decidir a passagem à expansão.

Tarefas propostas: preparar produção, domínio, alojamento, backups, monitorização e suporte; recrutar e verificar fornecedores; validar perfis, contactos, termos e política de privacidade; testar com fornecedores/compradores reais; medir fornecedores activos, perfis completos, categorias, cobertura, pesquisas sem resultados, contactos, tempo de verificação, denúncias, custos, disponibilidade e erros; recolher feedback, corrigir problemas e preparar expansão por ondas.

Critérios de aceitação: gates de lançamento satisfeitos; operação, suporte e monitorização activos; críticos corrigidos; resultados do piloto documentados; decisão de expansão aprovada.

## Dependências

`S0 -> S1 -> S2 -> S3 -> S4 -> S5 -> S6 -> S7 -> S8 -> S9`.

Algumas tarefas podem ser preparadas em paralelo, mas não devemos publicar ou testar fluxos dependentes antes de existirem modelo de dados, autorização, critérios e evidência suficientes. A matriz completa está em [../roadmap/traceability.md](../roadmap/traceability.md).

## Definition of Done

- Requisito e decisão de origem estão identificados.
- Código, migração ou configuração estão revistos.
- Testes relevantes passam e têm evidência.
- A sequência TDD RED → GREEN → REFACTOR está demonstrada para cada comportamento implementado.
- A regressão completa foi executada depois da refactorização.
- Segurança, privacidade e permissões foram avaliadas.
- Documentação e rastreabilidade foram actualizadas.
- Não existem bloqueios críticos conhecidos sem registo.
- O proprietário aprova a sprint.

Sequência, duração, capacidade, responsáveis e datas permanecem `PENDENTES DE APROVAÇÃO`.
