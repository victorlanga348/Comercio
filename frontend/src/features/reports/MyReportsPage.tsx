import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { FieldError } from '../../components/FieldError'
import { SkeletonSection } from '../../components/Skeleton'
import { useToast } from '../../components/ToastContext'
import { ApiError, apiRequest, downloadPrivateFile } from '../../lib/api/client'
import type { ReportReason, ReportStatus } from '../../lib/api/types'
import { REPORT_REASON_LABELS, REPORT_STATUS_LABELS, formatDateTime } from '../../lib/labels'

interface ReporterReportView {
  id: string
  supplierId: string
  supplier?: { id: string; displayName: string; status: string }
  reason: ReportReason
  description: string
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
  status: ReportStatus
  resolutionSummary: string | null
  createdAt: string
  evidence: Array<{
    id: string
    description: string | null
    originalName: string
    mimeType: string
    sizeBytes: number
  }>
  responses: Array<{
    id: string
    authorType: string
    body: string
    createdAt: string
  }>
}

export function MyReportsPage() {
  const [searchParams] = useSearchParams()
  const { pushToast } = useToast()

  const [reports, setReports] = useState<ReporterReportView[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [supplierId, setSupplierId] = useState(searchParams.get('supplierId') ?? '')
  const [reason, setReason] = useState<ReportReason>('FALSE_OR_MISLEADING_INFO')
  const [severity, setSeverity] = useState<'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'>('MEDIUM')
  const [description, setDescription] = useState('')
  const [formErrors, setFormErrors] = useState<{ supplierId?: string; description?: string }>({})
  const [submitting, setSubmitting] = useState(false)

  const [followUpByReport, setFollowUpByReport] = useState<Record<string, string>>({})
  const [evidenceDescByReport, setEvidenceDescByReport] = useState<Record<string, string>>({})

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await apiRequest<ReporterReportView[]>('/api/reports/mine')
      setReports(data)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao carregar as suas denúncias.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault()
    const nextErrors: { supplierId?: string; description?: string } = {}
    if (!supplierId.trim()) {
      nextErrors.supplierId = 'Indique o UUID do fornecedor denunciado.'
    }
    if (description.trim().length < 10) {
      nextErrors.description = 'Descreva a ocorrência com pelo menos 10 caracteres.'
    }
    if (Object.keys(nextErrors).length > 0) {
      setFormErrors(nextErrors)
      return
    }

    setFormErrors({})
    setSubmitting(true)
    try {
      await apiRequest('/api/reports', {
        method: 'POST',
        body: JSON.stringify({
          supplierId: supplierId.trim(),
          reason,
          severity,
          description: description.trim(),
        }),
      })
      pushToast('success', 'Denúncia registada', 'A ocorrência seguiu para triagem privada.')
      setDescription('')
      await load()
    } catch (err) {
      pushToast('error', 'Erro ao submeter denúncia', err instanceof ApiError ? err.message : undefined)
    } finally {
      setSubmitting(false)
    }
  }

  const handleUploadEvidence = async (reportId: string, file: File | undefined) => {
    if (!file) {
      pushToast('warning', 'Seleccione um ficheiro PDF, JPEG ou PNG.')
      return
    }
    const form = new FormData()
    form.set('file', file)
    const note = evidenceDescByReport[reportId]?.trim()
    if (note) form.set('description', note)

    try {
      await apiRequest(`/api/reports/${reportId}/evidence`, {
        method: 'POST',
        body: form,
      })
      pushToast('success', 'Evidência anexada')
      setEvidenceDescByReport((prev) => ({ ...prev, [reportId]: '' }))
      await load()
    } catch (err) {
      pushToast('error', 'Falha no envio da evidência', err instanceof ApiError ? err.message : undefined)
    }
  }

  const handleFollowUp = async (reportId: string) => {
    const body = followUpByReport[reportId]?.trim() ?? ''
    if (body.length < 5) {
      pushToast('warning', 'O comentário deve ter pelo menos 5 caracteres.')
      return
    }
    try {
      await apiRequest(`/api/reports/${reportId}/responses`, {
        method: 'POST',
        body: JSON.stringify({ body }),
      })
      pushToast('success', 'Comentário registado')
      setFollowUpByReport((prev) => ({ ...prev, [reportId]: '' }))
      await load()
    } catch (err) {
      pushToast('error', 'Erro ao registar comentário', err instanceof ApiError ? err.message : undefined)
    }
  }

  return (
    <div className="stack">
      <header className="page-header">
        <p className="eyebrow">Fiscalização autenticada</p>
        <h1>As minhas denúncias</h1>
        <p className="lead">
          A sua identidade nunca é exposta ao fornecedor alvo nem ao público. Evidências são
          armazenadas de forma privada.
        </p>
      </header>

      <section className="panel stack">
        <h3>Submeter nova denúncia</h3>
        <form className="form-grid" noValidate onSubmit={(e) => void handleCreate(e)}>
          <div className="field">
            <label htmlFor="rep-supplier">ID do fornecedor (UUID)</label>
            <input
              id="rep-supplier"
              className={`input ${formErrors.supplierId ? 'input-invalid' : ''}`}
              placeholder="Cole ou abra a partir do perfil público"
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
            />
            <FieldError message={formErrors.supplierId} />
          </div>

          <div className="field">
            <label htmlFor="rep-reason">Motivo</label>
            <select
              id="rep-reason"
              className="select"
              value={reason}
              onChange={(e) => setReason(e.target.value as ReportReason)}
            >
              {Object.entries(REPORT_REASON_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="rep-severity">Gravidade percebida</label>
            <select
              id="rep-severity"
              className="select"
              value={severity}
              onChange={(e) =>
                setSeverity(e.target.value as 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL')
              }
            >
              <option value="LOW">Baixa</option>
              <option value="MEDIUM">Média</option>
              <option value="HIGH">Alta</option>
              <option value="CRITICAL">Crítica</option>
            </select>
          </div>

          <div className="field field-full">
            <label htmlFor="rep-desc">Descrição da ocorrência</label>
            <textarea
              id="rep-desc"
              className={`textarea ${formErrors.description ? 'input-invalid' : ''}`}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <FieldError message={formErrors.description} />
          </div>

          <div className="field-full">
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'A submeter...' : 'Submeter denúncia'}
            </button>
          </div>
        </form>
      </section>

      {loading ? (
        <SkeletonSection lines={5} />
      ) : error ? (
        <div className="alert alert-danger row-between" role="alert">
          <span>{error}</span>
          <button type="button" className="btn btn-sm" onClick={() => void load()}>
            Tentar novamente
          </button>
        </div>
      ) : reports.length === 0 ? (
        <section className="panel stack-sm">
          <h3>Ainda não submeteu denúncias</h3>
          <p className="muted small">Todas as denúncias submetidas com esta conta aparecerão aqui.</p>
        </section>
      ) : (
        <section className="stack">
          {reports.map((report) => {
            const isActive = ['SUBMITTED', 'TRIAGED', 'UNDER_INVESTIGATION', 'AWAITING_RESPONSE'].includes(
              report.status,
            )
            return (
              <article key={report.id} className="panel stack-sm">
                <div className="row-between">
                  <strong>{report.supplier?.displayName || report.supplierId}</strong>
                  <span className="badge badge-info">{REPORT_STATUS_LABELS[report.status]}</span>
                </div>
                <p className="small muted" style={{ margin: 0 }}>
                  {REPORT_REASON_LABELS[report.reason]} · Submetida em{' '}
                  {formatDateTime(report.createdAt)}
                </p>
                <p className="small" style={{ margin: 0 }}>
                  {report.description}
                </p>

                {report.resolutionSummary ? (
                  <div className="alert alert-info small">
                    <strong>Desfecho:</strong> {report.resolutionSummary}
                  </div>
                ) : null}

                {report.evidence.length > 0 ? (
                  <div className="row">
                    {report.evidence.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        className="btn btn-sm"
                        onClick={() =>
                          void downloadPrivateFile(
                            `/api/reports/${report.id}/evidence/${ev.id}/download`,
                            ev.originalName,
                          ).catch((err) =>
                            pushToast(
                              'error',
                              'Erro na descarga',
                              err instanceof ApiError ? err.message : undefined,
                            ),
                          )
                        }
                      >
                        Descarregar {ev.originalName}
                      </button>
                    ))}
                  </div>
                ) : null}

                {isActive && report.evidence.length < 5 ? (
                  <div className="panel-alt row">
                    <input
                      type="text"
                      className="input"
                      style={{ flex: '1 1 12rem' }}
                      placeholder="Nota opcional da evidência"
                      value={evidenceDescByReport[report.id] ?? ''}
                      onChange={(e) =>
                        setEvidenceDescByReport((prev) => ({
                          ...prev,
                          [report.id]: e.target.value,
                        }))
                      }
                    />
                    <input
                      type="file"
                      accept=".pdf,image/jpeg,image/png"
                      aria-label={`Anexar evidência à denúncia ${report.id}`}
                      onChange={(e) => {
                        const chosen = e.target.files?.[0]
                        void handleUploadEvidence(report.id, chosen)
                        e.target.value = ''
                      }}
                    />
                  </div>
                ) : null}

                {report.responses.length > 0 ? (
                  <div className="stack-sm">
                    <span className="small muted">Os seus comentários:</span>
                    {report.responses.map((resp) => (
                      <div key={resp.id} className="panel-alt small">
                        {resp.body}{' '}
                        <span className="muted">({formatDateTime(resp.createdAt)})</span>
                      </div>
                    ))}
                  </div>
                ) : null}

                {isActive ? (
                  <div className="row">
                    <input
                      type="text"
                      className="input"
                      style={{ flex: '1 1 14rem' }}
                      placeholder="Acrescentar esclarecimento..."
                      value={followUpByReport[report.id] ?? ''}
                      onChange={(e) =>
                        setFollowUpByReport((prev) => ({ ...prev, [report.id]: e.target.value }))
                      }
                    />
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => void handleFollowUp(report.id)}
                    >
                      Enviar comentário
                    </button>
                  </div>
                ) : null}
              </article>
            )
          })}
        </section>
      )}
    </div>
  )
}
