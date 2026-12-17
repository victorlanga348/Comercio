import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ConfirmModal } from '../../components/ConfirmModal'
import { SkeletonSection } from '../../components/Skeleton'
import { useToast } from '../../components/ToastContext'
import { ApiError, apiRequest, downloadPrivateFile } from '../../lib/api/client'
import type {
  CategoryItem,
  ProductItem,
  ReportReason,
  ReportStatus,
  SupplierStatus,
  VerificationStatus,
} from '../../lib/api/types'
import { useAuth } from '../../lib/auth/AuthContext'
import {
  REPORT_REASON_LABELS,
  REPORT_STATUS_LABELS,
  SUPPLIER_STATUS_LABELS,
  VERIFICATION_LABELS,
  formatDateTime,
} from '../../lib/labels'

type AdminTab = 'suppliers' | 'catalog' | 'verification' | 'moderation' | 'users' | 'maintenance'

interface AdminSupplierRow {
  id: string
  displayName: string
  legalName: string | null
  status: SupplierStatus
  verificationStatus: VerificationStatus
  verificationCaseId: string | null
  updatedAt: string
}

interface ChangeRequestRow {
  id: string
  supplierId: string
  status: string
  afterData: Record<string, unknown>
  createdAt: string
}

interface ProductRequestRow {
  id: string
  name: string
  description: string | null
  status: string
}

interface VerificationCaseRow {
  id: string
  supplierId: string
  status: VerificationStatus
  supplier?: { displayName: string }
  documents: Array<{
    id: string
    documentType: string
    storedFile: { originalName: string }
  }>
}

interface ModerationReportRow {
  id: string
  supplierId: string
  reason: ReportReason
  description: string
  severity: string
  status: ReportStatus
  supplier?: { displayName: string; status: SupplierStatus }
  reporter?: { fullName: string; email: string }
  evidence: Array<{
    id: string
    originalName: string
    reusedInOtherReportsCount: number
  }>
}

interface AdminUserRow {
  id: string
  email: string
  fullName: string
  status: 'ACTIVE' | 'SUSPENDED'
  roles: string[]
}

export function AdminDashboardPage() {
  const { isAdmin, maintenance, refreshMaintenance } = useAuth()
  const { pushToast } = useToast()

  const [tab, setTab] = useState<AdminTab>('suppliers')
  const [loading, setLoading] = useState(false)

  // Suppliers
  const [supplierStatusFilter, setSupplierStatusFilter] = useState<SupplierStatus | ''>('')
  const [supplierQ, setSupplierQ] = useState('')
  const [suppliers, setSuppliers] = useState<AdminSupplierRow[]>([])
  const [changeRequests, setChangeRequests] = useState<ChangeRequestRow[]>([])

  // Catalog
  const [categories, setCategories] = useState<CategoryItem[]>([])
  const [products, setProducts] = useState<ProductItem[]>([])
  const [productRequests, setProductRequests] = useState<ProductRequestRow[]>([])
  const [newCatName, setNewCatName] = useState('')
  const [newCatSlug, setNewCatSlug] = useState('')
  const [newProdCatId, setNewProdCatId] = useState('')
  const [newProdName, setNewProdName] = useState('')
  const [newProdSlug, setNewProdSlug] = useState('')

  // Verification
  const [cases, setCases] = useState<VerificationCaseRow[]>([])
  const [checkCode, setCheckCode] = useState('TAX_DOC')
  const [checkResult, setCheckResult] = useState<'PASS' | 'FAIL'>('PASS')
  const [verifyReasonByCase, setVerifyReasonByCase] = useState<Record<string, string>>({})

  // Moderation
  const [reports, setReports] = useState<ModerationReportRow[]>([])
  const [modPromptByReport, setModPromptByReport] = useState<Record<string, string>>({})
  const [modReasonByReport, setModReasonByReport] = useState<Record<string, string>>({})
  const [modResolutionByReport, setModResolutionByReport] = useState<Record<string, string>>({})
  const [modActionByReport, setModActionByReport] = useState<Record<string, string>>({})

  // Users
  const [users, setUsers] = useState<AdminUserRow[]>([])
  const [usersQ, setUsersQ] = useState('')

  // Maintenance
  const [maintEnabled, setMaintEnabled] = useState(maintenance.enabled)
  const [maintMessage, setMaintMessage] = useState(maintenance.message ?? '')
  const [maintEst, setMaintEst] = useState(
    maintenance.estimatedEndAt ? maintenance.estimatedEndAt.slice(0, 16) : '',
  )

  // Shared ConfirmModal
  const [confirmState, setConfirmState] = useState<{
    open: boolean
    title: string
    description: string
    danger?: boolean
    requireReason?: boolean
    action: (reason?: string) => Promise<void>
  } | null>(null)
  const [confirmBusy, setConfirmBusy] = useState(false)

  useEffect(() => {
    setMaintEnabled(maintenance.enabled)
    setMaintMessage(maintenance.message ?? '')
    setMaintEst(maintenance.estimatedEndAt ? maintenance.estimatedEndAt.slice(0, 16) : '')
  }, [maintenance])

  const loadSuppliers = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (supplierStatusFilter) params.set('status', supplierStatusFilter)
      if (supplierQ.trim()) params.set('q', supplierQ.trim())
      const [supData, crData] = await Promise.all([
        apiRequest<{ items: AdminSupplierRow[] }>(`/api/admin/suppliers?${params.toString()}`),
        isAdmin
          ? apiRequest<ChangeRequestRow[]>('/api/suppliers/change-requests').catch(() => [])
          : Promise.resolve([]),
      ])
      setSuppliers(supData.items)
      setChangeRequests(crData)
    } catch (err) {
      pushToast('error', 'Erro ao carregar fornecedores', err instanceof ApiError ? err.message : undefined)
    } finally {
      setLoading(false)
    }
  }, [supplierStatusFilter, supplierQ, isAdmin, pushToast])

  const loadCatalog = useCallback(async () => {
    if (!isAdmin) return
    setLoading(true)
    try {
      const [cats, prods, reqs] = await Promise.all([
        apiRequest<CategoryItem[]>('/api/admin/catalog/categories'),
        apiRequest<ProductItem[]>('/api/admin/catalog/products'),
        apiRequest<ProductRequestRow[]>('/api/catalog/product-requests'),
      ])
      setCategories(cats)
      setProducts(prods)
      setProductRequests(reqs)
    } catch (err) {
      pushToast('error', 'Erro ao carregar catálogo', err instanceof ApiError ? err.message : undefined)
    } finally {
      setLoading(false)
    }
  }, [isAdmin, pushToast])

  const loadCases = useCallback(async () => {
    setLoading(true)
    try {
      const data = await apiRequest<VerificationCaseRow[]>('/api/verification/cases')
      setCases(data)
    } catch (err) {
      pushToast('error', 'Erro ao carregar verificações', err instanceof ApiError ? err.message : undefined)
    } finally {
      setLoading(false)
    }
  }, [pushToast])

  const loadReports = useCallback(async () => {
    setLoading(true)
    try {
      const data = await apiRequest<ModerationReportRow[]>('/api/moderation/reports')
      setReports(data)
    } catch (err) {
      pushToast('error', 'Erro ao carregar denúncias', err instanceof ApiError ? err.message : undefined)
    } finally {
      setLoading(false)
    }
  }, [pushToast])

  const loadUsers = useCallback(async () => {
    if (!isAdmin) return
    setLoading(true)
    try {
      const qParam = usersQ.trim() ? `?q=${encodeURIComponent(usersQ.trim())}` : ''
      const data = await apiRequest<AdminUserRow[]>(`/api/admin/users${qParam}`)
      setUsers(data)
    } catch (err) {
      pushToast('error', 'Erro ao carregar utilizadores', err instanceof ApiError ? err.message : undefined)
    } finally {
      setLoading(false)
    }
  }, [isAdmin, usersQ, pushToast])

  useEffect(() => {
    if (tab === 'suppliers') void loadSuppliers()
    if (tab === 'catalog') void loadCatalog()
    if (tab === 'verification') void loadCases()
    if (tab === 'moderation') void loadReports()
    if (tab === 'users') void loadUsers()
  }, [tab, loadSuppliers, loadCatalog, loadCases, loadReports, loadUsers])

  const runConfirmed = async (reason?: string) => {
    if (!confirmState) return
    setConfirmBusy(true)
    try {
      await confirmState.action(reason)
      setConfirmState(null)
    } catch (err) {
      pushToast('error', 'Operação falhou', err instanceof ApiError ? err.message : undefined)
    } finally {
      setConfirmBusy(false)
    }
  }

  const handleSaveMaintenance = async (event: FormEvent) => {
    event.preventDefault()
    try {
      await apiRequest('/api/admin/maintenance', {
        method: 'PATCH',
        body: JSON.stringify({
          enabled: maintEnabled,
          message: maintMessage.trim() || null,
          estimatedEndAt: maintEst ? new Date(maintEst).toISOString() : null,
        }),
      })
      await refreshMaintenance()
      pushToast(
        'success',
        maintEnabled ? 'Modo de manutenção activado' : 'Modo de manutenção desactivado',
      )
    } catch (err) {
      pushToast('error', 'Erro ao actualizar manutenção', err instanceof ApiError ? err.message : undefined)
    }
  }

  return (
    <div className="stack">
      <header className="page-header">
        <p className="eyebrow">Operação administrativa e moderação</p>
        <h1>Painel Operacional</h1>
        <p className="lead">
          {isAdmin
            ? 'Perfil ADMIN: aprovação de fornecedores, catálogo, verificação, moderação, utilizadores e manutenção.'
            : 'Perfil MODERATOR: verificação documental, investigação e moderação de denúncias.'}
        </p>
      </header>

      <div className="tabs" role="tablist" aria-label="Áreas administrativas">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'suppliers'}
          className={`tab-btn ${tab === 'suppliers' ? 'active' : ''}`}
          onClick={() => setTab('suppliers')}
        >
          Fornecedores
        </button>
        {isAdmin ? (
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'catalog'}
            className={`tab-btn ${tab === 'catalog' ? 'active' : ''}`}
            onClick={() => setTab('catalog')}
          >
            Catálogo
          </button>
        ) : null}
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'verification'}
          className={`tab-btn ${tab === 'verification' ? 'active' : ''}`}
          onClick={() => setTab('verification')}
        >
          Verificação
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'moderation'}
          className={`tab-btn ${tab === 'moderation' ? 'active' : ''}`}
          onClick={() => setTab('moderation')}
        >
          Denúncias e Moderação
        </button>
        {isAdmin ? (
          <>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'users'}
              className={`tab-btn ${tab === 'users' ? 'active' : ''}`}
              onClick={() => setTab('users')}
            >
              Utilizadores
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'maintenance'}
              className={`tab-btn ${tab === 'maintenance' ? 'active' : ''}`}
              onClick={() => setTab('maintenance')}
            >
              Manutenção
            </button>
          </>
        ) : null}
      </div>

      {loading ? <SkeletonSection lines={5} /> : null}

      {tab === 'suppliers' && !loading ? (
        <section className="stack">
          <div className="panel form-grid">
            <div className="field">
              <label htmlFor="adm-sup-status">Estado</label>
              <select
                id="adm-sup-status"
                className="select"
                value={supplierStatusFilter}
                onChange={(e) => setSupplierStatusFilter(e.target.value as SupplierStatus | '')}
              >
                <option value="">Todos os estados</option>
                {Object.entries(SUPPLIER_STATUS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="adm-sup-q">Pesquisar</label>
              <input
                id="adm-sup-q"
                className="input"
                value={supplierQ}
                onChange={(e) => setSupplierQ(e.target.value)}
              />
            </div>
          </div>

          {suppliers.map((sup) => (
            <div key={sup.id} className="panel row-between">
              <div className="stack-sm">
                <strong>{sup.displayName}</strong>
                <span className="small muted">
                  Estado: {SUPPLIER_STATUS_LABELS[sup.status]} · Verificação:{' '}
                  {VERIFICATION_LABELS[sup.verificationStatus]} · Actualizado:{' '}
                  {formatDateTime(sup.updatedAt)}
                </span>
              </div>
              <div className="row">
                {isAdmin && sup.status === 'PENDING_APPROVAL' ? (
                  <>
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() =>
                        void apiRequest(`/api/suppliers/${sup.id}/approve`, { method: 'POST' }).then(
                          () => {
                            pushToast('success', 'Fornecedor aprovado')
                            void loadSuppliers()
                          },
                        )
                      }
                    >
                      Aprovar
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() =>
                        setConfirmState({
                          open: true,
                          title: `Rejeitar ${sup.displayName}`,
                          description: 'O fornecedor regressará a estado rejeitado.',
                          danger: true,
                          action: async () => {
                            await apiRequest(`/api/suppliers/${sup.id}/reject`, { method: 'POST' })
                            pushToast('info', 'Fornecedor rejeitado')
                            await loadSuppliers()
                          },
                        })
                      }
                    >
                      Rejeitar
                    </button>
                  </>
                ) : null}

                {sup.status === 'APPROVED' ? (
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={() =>
                      setConfirmState({
                        open: true,
                        title: `Suspender ${sup.displayName}`,
                        description: 'Oculta perfil e ofertas públicas sem apagar dados.',
                        danger: true,
                        requireReason: true,
                        action: async (reason) => {
                          await apiRequest(`/api/moderation/suppliers/${sup.id}/suspend`, {
                            method: 'POST',
                            body: JSON.stringify({ reason }),
                          })
                          pushToast('warning', 'Fornecedor suspenso')
                          await loadSuppliers()
                        },
                      })
                    }
                  >
                    Suspender
                  </button>
                ) : null}

                {isAdmin && sup.status === 'SUSPENDED' ? (
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() =>
                      setConfirmState({
                        open: true,
                        title: `Reactivar ${sup.displayName}`,
                        description: 'Volta a disponibilizar o fornecedor aprovado.',
                        requireReason: true,
                        action: async (reason) => {
                          await apiRequest(`/api/moderation/suppliers/${sup.id}/reactivate`, {
                            method: 'POST',
                            body: JSON.stringify({ reason }),
                          })
                          pushToast('success', 'Fornecedor reactivado')
                          await loadSuppliers()
                        },
                      })
                    }
                  >
                    Reactivar
                  </button>
                ) : null}
              </div>
            </div>
          ))}

          {isAdmin && changeRequests.length > 0 ? (
            <div className="panel stack-sm">
              <h3>Pedidos de alteração pendentes</h3>
              {changeRequests
                .filter((cr) => cr.status === 'PENDING')
                .map((cr) => (
                  <div key={cr.id} className="panel-alt row-between small">
                    <span>
                      Fornecedor {cr.supplierId} · {JSON.stringify(cr.afterData)}
                    </span>
                    <div className="row">
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() =>
                          void apiRequest(`/api/suppliers/change-requests/${cr.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ status: 'APPROVED' }),
                          }).then(() => loadSuppliers())
                        }
                      >
                        Aprovar
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() =>
                          void apiRequest(`/api/suppliers/change-requests/${cr.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ status: 'REJECTED' }),
                          }).then(() => loadSuppliers())
                        }
                      >
                        Rejeitar
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          ) : null}
        </section>
      ) : null}

      {tab === 'catalog' && isAdmin && !loading ? (
        <section className="stack">
          <div className="grid-2">
            <form
              className="panel stack-sm"
              noValidate
              onSubmit={(e) => {
                e.preventDefault()
                void apiRequest('/api/catalog/categories', {
                  method: 'POST',
                  body: JSON.stringify({ name: newCatName.trim(), slug: newCatSlug.trim() }),
                }).then(() => {
                  setNewCatName('')
                  setNewCatSlug('')
                  pushToast('success', 'Categoria criada')
                  void loadCatalog()
                })
              }}
            >
              <h3>Nova categoria</h3>
              <input
                className="input"
                placeholder="Nome"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
              />
              <input
                className="input"
                placeholder="slug-da-categoria"
                value={newCatSlug}
                onChange={(e) => setNewCatSlug(e.target.value)}
              />
              <button type="submit" className="btn btn-sm btn-primary">
                Criar categoria
              </button>
            </form>

            <form
              className="panel stack-sm"
              noValidate
              onSubmit={(e) => {
                e.preventDefault()
                void apiRequest('/api/catalog/products', {
                  method: 'POST',
                  body: JSON.stringify({
                    categoryId: newProdCatId,
                    name: newProdName.trim(),
                    slug: newProdSlug.trim(),
                  }),
                }).then(() => {
                  setNewProdName('')
                  setNewProdSlug('')
                  pushToast('success', 'Produto criado')
                  void loadCatalog()
                })
              }}
            >
              <h3>Novo produto</h3>
              <select
                className="select"
                value={newProdCatId}
                onChange={(e) => setNewProdCatId(e.target.value)}
              >
                <option value="">Categoria</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                className="input"
                placeholder="Nome do produto"
                value={newProdName}
                onChange={(e) => setNewProdName(e.target.value)}
              />
              <input
                className="input"
                placeholder="slug-do-produto"
                value={newProdSlug}
                onChange={(e) => setNewProdSlug(e.target.value)}
              />
              <button type="submit" className="btn btn-sm btn-primary">
                Criar produto
              </button>
            </form>
          </div>

          <div className="grid-2">
            <div className="panel stack-sm">
              <h4>Categorias ({categories.length})</h4>
              {categories.map((cat) => (
                <div key={cat.id} className="row-between small">
                  <span>
                    {cat.name} ({cat.isActive ? 'Activa' : 'Inactiva'})
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      void apiRequest(`/api/catalog/categories/${cat.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ isActive: !cat.isActive }),
                      }).then(() => loadCatalog())
                    }
                  >
                    {cat.isActive ? 'Desactivar' : 'Activar'}
                  </button>
                </div>
              ))}
            </div>

            <div className="panel stack-sm">
              <h4>Produtos ({products.length})</h4>
              {products.map((prod) => (
                <div key={prod.id} className="row-between small">
                  <span>
                    {prod.name} ({prod.isActive ? 'Activo' : 'Inactivo'})
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      void apiRequest(`/api/catalog/products/${prod.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ isActive: !prod.isActive }),
                      }).then(() => loadCatalog())
                    }
                  >
                    {prod.isActive ? 'Desactivar' : 'Activar'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {productRequests.length > 0 ? (
            <div className="panel stack-sm">
              <h4>Pedidos de inclusão de produtos</h4>
              {productRequests
                .filter((r) => r.status === 'PENDING')
                .map((req) => (
                  <div key={req.id} className="panel-alt row-between small">
                    <span>
                      <strong>{req.name}</strong> {req.description ? `— ${req.description}` : ''}
                    </span>
                    <div className="row">
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() =>
                          void apiRequest(`/api/catalog/product-requests/${req.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ status: 'APPROVED' }),
                          }).then(() => loadCatalog())
                        }
                      >
                        Aprovar
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() =>
                          void apiRequest(`/api/catalog/product-requests/${req.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ status: 'REJECTED' }),
                          }).then(() => loadCatalog())
                        }
                      >
                        Rejeitar
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          ) : null}
        </section>
      ) : null}

      {tab === 'verification' && !loading ? (
        <section className="stack">
          {cases.map((c) => (
            <article key={c.id} className="panel stack-sm">
              <div className="row-between">
                <strong>{c.supplier?.displayName || c.supplierId}</strong>
                <span className="badge badge-info">{VERIFICATION_LABELS[c.status]}</span>
              </div>

              {c.documents.length > 0 ? (
                <div className="row">
                  {c.documents.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      className="btn btn-sm"
                      onClick={() =>
                        void downloadPrivateFile(
                          `/api/verification/documents/${d.id}/download`,
                          d.storedFile.originalName,
                        )
                      }
                    >
                      {d.documentType}: {d.storedFile.originalName}
                    </button>
                  ))}
                </div>
              ) : null}

              <div className="row">
                {c.status === 'DOCUMENTS_SUBMITTED' || c.status === 'PENDING_UPDATE' ? (
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() =>
                      void apiRequest(`/api/verification/cases/${c.id}/start-review`, {
                        method: 'POST',
                      }).then(() => loadCases())
                    }
                  >
                    Iniciar análise
                  </button>
                ) : null}

                {c.status === 'UNDER_REVIEW' ? (
                  <>
                    <input
                      className="input"
                      style={{ flex: '0 1 10rem' }}
                      value={checkCode}
                      onChange={(e) => setCheckCode(e.target.value)}
                    />
                    <select
                      className="select"
                      style={{ flex: '0 1 8rem' }}
                      value={checkResult}
                      onChange={(e) => setCheckResult(e.target.value as 'PASS' | 'FAIL')}
                    >
                      <option value="PASS">PASS</option>
                      <option value="FAIL">FAIL</option>
                    </select>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() =>
                        void apiRequest(`/api/verification/cases/${c.id}/checks`, {
                          method: 'POST',
                          body: JSON.stringify({ code: checkCode, result: checkResult }),
                        }).then(() => {
                          pushToast('success', 'Check registado')
                          void loadCases()
                        })
                      }
                    >
                      Registar check
                    </button>
                  </>
                ) : null}
              </div>

              <div className="row">
                <input
                  className="input"
                  style={{ flex: '1 1 14rem' }}
                  placeholder="Motivo da decisão documental..."
                  value={verifyReasonByCase[c.id] ?? ''}
                  onChange={(e) =>
                    setVerifyReasonByCase((prev) => ({ ...prev, [c.id]: e.target.value }))
                  }
                />
                {(['APPROVE', 'REQUEST_UPDATE', 'REJECT', 'SUSPEND'] as const).map((action) => (
                  <button
                    key={action}
                    type="button"
                    className={`btn btn-sm ${action === 'APPROVE' ? 'btn-primary' : ''}`}
                    onClick={() =>
                      void apiRequest(`/api/verification/cases/${c.id}/decide`, {
                        method: 'POST',
                        body: JSON.stringify({
                          decisionType: action,
                          reason: verifyReasonByCase[c.id] || `Decisão ${action}`,
                        }),
                      })
                        .then(() => {
                          pushToast('success', `Decisão ${action} aplicada`)
                          void loadCases()
                        })
                        .catch((err) =>
                          pushToast('error', 'Erro', err instanceof ApiError ? err.message : undefined),
                        )
                    }
                  >
                    {action}
                  </button>
                ))}
              </div>
            </article>
          ))}
        </section>
      ) : null}

      {tab === 'moderation' && !loading ? (
        <section className="stack">
          {reports.map((rep) => (
            <article key={rep.id} className="panel stack-sm">
              <div className="row-between">
                <strong>
                  {rep.supplier?.displayName || rep.supplierId} · {REPORT_REASON_LABELS[rep.reason]}
                </strong>
                <span className="badge badge-warn">{REPORT_STATUS_LABELS[rep.status]}</span>
              </div>
              <p className="small muted" style={{ margin: 0 }}>
                Denunciante: {rep.reporter?.fullName || '—'} · Gravidade: {rep.severity}
              </p>
              <p className="small" style={{ margin: 0 }}>
                {rep.description}
              </p>

              {rep.evidence.length > 0 ? (
                <div className="row">
                  {rep.evidence.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      className="btn btn-sm"
                      onClick={() =>
                        void downloadPrivateFile(
                          `/api/moderation/reports/${rep.id}/evidence/${ev.id}/download`,
                          ev.originalName,
                        )
                      }
                    >
                      {ev.originalName}
                      {ev.reusedInOtherReportsCount > 0
                        ? ` (reutilizada ${ev.reusedInOtherReportsCount}x)`
                        : ''}
                    </button>
                  ))}
                </div>
              ) : null}

              <div className="row">
                {rep.status === 'SUBMITTED' ? (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      void apiRequest(`/api/moderation/reports/${rep.id}/triage`, {
                        method: 'POST',
                        body: JSON.stringify({}),
                      }).then(() => loadReports())
                    }
                  >
                    Triar
                  </button>
                ) : null}
                {rep.status === 'SUBMITTED' || rep.status === 'TRIAGED' ? (
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() =>
                      void apiRequest(`/api/moderation/reports/${rep.id}/investigation`, {
                        method: 'POST',
                        body: JSON.stringify({ action: 'START' }),
                      }).then(() => loadReports())
                    }
                  >
                    Iniciar investigação
                  </button>
                ) : null}
              </div>

              {rep.status === 'TRIAGED' || rep.status === 'UNDER_INVESTIGATION' ? (
                <div className="row">
                  <input
                    className="input"
                    style={{ flex: '1 1 14rem' }}
                    placeholder="Resumo sanitizado para solicitar resposta ao fornecedor..."
                    value={modPromptByReport[rep.id] ?? ''}
                    onChange={(e) =>
                      setModPromptByReport((prev) => ({ ...prev, [rep.id]: e.target.value }))
                    }
                  />
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      const summary = modPromptByReport[rep.id]?.trim() ?? ''
                      if (summary.length < 5) {
                        pushToast('warning', 'Resumo mínimo de 5 caracteres.')
                        return
                      }
                      void apiRequest(`/api/moderation/reports/${rep.id}/request-response`, {
                        method: 'POST',
                        body: JSON.stringify({ moderatorSummary: summary, promptBody: summary }),
                      }).then(() => loadReports())
                    }}
                  >
                    Pedir resposta
                  </button>
                </div>
              ) : null}

              {rep.status === 'UNDER_INVESTIGATION' || rep.status === 'AWAITING_RESPONSE' ? (
                <div className="form-grid panel-alt">
                  <select
                    className="select"
                    aria-label="Decisão da denúncia"
                    value={modActionByReport[rep.id] ?? 'NO_ACTION'}
                    onChange={(e) =>
                      setModActionByReport((prev) => ({ ...prev, [rep.id]: e.target.value }))
                    }
                  >
                    <option value="NO_ACTION">Sem medida</option>
                    <option value="WARNING">Advertência</option>
                    <option value="REQUEST_CORRECTION">Pedir correcção</option>
                    <option value="SUSPEND_SUPPLIER">Suspender fornecedor</option>
                    <option value="DISMISS">Arquivar (sem fundamento)</option>
                    <option value="MARK_DUPLICATE">Duplicada</option>
                    <option value="MARK_ABUSIVE">Abusiva</option>
                  </select>
                  <input
                    className="input"
                    placeholder="Justificação interna (obrigatória)"
                    value={modReasonByReport[rep.id] ?? ''}
                    onChange={(e) =>
                      setModReasonByReport((prev) => ({ ...prev, [rep.id]: e.target.value }))
                    }
                  />
                  <input
                    className="input"
                    placeholder="Resumo de desfecho sanitizado (opcional)"
                    value={modResolutionByReport[rep.id] ?? ''}
                    onChange={(e) =>
                      setModResolutionByReport((prev) => ({ ...prev, [rep.id]: e.target.value }))
                    }
                  />
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() =>
                      void apiRequest(`/api/moderation/reports/${rep.id}/decide`, {
                        method: 'POST',
                        body: JSON.stringify({
                          actionType: modActionByReport[rep.id] ?? 'NO_ACTION',
                          reason: modReasonByReport[rep.id] || 'Decisão registada em painel.',
                          ...(modResolutionByReport[rep.id]?.trim()
                            ? { resolutionSummary: modResolutionByReport[rep.id].trim() }
                            : {}),
                        }),
                      })
                        .then(() => {
                          pushToast('success', 'Decisão registada')
                          void loadReports()
                        })
                        .catch((err) =>
                          pushToast('error', 'Erro', err instanceof ApiError ? err.message : undefined),
                        )
                    }
                  >
                    Decidir
                  </button>
                </div>
              ) : null}
            </article>
          ))}
        </section>
      ) : null}

      {tab === 'users' && isAdmin && !loading ? (
        <section className="stack">
          <div className="panel row">
            <input
              className="input"
              style={{ flex: '1 1 16rem' }}
              placeholder="Filtrar utilizadores por nome ou e-mail..."
              value={usersQ}
              onChange={(e) => setUsersQ(e.target.value)}
            />
            <button type="button" className="btn btn-sm" onClick={() => void loadUsers()}>
              Filtrar
            </button>
          </div>
          {users.map((u) => (
            <div key={u.id} className="panel row-between small">
              <div>
                <strong>{u.fullName}</strong> ({u.email}) · Estado: {u.status} · Papéis:{' '}
                {u.roles.length > 0 ? u.roles.join(', ') : 'Comum'}
              </div>
              <div className="row">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() =>
                    void apiRequest(
                      `/api/admin/users/${u.id}/roles${u.roles.includes('MODERATOR') ? '/MODERATOR' : ''}`,
                      u.roles.includes('MODERATOR')
                        ? { method: 'DELETE' }
                        : { method: 'POST', body: JSON.stringify({ roleCode: 'MODERATOR' }) },
                    ).then(() => loadUsers())
                  }
                >
                  {u.roles.includes('MODERATOR') ? 'Remover MODERATOR' : 'Tornar MODERATOR'}
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${u.status === 'ACTIVE' ? 'btn-danger' : 'btn-primary'}`}
                  onClick={() =>
                    setConfirmState({
                      open: true,
                      title: `${u.status === 'ACTIVE' ? 'Suspender' : 'Reactivar'} ${u.fullName}`,
                      description: 'Altera acesso e revoga sessões em caso de suspensão.',
                      danger: u.status === 'ACTIVE',
                      requireReason: true,
                      action: async (reason) => {
                        await apiRequest(`/api/admin/users/${u.id}/status`, {
                          method: 'PATCH',
                          body: JSON.stringify({
                            status: u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
                            reason,
                          }),
                        })
                        pushToast('success', 'Estado do utilizador actualizado')
                        await loadUsers()
                      },
                    })
                  }
                >
                  {u.status === 'ACTIVE' ? 'Suspender' : 'Activar'}
                </button>
              </div>
            </div>
          ))}
        </section>
      ) : null}

      {tab === 'maintenance' && isAdmin ? (
        <section className="panel stack">
          <h3>Controlo do Modo de Manutenção</h3>
          <div className="alert alert-warn small">
            Administradores autenticados mantêm acesso operacional (bypass no servidor) para gerir e
            desactivar a manutenção.
          </div>
          <form className="stack" noValidate onSubmit={(e) => void handleSaveMaintenance(e)}>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={maintEnabled}
                onChange={(e) => setMaintEnabled(e.target.checked)}
              />
              <span>Activar modo de manutenção global</span>
            </label>
            <div className="field">
              <label htmlFor="maint-msg">Aviso público aos utilizadores</label>
              <textarea
                id="maint-msg"
                className="textarea"
                value={maintMessage}
                onChange={(e) => setMaintMessage(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="maint-est">Previsão de retoma (opcional)</label>
              <input
                id="maint-est"
                type="datetime-local"
                className="input"
                value={maintEst}
                onChange={(e) => setMaintEst(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary">
              Guardar configuração de manutenção
            </button>
          </form>
        </section>
      ) : null}

      <ConfirmModal
        open={Boolean(confirmState?.open)}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        danger={confirmState?.danger}
        requireReason={confirmState?.requireReason}
        loading={confirmBusy}
        onCancel={() => setConfirmState(null)}
        onConfirm={(reason) => runConfirmed(reason)}
      />
    </div>
  )
}
