import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { SkeletonSection } from '../../components/Skeleton'
import { ApiError, apiRequest } from '../../lib/api/client'
import type { PublicSearchResponse, PublicSupplierProfile } from '../../lib/api/types'
import { useAuth } from '../../lib/auth/AuthContext'
import {
  AVAILABILITY_LABELS,
  ORIGIN_LABELS,
  VERIFICATION_LABELS,
  formatDateTime,
} from '../../lib/labels'

export function SupplierProfilePage() {
  const { supplierId } = useParams<{ supplierId: string }>()
  const { user } = useAuth()
  const [profile, setProfile] = useState<PublicSupplierProfile | null>(null)
  const [offers, setOffers] = useState<PublicSearchResponse['items']>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!supplierId) return
    setLoading(true)
    setError(null)
    try {
      const [supplierData, offersData] = await Promise.all([
        apiRequest<PublicSupplierProfile>(`/api/suppliers/${supplierId}`),
        apiRequest<PublicSearchResponse>(
          `/api/public/search?supplierId=${encodeURIComponent(supplierId)}&pageSize=20`,
        ),
      ])
      setProfile(supplierData)
      setOffers(offersData.items)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível carregar o perfil público do fornecedor.',
      )
    } finally {
      setLoading(false)
    }
  }, [supplierId])

  useEffect(() => {
    void load()
  }, [load])

  if (loading) {
    return (
      <div className="stack">
        <SkeletonSection lines={5} />
        <SkeletonSection lines={4} />
      </div>
    )
  }

  if (error || !profile) {
    return (
      <section className="panel stack-sm" role="alert">
        <h2>Perfil indisponível</h2>
        <p className="muted">{error || 'Fornecedor não encontrado ou não publicado.'}</p>
        <div className="row">
          <button type="button" className="btn btn-sm" onClick={() => void load()}>
            Tentar novamente
          </button>
          <Link to="/" className="btn btn-sm btn-primary">
            Voltar à pesquisa
          </Link>
        </div>
      </section>
    )
  }

  return (
    <div className="stack">
      <header className="page-header">
        <p className="eyebrow">Perfil público aprovado</p>
        <h1>{profile.displayName}</h1>
        {profile.legalName ? <p className="lead">{profile.legalName}</p> : null}
      </header>

      <section className="alert alert-info stack-sm" aria-label="Estado de verificação">
        <div className="row">
          <span
            className={`badge ${profile.verification.status === 'VERIFIED' ? 'badge-ok' : 'badge-warn'}`}
          >
            Verificação: {VERIFICATION_LABELS[profile.verification.status]}
          </span>
          {profile.verification.verifiedAt ? (
            <span className="small muted">
              Data de verificação: {formatDateTime(profile.verification.verifiedAt)}
            </span>
          ) : null}
        </div>
        <p className="small" style={{ margin: 0 }}>
          {profile.verification.disclaimer}
        </p>
      </section>

      <div className="grid-2">
        <section className="panel stack-sm">
          <h3>Contactos autorizados</h3>
          {profile.contacts.length === 0 ? (
            <p className="muted small">Sem contactos públicos autorizados.</p>
          ) : (
            <ul className="stack-sm" style={{ padding: 0, listStyle: 'none', margin: 0 }}>
              {profile.contacts.map((contact) => (
                <li key={contact.id} className="panel-alt">
                  <strong>{contact.label}:</strong> {contact.value}
                </li>
              ))}
            </ul>
          )}

          {profile.types.length > 0 ? (
            <div className="row">
              {profile.types.map((entry) => (
                <span key={entry.supplierType.id} className="badge">
                  {entry.supplierType.name}
                </span>
              ))}
            </div>
          ) : null}
        </section>

        <section className="panel stack-sm">
          <h3>Instalações e áreas de fornecimento</h3>
          {profile.locations.length === 0 ? (
            <p className="muted small">Sem instalações públicas divulgadas.</p>
          ) : (
            <ul className="stack-sm" style={{ padding: 0, listStyle: 'none', margin: 0 }}>
              {profile.locations.map((loc) => (
                <li key={loc.id} className="panel-alt">
                  <strong>{loc.name}</strong> · {loc.location.name} ({loc.location.type})
                  {loc.address ? <div className="small muted">{loc.address}</div> : null}
                </li>
              ))}
            </ul>
          )}

          {profile.supplyAreas.length > 0 ? (
            <div className="small muted">
              Áreas abrangidas:{' '}
              {profile.supplyAreas.map((area) => area.location.name).join(', ')}
            </div>
          ) : null}
        </section>
      </div>

      <section className="panel stack">
        <div className="row-between">
          <h3>Ofertas publicadas ({offers.length})</h3>
          {user ? (
            <Link to={`/denuncias?supplierId=${profile.id}`} className="btn btn-sm btn-danger">
              Reportar irregularidade
            </Link>
          ) : (
            <Link to={`/entrar?redirect=/denuncias?supplierId=${profile.id}`} className="btn btn-sm">
              Entrar para denunciar
            </Link>
          )}
        </div>

        {offers.length === 0 ? (
          <p className="muted small">Este fornecedor ainda não possui ofertas públicas activas.</p>
        ) : (
          <div className="grid-auto">
            {offers.map((offer) => (
              <article key={offer.id} className="panel-alt stack-sm">
                <strong>
                  <Link to={`/ofertas/${offer.id}`}>{offer.product.name}</Link>
                </strong>
                <div className="row">
                  <span className="badge badge-info">
                    {ORIGIN_LABELS[offer.effectiveOrigin]} (
                    {offer.originStatus === 'VERIFIED' ? 'Verificada' : 'Declarada'})
                  </span>
                  <span className="badge">{AVAILABILITY_LABELS[offer.availabilityStatus]}</span>
                </div>
                {offer.publicPrice ? (
                  <span className="small">
                    {offer.publicPrice.amount} {offer.publicPrice.currency}
                  </span>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
