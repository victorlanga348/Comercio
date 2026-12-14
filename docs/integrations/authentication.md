# Autenticação

Estado: APPROVED; implementação: IN_PROGRESS. Origem: RF06 e secções 9–10.

Registo e login já usam passwords protegidas, sessões persistidas com tokens hash e cookies HttpOnly; `/auth/me` valida a sessão no servidor e `/auth/logout` revoga-a. As rotas de autenticação têm limitação básica de tentativas por IP/rota. Gestão de membros e autorização fina continuam nas tarefas seguintes. Recuperação de conta, MFA e política final de expiração de sessão: A CONFIRMAR. A expiração provisória da sessão é de 24 horas até essa decisão.
