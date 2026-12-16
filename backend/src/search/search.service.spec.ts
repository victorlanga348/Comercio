import { SearchService } from './search.service'

describe('SearchService', () => {
  const prisma = {
    category: { findMany: jest.fn() },
    administrativeLocation: { findMany: jest.fn() },
    $queryRaw: jest.fn(),
    supplierProduct: { findMany: jest.fn() },
  }

  beforeEach(() => jest.clearAllMocks())

  it('returns empty paginated result cleanly when no offers match', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([{ total: 0n }])
    const service = new SearchService(prisma as never)

    const result = await service.search({ q: 'inexistente', page: 1, pageSize: 20 })

    expect(result).toEqual({
      items: [],
      total: 0,
      page: 1,
      pageSize: 20,
      hasNext: false,
      rankingPolicy: 'national-priority-v1',
    })
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1)
    expect(prisma.supplierProduct.findMany).not.toHaveBeenCalled()
  })

  it('expands category and location hierarchies, preserves SQL ranking order including imported offers, and applies strict public allowlist', async () => {
    prisma.category.findMany.mockResolvedValue([
      { id: 'cat-root', parentId: null },
      { id: 'cat-child', parentId: 'cat-root' },
    ])
    prisma.administrativeLocation.findMany.mockResolvedValue([
      { id: 'prov-1', parentId: null },
      { id: 'dist-1', parentId: 'prov-1' },
    ])
    prisma.$queryRaw
      .mockResolvedValueOnce([{ total: 3n }])
      .mockResolvedValueOnce([{ id: 'offer-nat' }, { id: 'offer-imp' }])

    prisma.supplierProduct.findMany.mockResolvedValue([
      {
        id: 'offer-imp',
        declaredOrigin: 'IMPORTED',
        verifiedOrigin: null,
        availabilityStatus: 'AVAILABLE',
        notes: null,
        updatedAt: new Date('2026-12-16T00:00:00Z'),
        product: {
          id: 'prod-2',
          name: 'Arroz Importado',
          slug: 'arroz-importado',
          category: { id: 'cat-child', name: 'Grãos', slug: 'graos' },
          unit: null,
        },
        supplier: {
          id: 'sup-2',
          displayName: 'Importadora Centro',
          status: 'APPROVED',
          contacts: [],
          locations: [],
          supplyAreas: [],
        },
        prices: [],
        capacities: [],
        modalities: [],
      },
      {
        id: 'offer-nat',
        declaredOrigin: 'NATIONAL',
        verifiedOrigin: 'NATIONAL',
        availabilityStatus: 'AVAILABLE',
        notes: 'Nacional verificado',
        updatedAt: new Date('2026-12-15T00:00:00Z'),
        product: {
          id: 'prod-1',
          name: 'Milho Nacional',
          slug: 'milho-nacional',
          category: { id: 'cat-child', name: 'Grãos', slug: 'graos' },
          unit: null,
        },
        supplier: {
          id: 'sup-1',
          displayName: 'Produtor Sul',
          status: 'APPROVED',
          contacts: [{ id: 'c-1', label: 'Tel', value: '+258 84 000 0000' }],
          locations: [],
          supplyAreas: [],
        },
        prices: [{ id: 'p-1', amount: '80.00', currency: 'MZN', validFrom: new Date('2026-12-15T00:00:00Z') }],
        capacities: [],
        modalities: [],
      },
    ])

    const service = new SearchService(prisma as never)
    const result = await service.search({
      categoryId: 'cat-root',
      locationId: 'prov-1',
      page: 1,
      pageSize: 2,
      sort: 'relevance',
    })

    expect(result.total).toBe(3)
    expect(result.hasNext).toBe(true)
    expect(result.rankingPolicy).toBe('national-priority-v1')
    expect(result.items.map((item) => item.id)).toEqual(['offer-nat', 'offer-imp'])
    expect(result.items[0]).toMatchObject({
      originStatus: 'VERIFIED',
      price: { amount: '80.00', currency: 'MZN' },
    })
    expect(result.items[1]).toMatchObject({
      declaredOrigin: 'IMPORTED',
      verifiedOrigin: null,
      originStatus: 'DECLARED',
      price: null,
    })
  })
})
