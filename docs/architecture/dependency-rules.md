# Regras de dependência

Estado: CONSOLIDATED  
Origem: secção 10.1.

Controllers traduzem HTTP para comandos; regras de negócio ficam na aplicação/domínio; adaptadores concretos implementam contratos; domínio não depende de framework, ORM ou SDK externo. Alterações críticas usam transacções e eventos Outbox quando necessário.
