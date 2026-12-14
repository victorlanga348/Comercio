# Governança documental

Estado: APPROVED  
Origem: requisitos da missão e documento mestre, secções “Como interpretar o estado” e “Pendências”.

## Estados documentais

`DRAFT` = trabalho inicial; `PROPOSED` = proposta sem aprovação histórica; `APPROVED` = decisão explicitamente confirmada; `IMPLEMENTED` = suportado por evidência de execução; `SUPERSEDED` = substituído por versão aprovada posterior.

## Regras

- Cada decisão, requisito, tarefa, sprint, teste e evidência recebe identificador único.
- Toda alteração em regras, arquitectura, dados ou segurança actualiza os documentos relacionados e regista a origem.
- Discussão, hipótese e meta não são aprovação.
- Campos desconhecidos ficam `A CONFIRMAR` ou `PENDENTE DE APROVAÇÃO`.
- Tarefas e sprints não passam a `DONE` sem evidência ligada.
- Implementações seguem obrigatoriamente o ciclo TDD `RED → GREEN → REFACTOR`; a política está em [quality/tdd-policy.md](quality/tdd-policy.md).

## Origem e revisão

Uso o documento mestre como fonte histórica primária. Em alterações futuras, registo versão, autor, data, motivo, impacto e documentos afectados. Registei a revisão inicial em [audits/project-review.md](audits/project-review.md).
