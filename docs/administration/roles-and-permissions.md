# Papéis e permissões

Estado: APPROVED for the current S1 scope; future expansion remains pending. Origem: participantes do documento mestre e RF06/RF11.

| Papel | Âmbito recuperado |
|---|---|
| Visitante | Pesquisar e consultar perfis; denúncia apenas autenticada. |
| Membro de fornecedor | Gerir dados permitidos do fornecedor associado. |
| Moderador/verificador | Analisar verificações, denúncias e moderação delimitadas. |
| Administrador | Utilizadores, catálogo, fornecedores, verificações, denúncias, configuração e auditoria. |
| Comunidade | Sugerir fornecedor, sempre pendente de análise. |

## Matriz implementada na S1

| Capacidade | Visitante | Membro de fornecedor | Moderador/verificador | Administrador |
|---|---:|---:|---:|---:|
| Consultar catálogo público | Sim | Sim | Sim | Sim |
| Usar autenticação e sessão própria | Não | Sim | Sim | Sim |
| Gerir membros do próprio fornecedor | Não | OWNER/MANAGER | Não por papel global | Sim |
| Atribuir `OWNER` a um membro | Não | Não | Não | Sim |
| Alterar catálogo | Não | Não | Não | Sim |
| Rever pedidos de produto | Não | Não | Não | Sim |
| Consultar auditoria | Não | Não | Via permissão `audit.read` | Sim |

A autorização é verificada no servidor. O membro só pode gerir o fornecedor ao qual possui associação activa e papel `OWNER` ou `MANAGER`; o administrador global é identificado pelo papel `ADMIN`. O seed inicial está em `backend/prisma/seed.cjs`.

Continuam fora da S1: delegação avançada, separação de funções detalhada, MFA, recuperação de conta e permissões de moderador para fluxos de verificação/denúncia ainda não implementados.
