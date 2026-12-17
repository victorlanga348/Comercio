# Contratos de API

Estado: IMPLEMENTED_PARTIAL (S1–S7 implementadas no prefixo `/api`; auditoria global em S8).  
Origem: arquitectura REST/JSON, RF01–RF20 e entregas S1–S7.

## Convenções gerais

- Prefixo global: `/api`.
- Autenticação: cookie `HttpOnly` (`directorio_session`, `SameSite=Lax`, `Secure` em produção).
- Mutações autenticadas exigem `Origin`/`Referer` autorizado (`CsrfOriginGuard`) e validação estrita de DTO (`whitelist: true`, `forbidNonWhitelisted: true`).
- `401` (sessão ausente/inválida), `403` (sem permissão ou CSRF), `404` (não encontrado ou recurso privado oculto), `409` (conflito de unicidade/estado/duplicação/cooldown), `429` (limite de frequência excedido), `503` (modo de manutenção activo com `code: "MAINTENANCE_MODE"` e `estimatedEndAt?`).

## Endpoints S1–S3 (implementados)

- Autenticação: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`.
- Saúde: `GET /api/health`.
- Catálogo e geografia: `GET/POST /api/catalog/categories`, `GET/POST /api/catalog/products`, `GET/POST /api/catalog/locations`, `GET/POST/PATCH /api/catalog/product-requests`.
- Fornecedores e membros: `GET /api/suppliers/types`, `POST /api/suppliers/types`, `GET /api/suppliers/:supplierId` (público apenas quando `APPROVED`, allowlist de contactos e localizações públicas), `POST /api/suppliers`, `GET /api/suppliers/:supplierId/manage`, `PATCH /api/suppliers/:supplierId`, CRUD `contacts`, `types`, `members`, `submit`, `approve`, `reject`, `suspend`, `reactivate`, `change-requests`.

## Endpoints S4 (implementados)

### Catálogo e referências (`S4-T002`)

- `GET /api/catalog/units` — lista pública de unidades de medida.
- `POST /api/catalog/units` — criação administrativa (`name`, `symbol`).
- `GET /api/catalog/sales-modalities` — lista pública de modalidades de venda activas.
- `POST /api/catalog/sales-modalities` — criação administrativa (`name`, `slug`, `description?`).

### Instalações e áreas de fornecimento (`S4-T002`)

- `POST /api/suppliers/:supplierId/locations` — adiciona instalação (`locationId`, `name`, `address?`, `isPrimary?`, `isPublic?` com padrão `false`).
- `PATCH /api/suppliers/:supplierId/locations/:supplierLocationId` — actualiza instalação (inclui visibilidade pública `isPublic`).
- `DELETE /api/suppliers/:supplierId/locations/:supplierLocationId` — remove instalação.
- `POST /api/suppliers/:supplierId/supply-areas` — associa área administrativa de fornecimento (`locationId`, `notes?`).
- `DELETE /api/suppliers/:supplierId/supply-areas/:supplyAreaId` — remove área de fornecimento.

### Ofertas (`S4-T003` / `S4-T004`)

- `POST /api/suppliers/:supplierId/offers` — cria oferta (`productId`, `declaredOrigin`, `availabilityStatus?`, `notes?`, `price? { amount, currency, isPublic? }`, `capacity? { quantity, unitId, notes? }`, `modalityIds?`). Regista histórico inicial de disponibilidade.
- `GET /api/suppliers/:supplierId/offers` e `GET /api/suppliers/:supplierId/offers/:offerId` — gestão isolada ao fornecedor/admin.
- `PATCH /api/suppliers/:supplierId/offers/:offerId` — actualiza oferta ou arquiva/desarquiva (`archived`). Alteração de `declaredOrigin` limpa `verifiedOrigin`.
- `POST /api/suppliers/:supplierId/offers/:offerId/availability` — actualiza disponibilidade (`status`, `reason?`), usando bloqueio `FOR UPDATE` + índice único parcial para fechar o registo anterior (`effectiveTo`) e abrir novo registo histórico de forma atómica e segura sob concorrência.
- `PATCH /api/offers/:offerId/origin-verification` — atribuição administrativa de `verifiedOrigin` (`ADMIN`).
- `GET /api/public/offers/:offerId` — leitura pública sem conta; devolve `404` se o fornecedor não estiver `APPROVED`, se o produto estiver inactivo ou se a oferta estiver arquivada; expõe apenas contactos/localizações com `isPublic = true`, preço apenas se `isPublic = true`, `declaredOrigin`, `verifiedOrigin`, `originStatus` (`DECLARED` | `VERIFIED`) e histórico sanitizado de disponibilidade (`status`, `effectiveFrom`, `effectiveTo`), omitindo `notes` internas, `reason` e `changedByUserId`.

### Pesquisa pública sem conta (`S4-T005`)

- `GET /api/public/search` — consulta sem autenticação.
  - Filtros combináveis: `q`, `supplierId`, `productId`, `categoryId` (expande subcategorias activas), `locationId` (expande hierarquia administrativa e considera apenas `supplier_locations.is_public = true`), `supplyAreaLocationId` (expande hierarquia sobre `supplier_supply_areas`), `origin` (`NATIONAL` | `IMPORTED` | `MIXED` | `UNKNOWN` sobre `COALESCE(verifiedOrigin, declaredOrigin)`), `availability` (`AVAILABLE` | `UNAVAILABLE` | `UNKNOWN`).
  - Paginação e ordenação: `page` (padrão `1`), `pageSize` (`1..50`, padrão `20`), `sort` (`relevance` | `updatedAt`).
  - Resposta: `{ items, total, page, pageSize, hasNext, rankingPolicy }`, onde `rankingPolicy` é `national-priority-v1` (em `relevance`, prioriza compatibilidade textual + `NATIONAL` verificada > `NATIONAL` declarada > `MIXED` > `IMPORTED` > `UNKNOWN` + disponibilidade, sem ocultar ofertas importadas compatíveis) ou `updated-at-desc-v1`.

## Endpoints S5 (implementados)

- `GET /api/suppliers/:supplierId/verification` — consulta do estado e histórico de verificação pelo fornecedor (`OWNER`/`MANAGER`) ou `ADMIN`/`MODERATOR` (omitem-se `checks[].notes` e `storageKey` ao fornecedor).
- `POST /api/suppliers/:supplierId/verification/documents` — upload privado `multipart/form-data` (`file` até `5 MB`, `application/pdf` / `image/jpeg` / `image/png` com validação de magic bytes + SHA-256, `documentType`, `validUntil?`). Transita o caso activo para `DOCUMENTS_SUBMITTED`.
- `GET /api/verification/cases` e `GET /api/verification/cases/:caseId` — listagem e detalhe para `ADMIN`/`MODERATOR` (com filtro opcional `status`).
- `POST /api/verification/cases/:caseId/start-review` — inicia análise (`UNDER_REVIEW`, `ADMIN`/`MODERATOR`).
- `POST /api/verification/cases/:caseId/checks` — regista verificação individual imutável (`code`, `result`, `verificationDocumentId?`, `notes?`).
- `POST /api/verification/cases/:caseId/decide` — regista decisão formal (`APPROVE`, `REJECT`, `REQUEST_UPDATE`, `SUSPEND`, `REOPEN`) com `reason` obrigatório e bloqueio `FOR UPDATE`.
- `GET /api/verification/documents/:documentId/download` — descarga autenticada (`ADMIN`/`MODERATOR` ou `OWNER`/`MANAGER` do fornecedor) com `X-Content-Type-Options: nosniff` e `Cache-Control: private, no-store`.
- Projecção pública (`GET /api/suppliers/:supplierId`, `GET /api/public/offers/:offerId`, `GET /api/public/search`): inclui `verification: { status, verifiedAt, disclaimer }` sem documentos, motivos internos, checks ou chaves de storage.

## Endpoints S6 (implementados)

- `POST /api/reports` — submissão autenticada (`401` sem sessão) com `supplierId`, `reason`, `description` e `severity?`; controlo atómico de rate limit (`5/h` → `429`), duplicação activa (`409`) e cooldown de `24 h` (`409`).
- `GET /api/reports/mine` e `GET /api/reports/:reportId` — consulta estritamente isolada por actor (`REPORTER` sem notas/justificações internas, resumos dirigidos ao fornecedor, respostas brutas do fornecedor ou identidade de moderadores; `SUPPLIER` `OWNER`/`MANAGER` apenas se `supplierNotifiedAt IS NOT NULL` sem identidade do denunciante, descrição bruta, justificações internas ou evidências; `MODERATOR`/`ADMIN` com visão completa e `reusedInOtherReportsCount`; outros → `404`).
- `POST /api/reports/:reportId/evidence` e `GET /api/reports/:reportId/evidence/:evidenceId/download` — até 5 anexos privados (`5 MB`, `PDF`/`JPEG`/`PNG`, magic bytes + SHA-256) e descarga autenticada apenas por `reporter` ou `MODERATOR`/`ADMIN` com `X-Content-Type-Options: nosniff` e `Cache-Control: private, no-store` (`SUPPLIER` → `404`).
- `GET /api/suppliers/:supplierId/reports` — lista denúncias notificadas para `OWNER`/`MANAGER` (sanitizadas) ou todas para `MODERATOR`/`ADMIN`.
- `POST /api/reports/:reportId/responses` — resposta do fornecedor (`AWAITING_RESPONSE → UNDER_INVESTIGATION`) ou comentário complementar do denunciante enquanto activo.
- `GET /api/moderation/reports`, `GET /api/moderation/reports/:reportId`, `POST /api/moderation/reports/:reportId/triage`, `POST /api/moderation/reports/:reportId/investigation`, `POST /api/moderation/reports/:reportId/request-response`, `POST /api/moderation/reports/:reportId/decide`, `POST /api/moderation/reports/:reportId/close`, `GET /api/moderation/reports/:reportId/evidence/:evidenceId/download` — gestão transaccional (`MODERATOR`/`ADMIN`) com bloqueio `FOR UPDATE`, histórico imutável (`ModerationAction` + `AuditLog`) e impacto documental opcional (`NONE` | `SUSPEND_VERIFICATION` | `REOPEN_VERIFICATION`).
- `POST /api/moderation/suppliers/:supplierId/suspend` (`MODERATOR`/`ADMIN`) e `POST /api/moderation/suppliers/:supplierId/reactivate` (apenas `ADMIN`) — suspensão/reactivação operacional sem apagar dados.
- `GET /api/notifications` e `POST /api/notifications/:notificationId/read` — consulta e marcação de leitura isoladas por `recipientUserId`.

## Endpoints S7 (implementados)

- `GET /api/auth/me` e `POST /api/auth/login` — passam a incluir `user.roles` para composição da interface (autorização real permanece no servidor).
- `GET /api/suppliers/mine` — lista os fornecedores onde o utilizador autenticado possui associação `ACTIVE` (`membershipRole`, `verificationStatus`).
- `PATCH /api/catalog/categories/:categoryId` e `PATCH /api/catalog/products/:productId` — edição e activação/desactivação administrativa (`ADMIN`) com auditoria.
- `GET /api/system/maintenance` — consulta pública sem sessão (`enabled`, `message`, `estimatedEndAt`, `updatedAt`).
- `PATCH /api/admin/maintenance` (`ADMIN`) — activa/desactiva o modo de manutenção global (bypass exclusivo de `ADMIN` aplicado pelo `MaintenanceGuard` com `503 MAINTENANCE_MODE` aos restantes utilizadores).
- `GET /api/admin/suppliers` (`ADMIN`/`MODERATOR`) — listagem paginada por estado/pesquisa sem expor dados privados.
- `GET /api/admin/catalog/categories` e `GET /api/admin/catalog/products` (`ADMIN`) — listagens completas (activos e inactivos).
- `GET /api/admin/users`, `PATCH /api/admin/users/:userId/status`, `POST /api/admin/users/:userId/roles`, `DELETE /api/admin/users/:userId/roles/:roleCode`, `POST /api/admin/users/:userId/revoke-sessions` (`ADMIN`) — gestão administrativa de contas/papéis sem devolver `passwordHash` e com bloqueio de auto-suspensão ou auto-remoção de `ADMIN`.
