# Arquitectura de segurança

Estado: APPROVED; controlos parciais implementados (S1–S3 + `S3-T006`); auditoria formal (`docs/audits/security.md`): NOT_RUN até à S8. Origem: secção 9.

Autenticação/autorização no servidor, menor privilégio, separação de permissões, cookies HttpOnly (`Secure` em produção), protecção CSRF por `Origin`/`Referer`/`Sec-Fetch-Site`, `CORS_ORIGIN` validado, DTOs com `forbidNonWhitelisted`, passwords com `scrypt`, validação e queries parametrizadas, isolamento entre fornecedores, object storage privado para documentos sensíveis (S5), auditoria transaccional, dependências actualizadas e ambientes separados.

Dívidas registadas para a Sprint S8: mitigação de timing oracle em `AuthService.login`, rate limiting distribuído (o actual é em memória por processo) e auditoria formal de segurança.
