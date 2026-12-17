import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { SkeletonCards } from '../../components/Skeleton'
import { ApiError, apiRequest } from '../../lib/api/client'
import type {
  AvailabilityStatus,
  CategoryItem,
  LocationItem,
  OfferOrigin,
  ProductItem,
  PublicSearchResponse,
} from '../../lib/api/types'
import { AVAILABILITY_LABELS, ORIGIN_LABELS, VERIFICATION_LABELS } from '../../lib/labels'

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [q, setQ] = useState(searchParams.get('q') ?? '')
  const [categoryId, setCategoryId] = useState(searchParams.get('categoryId') ?? '')
  const [productId, setProductId] = useState(searchParams.get('productId') ?? '')
  const [locationId, setLocationId] = useState(searchParams.get('locationId') ?? '')
  const [supplyAreaLocationId, setSupplyAreaLocationId] = useState(
    searchParams.get('supplyAreaLocationId') ?? '',
  )
  const [origin, setOrigin] = useState<OfferOrigin | ''>(
    (searchParams.get('origin') as OfferOrigin | null) ?? '',
  )
  const [availability, setAvailability] = useState<AvailabilityStatus | ''>(
    (searchParams.get('availability') as AvailabilityStatus | null) ?? '',
  )
  const [sort, setSort] = useState<'relevance' | 'updatedAt'>(
    searchParams.get('sort') === 'updatedAt' ? 'updatedAt' : 'relevance',
  )
  const [page, setPage] = useState(() => Math.max(1, Number(searchParams.get('page') ?? '1') || 1))

  const [categories, setCategories] = useState<CategoryItem[]>([])
  const [products, setProducts] = useState<ProductItem[]>([])
  const [locations, setLocations] = useState<LocationItem[]>([])

  const [data, setData] = useState<PublicSearchResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([
      apiRequest<CategoryItem[]>('/api/catalog/categories').catch(() => []),
      apiRequest<ProductItem[]>('/api/catalog/products').catch(() => []),
      apiRequest<LocationItem[]>('/api/catalog/locations').catch(() => []),
    ]).then(([cats, prods, locs]) => {
      setCategories(cats)
      setProducts(prods)
      setLocations(locs)
    })
  }, [])

  const loadResults = useCallback(async () => {
    setLoading(true)
    setError(null)
    const params = new URLSearchParams()
    if (q.trim()) params.set('q', q.trim())
    if (categoryId) params.set('categoryId', categoryId)
    if (productId) params.set('productId', productId)
    if (locationId) params.set('locationId', locationId)
    if (supplyAreaLocationId) params.set('supplyAreaLocationId', supplyAreaLocationId)
    if (origin) params.set('origin', origin)
    if (availability) params.set('availability', availability)
    params.set('sort', sort)
    params.set('page', String(page))
    params.set('pageSize', '12')

    try {
      const response = await apiRequest<PublicSearchResponse>(
        `/api/public/search?${params.toString()}`,
      )
      setData(response)
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Não foi possível carregar as ofertas.'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }, [q, categoryId, productId, locationId, supplyAreaLocationId, origin, availability, sort, page])

  useEffect(() => {
    const nextParams = new URLSearchParams()
    if (q.trim()) nextParams.set('q', q.trim())
    if (categoryId) nextParams.set('categoryId', categoryId)
    if (productId) nextParams.set('productId', productId)
    if (locationId) nextParams.set('locationId', locationId)
    if (supplyAreaLocationId) nextParams.set('supplyAreaLocationId', supplyAreaLocationId)
    if (origin) nextParams.set('origin', origin)
    if (availability) nextParams.set('availability', availability)
    if (sort !== 'relevance') nextParams.set('sort', sort)
    if (page > 1) nextParams.set('page', String(page))
    setSearchParams(nextParams, { replace: true })
    void loadResults()
  }, [
    loadResults,
    q,
    categoryId,
    productId,
    locationId,
    supplyAreaLocationId,
    origin,
    availability,
    sort,
    page,
    setSearchParams,
  ])

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (page !== 1) {
      setPage(1)
    } else {
      void loadResults()
    }
  }

  const resetFilters = () => {
    setQ('')
    setCategoryId('')
    setProductId('')
    setLocationId('')
    setSupplyAreaLocationId('')
    setOrigin('')
    setAvailability('')
    setSort('relevance')
    setPage(1)
  }

  return (
    <div className="stack">
      <header className="page-header">
        <p className="eyebrow">Descoberta pública sem conta</p>
        <h1>Fornecedores e ofertas alimentares em Moçambique</h1>
        <p className="lead">
          Pesquise produtores, cooperativas, processadores e distribuidores aprovados. Os
          resultados distinguem informação declarada de verificada.
        </p>
      </header>

      <section className="panel stack" aria-label="Filtros de pesquisa">
        <form className="form-grid" noValidate onSubmit={handleSubmit}>
          <div className="field field-full">
            <label htmlFor="search-q">Pesquisar por produto, categoria ou fornecedor</label>
            <input
              id="search-q"
              className="input"
              type="search"
              placeholder="Ex.: milho, arroz, cooperativa, Maputo..."
              value={q}
              onChange={(event) => {
                setQ(event.target.value)
                setPage(1)
              }}
            />
          </div>

          <div className="field">
            <label htmlFor="search-category">Categoria</label>
            <select
              id="search-category"
              className="select"
              value={categoryId}
              onChange={(event) => {
                setCategoryId(event.target.value)
                setPage(1)
              }}
            >
              <option value="">Todas as categorias</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="search-product">Produto</label>
            <select
              id="search-product"
              className="select"
              value={productId}
              onChange={(event) => {
                setProductId(event.target.value)
                setPage(1)
              }}
            >
              <option value="">Todos os produtos</option>
              {products.map((prod) => (
                <option key={prod.id} value={prod.id}>
                  {prod.name}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="search-location">Localização pública</label>
            <select
              id="search-location"
              className="select"
              value={locationId}
              onChange={(event) => {
                setLocationId(event.target.value)
                setPage(1)
              }}
            >
              <option value="">Todas as localidades</option>
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name} ({loc.type})
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="search-area">Área de fornecimento</label>
            <select
              id="search-area"
              className="select"
              value={supplyAreaLocationId}
              onChange={(event) => {
                setSupplyAreaLocationId(event.target.value)
                setPage(1)
              }}
            >
              <option value="">Qualquer área</option>
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name} ({loc.type})
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="search-origin">Origem</label>
            <select
              id="search-origin"
              className="select"
              value={origin}
              onChange={(event) => {
                setOrigin(event.target.value as OfferOrigin | '')
                setPage(1)
              }}
            >
              <option value="">Todas as origens</option>
              <option value="NATIONAL">Nacional</option>
              <option value="MIXED">Misto</option>
              <option value="IMPORTED">Importado</option>
              <option value="UNKNOWN">Desconhecido</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="search-availability">Disponibilidade</label>
            <select
              id="search-availability"
              className="select"
              value={availability}
              onChange={(event) => {
                setAvailability(event.target.value as AvailabilityStatus | '')
                setPage(1)
              }}
            >
              <option value="">Qualquer disponibilidade</option>
              <option value="AVAILABLE">Disponível</option>
              <option value="UNAVAILABLE">Indisponível</option>
              <option value="UNKNOWN">Por confirmar</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="search-sort">Ordenação</label>
            <select
              id="search-sort"
              className="select"
              value={sort}
              onChange={(event) => {
                setSort(event.target.value === 'updatedAt' ? 'updatedAt' : 'relevance')
                setPage(1)
              }}
            >
              <option value="relevance">Relevância (prioridade nacional)</option>
              <option value="updatedAt">Actualização mais recente</option>
            </select>
          </div>

          <div className="row field-full">
            <button type="submit" className="btn btn-primary">
              Pesquisar
            </button>
            <button type="button" className="btn" onClick={resetFilters}>
              Limpar filtros
            </button>
          </div>
        </form>
      </section>

      {data ? (
        <div className="alert alert-info row-between" role="status">
          <span>
            <strong>{data.total}</strong> {data.total === 1 ? 'oferta encontrada' : 'ofertas encontradas'} ·
            Política: <code>{data.rankingPolicy}</code>
          </span>
          <span className="small muted">
            {data.rankingPolicy === 'national-priority-v1'
              ? 'Ofertas nacionais são priorizadas sem ocultar importadas compatíveis.'
              : 'Ordenado por actualização mais recente.'}
          </span>
        </div>
      ) : null}

      {loading ? (
        <SkeletonCards count={6} label="A pesquisar ofertas alimentares..." />
      ) : error ? (
        <section className="alert alert-danger row-between" role="alert">
          <span>{error}</span>
          <button type="button" className="btn btn-sm" onClick={() => void loadResults()}>
            Tentar novamente
          </button>
        </section>
      ) : !data || data.items.length === 0 ? (
        <section className="panel stack-sm">
          <h3>Sem resultados para os filtros seleccionados</h3>
          <p className="muted">
            Ajuste os termos de pesquisa ou remova alguns filtros para ampliar os resultados.
          </p>
        </section>
      ) : (
        <>
          <section className="grid-auto" aria-label="Resultados da pesquisa">
            {data.items.map((item) => (
              <article key={item.id} className="panel stack-sm">
                <div className="row-between">
                  <span className="small muted">{item.product.category.name}</span>
                  <span
                    className={`badge ${item.availabilityStatus === 'AVAILABLE' ? 'badge-ok' : 'badge-warn'}`}
                  >
                    {AVAILABILITY_LABELS[item.availabilityStatus]}
                  </span>
                </div>

                <h3>
                  <Link to={`/ofertas/${item.id}`}>{item.product.name}</Link>
                </h3>

                <p className="small" style={{ margin: 0 }}>
                  Fornecedor:{' '}
                  <Link to={`/fornecedores/${item.supplier.id}`}>
                    {item.supplier.displayName}
                  </Link>
                </p>

                <div className="row">
                  <span className="badge badge-info">
                    Origem: {ORIGIN_LABELS[item.effectiveOrigin]} (
                    {item.originStatus === 'VERIFIED' ? 'Verificada' : 'Declarada'})
                  </span>
                  <span
                    className={`badge ${item.supplier.verification.status === 'VERIFIED' ? 'badge-ok' : 'badge-warn'}`}
                  >
                    {VERIFICATION_LABELS[item.supplier.verification.status]}
                  </span>
                </div>

                {item.publicPrice ? (
                  <p className="small" style={{ margin: 0 }}>
                    <strong>
                      {item.publicPrice.amount} {item.publicPrice.currency}
                    </strong>
                    {item.capacity
                      ? ` · Capacidade ref.: ${item.capacity.quantity} ${item.capacity.unit.symbol}`
                      : ''}
                  </p>
                ) : item.capacity ? (
                  <p className="small muted" style={{ margin: 0 }}>
                    Capacidade ref.: {item.capacity.quantity} {item.capacity.unit.symbol}
                  </p>
                ) : null}

                {item.supplier.publicLocations.length > 0 ? (
                  <p className="small muted" style={{ margin: 0 }}>
                    Locais públicos:{' '}
                    {item.supplier.publicLocations.map((l) => l.location.name).join(', ')}
                  </p>
                ) : null}

                <div className="row" style={{ marginTop: 'auto' }}>
                  <Link to={`/ofertas/${item.id}`} className="btn btn-sm btn-primary">
                    Ver oferta
                  </Link>
                  <Link to={`/fornecedores/${item.supplier.id}`} className="btn btn-sm">
                    Perfil
                  </Link>
                </div>
              </article>
            ))}
          </section>

          <nav className="row-between panel" aria-label="Paginação">
            <span className="small muted">
              Página {data.page} · {data.total} resultados
            </span>
            <div className="row">
              <button
                type="button"
                className="btn btn-sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Anterior
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={!data.hasNext}
                onClick={() => setPage((p) => p + 1)}
              >
                Seguinte
              </button>
            </div>
          </nav>
        </>
      )}
    </div>
  )
}
