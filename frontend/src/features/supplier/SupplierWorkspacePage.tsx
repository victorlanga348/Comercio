import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ConfirmModal } from '../../components/ConfirmModal'
import { FieldError } from '../../components/FieldError'
import { SkeletonSection } from '../../components/Skeleton'
import { useToast } from '../../components/ToastContext'
import { ApiError, apiRequest, downloadPrivateFile } from '../../lib/api/client'
import type {
  AvailabilityStatus,
  LocationItem,
  MySupplierSummary,
  OfferOrigin,
  ProductItem,
  ReportReason,
  ReportStatus,
  SalesModalityItem,
  SupplierStatus,
  SupplierTypeItem,
  UnitItem,
  VerificationStatus,
} from '../../lib/api/types'
import {
  AVAILABILITY_LABELS,
  ORIGIN_LABELS,
  REPORT_REASON_LABELS,
  REPORT_STATUS_LABELS,
  SUPPLIER_STATUS_LABELS,
  VERIFICATION_LABELS,
  formatDateTime,
} from '../../lib/labels'

interface ManagedSupplierDetail {
  id: string
  displayName: string
  legalName: string | null
  status: SupplierStatus
  contacts: Array<{ id: string; label: string; value: string; isPublic: boolean }>
  locations: Array<{
    id: string
    name: string
    address: string | null
    isPrimary: boolean
    isPublic: boolean
    location: LocationItem
  }>
  supplyAreas: Array<{ id: string; notes: string | null; location: LocationItem }>
  types: Array<{ supplierTypeId: string }>
}

interface ManagedOffer {
  id: string
  declaredOrigin: OfferOrigin
  verifiedOrigin: OfferOrigin | null
  availabilityStatus: AvailabilityStatus
  archivedAt: string | null
  product: ProductItem
  prices: Array<{ id: string; amount: string; currency: string; isPublic: boolean }>
  capacities: Array<{ id: string; quantity: string; unit: UnitItem }>
}

interface VerificationCaseView {
  id: string
  status: VerificationStatus
  currentReason: string | null
  reopenReason: string | null
  documents: Array<{
    id: string
    documentType: string
    submittedAt: string
    storedFile: { originalName: string; mimeType: string; sizeBytes: number }
  }>
  checks: Array<{ id: string; code: string; result: string; checkedAt: string }>
  decisions: Array<{
    id: string
    decisionType: string
    fromStatus: VerificationStatus
    toStatus: VerificationStatus
    reason: string | null
    decidedAt: string
  }>
}

interface SupplierReportItem {
  id: string
  reason: ReportReason
  status: ReportStatus
  moderatorSummary: string | null
  resolutionSummary: string | null
  hasEvidence: boolean
  evidenceCount: number
  canRespond: boolean
  responses: Array<{ id: string; authorType: string; body: string; createdAt: string }>
}

type WorkspaceTab = 'profile' | 'offers' | 'verification' | 'reports'

export function SupplierWorkspacePage() {
  const { pushToast } = useToast()

  const [suppliers, setSuppliers] = useState<MySupplierSummary[]>([])
  const [selectedId, setSelectedId] = useState<string>('')
  const [tab, setTab] = useState<WorkspaceTab>('profile')
  const [loadingList, setLoadingList] = useState(true)
  const [loadingDetail, setLoadingDetail] = useState(false)

  const [detail, setDetail] = useState<ManagedSupplierDetail | null>(null)
  const [offers, setOffers] = useState<ManagedOffer[]>([])
  const [verification, setVerification] = useState<VerificationCaseView | null>(null)
  const [supplierReports, setSupplierReports] = useState<SupplierReportItem[]>([])

  const [products, setProducts] = useState<ProductItem[]>([])
  const [locations, setLocations] = useState<LocationItem[]>([])
  const [units, setUnits] = useState<UnitItem[]>([])
  const [modalities, setModalities] = useState<SalesModalityItem[]>([])
  const [supplierTypes, setSupplierTypes] = useState<SupplierTypeItem[]>([])

  // Create supplier
  const [newDisplayName, setNewDisplayName] = useState('')
  const [newLegalName, setNewLegalName] = useState('')
  const [newSupplierErr, setNewSupplierErr] = useState<string>()

  // Edit profile
  const [editDisplayName, setEditDisplayName] = useState('')
  const [editLegalName, setEditLegalName] = useState('')

  // Contacts, Locations, Supply Areas
  const [contactLabel, setContactLabel] = useState('Telefone')
  const [contactValue, setContactValue] = useState('')
  const [contactPublic, setContactPublic] = useState(true)
  const [locId, setLocId] = useState('')
  const [locName, setLocName] = useState('')
  const [locPublic, setLocPublic] = useState(true)
  const [areaLocId, setAreaLocId] = useState('')
  const [selectedTypeId, setSelectedTypeId] = useState('')

  // New Offer
  const [offerProductId, setOfferProductId] = useState('')
  const [offerOrigin, setOfferOrigin] = useState<OfferOrigin>('NATIONAL')
  const [offerAvailability, setOfferAvailability] = useState<AvailabilityStatus>('AVAILABLE')
  const [offerPrice, setOfferPrice] = useState('')
  const [offerPricePublic, setOfferPricePublic] = useState(true)
  const [offerCapacityQty, setOfferCapacityQty] = useState('')
  const [offerCapacityUnitId, setOfferCapacityUnitId] = useState('')
  const [offerModalityIds, setOfferModalityIds] = useState<string[]>([])

  // Product suggestion
  const [reqProdName, setReqProdName] = useState('')
  const [reqProdDesc, setReqProdDesc] = useState('')

  // Verification upload
  const [docType, setDocType] = useState('TAX_OR_LICENSE')

  // Supplier response to report
  const [replyTextByReport, setReplyTextByReport] = useState<Record<string, string>>({})

  // ConfirmModal
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false)
  const [actionBusy, setActionBusy] = useState(false)

  const loadRefs = useCallback(async () => {
    const [prods, locs, u, mods, types] = await Promise.all([
      apiRequest<ProductItem[]>('/api/catalog/products').catch(() => []),
      apiRequest<LocationItem[]>('/api/catalog/locations').catch(() => []),
      apiRequest<UnitItem[]>('/api/catalog/units').catch(() => []),
      apiRequest<SalesModalityItem[]>('/api/catalog/sales-modalities').catch(() => []),
      apiRequest<SupplierTypeItem[]>('/api/suppliers/types').catch(() => []),
    ])
    setProducts(prods)
    setLocations(locs)
    setUnits(u)
    setModalities(mods)
    setSupplierTypes(types)
  }, [])

  const loadMySuppliers = useCallback(async () => {
    setLoadingList(true)
    try {
      const list = await apiRequest<MySupplierSummary[]>('/api/suppliers/mine')
      setSuppliers(list)
      setSelectedId((prev) => (prev && list.some((s) => s.id === prev) ? prev : list[0]?.id ?? ''))
    } catch (err) {
      pushToast('error', 'Erro ao carregar fornecedores', err instanceof ApiError ? err.message : undefined)
    } finally {
      setLoadingList(false)
    }
  }, [pushToast])

  const loadDetail = useCallback(
    async (supplierId: string) => {
      if (!supplierId) return
      setLoadingDetail(true)
      try {
        const [d, o, v, r] = await Promise.all([
          apiRequest<ManagedSupplierDetail>(`/api/suppliers/${supplierId}/manage`),
          apiRequest<ManagedOffer[]>(`/api/suppliers/${supplierId}/offers`).catch(() => []),
          apiRequest<VerificationCaseView>(`/api/suppliers/${supplierId}/verification`).catch(
            () => null,
          ),
          apiRequest<SupplierReportItem[]>(`/api/suppliers/${supplierId}/reports`).catch(() => []),
        ])
        setDetail(d)
        setEditDisplayName(d.displayName)
        setEditLegalName(d.legalName ?? '')
        setOffers(o)
        setVerification(v)
        setSupplierReports(r)
      } catch (err) {
        pushToast('error', 'Erro ao carregar dados do fornecedor', err instanceof ApiError ? err.message : undefined)
      } finally {
        setLoadingDetail(false)
      }
    },
    [pushToast],
  )

  useEffect(() => {
    void loadRefs()
    void loadMySuppliers()
  }, [loadRefs, loadMySuppliers])

  useEffect(() => {
    if (selectedId) {
      void loadDetail(selectedId)
    } else {
      setDetail(null)
    }
  }, [selectedId, loadDetail])

  const handleCreateSupplier = async (event: FormEvent) => {
    event.preventDefault()
    if (newDisplayName.trim().length < 2) {
      setNewSupplierErr('Indique o nome comercial (mínimo 2 caracteres).')
      return
    }
    setNewSupplierErr(undefined)
    try {
      const created = await apiRequest<{ id: string }>('/api/suppliers', {
        method: 'POST',
        body: JSON.stringify({
          displayName: newDisplayName.trim(),
          ...(newLegalName.trim() ? { legalName: newLegalName.trim() } : {}),
        }),
      })
      pushToast('success', 'Fornecedor criado em rascunho')
      setNewDisplayName('')
      setNewLegalName('')
      await loadMySuppliers()
      setSelectedId(created.id)
    } catch (err) {
      pushToast('error', 'Erro ao criar fornecedor', err instanceof ApiError ? err.message : undefined)
    }
  }

  const handleUpdateProfile = async (event: FormEvent) => {
    event.preventDefault()
    if (!detail) return
    try {
      await apiRequest(`/api/suppliers/${detail.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          displayName: editDisplayName.trim(),
          ...(editLegalName.trim() ? { legalName: editLegalName.trim() } : {}),
        }),
      })
      pushToast(
        'success',
        detail.status === 'APPROVED'
          ? 'Pedido de alteração submetido para aprovação'
          : 'Perfil actualizado',
      )
      await loadMySuppliers()
      await loadDetail(detail.id)
    } catch (err) {
      pushToast('error', 'Erro ao actualizar perfil', err instanceof ApiError ? err.message : undefined)
    }
  }

  const handleSubmitForApproval = async () => {
    if (!detail) return
    setActionBusy(true)
    try {
      await apiRequest(`/api/suppliers/${detail.id}/submit`, { method: 'POST' })
      pushToast('success', 'Fornecedor submetido para aprovação')
      setConfirmSubmitOpen(false)
      await loadMySuppliers()
      await loadDetail(detail.id)
    } catch (err) {
      pushToast('error', 'Erro na submissão', err instanceof ApiError ? err.message : undefined)
    } finally {
      setActionBusy(false)
    }
  }

  const handleAddContact = async (event: FormEvent) => {
    event.preventDefault()
    if (!detail || !contactValue.trim()) return
    try {
      await apiRequest(`/api/suppliers/${detail.id}/contacts`, {
        method: 'POST',
        body: JSON.stringify({
          label: contactLabel.trim(),
          value: contactValue.trim(),
          isPublic: contactPublic,
        }),
      })
      setContactValue('')
      pushToast('success', 'Contacto adicionado')
      await loadDetail(detail.id)
    } catch (err) {
      pushToast('error', 'Erro ao adicionar contacto', err instanceof ApiError ? err.message : undefined)
    }
  }

  const handleAddLocation = async (event: FormEvent) => {
    event.preventDefault()
    if (!detail || !locId || !locName.trim()) return
    try {
      await apiRequest(`/api/suppliers/${detail.id}/locations`, {
        method: 'POST',
        body: JSON.stringify({
          locationId: locId,
          name: locName.trim(),
          isPublic: locPublic,
        }),
      })
      setLocName('')
      pushToast('success', 'Instalação adicionada')
      await loadDetail(detail.id)
    } catch (err) {
      pushToast('error', 'Erro ao adicionar instalação', err instanceof ApiError ? err.message : undefined)
    }
  }

  const handleAddArea = async () => {
    if (!detail || !areaLocId) return
    try {
      await apiRequest(`/api/suppliers/${detail.id}/supply-areas`, {
        method: 'POST',
        body: JSON.stringify({ locationId: areaLocId }),
      })
      pushToast('success', 'Área de fornecimento associada')
      await loadDetail(detail.id)
    } catch (err) {
      pushToast('error', 'Erro ao associar área', err instanceof ApiError ? err.message : undefined)
    }
  }

  const handleAssignType = async () => {
    if (!detail || !selectedTypeId) return
    try {
      await apiRequest(`/api/suppliers/${detail.id}/types`, {
        method: 'POST',
        body: JSON.stringify({ supplierTypeId: selectedTypeId }),
      })
      pushToast('success', 'Tipo de fornecedor associado')
      await loadDetail(detail.id)
    } catch (err) {
      pushToast('error', 'Erro ao associar tipo', err instanceof ApiError ? err.message : undefined)
    }
  }

  const handleCreateOffer = async (event: FormEvent) => {
    event.preventDefault()
    if (!detail || !offerProductId) {
      pushToast('warning', 'Seleccione um produto do catálogo.')
      return
    }
    try {
      const payload: Record<string, unknown> = {
        productId: offerProductId,
        declaredOrigin: offerOrigin,
        availabilityStatus: offerAvailability,
        ...(offerModalityIds.length > 0 ? { modalityIds: offerModalityIds } : {}),
      }
      if (offerPrice.trim()) {
        payload.price = {
          amount: offerPrice.trim(),
          currency: 'MZN',
          isPublic: offerPricePublic,
        }
      }
      if (offerCapacityQty.trim() && offerCapacityUnitId) {
        payload.capacity = {
          quantity: offerCapacityQty.trim(),
          unitId: offerCapacityUnitId,
        }
      }
      await apiRequest(`/api/suppliers/${detail.id}/offers`, {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      setOfferPrice('')
      setOfferCapacityQty('')
      pushToast('success', 'Oferta criada')
      await loadDetail(detail.id)
    } catch (err) {
      pushToast('error', 'Erro ao criar oferta', err instanceof ApiError ? err.message : undefined)
    }
  }

  const handleRequestProduct = async (event: FormEvent) => {
    event.preventDefault()
    if (reqProdName.trim().length < 2) return
    try {
      await apiRequest('/api/catalog/product-requests', {
        method: 'POST',
        body: JSON.stringify({
          name: reqProdName.trim(),
          ...(reqProdDesc.trim() ? { description: reqProdDesc.trim() } : {}),
        }),
      })
      setReqProdName('')
      setReqProdDesc('')
      pushToast('success', 'Pedido de inclusão enviado para aprovação')
    } catch (err) {
      pushToast('error', 'Erro ao pedir inclusão', err instanceof ApiError ? err.message : undefined)
    }
  }

  const handleUploadVerificationDoc = async (file: File | undefined) => {
    if (!detail || !file) return
    const form = new FormData()
    form.set('documentType', docType)
    form.set('file', file)
    try {
      await apiRequest(`/api/suppliers/${detail.id}/verification/documents`, {
        method: 'POST',
        body: form,
      })
      pushToast('success', 'Documento submetido para verificação')
      await loadMySuppliers()
      await loadDetail(detail.id)
    } catch (err) {
      pushToast('error', 'Falha no envio documental', err instanceof ApiError ? err.message : undefined)
    }
  }

  const handleReplyReport = async (reportId: string) => {
    const body = replyTextByReport[reportId]?.trim() ?? ''
    if (body.length < 5) {
      pushToast('warning', 'A resposta deve ter pelo menos 5 caracteres.')
      return
    }
    try {
      await apiRequest(`/api/reports/${reportId}/responses`, {
        method: 'POST',
        body: JSON.stringify({ body }),
      })
      pushToast('success', 'Esclarecimento enviado à moderação')
      setReplyTextByReport((prev) => ({ ...prev, [reportId]: '' }))
      if (detail) await loadDetail(detail.id)
    } catch (err) {
      pushToast('error', 'Erro ao responder', err instanceof ApiError ? err.message : undefined)
    }
  }

  return (
    <div className="stack">
      <header className="page-header">
        <p className="eyebrow">Gestão de fornecedor</p>
        <h1>Área do Fornecedor</h1>
        <p className="lead">
          Gerir perfil, visibilidade pública de contactos e locais, ofertas, verificação documental
          e esclarecimentos de moderação.
        </p>
      </header>

      <div className="grid-2">
        <section className="panel stack-sm">
          <h3>Os meus fornecedores</h3>
          {loadingList ? (
            <SkeletonSection lines={3} />
          ) : suppliers.length === 0 ? (
            <p className="small muted">Ainda não gere nenhum fornecedor. Crie um ao lado.</p>
          ) : (
            <div className="field">
              <label htmlFor="supplier-selector">Seleccionar fornecedor</label>
              <select
                id="supplier-selector"
                className="select"
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.displayName} · {SUPPLIER_STATUS_LABELS[s.status]} ({s.membershipRole})
                  </option>
                ))}
              </select>
            </div>
          )}
        </section>

        <section className="panel stack-sm">
          <h3>Registar novo fornecedor</h3>
          <form className="form-grid" noValidate onSubmit={(e) => void handleCreateSupplier(e)}>
            <div className="field">
              <label htmlFor="new-sup-name">Nome comercial</label>
              <input
                id="new-sup-name"
                className={`input ${newSupplierErr ? 'input-invalid' : ''}`}
                value={newDisplayName}
                onChange={(e) => setNewDisplayName(e.target.value)}
              />
              <FieldError message={newSupplierErr} />
            </div>
            <div className="field">
              <label htmlFor="new-sup-legal">Nome legal (opcional)</label>
              <input
                id="new-sup-legal"
                className="input"
                value={newLegalName}
                onChange={(e) => setNewLegalName(e.target.value)}
              />
            </div>
            <div className="field-full">
              <button type="submit" className="btn btn-primary btn-sm">
                Criar fornecedor
              </button>
            </div>
          </form>
        </section>
      </div>

      {loadingDetail ? (
        <SkeletonSection lines={6} />
      ) : detail ? (
        <section className="panel stack">
          <div className="row-between">
            <div className="row">
              <h2>{detail.displayName}</h2>
              <span className={`badge ${detail.status === 'APPROVED' ? 'badge-ok' : 'badge-warn'}`}>
                {SUPPLIER_STATUS_LABELS[detail.status]}
              </span>
              {verification ? (
                <span className="badge badge-info">
                  Verificação: {VERIFICATION_LABELS[verification.status]}
                </span>
              ) : null}
            </div>
            {detail.status === 'DRAFT' || detail.status === 'REJECTED' ? (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setConfirmSubmitOpen(true)}
              >
                Submeter para aprovação
              </button>
            ) : null}
          </div>

          <div className="tabs" role="tablist" aria-label="Secções do fornecedor">
            {(
              [
                ['profile', 'Perfil, contactos e locais'],
                ['offers', `Ofertas (${offers.length})`],
                ['verification', 'Verificação documental'],
                ['reports', `Denúncias notificadas (${supplierReports.length})`],
              ] as Array<[WorkspaceTab, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                className={`tab-btn ${tab === key ? 'active' : ''}`}
                onClick={() => setTab(key)}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'profile' ? (
            <div className="stack">
              <form className="form-grid" noValidate onSubmit={(e) => void handleUpdateProfile(e)}>
                <div className="field">
                  <label htmlFor="edit-sup-name">Nome comercial</label>
                  <input
                    id="edit-sup-name"
                    className="input"
                    value={editDisplayName}
                    onChange={(e) => setEditDisplayName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="edit-sup-legal">Nome legal</label>
                  <input
                    id="edit-sup-legal"
                    className="input"
                    value={editLegalName}
                    onChange={(e) => setEditLegalName(e.target.value)}
                  />
                </div>
                <div className="field-full">
                  <button type="submit" className="btn btn-sm btn-primary">
                    {detail.status === 'APPROVED'
                      ? 'Solicitar alteração de identidade'
                      : 'Guardar dados'}
                  </button>
                </div>
              </form>

              <div className="grid-2">
                <div className="panel-alt stack-sm">
                  <h4>Contactos ({detail.contacts.length})</h4>
                  {detail.contacts.map((c) => (
                    <div key={c.id} className="row-between small">
                      <span>
                        <strong>{c.label}:</strong> {c.value} ({c.isPublic ? 'Público' : 'Privado'})
                      </span>
                      <div className="row">
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() =>
                            void apiRequest(`/api/suppliers/${detail.id}/contacts/${c.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ isPublic: !c.isPublic }),
                            }).then(() => loadDetail(detail.id))
                          }
                        >
                          {c.isPublic ? 'Ocultar' : 'Tornar público'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() =>
                            void apiRequest(`/api/suppliers/${detail.id}/contacts/${c.id}`, {
                              method: 'DELETE',
                            }).then(() => loadDetail(detail.id))
                          }
                        >
                          Remover
                        </button>
                      </div>
                    </div>
                  ))}
                  <form className="stack-sm" noValidate onSubmit={(e) => void handleAddContact(e)}>
                    <div className="form-grid">
                      <input
                        className="input"
                        aria-label="Etiqueta do contacto"
                        placeholder="Etiqueta"
                        value={contactLabel}
                        onChange={(e) => setContactLabel(e.target.value)}
                      />
                      <input
                        className="input"
                        aria-label="Valor do contacto"
                        placeholder="Telefone ou e-mail"
                        value={contactValue}
                        onChange={(e) => setContactValue(e.target.value)}
                      />
                    </div>
                    <label className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={contactPublic}
                        onChange={(e) => setContactPublic(e.target.checked)}
                      />
                      <span>Visível no perfil público</span>
                    </label>
                    <button type="submit" className="btn btn-sm">
                      Adicionar contacto
                    </button>
                  </form>
                </div>

                <div className="panel-alt stack-sm">
                  <h4>Instalações e Áreas</h4>
                  {detail.locations.map((loc) => (
                    <div key={loc.id} className="row-between small">
                      <span>
                        <strong>{loc.name}</strong> ({loc.location.name}) ·{' '}
                        {loc.isPublic ? 'Pública' : 'Privada'}
                      </span>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() =>
                          void apiRequest(`/api/suppliers/${detail.id}/locations/${loc.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ isPublic: !loc.isPublic }),
                          }).then(() => loadDetail(detail.id))
                        }
                      >
                        {loc.isPublic ? 'Ocultar' : 'Publicar'}
                      </button>
                    </div>
                  ))}

                  <form className="stack-sm" noValidate onSubmit={(e) => void handleAddLocation(e)}>
                    <div className="form-grid">
                      <select
                        className="select"
                        aria-label="Localidade administrativa"
                        value={locId}
                        onChange={(e) => setLocId(e.target.value)}
                      >
                        <option value="">Seleccionar localidade</option>
                        {locations.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.name} ({l.type})
                          </option>
                        ))}
                      </select>
                      <input
                        className="input"
                        aria-label="Nome da instalação"
                        placeholder="Armazém / Banca"
                        value={locName}
                        onChange={(e) => setLocName(e.target.value)}
                      />
                    </div>
                    <label className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={locPublic}
                        onChange={(e) => setLocPublic(e.target.checked)}
                      />
                      <span>Visível no perfil público</span>
                    </label>
                    <button type="submit" className="btn btn-sm">
                      Adicionar instalação
                    </button>
                  </form>

                  <div className="row">
                    <select
                      className="select"
                      aria-label="Área de fornecimento"
                      style={{ flex: '1 1 10rem' }}
                      value={areaLocId}
                      onChange={(e) => setAreaLocId(e.target.value)}
                    >
                      <option value="">Área de fornecimento</option>
                      {locations.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                    <button type="button" className="btn btn-sm" onClick={() => void handleAddArea()}>
                      Associar área
                    </button>
                  </div>

                  <div className="row">
                    <select
                      className="select"
                      aria-label="Tipo de fornecedor"
                      style={{ flex: '1 1 10rem' }}
                      value={selectedTypeId}
                      onChange={(e) => setSelectedTypeId(e.target.value)}
                    >
                      <option value="">Tipo de actividade</option>
                      {supplierTypes.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                    <button type="button" className="btn btn-sm" onClick={() => void handleAssignType()}>
                      Associar tipo
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {tab === 'offers' ? (
            <div className="stack">
              <form className="panel-alt form-grid" noValidate onSubmit={(e) => void handleCreateOffer(e)}>
                <div className="field">
                  <label htmlFor="offer-product">Produto</label>
                  <select
                    id="offer-product"
                    className="select"
                    value={offerProductId}
                    onChange={(e) => setOfferProductId(e.target.value)}
                  >
                    <option value="">Seleccionar produto</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="offer-origin">Origem declarada</label>
                  <select
                    id="offer-origin"
                    className="select"
                    value={offerOrigin}
                    onChange={(e) => setOfferOrigin(e.target.value as OfferOrigin)}
                  >
                    {Object.entries(ORIGIN_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="offer-avail">Disponibilidade inicial</label>
                  <select
                    id="offer-avail"
                    className="select"
                    value={offerAvailability}
                    onChange={(e) => setOfferAvailability(e.target.value as AvailabilityStatus)}
                  >
                    {Object.entries(AVAILABILITY_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="offer-price">Preço indicativo MZN (opcional)</label>
                  <input
                    id="offer-price"
                    className="input"
                    value={offerPrice}
                    onChange={(e) => setOfferPrice(e.target.value)}
                  />
                  <label className="checkbox-row small">
                    <input
                      type="checkbox"
                      checked={offerPricePublic}
                      onChange={(e) => setOfferPricePublic(e.target.checked)}
                    />
                    <span>Divulgar preço publicamente</span>
                  </label>
                </div>
                <div className="field">
                  <label htmlFor="offer-cap-qty">Capacidade ref. (opcional)</label>
                  <div className="row">
                    <input
                      id="offer-cap-qty"
                      className="input"
                      style={{ flex: '1 1 6rem' }}
                      value={offerCapacityQty}
                      onChange={(e) => setOfferCapacityQty(e.target.value)}
                    />
                    <select
                      className="select"
                      aria-label="Unidade da capacidade"
                      style={{ flex: '1 1 6rem' }}
                      value={offerCapacityUnitId}
                      onChange={(e) => setOfferCapacityUnitId(e.target.value)}
                    >
                      <option value="">Unidade</option>
                      {units.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.symbol}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="field field-full">
                  <span className="field-label">Modalidades de venda</span>
                  <div className="row">
                    {modalities.map((m) => (
                      <label key={m.id} className="checkbox-row small">
                        <input
                          type="checkbox"
                          checked={offerModalityIds.includes(m.id)}
                          onChange={(e) =>
                            setOfferModalityIds((prev) =>
                              e.target.checked ? [...prev, m.id] : prev.filter((id) => id !== m.id),
                            )
                          }
                        />
                        <span>{m.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <div className="field-full">
                  <button type="submit" className="btn btn-primary btn-sm">
                    Publicar oferta
                  </button>
                </div>
              </form>

              {offers.map((offer) => (
                <div key={offer.id} className="panel-alt row-between">
                  <div className="stack-sm">
                    <strong>{offer.product.name}</strong>
                    <span className="small muted">
                      Origem: {ORIGIN_LABELS[offer.verifiedOrigin ?? offer.declaredOrigin]} ·
                      Disponibilidade: {AVAILABILITY_LABELS[offer.availabilityStatus]} ·{' '}
                      {offer.archivedAt ? 'Arquivada' : 'Activa'}
                    </span>
                  </div>
                  <div className="row">
                    <select
                      aria-label={`Disponibilidade de ${offer.product.name}`}
                      className="select"
                      value={offer.availabilityStatus}
                      onChange={(e) =>
                        void apiRequest(`/api/suppliers/${detail.id}/offers/${offer.id}/availability`, {
                          method: 'POST',
                          body: JSON.stringify({ status: e.target.value }),
                        }).then(() => loadDetail(detail.id))
                      }
                    >
                      {Object.entries(AVAILABILITY_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() =>
                        void apiRequest(`/api/suppliers/${detail.id}/offers/${offer.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ archived: !offer.archivedAt }),
                        }).then(() => loadDetail(detail.id))
                      }
                    >
                      {offer.archivedAt ? 'Restaurar' : 'Arquivar'}
                    </button>
                  </div>
                </div>
              ))}

              <form className="panel-alt row" noValidate onSubmit={(e) => void handleRequestProduct(e)}>
                <input
                  className="input"
                  style={{ flex: '1 1 12rem' }}
                  aria-label="Sugerir novo produto ao catálogo"
                  placeholder="Sugerir novo produto em falta no catálogo..."
                  value={reqProdName}
                  onChange={(e) => setReqProdName(e.target.value)}
                />
                <input
                  className="input"
                  style={{ flex: '1 1 12rem' }}
                  aria-label="Descrição da sugestão de produto"
                  placeholder="Descrição breve (opcional)"
                  value={reqProdDesc}
                  onChange={(e) => setReqProdDesc(e.target.value)}
                />
                <button type="submit" className="btn btn-sm">
                  Pedir inclusão
                </button>
              </form>
            </div>
          ) : null}

          {tab === 'verification' ? (
            <div className="stack">
              <div className="panel-alt stack-sm">
                <div className="row">
                  <span className="badge badge-info">
                    Estado: {VERIFICATION_LABELS[verification?.status ?? 'REGISTERED']}
                  </span>
                </div>
                {verification?.currentReason ? (
                  <p className="small muted" style={{ margin: 0 }}>
                    Nota actual: {verification.currentReason}
                  </p>
                ) : null}
                <div className="row">
                  <select
                    className="select"
                    aria-label="Tipo de documento"
                    value={docType}
                    onChange={(e) => setDocType(e.target.value)}
                  >
                    <option value="IDENTITY">Documento de identidade</option>
                    <option value="TAX_OR_LICENSE">NUIT / Alvará / Licença</option>
                    <option value="ADDRESS_PROOF">Comprovativo de endereço</option>
                    <option value="ASSOCIATION_STATUTE">Estatuto de cooperativa/associação</option>
                    <option value="OTHER">Outro documento</option>
                  </select>
                  <input
                    type="file"
                    accept=".pdf,image/jpeg,image/png"
                    aria-label="Submeter documento de verificação"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      void handleUploadVerificationDoc(file)
                      e.target.value = ''
                    }}
                  />
                </div>
              </div>

              {verification?.documents.map((doc) => (
                <div key={doc.id} className="panel-alt row-between small">
                  <span>
                    <strong>{doc.documentType}</strong> · {doc.storedFile.originalName} (
                    {formatDateTime(doc.submittedAt)})
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      void downloadPrivateFile(
                        `/api/verification/documents/${doc.id}/download`,
                        doc.storedFile.originalName,
                      )
                    }
                  >
                    Descarregar
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          {tab === 'reports' ? (
            <div className="stack">
              {supplierReports.length === 0 ? (
                <p className="muted small">Sem ocorrências notificadas a este fornecedor.</p>
              ) : (
                supplierReports.map((rep) => (
                  <article key={rep.id} className="panel-alt stack-sm">
                    <div className="row-between">
                      <strong>{REPORT_REASON_LABELS[rep.reason]}</strong>
                      <span className="badge badge-warn">{REPORT_STATUS_LABELS[rep.status]}</span>
                    </div>
                    {rep.moderatorSummary ? (
                      <p className="small" style={{ margin: 0 }}>
                        <strong>Resumo da moderação:</strong> {rep.moderatorSummary}
                      </p>
                    ) : null}
                    {rep.resolutionSummary ? (
                      <p className="small muted" style={{ margin: 0 }}>
                        <strong>Desfecho:</strong> {rep.resolutionSummary}
                      </p>
                    ) : null}
                    {rep.responses.map((resp) => (
                      <div key={resp.id} className="panel small">
                        <strong>{resp.authorType}:</strong> {resp.body}
                      </div>
                    ))}
                    {rep.canRespond ? (
                      <div className="row">
                        <input
                          className="input"
                          style={{ flex: '1 1 14rem' }}
                          placeholder="Escrever esclarecimento formal..."
                          value={replyTextByReport[rep.id] ?? ''}
                          onChange={(e) =>
                            setReplyTextByReport((prev) => ({
                              ...prev,
                              [rep.id]: e.target.value,
                            }))
                          }
                        />
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          onClick={() => void handleReplyReport(rep.id)}
                        >
                          Enviar resposta
                        </button>
                      </div>
                    ) : null}
                  </article>
                ))
              )}
            </div>
          ) : null}
        </section>
      ) : null}

      <ConfirmModal
        open={confirmSubmitOpen}
        title="Submeter fornecedor para aprovação"
        description="Após submissão, a equipa administrativa irá rever o perfil antes da publicação pública."
        confirmLabel="Submeter"
        loading={actionBusy}
        onCancel={() => setConfirmSubmitOpen(false)}
        onConfirm={() => void handleSubmitForApproval()}
      />
    </div>
  )
}
