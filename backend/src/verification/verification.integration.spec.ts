import { randomUUID } from 'node:crypto'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { INestApplication, ValidationPipe } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { AppModule } from '../app.module'
import { PrismaService } from '../prisma/prisma.service'

function sessionCookie(response: Response) {
  const headers = response.headers as Headers & { getSetCookie?: () => string[] }
  return (headers.getSetCookie?.()[0] ?? response.headers.get('set-cookie'))!.split(';')[0]
}

describe('Verification HTTP flow', () => {
  let app: INestApplication
  let prisma: PrismaService
  let baseUrl: string
  let tempStorageDir = ''
  const previousStorageDir = process.env.PRIVATE_STORAGE_DIR
  const runId = `${Date.now()}-${randomUUID().slice(0, 8)}`
  const trustedOrigin = 'http://localhost:5173'
  const password = 'correct horse battery staple'
  const userIds: string[] = []
  const storedFileIds: string[] = []
  let ownerCookie = ''
  let otherCookie = ''
  let moderatorCookie = ''
  let adminCookie = ''
  let supplierId = ''
  let categoryId = ''
  let productId = ''
  let offerId = ''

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
    tempStorageDir = mkdtempSync(join(tmpdir(), 'directorio-s5-int-'))
    process.env.PRIVATE_STORAGE_DIR = tempStorageDir

    app = await NestFactory.create(AppModule)
    app.setGlobalPrefix('api')
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    )
    await app.listen(0, '127.0.0.1')
    baseUrl = await app.getUrl()
    prisma = app.get(PrismaService)

    const owner = await registerAndLogin(`s5-owner-${runId}@example.test`, 'S5 Owner')
    const other = await registerAndLogin(`s5-other-${runId}@example.test`, 'S5 Other')
    const moderator = await registerAndLogin(`s5-mod-${runId}@example.test`, 'S5 Moderator')
    const admin = await registerAndLogin(`s5-admin-${runId}@example.test`, 'S5 Admin')

    ownerCookie = owner.cookie
    otherCookie = other.cookie
    moderatorCookie = moderator.cookie
    adminCookie = admin.cookie

    const modRole = await prisma.role.upsert({
      where: { code: 'MODERATOR' },
      update: {},
      create: { code: 'MODERATOR', description: 'Moderador ou verificador' },
    })
    const adminRole = await prisma.role.upsert({
      where: { code: 'ADMIN' },
      update: {},
      create: { code: 'ADMIN', description: 'Administrador' },
    })
    await prisma.userRole.createMany({
      data: [
        { userId: moderator.userId, roleId: modRole.id },
        { userId: admin.userId, roleId: adminRole.id },
      ],
    })

    const cat = await prisma.category.create({
      data: { name: `CatS5 ${runId}`, slug: `cat-s5-${runId}` },
    })
    categoryId = cat.id
    const prod = await prisma.product.create({
      data: { categoryId, name: `Arroz S5 ${runId}`, slug: `arroz-s5-${runId}` },
    })
    productId = prod.id

    const supRes = await fetch(`${baseUrl}/api/suppliers`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: ownerCookie, origin: trustedOrigin },
      body: JSON.stringify({ displayName: `Fornecedor S5 ${runId}`, legalName: `Legal S5 ${runId}` }),
    })
    expect(supRes.status).toBe(201)
    supplierId = ((await supRes.json()) as { id: string }).id

    await fetch(`${baseUrl}/api/suppliers/${supplierId}/submit`, {
      method: 'POST',
      headers: { cookie: ownerCookie, origin: trustedOrigin },
    })
    await fetch(`${baseUrl}/api/suppliers/${supplierId}/approve`, {
      method: 'POST',
      headers: { cookie: adminCookie, origin: trustedOrigin },
    })

    const offerRes = await fetch(`${baseUrl}/api/suppliers/${supplierId}/offers`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: ownerCookie, origin: trustedOrigin },
      body: JSON.stringify({
        productId,
        declaredOrigin: 'NATIONAL',
        availabilityStatus: 'AVAILABLE',
      }),
    })
    expect(offerRes.status).toBe(201)
    offerId = ((await offerRes.json()) as { id: string }).id
  }, 45_000)

  afterAll(async () => {
    if (supplierId) await prisma.supplier.deleteMany({ where: { id: supplierId } })
    if (storedFileIds.length > 0) {
      await prisma.storedFile.deleteMany({ where: { id: { in: storedFileIds } } })
    }
    if (productId) await prisma.product.deleteMany({ where: { id: productId } })
    if (categoryId) await prisma.category.deleteMany({ where: { id: categoryId } })
    await prisma.auditLog.deleteMany({ where: { actorUserId: { in: userIds } } })
    await prisma.user.deleteMany({ where: { id: { in: userIds } } })
    await app.close()

    if (previousStorageDir === undefined) {
      delete process.env.PRIVATE_STORAGE_DIR
    } else {
      process.env.PRIVATE_STORAGE_DIR = previousStorageDir
    }
    if (tempStorageDir) {
      rmSync(tempStorageDir, { recursive: true, force: true })
    }
  })

  it('handles private document submission, moderator verification, public non-guarantee disclaimer, critical change reopen, and concurrency', async () => {
    const anonCases = await fetch(`${baseUrl}/api/verification/cases`)
    expect(anonCases.status).toBe(401)

    const crossUpload = new FormData()
    crossUpload.set('documentType', 'TAX_OR_LICENSE')
    crossUpload.set('file', new Blob(['%PDF-1.7\n'], { type: 'application/pdf' }), 'alvara.pdf')
    const crossRes = await fetch(`${baseUrl}/api/suppliers/${supplierId}/verification/documents`, {
      method: 'POST',
      headers: { cookie: otherCookie, origin: trustedOrigin },
      body: crossUpload,
    })
    expect(crossRes.status).toBe(403)

    const spoofUpload = new FormData()
    spoofUpload.set('documentType', 'TAX_OR_LICENSE')
    spoofUpload.set('file', new Blob(['nao e pdf'], { type: 'application/pdf' }), 'falso.pdf')
    const spoofRes = await fetch(`${baseUrl}/api/suppliers/${supplierId}/verification/documents`, {
      method: 'POST',
      headers: { cookie: ownerCookie, origin: trustedOrigin },
      body: spoofUpload,
    })
    expect(spoofRes.status).toBe(400)

    const pdfBytes = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n')
    const validUpload = new FormData()
    validUpload.set('documentType', 'TAX_OR_LICENSE')
    validUpload.set('file', new Blob([pdfBytes], { type: 'application/pdf' }), 'alvara.pdf')
    const uploadRes = await fetch(`${baseUrl}/api/suppliers/${supplierId}/verification/documents`, {
      method: 'POST',
      headers: { cookie: ownerCookie, origin: trustedOrigin },
      body: validUpload,
    })
    expect(uploadRes.status).toBe(201)

    const submittedCase = (await uploadRes.json()) as {
      id: string
      status: string
      documents: Array<{ id: string; storedFile: { id: string; checksumSha256: string; storageKey?: string } }>
    }
    expect(submittedCase.status).toBe('DOCUMENTS_SUBMITTED')
    expect(submittedCase.documents).toHaveLength(1)
    expect(submittedCase.documents[0].storedFile.storageKey).toBeUndefined()
    storedFileIds.push(submittedCase.documents[0].storedFile.id)

    const storedFilesOnDisk = readdirSync(tempStorageDir)
    expect(storedFilesOnDisk).toHaveLength(1)
    expect(storedFilesOnDisk[0]).toMatch(/^[0-9a-f-]{36}\.bin$/)

    const docId = submittedCase.documents[0].id

    const crossDownload = await fetch(`${baseUrl}/api/verification/documents/${docId}/download`, {
      headers: { cookie: otherCookie },
    })
    expect(crossDownload.status).toBe(403)

    const modDownload = await fetch(`${baseUrl}/api/verification/documents/${docId}/download`, {
      headers: { cookie: moderatorCookie },
    })
    expect(modDownload.status).toBe(200)
    expect(modDownload.headers.get('x-content-type-options')).toBe('nosniff')
    expect(modDownload.headers.get('cache-control')).toBe('private, no-store')
    const downloadedBytes = Buffer.from(await modDownload.arrayBuffer())
    expect(downloadedBytes.equals(pdfBytes)).toBe(true)

    const invalidApprove = await fetch(
      `${baseUrl}/api/verification/cases/${submittedCase.id}/decide`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: moderatorCookie, origin: trustedOrigin },
        body: JSON.stringify({ decisionType: 'APPROVE', reason: 'Sem iniciar análise' }),
      },
    )
    expect(invalidApprove.status).toBe(400)

    const startReviewRes = await fetch(
      `${baseUrl}/api/verification/cases/${submittedCase.id}/start-review`,
      {
        method: 'POST',
        headers: { cookie: moderatorCookie, origin: trustedOrigin },
      },
    )
    expect(startReviewRes.status).toBe(201)

    const addCheckRes = await fetch(`${baseUrl}/api/verification/cases/${submittedCase.id}/checks`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: moderatorCookie, origin: trustedOrigin },
      body: JSON.stringify({
        code: 'TAX_LICENSE_VALID',
        result: 'PASS',
        verificationDocumentId: docId,
        notes: 'Nota interna confidencial do verificador',
      }),
    })
    expect(addCheckRes.status).toBe(201)

    const approveRes = await fetch(`${baseUrl}/api/verification/cases/${submittedCase.id}/decide`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: moderatorCookie, origin: trustedOrigin },
      body: JSON.stringify({
        decisionType: 'APPROVE',
        reason: 'Alvará válido e conferido',
      }),
    })
    expect(approveRes.status).toBe(201)

    const lateCheckRes = await fetch(`${baseUrl}/api/verification/cases/${submittedCase.id}/checks`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: moderatorCookie, origin: trustedOrigin },
      body: JSON.stringify({
        code: 'AFTER_DECISION',
        result: 'PASS',
      }),
    })
    expect(lateCheckRes.status).toBe(400)

    const supplierViewRes = await fetch(`${baseUrl}/api/suppliers/${supplierId}/verification`, {
      headers: { cookie: ownerCookie },
    })
    expect(supplierViewRes.status).toBe(200)
    const supplierView = (await supplierViewRes.json()) as {
      status: string
      case: { checks: Array<{ code: string; notes?: string }> }
    }
    expect(supplierView.status).toBe('VERIFIED')
    expect(supplierView.case.checks[0].notes).toBeUndefined()

    const pubProfileRes = await fetch(`${baseUrl}/api/suppliers/${supplierId}`)
    expect(pubProfileRes.status).toBe(200)
    const pubProfile = (await pubProfileRes.json()) as {
      verification: { status: string; verifiedAt: string | null; disclaimer: string }
      verificationCases?: unknown
    }
    expect(pubProfile.verificationCases).toBeUndefined()
    expect(pubProfile.verification.status).toBe('VERIFIED')
    expect(pubProfile.verification.verifiedAt).not.toBeNull()
    expect(pubProfile.verification.disclaimer).toContain('não constitui garantia absoluta')

    const pubOfferRes = await fetch(`${baseUrl}/api/public/offers/${offerId}`)
    expect(pubOfferRes.status).toBe(200)
    const pubOffer = (await pubOfferRes.json()) as {
      supplier: { verification: { status: string; disclaimer: string } }
    }
    expect(pubOffer.supplier.verification.status).toBe('VERIFIED')

    const pubSearchRes = await fetch(`${baseUrl}/api/public/search?q=${encodeURIComponent(runId)}`)
    expect(pubSearchRes.status).toBe(200)
    const pubSearch = (await pubSearchRes.json()) as {
      items: Array<{ supplier: { verification: { status: string; disclaimer: string } } }>
    }
    expect(pubSearch.items[0].supplier.verification.status).toBe('VERIFIED')

    const changeReqRes = await fetch(`${baseUrl}/api/suppliers/${supplierId}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie: ownerCookie, origin: trustedOrigin },
      body: JSON.stringify({ displayName: `Fornecedor S5 Alterado ${runId}` }),
    })
    expect(changeReqRes.status).toBe(200)
    const changeReq = (await changeReqRes.json()) as { id: string }

    const approveChangeRes = await fetch(`${baseUrl}/api/suppliers/change-requests/${changeReq.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie: adminCookie, origin: trustedOrigin },
      body: JSON.stringify({ status: 'APPROVED', reviewNotes: 'Alteração de firma aprovada' }),
    })
    expect(approveChangeRes.status).toBe(200)

    const reopenedPubProfile = (await (await fetch(`${baseUrl}/api/suppliers/${supplierId}`)).json()) as {
      displayName: string
      verification: { status: string; verifiedAt: string | null; disclaimer: string }
    }
    expect(reopenedPubProfile.displayName).toBe(`Fornecedor S5 Alterado ${runId}`)
    expect(reopenedPubProfile.verification.status).toBe('PENDING_UPDATE')
    expect(reopenedPubProfile.verification.verifiedAt).toBeNull()

    const decisionsCount = await prisma.verificationDecision.count({
      where: { verificationCaseId: submittedCase.id },
    })
    expect(decisionsCount).toBe(4)

    const [c1, c2] = await Promise.all([
      fetch(`${baseUrl}/api/verification/cases/${submittedCase.id}/decide`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: moderatorCookie, origin: trustedOrigin },
        body: JSON.stringify({ decisionType: 'REJECT', reason: 'Decisão concorrente 1' }),
      }),
      fetch(`${baseUrl}/api/verification/cases/${submittedCase.id}/decide`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: moderatorCookie, origin: trustedOrigin },
        body: JSON.stringify({ decisionType: 'SUSPEND', reason: 'Decisão concorrente 2' }),
      }),
    ])
    const statuses = [c1.status, c2.status].sort((a, b) => a - b)
    expect(statuses).toEqual([201, 400])
  }, 60_000)
})
