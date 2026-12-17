import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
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

describe('Reports and Moderation HTTP + PostgreSQL flow', () => {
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
  const reportIds: string[] = []

  let ownerCookie = ''
  let reporterCookie = ''
  let secondReporterCookie = ''
  let moderatorCookie = ''
  let adminCookie = ''
  let reporterUserId = ''
  let ownerUserId = ''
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
    tempStorageDir = mkdtempSync(join(tmpdir(), 'directorio-s6-int-'))
    process.env.PRIVATE_STORAGE_DIR = tempStorageDir

    app = await NestFactory.create(AppModule)
    app.setGlobalPrefix('api')
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    )
    await app.listen(0, '127.0.0.1')
    baseUrl = await app.getUrl()
    prisma = app.get(PrismaService)

    const owner = await registerAndLogin(`s6-owner-${runId}@example.test`, 'S6 Owner')
    const reporter = await registerAndLogin(`s6-rep-${runId}@example.test`, 'S6 Reporter Secret')
    const secondReporter = await registerAndLogin(
      `s6-rep2-${runId}@example.test`,
      'S6 Second Reporter',
    )
    const moderator = await registerAndLogin(`s6-mod-${runId}@example.test`, 'S6 Moderator')
    const admin = await registerAndLogin(`s6-admin-${runId}@example.test`, 'S6 Admin')

    ownerUserId = owner.userId
    reporterUserId = reporter.userId
    ownerCookie = owner.cookie
    reporterCookie = reporter.cookie
    secondReporterCookie = secondReporter.cookie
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
      data: { name: `CatS6 ${runId}`, slug: `cat-s6-${runId}` },
    })
    categoryId = cat.id
    const prod = await prisma.product.create({
      data: { categoryId, name: `Milho S6 ${runId}`, slug: `milho-s6-${runId}` },
    })
    productId = prod.id

    const supRes = await fetch(`${baseUrl}/api/suppliers`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: ownerCookie, origin: trustedOrigin },
      body: JSON.stringify({ displayName: `Fornecedor S6 ${runId}`, legalName: `Legal S6 ${runId}` }),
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

    // Setup a VERIFIED verification case so we can verify operational suspension vs verification separation
    const docUpload = new FormData()
    docUpload.set('documentType', 'IDENTITY')
    docUpload.set('file', new Blob(['%PDF-1.7\nverify'], { type: 'application/pdf' }), 'bi.pdf')
    const docRes = await fetch(`${baseUrl}/api/suppliers/${supplierId}/verification/documents`, {
      method: 'POST',
      headers: { cookie: ownerCookie, origin: trustedOrigin },
      body: docUpload,
    })
    expect(docRes.status).toBe(201)
    const vCase = (await docRes.json()) as {
      id: string
      documents: Array<{ storedFileId?: string }>
    }
    const storedDocs = await prisma.verificationDocument.findMany({
      where: { verificationCaseId: vCase.id },
      select: { storedFileId: true },
    })
    for (const d of storedDocs) storedFileIds.push(d.storedFileId)

    await fetch(`${baseUrl}/api/verification/cases/${vCase.id}/start-review`, {
      method: 'POST',
      headers: { cookie: moderatorCookie, origin: trustedOrigin },
    })
    await fetch(`${baseUrl}/api/verification/cases/${vCase.id}/decide`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: moderatorCookie, origin: trustedOrigin },
      body: JSON.stringify({ decisionType: 'APPROVE', reason: 'Documentos aprovados S6 setup' }),
    })
  }, 45_000)

  afterAll(async () => {
    if (reportIds.length > 0) {
      const evidenceRows = await prisma.reportEvidence.findMany({
        where: { reportId: { in: reportIds } },
        select: { storedFileId: true },
      })
      for (const e of evidenceRows) storedFileIds.push(e.storedFileId)

      await prisma.notification.deleteMany({
        where: { OR: [{ reportId: { in: reportIds } }, { recipientUserId: { in: userIds } }] },
      })
      await prisma.moderationAction.deleteMany({
        where: { OR: [{ reportId: { in: reportIds } }, { supplierId }] },
      })
      await prisma.reportResponse.deleteMany({ where: { reportId: { in: reportIds } } })
      await prisma.investigation.deleteMany({ where: { reportId: { in: reportIds } } })
      await prisma.reportEvidence.deleteMany({ where: { reportId: { in: reportIds } } })
      await prisma.report.deleteMany({ where: { id: { in: reportIds } } })
    }
    if (supplierId) await prisma.supplier.deleteMany({ where: { id: supplierId } })
    if (storedFileIds.length > 0) {
      await prisma.storedFile.deleteMany({ where: { id: { in: storedFileIds } } })
    }
    if (productId) await prisma.product.deleteMany({ where: { id: productId } })
    if (categoryId) await prisma.category.deleteMany({ where: { id: categoryId } })
    await prisma.notification.deleteMany({ where: { recipientUserId: { in: userIds } } })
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

  it('enforces login-only reports, privacy isolation, moderation workflow, suspension without data loss, verification separation, abuse controls, immutability triggers, and concurrency', async () => {
    // 1. Unauthenticated requests -> 401 mandatory (Etapa 11 / DEC-11-01)
    expect(
      (
        await fetch(`${baseUrl}/api/reports`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            supplierId,
            reason: 'FALSE_OR_MISLEADING_INFO',
            description: 'Tentativa anónima deve ser bloqueada com 401.',
          }),
        })
      ).status,
    ).toBe(401)
    expect((await fetch(`${baseUrl}/api/reports/mine`)).status).toBe(401)
    expect((await fetch(`${baseUrl}/api/moderation/reports`)).status).toBe(401)
    expect((await fetch(`${baseUrl}/api/notifications`)).status).toBe(401)

    // 2. Concurrent duplicate submission by same reporter -> one 201 and one 409
    const dupPayload = {
      supplierId,
      reason: 'PRICE_OR_ORIGIN_MISREPRESENTATION',
      description: 'Origem nacional declarada para lote importado sem comprovação.',
      severity: 'HIGH',
    }
    const [r1, r2] = await Promise.all([
      fetch(`${baseUrl}/api/reports`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: reporterCookie,
          origin: trustedOrigin,
        },
        body: JSON.stringify(dupPayload),
      }),
      fetch(`${baseUrl}/api/reports`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: reporterCookie,
          origin: trustedOrigin,
        },
        body: JSON.stringify(dupPayload),
      }),
    ])
    expect([r1.status, r2.status].sort((a, b) => a - b)).toEqual([201, 409])
    const createdReport = (await (r1.status === 201 ? r1 : r2).json()) as {
      id: string
      status: string
    }
    reportIds.push(createdReport.id)
    expect(createdReport.status).toBe('SUBMITTED')

    // Cooldown check (different description, same reporter + supplier + reason within 24h) -> 409
    const cooldownRes = await fetch(`${baseUrl}/api/reports`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: reporterCookie,
        origin: trustedOrigin,
      },
      body: JSON.stringify({
        supplierId,
        reason: 'PRICE_OR_ORIGIN_MISREPRESENTATION',
        description: 'Nova denúncia diferente mas dentro do período de cooldown.',
      }),
    })
    expect(cooldownRes.status).toBe(409)

    // 3. Upload valid PDF evidence & reject bad MIME/magic-bytes & reject 6th attachment
    const sharedEvidenceBytes = new Uint8Array(Buffer.from('%PDF-1.7\nshared-evidence-content'))
    const badFileForm = new FormData()
    badFileForm.set(
      'file',
      new Blob(['NOT-A-PDF'], { type: 'application/pdf' }),
      'falso.pdf',
    )
    expect(
      (
        await fetch(`${baseUrl}/api/reports/${createdReport.id}/evidence`, {
          method: 'POST',
          headers: { cookie: reporterCookie, origin: trustedOrigin },
          body: badFileForm,
        })
      ).status,
    ).toBe(400)

    let firstEvidenceId = ''
    for (let i = 1; i <= 5; i += 1) {
      const form = new FormData()
      form.set('description', `Anexo ${i}`)
      form.set(
        'file',
        new Blob([sharedEvidenceBytes], { type: 'application/pdf' }),
        `prova-${i}.pdf`,
      )
      const up = await fetch(`${baseUrl}/api/reports/${createdReport.id}/evidence`, {
        method: 'POST',
        headers: { cookie: reporterCookie, origin: trustedOrigin },
        body: form,
      })
      expect(up.status).toBe(201)
      const body = (await up.json()) as { evidence: Array<{ id: string }> }
      if (i === 1) firstEvidenceId = body.evidence[0].id
    }

    const sixthForm = new FormData()
    sixthForm.set(
      'file',
      new Blob([sharedEvidenceBytes], { type: 'application/pdf' }),
      'prova-6.pdf',
    )
    expect(
      (
        await fetch(`${baseUrl}/api/reports/${createdReport.id}/evidence`, {
          method: 'POST',
          headers: { cookie: reporterCookie, origin: trustedOrigin },
          body: sixthForm,
        })
      ).status,
    ).toBe(400)

    // 4. Privacy isolation before supplier notification
    expect(
      (
        await fetch(`${baseUrl}/api/reports/${createdReport.id}`, {
          headers: { cookie: secondReporterCookie },
        })
      ).status,
    ).toBe(404)
    expect(
      (
        await fetch(`${baseUrl}/api/reports/${createdReport.id}`, {
          headers: { cookie: ownerCookie },
        })
      ).status,
    ).toBe(404)
    expect(
      (
        await fetch(`${baseUrl}/api/suppliers/${supplierId}/reports`, {
          headers: { cookie: ownerCookie },
        })
      ).status,
    ).toBe(200)
    const ownerReportsBefore = (await (
      await fetch(`${baseUrl}/api/suppliers/${supplierId}/reports`, {
        headers: { cookie: ownerCookie },
      })
    ).json()) as unknown[]
    expect(ownerReportsBefore).toHaveLength(0)

    // Supplier cannot download private evidence -> 404
    expect(
      (
        await fetch(
          `${baseUrl}/api/reports/${createdReport.id}/evidence/${firstEvidenceId}/download`,
          { headers: { cookie: ownerCookie } },
        )
      ).status,
    ).toBe(404)

    // Reporter and moderator can download evidence with safe security headers
    const repDownload = await fetch(
      `${baseUrl}/api/reports/${createdReport.id}/evidence/${firstEvidenceId}/download`,
      { headers: { cookie: reporterCookie } },
    )
    expect(repDownload.status).toBe(200)
    expect(repDownload.headers.get('x-content-type-options')).toBe('nosniff')
    expect(repDownload.headers.get('cache-control')).toBe('private, no-store')

    // Second reporter submits a separate report with same file -> moderator sees reusedInOtherReportsCount >= 1
    const rSecond = await fetch(`${baseUrl}/api/reports`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: secondReporterCookie,
        origin: trustedOrigin,
      },
      body: JSON.stringify({
        supplierId,
        reason: 'INACTIVE_OR_UNREACHABLE',
        description: 'Tentativa de contacto falhada durante duas semanas.',
      }),
    })
    expect(rSecond.status).toBe(201)
    const secondReport = (await rSecond.json()) as { id: string }
    reportIds.push(secondReport.id)

    const reuseForm = new FormData()
    reuseForm.set(
      'file',
      new Blob([sharedEvidenceBytes], { type: 'application/pdf' }),
      'copia.pdf',
    )
    expect(
      (
        await fetch(`${baseUrl}/api/reports/${secondReport.id}/evidence`, {
          method: 'POST',
          headers: { cookie: secondReporterCookie, origin: trustedOrigin },
          body: reuseForm,
        })
      ).status,
    ).toBe(201)

    const modDetailReuse = (await (
      await fetch(`${baseUrl}/api/moderation/reports/${secondReport.id}`, {
        headers: { cookie: moderatorCookie },
      })
    ).json()) as {
      evidence: Array<{ reusedInOtherReportsCount: number }>
    }
    expect(modDetailReuse.evidence[0].reusedInOtherReportsCount).toBe(1)

    // 5. Rate limit test (secondReporter already submitted 1; 4 more pass, 6th in 1h -> 429)
    const reasonsForRateTest = [
      'FALSE_OR_MISLEADING_INFO',
      'IMPERSONATION_OR_FRAUD',
      'FOOD_SAFETY_OR_QUALITY',
      'OTHER',
    ]
    for (const reason of reasonsForRateTest) {
      const res = await fetch(`${baseUrl}/api/reports`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: secondReporterCookie,
          origin: trustedOrigin,
        },
        body: JSON.stringify({
          supplierId,
          reason,
          description: `Teste de limite horário para motivo ${reason}.`,
        }),
      })
      expect(res.status).toBe(201)
      reportIds.push(((await res.json()) as { id: string }).id)
    }
    const rateLimited = await fetch(`${baseUrl}/api/reports`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: secondReporterCookie,
        origin: trustedOrigin,
      },
      body: JSON.stringify({
        supplierId,
        reason: 'ABUSE_OR_HARASSMENT',
        description: 'Sexta denúncia em menos de uma hora deve receber 429.',
      }),
    })
    expect(rateLimited.status).toBe(429)

    // 6. Moderation workflow: triage -> start investigation -> request-response -> supplier response
    // Triage rejects non-whitelisted moderatorSummary so internal triage cannot populate supplier summary
    expect(
      (
        await fetch(`${baseUrl}/api/moderation/reports/${createdReport.id}/triage`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            cookie: moderatorCookie,
            origin: trustedOrigin,
          },
          body: JSON.stringify({
            severity: 'CRITICAL',
            moderatorSummary: 'Nota interna não permitida na triagem',
            reason: 'Prioridade crítica interna de triagem.',
          }),
        })
      ).status,
    ).toBe(400)

    expect(
      (
        await fetch(`${baseUrl}/api/moderation/reports/${createdReport.id}/triage`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            cookie: moderatorCookie,
            origin: trustedOrigin,
          },
          body: JSON.stringify({ severity: 'CRITICAL', reason: 'Prioridade crítica interna de triagem.' }),
        })
      ).status,
    ).toBe(201)

    expect(
      (
        await fetch(`${baseUrl}/api/moderation/reports/${createdReport.id}/investigation`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            cookie: moderatorCookie,
            origin: trustedOrigin,
          },
          body: JSON.stringify({
            action: 'START',
            summary: 'Nota interna estritamente privada dos moderadores.',
            reason: 'Início da investigação formal.',
          }),
        })
      ).status,
    ).toBe(201)

    expect(
      (
        await fetch(`${baseUrl}/api/moderation/reports/${createdReport.id}/request-response`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            cookie: moderatorCookie,
            origin: trustedOrigin,
          },
          body: JSON.stringify({
            moderatorSummary: 'Resumo sanitizado sobre contestação da origem.',
            promptBody: 'Apresente esclarecimento formal sobre a origem do lote.',
          }),
        })
      ).status,
    ).toBe(201)

    // Supplier now sees sanitized report without reporter identity/raw description/internal notes
    const supplierReportViewRes = await fetch(`${baseUrl}/api/reports/${createdReport.id}`, {
      headers: { cookie: ownerCookie },
    })
    expect(supplierReportViewRes.status).toBe(200)
    const supplierReportText = await supplierReportViewRes.text()
    expect(supplierReportText).toContain('Resumo sanitizado sobre contestação da origem.')
    expect(supplierReportText).not.toContain(reporterUserId)
    expect(supplierReportText).not.toContain('S6 Reporter Secret')
    expect(supplierReportText).not.toContain('Origem nacional declarada para lote importado')
    expect(supplierReportText).not.toContain('Nota interna estritamente privada')

    // Supplier responds -> transitions AWAITING_RESPONSE -> UNDER_INVESTIGATION
    const supResp = await fetch(`${baseUrl}/api/reports/${createdReport.id}/responses`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: ownerCookie, origin: trustedOrigin },
      body: JSON.stringify({ body: 'Fornecemos declaração do produtor local.' }),
    })
    expect(supResp.status).toBe(201)
    expect(((await supResp.json()) as { status: string }).status).toBe('UNDER_INVESTIGATION')

    // Reporter sees neither supplier raw reply nor internal investigation notes
    const reporterViewAfter = await fetch(`${baseUrl}/api/reports/${createdReport.id}`, {
      headers: { cookie: reporterCookie },
    })
    const reporterViewText = await reporterViewAfter.text()
    expect(reporterViewText).not.toContain('Fornecemos declaração do produtor local.')
    expect(reporterViewText).not.toContain('Nota interna estritamente privada')

    // 7. Concurrent decisions -> one succeeds (201) and one rejects cleanly (400)
    const [d1, d2] = await Promise.all([
      fetch(`${baseUrl}/api/moderation/reports/${createdReport.id}/decide`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: moderatorCookie,
          origin: trustedOrigin,
        },
        body: JSON.stringify({
          actionType: 'SUSPEND_SUPPLIER',
          reason: 'Justificação interna confidencial S6 decisão 1.',
          resolutionSummary: 'Perfil suspenso após análise das evidências.',
          verificationImpact: 'NONE',
        }),
      }),
      fetch(`${baseUrl}/api/moderation/reports/${createdReport.id}/decide`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: moderatorCookie,
          origin: trustedOrigin,
        },
        body: JSON.stringify({
          actionType: 'NO_ACTION',
          reason: 'Justificação interna confidencial S6 decisão 2.',
          resolutionSummary: 'Sem medida adicional após verificação.',
        }),
      }),
    ])
    expect([d1.status, d2.status].sort((a, b) => a - b)).toEqual([201, 400])
    const reporterAfterDecision = await (
      await fetch(`${baseUrl}/api/reports/${createdReport.id}`, {
        headers: { cookie: reporterCookie },
      })
    ).text()
    const supplierAfterDecision = await (
      await fetch(`${baseUrl}/api/reports/${createdReport.id}`, {
        headers: { cookie: ownerCookie },
      })
    ).text()
    expect(reporterAfterDecision).not.toContain('Justificação interna confidencial S6')
    expect(reporterAfterDecision).not.toContain('Prioridade crítica interna de triagem')
    expect(reporterAfterDecision).not.toContain('Resumo sanitizado sobre contestação')
    expect(supplierAfterDecision).not.toContain('Justificação interna confidencial S6')
    expect(supplierAfterDecision).not.toContain('Prioridade crítica interna de triagem')
    const wonBody = (await (d1.status === 201 ? d1 : d2).json()) as {
      status: string
      supplier: { status: string }
    }
    if (wonBody.supplier.status !== 'SUSPENDED') {
      // If NO_ACTION won the race, suspend explicitly to test operational suspension effects
      const supRes = await fetch(`${baseUrl}/api/moderation/suppliers/${supplierId}/suspend`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: moderatorCookie,
          origin: trustedOrigin,
        },
        body: JSON.stringify({
          reason: 'Suspensão operacional após decisão.',
          reportId: createdReport.id,
          verificationImpact: 'NONE',
        }),
      })
      expect(supRes.status).toBe(201)
    }

    // Verify public profile, public offer, and search hide suspended supplier WITHOUT deleting data
    expect((await fetch(`${baseUrl}/api/suppliers/${supplierId}`)).status).toBe(404)
    expect((await fetch(`${baseUrl}/api/public/offers/${offerId}`)).status).toBe(404)
    const searchRes = (await (
      await fetch(`${baseUrl}/api/public/search?q=${encodeURIComponent(`Milho S6 ${runId}`)}`)
    ).json()) as { items: Array<{ supplier: { id: string } }> }
    expect(searchRes.items.some((item) => item.supplier.id === supplierId)).toBe(false)

    // VerificationCase remains VERIFIED when verificationImpact = 'NONE'
    const vCase = await prisma.verificationCase.findFirst({
      where: { supplierId, isActive: true },
      select: { status: true },
    })
    expect(vCase?.status).toBe('VERIFIED')

    // 8. MODERATOR cannot reactivate suspended supplier (403); ADMIN can reactivate (201)
    expect(
      (
        await fetch(`${baseUrl}/api/moderation/suppliers/${supplierId}/reactivate`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            cookie: moderatorCookie,
            origin: trustedOrigin,
          },
          body: JSON.stringify({ reason: 'Tentativa não autorizada.' }),
        })
      ).status,
    ).toBe(403)

    expect(
      (
        await fetch(`${baseUrl}/api/moderation/suppliers/${supplierId}/reactivate`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            cookie: adminCookie,
            origin: trustedOrigin,
          },
          body: JSON.stringify({ reason: 'Regularização confirmada pelo administrador.' }),
        })
      ).status,
    ).toBe(201)

    expect((await fetch(`${baseUrl}/api/suppliers/${supplierId}`)).status).toBe(200)
    expect((await fetch(`${baseUrl}/api/public/offers/${offerId}`)).status).toBe(200)

    // Escalated suspension with verificationImpact: SUSPEND_VERIFICATION updates VerificationCase
    expect(
      (
        await fetch(`${baseUrl}/api/moderation/suppliers/${supplierId}/suspend`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            cookie: moderatorCookie,
            origin: trustedOrigin,
          },
          body: JSON.stringify({
            reason: 'Fraude documental confirmada.',
            verificationImpact: 'SUSPEND_VERIFICATION',
          }),
        })
      ).status,
    ).toBe(201)
    const escalatedCase = await prisma.verificationCase.findFirst({
      where: { supplierId, isActive: true },
      select: { status: true },
    })
    expect(escalatedCase?.status).toBe('SUSPENDED')

    // 9. Notifications scoped per user and readable
    const ownerNotifs = (await (
      await fetch(`${baseUrl}/api/notifications`, { headers: { cookie: ownerCookie } })
    ).json()) as Array<{ id: string; recipientUserId: string }>
    expect(ownerNotifs.length).toBeGreaterThanOrEqual(2)
    expect(ownerNotifs[0].recipientUserId).toBe(ownerUserId)
    const firstNotifId = ownerNotifs[0].id
    expect(
      (
        await fetch(`${baseUrl}/api/notifications/${firstNotifId}/read`, {
          method: 'POST',
          headers: { cookie: reporterCookie, origin: trustedOrigin },
        })
      ).status,
    ).toBe(404)
    expect(
      (
        await fetch(`${baseUrl}/api/notifications/${firstNotifId}/read`, {
          method: 'POST',
          headers: { cookie: ownerCookie, origin: trustedOrigin },
        })
      ).status,
    ).toBe(201)

    // 10. PostgreSQL BEFORE UPDATE triggers reject tampering on historical tables
    await expect(
      prisma.$executeRawUnsafe(
        `UPDATE moderation_actions SET reason = 'alterado' WHERE supplier_id = '${supplierId}'`,
      ),
    ).rejects.toThrow()
    await expect(
      prisma.$executeRawUnsafe(
        `UPDATE report_responses SET body = 'alterado' WHERE report_id = '${createdReport.id}'`,
      ),
    ).rejects.toThrow()
    await expect(
      prisma.$executeRawUnsafe(
        `UPDATE report_evidence SET description = 'alterado' WHERE report_id = '${createdReport.id}'`,
      ),
    ).rejects.toThrow()
  }, 60_000)
})
