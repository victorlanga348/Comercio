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
- Depois da validação explícita de cada sprint, a sprint deve ser preservada num commit identificável e publicada com push normal no branch autorizado. O push exige verificação de branch, diff, testes, ficheiros staged e ausência de segredos; falhas ficam registadas e não são contornadas com `force push`.

## Gate de validação do proprietário

Antes de qualquer alteração persistente, a proposta deve ser apresentada ao proprietário com o objectivo, escopo, sequência de implementação, ficheiros afectados, exclusões, dependências, riscos, critérios de aceitação, vantagens, desvantagens, mitigação de cada desvantagem, testes e documentação prevista. A implementação aguarda aprovação explícita.

Após a implementação, o agente deve apresentar o resultado real, as diferenças face à proposta, vantagens obtidas, desvantagens remanescentes, mitigações aplicadas, evidências de validação, pendências e estado de cada teste. Nenhuma tarefa ou sprint passa a concluída sem validação explícita do proprietário, sem substituir os gates técnicos e de segurança.

## Origem e revisão

Uso o documento mestre como fonte histórica primária. Em alterações futuras, registo versão, autor, data, motivo, impacto e documentos afectados. Registei a revisão inicial em [audits/project-review.md](audits/project-review.md).
