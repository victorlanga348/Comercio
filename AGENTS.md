# Instruções operacionais — Directório Nacional de Fornecedores Alimentares

## Escopo

Este repositório implementa um directório informativo de fornecedores e produtos alimentares em Moçambique. A fonte normativa é a documentação em `docs/`; o `README.md` é a entrada rápida. Não inventar funcionalidades, regras, campos ou integrações que não estejam aprovados ou explicitamente decididos durante a tarefa.

## Processo de desenvolvimento

- Codex é o agente principal: analisa, planeia, implementa, revê, testa e entrega.
- Em tarefas não triviais, pode consultar o Antigravity em modo somente leitura para análise ou revisão. Não delegar segredos, não permitir edições concorrentes e não declarar uma revisão sem resposta verificável.
- Trabalhar uma tarefa identificada de cada vez (`Sx-Txxx`), com escopo, dependências, riscos, critérios de aceitação e validação registados antes da implementação.
- Respeitar a sequência `S0 → S1 → S2 → S3 → S4 → S5 → S6 → S7 → S8 → S9` definida em `docs/sprints/sprint-plan.md`.
- Preservar alterações existentes do utilizador. Não usar `reset --hard`, `checkout --` ou outros comandos destrutivos.

### Participação obrigatória do proprietário

- O proprietário não deve ser tratado como aprovador passivo nem como “vibecoder”. Codex deve explicar o raciocínio, as alternativas e as consequências em linguagem clara, para permitir uma decisão informada.
- Antes de qualquer implementação, alteração de configuração, migração, instalação, commit ou outra mudança persistente, Codex deve apresentar uma proposta de validação contendo, no mínimo:
  - tarefa e objectivo exactos;
  - estado actual e contexto relevante;
  - tudo o que será feito, em sequência, incluindo ficheiros/módulos afectados;
  - o que ficará explicitamente fora do escopo;
  - dependências, pressupostos, riscos e critérios de aceitação;
  - vantagens esperadas;
  - desvantagens, custos e riscos residuais;
  - o que será feito para reduzir ou superar cada desvantagem;
  - testes, documentação e evidências que serão produzidos.
- A implementação só pode começar depois de o proprietário responder com aprovação explícita da proposta. Perguntas, comentários ou “parece bem” não contam como aprovação inequívoca; quando houver dúvida, pedir confirmação.
- Se a investigação revelar uma mudança de escopo, uma nova decisão de produto, um custo relevante ou uma consequência não prevista, parar e apresentar uma nova proposta para validação antes de continuar.
- Depois da implementação, Codex deve entregar um relatório comparando proposta e resultado: alterações realizadas, decisões tomadas, vantagens obtidas, desvantagens que permaneceram, mitigações aplicadas, testes com estado `PASS`, `FAIL`, `BLOCKED` ou `NOT_RUN`, documentação actualizada e pendências.
- Nenhuma tarefa, sprint ou decisão deve ser marcada como concluída sem validação explícita do proprietário. A validação do proprietário não substitui testes técnicos, revisão de segurança ou evidência operacional.
- Para tarefas apenas de leitura/auditoria, Codex pode investigar e reportar sem aprovação prévia para alterar o projecto; não pode transformar essa investigação em implementação sem passar pelo gate acima.

## Stack e arquitectura

- Frontend: React + Vite + TypeScript em `frontend/`.
- Backend: NestJS + TypeScript em `backend/`.
- Dados: PostgreSQL + Prisma; execução local via Docker Compose.
- Manter o monólito modular. Separar regras de domínio, aplicação, infraestrutura e apresentação quando o módulo crescer.
- Validar entradas no servidor, manter rotas e responsabilidades explícitas e não expor dados privados em respostas públicas.

## TDD e qualidade

Para alterações de comportamento, seguir `RED → GREEN → REFACTOR`: escrever o teste primeiro, confirmar a falha esperada, implementar o mínimo e refactorizar apenas com a regressão verde. Testes unitários não substituem testes de integração reais quando há base de dados, HTTP, autenticação ou autorização envolvidos.

Executar os scripts reais definidos nos `package.json`. Registar `PASS`, `FAIL`, `BLOCKED` ou `NOT_RUN` com comando, ambiente e motivo. Não declarar uma sprint concluída enquanto critérios, testes, documentação e revisão estiverem pendentes.

## Segurança e dados

- Nunca versionar `.env`, credenciais, tokens ou chaves; usar apenas `.env.example`.
- Sessões devem usar cookies HttpOnly e a autorização deve ser aplicada no servidor.
- Isolar dados entre fornecedores e preservar auditoria de operações relevantes.
- Usar PostgreSQL/Prisma reais nos fluxos de persistência; não substituir integrações obrigatórias por respostas estáticas.
- Registar bloqueios de serviços externos em `docs/external-actions/REQUIRED_ACTIONS.md`; nunca criar segredos fictícios.

## Git

- Fazer commits pequenos, identificáveis e limitados à tarefa concluída.
- Verificar `git status`, branch e ficheiros staged antes de commit.
- Nunca fazer force push. Push normal só quando fizer parte do pedido explícito do proprietário.
- Depois de cada sprint ser implementada, testada, documentada e validada explicitamente pelo proprietário, criar um commit limitado à sprint e executar `git push` normal para o branch autorizado.
- Antes do push, confirmar novamente branch, diff, testes, ficheiros staged e ausência de `.env`, credenciais, tokens ou chaves. Se houver ficheiros inesperados, conflitos, branch incorrecta ou falha no push, parar e comunicar; nunca fazer `force push`.

## Fecho obrigatório

Actualizar documentação e rastreabilidade afectadas, executar validações relevantes e listar pendências reais. Confirmar sempre: **Existe alguma alteração no projecto que não esteja reflectida em `/docs` ou no `README.md`?**
