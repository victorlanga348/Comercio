import { randomUUID } from 'node:crypto'
import { INestApplication, ValidationPipe } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { AppModule } from '../app.module'
import { PrismaService } from '../prisma/prisma.service'

describe('Public Search HTTP flow', () => {
  let app: INestApplication
  let prisma: PrismaService
  let baseUrl: string
  const runId = `${Date.now()}-${randomUUID().slice(0, 8)}`

  const createdSupplierIds: string[] = []
  const createdProductIds: string[] = []
  const createdCategoryIds: string[] = []
  const createdLocationIds: string[] = []

  let parentCategoryId = ''
  let childCategoryId = ''
  let provinceId = ''
  let districtPublicId = ''
  let districtPrivateOnlyId = ''
  let supplyProvinceId = ''
  let sharedProductId = ''

  beforeAll(async () => {
    app = await NestFactory.create(AppModule)
    app.setGlobalPrefix('api')
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    )
    await app.listen(0, '127.0.0.1')
    baseUrl = await app.getUrl()
    prisma = app.get(PrismaService)

    const parentCat = await prisma.category.create({
      data: { name: `Alimentos ${runId}`, slug: `alimentos-${runId}` },
    })
    parentCategoryId = parentCat.id
    createdCategoryIds.push(parentCat.id)

    const childCat = await prisma.category.create({
      data: { name: `Graos ${runId}`, slug: `graos-${runId}`, parentId: parentCat.id },
    })
    childCategoryId = childCat.id
    createdCategoryIds.push(childCat.id)

    const prov = await prisma.administrativeLocation.create({
      data: { type: 'PROVINCE', name: `ProvS4 ${runId}`, code: `PS4-${runId}` },
    })
    provinceId = prov.id
    createdLocationIds.push(prov.id)

    const distPub = await prisma.administrativeLocation.create({
      data: {
        type: 'DISTRICT',
        parentId: prov.id,
        name: `DistPub ${runId}`,
        code: `DPUB-${runId}`,
      },
    })
    districtPublicId = distPub.id
    createdLocationIds.push(distPub.id)

    const distPriv = await prisma.administrativeLocation.create({
      data: {
        type: 'DISTRICT',
        parentId: prov.id,
        name: `DistPriv ${runId}`,
        code: `DPRIV-${runId}`,
      },
    })
    districtPrivateOnlyId = distPriv.id
    createdLocationIds.push(distPriv.id)

    const supProv = await prisma.administrativeLocation.create({
      data: { type: 'PROVINCE', name: `Sofala ${runId}`, code: `SOF-${runId}` },
    })
    supplyProvinceId = supProv.id
    createdLocationIds.push(supProv.id)

    const product = await prisma.product.create({
      data: {
        categoryId: childCategoryId,
        name: `Feijao Manteiga ${runId}`,
        slug: `feijao-${runId}`,
      },
    })
    sharedProductId = product.id
    createdProductIds.push(product.id)

    const supVerifiedNat = await prisma.supplier.create({
      data: {
        displayName: `Verificado Nacional ${runId}`,
        status: 'APPROVED',
        contacts: { create: [{ label: 'Pub', value: '+258 84 111 0001', isPublic: true }, { label: 'Priv', value: 'priv@test', isPublic: false }] },
        locations: {
          create: [
            { locationId: districtPublicId, name: 'Loja Publica', isPublic: true },
            { locationId: districtPrivateOnlyId, name: 'Deposito Privado', isPublic: false },
          ],
        },
        supplyAreas: { create: [{ locationId: supplyProvinceId }] },
      },
    })
    const supDeclaredNat = await prisma.supplier.create({
      data: { displayName: `Declarado Nacional ${runId}`, status: 'APPROVED' },
    })
    const supImported = await prisma.supplier.create({
      data: {
        displayName: `Importador ${runId}`,
        status: 'APPROVED',
        locations: { create: [{ locationId: districtPrivateOnlyId, name: 'Armazem Privado', isPublic: false }] },
      },
    })
    const supDraft = await prisma.supplier.create({
      data: { displayName: `Rascunho ${runId}`, status: 'DRAFT' },
    })
    createdSupplierIds.push(supVerifiedNat.id, supDeclaredNat.id, supImported.id, supDraft.id)

    await prisma.supplierProduct.createMany({
      data: [
        {
          supplierId: supImported.id,
          productId: sharedProductId,
          declaredOrigin: 'IMPORTED',
          availabilityStatus: 'AVAILABLE',
        },
        {
          supplierId: supDeclaredNat.id,
          productId: sharedProductId,
          declaredOrigin: 'NATIONAL',
          availabilityStatus: 'AVAILABLE',
        },
        {
          supplierId: supVerifiedNat.id,
          productId: sharedProductId,
          declaredOrigin: 'NATIONAL',
          verifiedOrigin: 'NATIONAL',
          availabilityStatus: 'AVAILABLE',
        },
        {
          supplierId: supDraft.id,
          productId: sharedProductId,
          declaredOrigin: 'NATIONAL',
          availabilityStatus: 'AVAILABLE',
        },
      ],
    })
  }, 30_000)

  afterAll(async () => {
    if (createdSupplierIds.length > 0) {
      await prisma.supplier.deleteMany({ where: { id: { in: createdSupplierIds } } })
    }
    if (createdProductIds.length > 0) {
      await prisma.product.deleteMany({ where: { id: { in: createdProductIds } } })
    }
    if (createdCategoryIds.length > 0) {
      await prisma.category.deleteMany({ where: { id: { in: [...createdCategoryIds].reverse() } } })
    }
    if (createdLocationIds.length > 0) {
      await prisma.administrativeLocation.deleteMany({
        where: { id: { in: [...createdLocationIds].reverse() } },
      })
    }
    await app.close()
  })

  it('searches publicly without account, prioritizes national offers without hiding imported ones, and enforces filters & allowlist', async () => {
    const res = await fetch(`${baseUrl}/api/public/search?q=${encodeURIComponent(runId)}`)
    expect(res.status).toBe(200)
    const body = (await res.json()) as {
      total: number
      rankingPolicy: string
      items: Array<{
        declaredOrigin: string
        verifiedOrigin: string | null
        originStatus: string
        notes?: string
        supplier: {
          displayName: string
          contacts: Array<{ label: string }>
          locations: Array<{ name: string }>
          supplyAreas: Array<{ notes?: string }>
        }
      }>
    }

    expect(body.rankingPolicy).toBe('national-priority-v1')
    expect(body.total).toBe(3)
    expect(body.items.map((item) => item.supplier.displayName)).toEqual([
      `Verificado Nacional ${runId}`,
      `Declarado Nacional ${runId}`,
      `Importador ${runId}`,
    ])
    expect(body.items[0].originStatus).toBe('VERIFIED')
    expect(body.items[0].notes).toBeUndefined()
    expect(body.items[0].supplier.contacts.map((c) => c.label)).toEqual(['Pub'])
    expect(body.items[0].supplier.locations.map((l) => l.name)).toEqual(['Loja Publica'])
    expect(body.items[0].supplier.supplyAreas[0]?.notes).toBeUndefined()
    expect(body.items[2].declaredOrigin).toBe('IMPORTED')

    const byParentCat = await fetch(
      `${baseUrl}/api/public/search?categoryId=${parentCategoryId}&origin=IMPORTED`,
    )
    expect(byParentCat.status).toBe(200)
    const impBody = (await byParentCat.json()) as { total: number; items: Array<{ declaredOrigin: string }> }
    expect(impBody.total).toBe(1)
    expect(impBody.items[0].declaredOrigin).toBe('IMPORTED')

    const byPrivLoc = await fetch(
      `${baseUrl}/api/public/search?locationId=${districtPrivateOnlyId}`,
    )
    expect(byPrivLoc.status).toBe(200)
    const privLocBody = (await byPrivLoc.json()) as { total: number }
    expect(privLocBody.total).toBe(0)

    const byProvPubLoc = await fetch(
      `${baseUrl}/api/public/search?locationId=${provinceId}&supplyAreaLocationId=${supplyProvinceId}`,
    )
    expect(byProvPubLoc.status).toBe(200)
    const provBody = (await byProvPubLoc.json()) as { total: number }
    expect(provBody.total).toBe(1)

    const paged = await fetch(
      `${baseUrl}/api/public/search?productId=${sharedProductId}&page=2&pageSize=2&sort=updatedAt`,
    )
    expect(paged.status).toBe(200)
    const pagedBody = (await paged.json()) as {
      total: number
      page: number
      pageSize: number
      hasNext: boolean
      rankingPolicy: string
      items: unknown[]
    }
    expect(pagedBody.total).toBe(3)
    expect(pagedBody.page).toBe(2)
    expect(pagedBody.hasNext).toBe(false)
    expect(pagedBody.rankingPolicy).toBe('updated-at-desc-v1')
    expect(pagedBody.items).toHaveLength(1)
  }, 30_000)

  it('measures public search latency on a representative 60-offer dataset', async () => {
    const bulkTag = `bulk-${runId}`
    const bulkSupplier = await prisma.supplier.create({
      data: {
        displayName: `Fornecedor Massa ${bulkTag}`,
        status: 'APPROVED',
        locations: { create: [{ locationId: districtPublicId, name: 'Armazem Massa', isPublic: true }] },
      },
    })
    createdSupplierIds.push(bulkSupplier.id)

    const bulkProducts = await Promise.all(
      Array.from({ length: 60 }, (_, idx) =>
        prisma.product.create({
          data: {
            categoryId: childCategoryId,
            name: `Produto Massa ${bulkTag} ${idx}`,
            slug: `produto-massa-${bulkTag}-${idx}`,
          },
        }),
      ),
    )
    createdProductIds.push(...bulkProducts.map((p) => p.id))

    await prisma.supplierProduct.createMany({
      data: bulkProducts.map((p, idx) => ({
        supplierId: bulkSupplier.id,
        productId: p.id,
        declaredOrigin: idx % 2 === 0 ? 'NATIONAL' : 'IMPORTED',
        availabilityStatus: idx % 3 === 0 ? 'AVAILABLE' : 'UNKNOWN',
      })),
    })

    const startedAt = performance.now()
    const res = await fetch(
      `${baseUrl}/api/public/search?q=${encodeURIComponent(bulkTag)}&locationId=${provinceId}&page=1&pageSize=20`,
    )
    const elapsedMs = Number((performance.now() - startedAt).toFixed(2))
    expect(res.status).toBe(200)
    const body = (await res.json()) as { total: number; hasNext: boolean; items: unknown[] }
    expect(body.total).toBe(60)
    expect(body.hasNext).toBe(true)
    expect(body.items).toHaveLength(20)
    expect(elapsedMs).toBeLessThan(1000)
    console.info(`SEARCH_BENCHMARK_60_OFFERS_MS=${elapsedMs}`)
  }, 30_000)
})
