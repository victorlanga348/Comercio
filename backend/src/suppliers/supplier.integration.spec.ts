import { randomUUID } from 'node:crypto'
import { INestApplication, ValidationPipe } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { AppModule } from '../app.module'
import { PrismaService } from '../prisma/prisma.service'

function sessionCookie(response: Response) {
  const headers = response.headers as Headers & { getSetCookie?: () => string[] }
  return (headers.getSetCookie?.()[0] ?? response.headers.get('set-cookie'))!.split(';')[0]
}

describe('Supplier HTTP flow', () => {
  let app: INestApplication
  let prisma: PrismaService
  let baseUrl: string
  const runId = `${Date.now()}-${randomUUID().slice(0, 8)}`
  const trustedOrigin = 'http://localhost:5173'
  const password = 'correct horse battery staple'
  const emails = [`s3-member-${runId}@example.test`, `s3-admin-${runId}@example.test`]
  const userIds: string[] = []
  let supplierId = ''
  let memberCookie = ''
  let adminCookie = ''
  let contactId = ''
  let typeId = ''

  async function register(email: string, fullName: string) {
    const response = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, fullName, password }),
    })
    expect(response.status).toBe(201)
    const body = await response.json() as { user: { id: string } }
    userIds.push(body.user.id)
    const login = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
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
    const member = await register(emails[0], 'S3 Member')
    const admin = await register(emails[1], 'S3 Admin')
    memberCookie = member.cookie
    adminCookie = admin.cookie
    const role = await prisma.role.upsert({
      where: { code: 'ADMIN' }, update: {}, create: { code: 'ADMIN', description: 'Administrador' },
    })
    await prisma.userRole.create({ data: { userId: admin.userId, roleId: role.id } })
  }, 30_000)

  afterAll(async () => {
    if (supplierId) await prisma.supplier.delete({ where: { id: supplierId } })
    if (typeId) await prisma.supplierType.delete({ where: { id: typeId } })
    await prisma.auditLog.deleteMany({ where: { actorUserId: { in: userIds } } })
    await prisma.user.deleteMany({ where: { id: { in: userIds } } })
    await app.close()
  })

  it('keeps a supplier private until admin approval, enforces CSRF and state guards, and exposes only public contacts', async () => {
    const csrfBlocked = await fetch(`${baseUrl}/api/suppliers`, {
      method: 'POST', headers: { 'content-type': 'application/json', cookie: memberCookie },
      body: JSON.stringify({ displayName: `Sem Origin ${runId}` }),
    })
    expect(csrfBlocked.status).toBe(403)

    const create = await fetch(`${baseUrl}/api/suppliers`, {
      method: 'POST', headers: { 'content-type': 'application/json', cookie: memberCookie, origin: trustedOrigin },
      body: JSON.stringify({ displayName: `Fornecedor S3 ${runId}` }),
    })
    expect(create.status).toBe(201)
    const supplier = await create.json() as { id: string; status: string }
    supplierId = supplier.id
    expect(supplier.status).toBe('DRAFT')

    const hidden = await fetch(`${baseUrl}/api/suppliers/${supplierId}`)
    expect(hidden.status).toBe(404)

    const contact = await fetch(`${baseUrl}/api/suppliers/${supplierId}/contacts`, {
      method: 'POST', headers: { 'content-type': 'application/json', cookie: memberCookie, origin: trustedOrigin },
      body: JSON.stringify({ label: 'telefone', value: '+258 84 000 0000', isPublic: false }),
    })
    expect(contact.status).toBe(201)
    contactId = (await contact.json() as { id: string }).id

    expect((await fetch(`${baseUrl}/api/suppliers/${supplierId}/submit`, {
      method: 'POST', headers: { cookie: memberCookie, origin: trustedOrigin },
    })).status).toBe(201)

    expect((await fetch(`${baseUrl}/api/suppliers/${supplierId}/contacts`, {
      method: 'POST', headers: { 'content-type': 'application/json', cookie: memberCookie, origin: trustedOrigin },
      body: JSON.stringify({ label: 'bloqueado', value: '+258 82 111 1111', isPublic: false }),
    })).status).toBe(400)

    expect((await fetch(`${baseUrl}/api/suppliers/${supplierId}/approve`, {
      method: 'POST', headers: { cookie: adminCookie, origin: trustedOrigin },
    })).status).toBe(201)

    const visible = await fetch(`${baseUrl}/api/suppliers/${supplierId}`)
    expect(visible.status).toBe(200)
    const profile = await visible.json() as { status: string; contacts: unknown[] }
    expect(profile.status).toBe('APPROVED')
    expect(profile.contacts).toHaveLength(0)

    const type = await fetch(`${baseUrl}/api/suppliers/types`, {
      method: 'POST', headers: { 'content-type': 'application/json', cookie: adminCookie, origin: trustedOrigin },
      body: JSON.stringify({ name: `Tipo S3 ${runId}`, description: 'Tipo de teste' }),
    })
    expect(type.status).toBe(201)
    typeId = (await type.json() as { id: string }).id
    expect((await fetch(`${baseUrl}/api/suppliers/${supplierId}/types`, {
      method: 'POST', headers: { 'content-type': 'application/json', cookie: memberCookie, origin: trustedOrigin },
      body: JSON.stringify({ supplierTypeId: typeId }),
    })).status).toBe(201)
    expect((await fetch(`${baseUrl}/api/suppliers/${supplierId}/types`, {
      method: 'POST', headers: { 'content-type': 'application/json', cookie: memberCookie, origin: trustedOrigin },
      body: JSON.stringify({ supplierTypeId: typeId }),
    })).status).toBe(409)

    const updateContact = await fetch(`${baseUrl}/api/suppliers/${supplierId}/contacts/${contactId}`, {
      method: 'PATCH', headers: { 'content-type': 'application/json', cookie: memberCookie, origin: trustedOrigin },
      body: JSON.stringify({ isPublic: true }),
    })
    expect(updateContact.status).toBe(200)
    expect((await (await fetch(`${baseUrl}/api/suppliers/${supplierId}`)).json()).contacts).toHaveLength(1)

    const change = await fetch(`${baseUrl}/api/suppliers/${supplierId}`, {
      method: 'PATCH', headers: { 'content-type': 'application/json', cookie: memberCookie, origin: trustedOrigin },
      body: JSON.stringify({ displayName: `Fornecedor S3 revisto ${runId}` }),
    })
    expect(change.status).toBe(200)
    const changeBody = await change.json() as { id: string; status: string }
    expect(changeBody.status).toBe('PENDING')
    expect((await fetch(`${baseUrl}/api/suppliers/change-requests/${changeBody.id}`, {
      method: 'PATCH', headers: { 'content-type': 'application/json', cookie: adminCookie, origin: trustedOrigin },
      body: JSON.stringify({ status: 'PENDING' }),
    })).status).toBe(400)
    const listedChanges = await fetch(`${baseUrl}/api/suppliers/change-requests`, { headers: { cookie: adminCookie } })
    expect(listedChanges.status).toBe(200)
    expect((await listedChanges.json() as Array<{ id: string }>).some((item) => item.id === changeBody.id)).toBe(true)
    expect((await fetch(`${baseUrl}/api/suppliers/change-requests/${changeBody.id}`, {
      method: 'PATCH', headers: { 'content-type': 'application/json', cookie: adminCookie, origin: trustedOrigin },
      body: JSON.stringify({ status: 'APPROVED', reviewNotes: 'Aprovado no teste' }),
    })).status).toBe(200)

    expect((await fetch(`${baseUrl}/api/suppliers/${supplierId}/suspend`, {
      method: 'POST', headers: { 'content-type': 'application/json', cookie: adminCookie, origin: trustedOrigin },
      body: JSON.stringify({ reason: 'Suspensão de teste' }),
    })).status).toBe(201)
    expect((await fetch(`${baseUrl}/api/suppliers/${supplierId}`, {
      method: 'PATCH', headers: { 'content-type': 'application/json', cookie: memberCookie, origin: trustedOrigin },
      body: JSON.stringify({ displayName: 'Não permitido suspenso' }),
    })).status).toBe(400)
    expect((await fetch(`${baseUrl}/api/suppliers/${supplierId}/contacts/${contactId}`, {
      method: 'PATCH', headers: { 'content-type': 'application/json', cookie: memberCookie, origin: trustedOrigin },
      body: JSON.stringify({ isPublic: false }),
    })).status).toBe(400)
    expect((await fetch(`${baseUrl}/api/suppliers/${supplierId}/types/${typeId}`, {
      method: 'DELETE', headers: { cookie: memberCookie, origin: trustedOrigin },
    })).status).toBe(400)
    expect((await fetch(`${baseUrl}/api/suppliers/${supplierId}`)).status).toBe(404)
    expect((await fetch(`${baseUrl}/api/suppliers/${supplierId}/reactivate`, {
      method: 'POST', headers: { 'content-type': 'application/json', cookie: adminCookie, origin: trustedOrigin },
      body: JSON.stringify({ reason: 'Reactivação de teste' }),
    })).status).toBe(201)
    expect((await fetch(`${baseUrl}/api/suppliers/${supplierId}/contacts/${contactId}`, {
      method: 'PATCH', headers: { 'content-type': 'application/json', cookie: memberCookie, origin: trustedOrigin },
      body: JSON.stringify({ value: '   ' }),
    })).status).toBe(400)
    expect((await fetch(`${baseUrl}/api/suppliers/${supplierId}/contacts/${contactId}`, {
      method: 'DELETE', headers: { cookie: memberCookie, origin: trustedOrigin },
    })).status).toBe(200)
    expect((await fetch(`${baseUrl}/api/suppliers/${supplierId}/types/${typeId}`, {
      method: 'DELETE', headers: { cookie: memberCookie, origin: trustedOrigin },
    })).status).toBe(200)

    const auditEntries = await prisma.auditLog.count({ where: { entityId: supplierId } })
    expect(auditEntries).toBeGreaterThan(0)
  }, 30_000)
})
