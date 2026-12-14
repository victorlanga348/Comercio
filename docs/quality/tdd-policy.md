# Política obrigatória de TDD

Estado: APPROVED para a implementação do projecto.  
Origem: regra de implementação aprovada pelo proprietário do projecto e estratégia de qualidade da Etapa 15.

## Regra principal

Uso TDD — Test-Driven Development — para orientar a implementação. O teste descreve primeiro o comportamento esperado; o código só é implementado depois de existir uma falha funcional verificável.

O ciclo obrigatório é:

`RED → GREEN → REFACTOR`

## RED — escrever o teste primeiro

Antes de alterar o código:

1. Defino um comportamento pequeno e verificável.
2. Escrevo um teste que descreve esse comportamento.
3. Executo o teste.
4. Confirmo que falha pela razão esperada.

Exemplo:

```ts
it('deve calcular o total com desconto', () => {
  expect(calcularTotal(100, 10)).toBe(90)
})
```

O teste deve falhar porque `calcularTotal` ainda não existe ou ainda não implementa a regra. Uma falha de sintaxe, dependência, configuração ou ambiente não conta como RED válido.

## GREEN — implementar o mínimo

Implemento apenas o necessário para o teste passar. Não acrescento funcionalidades que ainda não foram especificadas por testes.

Depois executo novamente e confirmo o resultado esperado. O código pode ser simples nesta fase; a prioridade é provar o comportamento.

## REFACTOR — melhorar com segurança

Com os testes aprovados:

- removo duplicação;
- melhoro nomes;
- simplifico a estrutura;
- extraio funções quando fizer sentido;
- corrijo problemas arquitecturais sem alterar o comportamento.

Depois da refactorização, executo os testes novamente para garantir que o comportamento não mudou.

## Incrementos pequenos

Divido cada requisito em comportamentos menores. Por exemplo:

```text
RED: aceita valor positivo
GREEN: implementa valor positivo
REFACTOR: melhora a função

RED: rejeita valor negativo
GREEN: adiciona validação
REFACTOR: extrai a regra de validação
```

## Regras de execução

- Não escrevo o teste depois da implementação para simular TDD.
- Testo comportamento, não detalhes internos desnecessários.
- Executo primeiro os testes afectados e depois a regressão completa.
- Não ignoro nem escondo testes falhados.
- Escolho testes unitários, integração e aceitação conforme o risco.
- Para cada bug, crio primeiro um teste que reproduz o problema; depois corrijo o código.
- Registo a evidência RED, GREEN e a regressão relevante na tarefa.

## Aplicação por camada

Aplico este método no backend, frontend, APIs, base de dados e integrações, adaptando o tipo de teste ao comportamento desenvolvido. Nenhuma tarefa pode ser marcada `DONE` sem testes e evidência compatíveis com o risco.

## Fluxo obrigatório

```text
Requisito
    ↓
Teste que falha funcionalmente
    ↓
Implementação mínima
    ↓
Teste aprovado
    ↓
Refactorização segura
    ↓
Regressão completa
```
