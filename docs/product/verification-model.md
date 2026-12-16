# Modelo de verificação

Estado: APPROVED / IMPLEMENTED (S5 DONE); critérios legais avançados: A CONFIRMAR antes da produção. Origem: secção 8 e aprovação S5 em 2026-12-16.

## Modelo implementado (S5)

- Verificação proporcional ao tipo/formalidade do fornecedor, mantendo separação estrita entre `Supplier.status` (publicação/operacionalidade) e `VerificationCase.status` (validade documental).
- Tipos documentais iniciais (`VerificationDocumentType`): `IDENTITY`, `TAX_OR_LICENSE`, `ADDRESS_PROOF`, `ASSOCIATION_STATUTE`, `OTHER`.
- Validação de upload e descarga no servidor (`PrivateFileStoragePort` + `LocalPrivateFileStorageAdapter` em dev/testes): allowlist MIME (`application/pdf`, `image/jpeg`, `image/png`), verificação de magic bytes, tamanho máximo `5 MB`, checksum SHA-256 validado na descarga, chaves UUID opacas e protecção contra symlinks/sobrescrita.
- Preservação histórica de documentos (`stored_files`, `verification_documents`), checks individuais (`verification_checks`) e decisões (`verification_decisions`), com protecção contra `UPDATE` em base de dados via trigger PostgreSQL.
- Projecção pública com aviso explícito (`PUBLIC_VERIFICATION_DISCLAIMER`) indicando que a verificação reflecte apenas as evidências analisadas na data indicada e **não constitui garantia absoluta** de qualidade, idoneidade ou cumprimento comercial.
