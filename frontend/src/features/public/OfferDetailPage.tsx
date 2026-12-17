import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { SkeletonSection } from '../../components/Skeleton'
import { ApiError, apiRequest } from '../../lib/api/client'
import type { PublicOfferDetail } from '../../lib/api/types'
import {
  AVAILABILITY_LABELS,
  ORIGIN_LABELS,
  VERIFICATION_LABELS,
  formatDateTime,
} from '../../lib/labels'

export function OfferDetailPage() {
  const { offerId } = useParams<{ offerId: string }>()
  const [offer, setOffer] = useState<PublicOfferDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!offerId) return
    setLoading(true)
    setError(null)
    try {
      const data = await apiRequest<PublicOfferDetail>(`/api/public/offers/${offerId}`)
      setOffer(data)
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Não foi possível carregar os detalhes da oferta.',
      )
    } finally {
      setLoading(false)
    }
  }, [offerId])

  useEffect(() => {
    void load()
  }, [load])

  if (loading) return <SkeletonSection lines={6} />

  if (error || !offer) {
    return (
      <section className="panel stack-sm" role="alert">
        <h2>Oferta não disponível</h2>
        <p className="muted">{error || 'A oferta não foi encontrada ou está oculta.'}</p>
        <Link to="/" className="btn btn-sm btn-primary">
          Voltar à pesquisa
        </Link>
      </section>
    )
  }

  const effectiveOrigin = offer.verifiedOrigin ?? offer.declaredOrigin

  return (
    <div className="stack">
      <header className="page-header">
        <p className="eyebrow">Detalhe público da oferta</p>
        <h1>{offer.product.name}</h1>
        <p className="lead">
          Fornecedor:{' '}
          <Link to={`/fornecedores/${offer.supplier.id}`}>{offer.supplier.displayName}</Link>
        </p>
      </header>

      <div className="alert alert-info stack-sm">
        <div className="row">
          <span className="badge badge-info">
            Origem efectiva: {ORIGIN_LABELS[effectiveOrigin]} (
            {offer.originStatus === 'VERIFIED' ? 'Verificada pela plataforma' : 'Declarada pelo fornecedor'})
          </span>
          <span className="badge">{AVAILABILITY_LABELS[offer.availabilityStatus]}</span>
          <span className="badge">
            Verificação do fornecedor: {VERIFICATION_LABELS[offer.supplier.verification.status]}
          </span>
        </div>
        <p className="small" style={{ margin: 0 }}>
          {offer.supplier.verification.disclaimer}
        </p>
      </div>

      <div className="grid-2">
        <section className="panel stack-sm">
          <h3>Especificações comerciais públicas</h3>
          <p className="small" style={{ margin: 0 }}>
            <strong>Origem declarada:</strong> {ORIGIN_LABELS[offer.declaredOrigin]}
            <br />
            <strong>Origem verificada:</strong>{' '}
            {offer.verifiedOrigin ? ORIGIN_LABELS[offer.verifiedOrigin] : 'Não verificada'}
          </p>

          {offer.prices.length > 0 ? (
            <div className="panel-alt">
              <strong>Preço indicativo público:</strong> {offer.prices[0].amount}{' '}
              {offer.prices[0].currency}
            </div>
          ) : (
            <p className="small muted">Sem preço público divulgado.</p>
          )}

          {offer.capacities.length > 0 ? (
            <div className="panel-alt">
              <strong>Capacidade de referência:</strong> {offer.capacities[0].quantity}{' '}
              {offer.capacities[0].unit.symbol}
            </div>
          ) : null}

          {offer.modalities.length > 0 ? (
            <div className="row">
              {offer.modalities.map((item) => (
                <span key={item.modality.id} className="badge">
                  {item.modality.name}
                </span>
              ))}
            </div>
          ) : null}
        </section>

        <section className="panel stack-sm">
          <h3>Contactos e locais autorizados</h3>
          {offer.supplier.contacts.map((c) => (
            <div key={c.id} className="panel-alt small">
              <strong>{c.label}:</strong> {c.value}
            </div>
          ))}
          {offer.supplier.locations.map((loc) => (
            <div key={loc.id} className="panel-alt small">
              <strong>{loc.name}:</strong> {loc.location.name}
            </div>
          ))}
          <Link to={`/fornecedores/${offer.supplier.id}`} className="btn btn-sm">
            Ver perfil completo do fornecedor
          </Link>
        </section>
      </div>

      <section className="panel stack-sm">
        <h3>Histórico público de disponibilidade</h3>
        {offer.availabilityHistory.length === 0 ? (
          <p className="muted small">Sem histórico registado.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Estado</th>
                  <th>Início</th>
                  <th>Fim</th>
                </tr>
              </thead>
              <tbody>
                {offer.availabilityHistory.map((item) => (
                  <tr key={item.id}>
                    <td>{AVAILABILITY_LABELS[item.status]}</td>
                    <td>{formatDateTime(item.effectiveFrom)}</td>
                    <td>{item.effectiveTo ? formatDateTime(item.effectiveTo) : 'Actual'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
