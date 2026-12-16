import { randomUUID } from 'node:crypto'
import { INestApplication, ValidationPipe } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { AppModule } from '../app.module'
import { PrismaService } from '../prisma/prisma.service'

function sessionCookie(response: Response) {
  const headers = response.headers as Headers & { getSetCookie?: () => string[] }
  return (headers.getSetCookie?.()[0] ?? response.headers.get('set-cookie'))!.split(';')[0]
}

describe('Offers & Location CRUD HTTP flow', () => {
  let app: INestApplication
  let prisma: PrismaService
  let baseUrl: string
  const runId = `${Date.now()}-${randomUUID().slice(0, 8)}`
  const trustedOrigin = 'http://localhost:5173'
  const password = 'correct horse battery staple'
  const userIds: string[] = []
  let memberCookie = ''
  let otherCookie = ''
  let adminCookie = ''
  let supplierId = ''
  let unitId = ''
  let modalityId = ''
  let categoryId = ''
  let productId = ''
  let provinceId = ''
  let districtId = ''

  async function registerAndLogin(email: string, fullName: string) {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, fullName, password }),
    })
    expect(res.status).toBe(201)
    const body = (await res.json()) as { user: { id: string } }
    userIds.push(body.user.id)

    const login = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
    expect(login.status).toBe(200)
    return { userId: body.user.id, cookie: sessionCookie(login) }
  }

  beforeAll(async () => {
    app = await NestFactory.create(AppModule)
    app.setGlobalPrefix('api')
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    )
    await app.listen(0, '127.0.0.1')
    baseUrl = await app.getUrl()
    prisma = app.get(PrismaService)

    const member = await registerAndLogin(`s4-member-${runId}@example.test`, 'S4 Member')
    const other = await registerAndLogin(`s4-other-${runId}@example.test`, 'S4 Other')
    const admin = await registerAndLogin(`s4-admin-${runId}@example.test`, 'S4 Admin')
    memberCookie = member.cookie
    otherCookie = other.cookie
    adminCookie = admin.cookie

    const role = await prisma.role.upsert({
      where: { code: 'ADMIN' },
      update: {},
      create: { code: 'ADMIN', description: 'Administrador' },
    })
    await prisma.userRole.create({ data: { userId: admin.userId, roleId: role.id } })
  }, 30_000)

  afterAll(async () => {
    if (supplierId) await prisma.supplier.deleteMany({ where: { id: supplierId } })
    if (productId) await prisma.product.deleteMany({ where: { id: productId } })
    if (categoryId) await prisma.category.deleteMany({ where: { id: categoryId } })
    if (modalityId) await prisma.salesModality.deleteMany({ where: { id: modalityId } })
    if (unitId) await prisma.unitOfMeasure.deleteMany({ where: { id: unitId } })
    if (districtId) await prisma.administrativeLocation.deleteMany({ where: { id: districtId } })
    if (provinceId) await prisma.administrativeLocation.deleteMany({ where: { id: provinceId } })
    await prisma.auditLog.deleteMany({ where: { actorUserId: { in: userIds } } })
    await prisma.user.deleteMany({ where: { id: { in: userIds } } })
    await app.close()
  })

  it('handles S4-T002 reference/location CRUDs, offers lifecycle, availability history, origin verification, and strict public allowlist', async () => {
    const unitRes = await fetch(`${baseUrl}/api/catalog/units`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie, origin: trustedOrigin },
      body: JSON.stringify({ name: `Quilograma ${runId}`, symbol: `kg-${runId.slice(-6)}` }),
    })
    expect(unitRes.status).toBe(201)
    unitId = ((await unitRes.json()) as { id: string }).id

    const modRes = await fetch(`${baseUrl}/api/catalog/sales-modalities`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie, origin: trustedOrigin },
      body: JSON.stringify({ name: `Grosso ${runId}`, slug: `grosso-${runId}` }),
    })
    expect(modRes.status).toBe(201)
    modalityId = ((await modRes.json()) as { id: string }).id

    const catRes = await fetch(`${baseUrl}/api/catalog/categories`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie, origin: trustedOrigin },
      body: JSON.stringify({ name: `Cereais ${runId}`, slug: `cereais-${runId}` }),
    })
    expect(catRes.status).toBe(201)
    categoryId = ((await catRes.json()) as { id: string }).id

    const prodRes = await fetch(`${baseUrl}/api/catalog/products`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie, origin: trustedOrigin },
      body: JSON.stringify({
        categoryId,
        unitId,
        name: `Milho Branco ${runId}`,
        slug: `milho-branco-${runId}`,
      }),
    })
    expect(prodRes.status).toBe(201)
    productId = ((await prodRes.json()) as { id: string }).id

    const provRes = await fetch(`${baseUrl}/api/catalog/locations`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie, origin: trustedOrigin },
      body: JSON.stringify({ type: 'PROVINCE', name: `Maputo ${runId}`, code: `MPM-${runId}` }),
    })
    expect(provRes.status).toBe(201)
    provinceId = ((await provRes.json()) as { id: string }).id

    const distRes = await fetch(`${baseUrl}/api/catalog/locations`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie, origin: trustedOrigin },
      body: JSON.stringify({
        type: 'DISTRICT',
        parentId: provinceId,
        name: `Boane ${runId}`,
        code: `BOANE-${runId}`,
      }),
    })
    expect(distRes.status).toBe(201)
    districtId = ((await distRes.json()) as { id: string }).id

    const supRes = await fetch(`${baseUrl}/api/suppliers`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: memberCookie, origin: trustedOrigin },
      body: JSON.stringify({ displayName: `Produtor S4 ${runId}`, legalName: `Produtor Legal ${runId}` }),
    })
    expect(supRes.status).toBe(201)
    supplierId = ((await supRes.json()) as { id: string }).id

    const privLoc = await fetch(`${baseUrl}/api/suppliers/${supplierId}/locations`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: memberCookie, origin: trustedOrigin },
      body: JSON.stringify({ locationId: districtId, name: 'Sede Privada', isPublic: false }),
    })
    expect(privLoc.status).toBe(201)

    const pubLoc = await fetch(`${baseUrl}/api/suppliers/${supplierId}/locations`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: memberCookie, origin: trustedOrigin },
      body: JSON.stringify({ locationId: districtId, name: 'Mercado Público', isPublic: true }),
    })
    expect(pubLoc.status).toBe(201)

    const areaRes = await fetch(`${baseUrl}/api/suppliers/${supplierId}/supply-areas`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: memberCookie, origin: trustedOrigin },
      body: JSON.stringify({ locationId: provinceId, notes: 'Entregas semanais' }),
    })
    expect(areaRes.status).toBe(201)

    await fetch(`${baseUrl}/api/suppliers/${supplierId}/contacts`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: memberCookie, origin: trustedOrigin },
      body: JSON.stringify({ label: 'Privado', value: '+258 82 000 0001', isPublic: false }),
    })
    await fetch(`${baseUrl}/api/suppliers/${supplierId}/contacts`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: memberCookie, origin: trustedOrigin },
      body: JSON.stringify({ label: 'Comercial', value: '+258 84 000 0002', isPublic: true }),
    })

    const offerRes = await fetch(`${baseUrl}/api/suppliers/${supplierId}/offers`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: memberCookie, origin: trustedOrigin },
      body: JSON.stringify({
        productId,
        declaredOrigin: 'NATIONAL',
        notes: 'Nota interna confidencial',
        price: { amount: 150.5, currency: 'MZN', isPublic: false },
        capacity: { quantity: 2000, unitId, notes: 'Nota interna capacidade' },
        modalityIds: [modalityId],
      }),
    })
    expect(offerRes.status).toBe(201)
    const offer = (await offerRes.json()) as { id: string }

    const dupOfferRes = await fetch(`${baseUrl}/api/suppliers/${supplierId}/offers`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: memberCookie, origin: trustedOrigin },
      body: JSON.stringify({ productId, declaredOrigin: 'NATIONAL' }),
    })
    expect(dupOfferRes.status).toBe(409)

    const crossSupplierRes = await fetch(`${baseUrl}/api/suppliers/${supplierId}/offers`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: otherCookie, origin: trustedOrigin },
      body: JSON.stringify({ productId, declaredOrigin: 'IMPORTED' }),
    })
    expect(crossSupplierRes.status).toBe(403)

    const hiddenOfferRes = await fetch(`${baseUrl}/api/public/offers/${offer.id}`)
    expect(hiddenOfferRes.status).toBe(404)

    await fetch(`${baseUrl}/api/suppliers/${supplierId}/submit`, {
      method: 'POST',
      headers: { cookie: memberCookie, origin: trustedOrigin },
    })
    await fetch(`${baseUrl}/api/suppliers/${supplierId}/approve`, {
      method: 'POST',
      headers: { cookie: adminCookie, origin: trustedOrigin },
    })

    const pubOfferBeforeRes = await fetch(`${baseUrl}/api/public/offers/${offer.id}`)
    expect(pubOfferBeforeRes.status).toBe(200)
    const pubOfferBefore = (await pubOfferBeforeRes.json()) as {
      price: unknown
      declaredOrigin: string
      verifiedOrigin: string | null
      originStatus: string
      supplier: { contacts: Array<{ label: string }>; locations: Array<{ name: string }> }
    }
    expect(pubOfferBefore.price).toBeNull()
    expect(pubOfferBefore.declaredOrigin).toBe('NATIONAL')
    expect(pubOfferBefore.verifiedOrigin).toBeNull()
    expect(pubOfferBefore.originStatus).toBe('DECLARED')
    expect(pubOfferBefore.supplier.contacts).toHaveLength(1)
    expect(pubOfferBefore.supplier.contacts[0].label).toBe('Comercial')
    expect(pubOfferBefore.supplier.locations).toHaveLength(1)
    expect(pubOfferBefore.supplier.locations[0].name).toBe('Mercado Público')

    const avail1 = await fetch(
      `${baseUrl}/api/suppliers/${supplierId}/offers/${offer.id}/availability`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: memberCookie, origin: trustedOrigin },
        body: JSON.stringify({ status: 'AVAILABLE', reason: 'Colheita iniciada' }),
      },
    )
    expect(avail1.status).toBe(201)

    const avail2 = await fetch(
      `${baseUrl}/api/suppliers/${supplierId}/offers/${offer.id}/availability`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: memberCookie, origin: trustedOrigin },
        body: JSON.stringify({ status: 'UNAVAILABLE', reason: 'Stock esgotado' }),
      },
    )
    expect(avail2.status).toBe(201)

    const pricePublic = await fetch(`${baseUrl}/api/suppliers/${supplierId}/offers/${offer.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie: memberCookie, origin: trustedOrigin },
      body: JSON.stringify({ price: { amount: 165, currency: 'MZN', isPublic: true } }),
    })
    expect(pricePublic.status).toBe(200)

    const nonAdminVerify = await fetch(`${baseUrl}/api/offers/${offer.id}/origin-verification`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie: memberCookie, origin: trustedOrigin },
      body: JSON.stringify({ verifiedOrigin: 'NATIONAL' }),
    })
    expect(nonAdminVerify.status).toBe(403)

    const adminVerify = await fetch(`${baseUrl}/api/offers/${offer.id}/origin-verification`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie: adminCookie, origin: trustedOrigin },
      body: JSON.stringify({ verifiedOrigin: 'NATIONAL' }),
    })
    expect(adminVerify.status).toBe(200)

    const pubOfferAfterRes = await fetch(`${baseUrl}/api/public/offers/${offer.id}`)
    expect(pubOfferAfterRes.status).toBe(200)
    const pubOfferAfter = (await pubOfferAfterRes.json()) as {
      originStatus: string
      verifiedOrigin: string | null
      notes?: string
      price: { amount: string; currency: string } | null
      capacity: { notes?: string } | null
      supplier: { supplyAreas: Array<{ notes?: string }> }
      availabilityHistory: Array<{
        status: string
        effectiveTo: string | null
        reason?: string
        changedByUserId?: string
      }>
    }
    expect(pubOfferAfter.originStatus).toBe('VERIFIED')
    expect(pubOfferAfter.verifiedOrigin).toBe('NATIONAL')
    expect(pubOfferAfter.price).toMatchObject({ amount: '165', currency: 'MZN' })
    expect(pubOfferAfter.notes).toBeUndefined()
    expect(pubOfferAfter.capacity?.notes).toBeUndefined()
    expect(pubOfferAfter.supplier.supplyAreas[0]?.notes).toBeUndefined()
    expect(pubOfferAfter.availabilityHistory).toHaveLength(3)
    expect(pubOfferAfter.availabilityHistory[0].status).toBe('UNAVAILABLE')
    expect(pubOfferAfter.availabilityHistory[0].effectiveTo).toBeNull()
    expect(pubOfferAfter.availabilityHistory[1].effectiveTo).not.toBeNull()
    expect(pubOfferAfter.availabilityHistory[0].reason).toBeUndefined()
    expect(pubOfferAfter.availabilityHistory[0].changedByUserId).toBeUndefined()

    const [concurrent1, concurrent2] = await Promise.all([
      fetch(`${baseUrl}/api/suppliers/${supplierId}/offers/${offer.id}/availability`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: memberCookie, origin: trustedOrigin },
        body: JSON.stringify({ status: 'AVAILABLE', reason: 'Concorrência 1' }),
      }),
      fetch(`${baseUrl}/api/suppliers/${supplierId}/offers/${offer.id}/availability`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: memberCookie, origin: trustedOrigin },
        body: JSON.stringify({ status: 'UNKNOWN', reason: 'Concorrência 2' }),
      }),
    ])
    expect(concurrent1.status).toBe(201)
    expect(concurrent2.status).toBe(201)
    const openHistoryCount = await prisma.supplierProductAvailabilityHistory.count({
      where: { supplierProductId: offer.id, effectiveTo: null },
    })
    expect(openHistoryCount).toBe(1)

    const changeDeclared = await fetch(`${baseUrl}/api/suppliers/${supplierId}/offers/${offer.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie: memberCookie, origin: trustedOrigin },
      body: JSON.stringify({ declaredOrigin: 'MIXED' }),
    })
    expect(changeDeclared.status).toBe(200)
    const afterOriginChange = (await changeDeclared.json()) as { verifiedOrigin: string | null }
    expect(afterOriginChange.verifiedOrigin).toBeNull()

    const archiveRes = await fetch(`${baseUrl}/api/suppliers/${supplierId}/offers/${offer.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie: memberCookie, origin: trustedOrigin },
      body: JSON.stringify({ archived: true }),
    })
    expect(archiveRes.status).toBe(200)

    const hiddenAfterArchive = await fetch(`${baseUrl}/api/public/offers/${offer.id}`)
    expect(hiddenAfterArchive.status).toBe(404)
  }, 45_000)
})
