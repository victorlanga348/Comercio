# Autenticação

Estado: APPROVED; implementação da S1 + hardening `S3-T006`: DONE. Origem: RF06 e secções 9–10.

Registo e login já usam passwords protegidas (`scrypt`), sessões persistidas com tokens hash e cookies `HttpOnly` (`SameSite=Lax`, `Secure` em produção); `/auth/me` valida a sessão no servidor e `/auth/logout` revoga-a. As mutações HTTP são protegidas por `CsrfOriginGuard` global (`Origin`, `Referer` e `Sec-Fetch-Site`), `CORS_ORIGIN` validado explicitamente e `ValidationPipe` com `forbidNonWhitelisted`. As rotas de autenticação têm limitação em memória com evicção por IP/rota (`AuthRateLimitGuard`). Gestão de membros e autorização fina continuam nas tarefas seguintes. Recuperação de conta, MFA e política final de expiração de sessão: A CONFIRMAR. A expiração provisória da sessão é de 24 horas até essa decisão. Mitigação de timing oracle no login (dummy `scrypt`) e rate limiting distribuído ficam registados para a Sprint S8.
