# Acções necessárias antes do desenvolvimento/lançamento

Estado: PROPOSED/PENDING APPROVAL. Origem: secção 23–24.

1. Recuperar decisões integrais das Etapas 1–10.
2. Fechar DER, dicionário, schema e estados.
3. Aprovar permissões e requisitos legais/documentais.
4. Validar retenção, infraestrutura, RPO/RTO, orçamento, equipa e calendário.
5. Preparar testes, suporte, incidentes, termos e política de privacidade.
6. Escolher fornecedor de object storage privado de produção (S3/GCS/R2 ou equivalente), configurar credenciais fora do repositório e aprovar políticas de retenção, eliminação e verificação antivírus antes de staging/produção (S5 usa `LocalPrivateFileStorageAdapter` apenas em dev/testes).

Nenhuma destas acções externas de negócio/infraestrutura foi fechada pela equipa técnica.
