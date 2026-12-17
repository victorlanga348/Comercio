import { randomUUID } from 'node:crypto'
import { INestApplication, ValidationPipe } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { AppModule } from '../app.module'
import { PrismaService } from '../prisma/prisma.service'

function sessionCookie(response: Response) {
  const headers = response.headers as Headers & { getSetCookie?: () => string[] }
  return (headers.getSetCookie?.()[0] ?? response.headers.get('set-cookie'))!.split(';')[0]
}

describe('Admin, Enablers, and Maintenance HTTP + PostgreSQL flow', () => {
  let app: INestApplication
  let prisma: PrismaService
  let baseUrl: string
  const runId = `${Date.now()}-${randomUUID().slice(0, 8)}`
  const trustedOrigin = 'http://localhost:5173'
  const password = 'correct horse battery staple'
  const userIds: string[] = []
  let supplierId = ''
  let categoryId = ''
  let productId = ''
  let adminCookie = ''
  let modCookie = ''
  let ownerCookie = ''
  let adminUserId = ''
  let ownerUserId = ''
  let modUserId = ''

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

    const admin = await registerAndLogin(`s7-admin-${runId}@example.test`, 'S7 Admin')
    const mod = await registerAndLogin(`s7-mod-${runId}@example.test`, 'S7 Moderator')
    const owner = await registerAndLogin(`s7-owner-${runId}@example.test`, 'S7 Owner')

    adminCookie = admin.cookie
    modCookie = mod.cookie
    ownerCookie = owner.cookie
    adminUserId = admin.userId
    ownerUserId = owner.userId
    modUserId = mod.userId

    const modRole = await prisma.role.upsert({
      where: { code: 'MODERATOR' },
      update: {},
      create: { code: 'MODERATOR', description: 'Moderador' },
    })
    const adminRole = await prisma.role.upsert({
      where: { code: 'ADMIN' },
      update: {},
      create: { code: 'ADMIN', description: 'Administrador' },
    })
    await prisma.userRole.createMany({
      data: [
        { userId: admin.userId, roleId: adminRole.id },
        { userId: mod.userId, roleId: modRole.id },
      ],
    })

    const supRes = await fetch(`${baseUrl}/api/suppliers`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: ownerCookie, origin: trustedOrigin },
      body: JSON.stringify({ displayName: `Fornecedor S7 ${runId}` }),
    })
    expect(supRes.status).toBe(201)
    supplierId = ((await supRes.json()) as { id: string }).id
  }, 45_000)

  afterAll(async () => {
    try {
      await prisma.maintenanceSetting
        .upsert({
          where: { id: 'default' },
          create: { id: 'default', enabled: false, message: null, estimatedEndAt: null },
          update: { enabled: false, message: null, estimatedEndAt: null },
        })
        .catch(() => undefined)
      if (supplierId) await prisma.supplier.deleteMany({ where: { id: supplierId } })
      if (productId) await prisma.product.deleteMany({ where: { id: productId } })
      if (categoryId) await prisma.category.deleteMany({ where: { id: categoryId } })
      await prisma.auditLog.deleteMany({ where: { actorUserId: { in: userIds } } })
      await prisma.user.deleteMany({ where: { id: { in: userIds } } })
    } finally {
      await app.close()
    }
  })

  it('serves roles on /api/auth/me, /api/suppliers/mine, admin catalog/suppliers/users management, and maintenance guard with ADMIN-only bypass', async () => {
    // 1. /api/auth/me includes roles
    const meAdmin = (await (
      await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie: adminCookie } })
    ).json()) as { user: { roles: string[] } }
    expect(meAdmin.user.roles).toContain('ADMIN')

    const meOwner = (await (
      await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie: ownerCookie } })
    ).json()) as { user: { roles: string[] } }
    expect(meOwner.user.roles).toEqual([])

    // 2. /api/suppliers/mine lists managed supplier and excludes PENDING / REVOKED memberships
    const mine = (await (
      await fetch(`${baseUrl}/api/suppliers/mine`, { headers: { cookie: ownerCookie } })
    ).json()) as Array<{ id: string; membershipRole: string }>
    expect(mine.some((item) => item.id === supplierId && item.membershipRole === 'OWNER')).toBe(
      true,
    )

    const pendingMember = await prisma.supplierMembership.create({
      data: { supplierId, userId: modUserId, role: 'MANAGER', status: 'PENDING' },
    })
    const modMinePending = (await (
      await fetch(`${baseUrl}/api/suppliers/mine`, { headers: { cookie: modCookie } })
    ).json()) as unknown[]
    expect(modMinePending).toHaveLength(0)

    await prisma.supplierMembership.update({
      where: { id: pendingMember.id },
      data: { status: 'REVOKED' },
    })
    const modMineRevoked = (await (
      await fetch(`${baseUrl}/api/suppliers/mine`, { headers: { cookie: modCookie } })
    ).json()) as unknown[]
    expect(modMineRevoked).toHaveLength(0)

    // 3. /api/admin/suppliers paginated by status & forbids plain user
    expect(
      (await fetch(`${baseUrl}/api/admin/suppliers`, { headers: { cookie: ownerCookie } })).status,
    ).toBe(403)
    const modSuppliers = (await (
      await fetch(`${baseUrl}/api/admin/suppliers?status=DRAFT&q=${encodeURIComponent(runId)}`, {
        headers: { cookie: modCookie },
      })
    ).json()) as { items: Array<{ id: string }>; total: number }
    expect(modSuppliers.items.some((s) => s.id === supplierId)).toBe(true)

    // 4. Catalog PATCH category & product
    const catRes = await fetch(`${baseUrl}/api/catalog/categories`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie, origin: trustedOrigin },
      body: JSON.stringify({ name: `CatS7 ${runId}`, slug: `cat-s7-${runId}` }),
    })
    expect(catRes.status).toBe(201)
    categoryId = ((await catRes.json()) as { id: string }).id

    const patchCat = await fetch(`${baseUrl}/api/catalog/categories/${categoryId}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie: adminCookie, origin: trustedOrigin },
      body: JSON.stringify({ name: `CatS7 Atualizada ${runId}`, isActive: true }),
    })
    expect(patchCat.status).toBe(200)

    const prodRes = await fetch(`${baseUrl}/api/catalog/products`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie, origin: trustedOrigin },
      body: JSON.stringify({
        categoryId,
        name: `Feijao S7 ${runId}`,
        slug: `feijao-s7-${runId}`,
      }),
    })
    expect(prodRes.status).toBe(201)
    productId = ((await prodRes.json()) as { id: string }).id

    const patchProd = await fetch(`${baseUrl}/api/catalog/products/${productId}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie: adminCookie, origin: trustedOrigin },
      body: JSON.stringify({ name: `Feijao S7 Editado ${runId}`, isActive: false }),
    })
    expect(patchProd.status).toBe(200)
    expect(((await patchProd.json()) as { isActive: boolean }).isActive).toBe(false)

    // 5. Users & roles management
    const usersRes = await fetch(`${baseUrl}/api/admin/users?q=${encodeURIComponent(runId)}`, {
      headers: { cookie: adminCookie },
    })
    expect(usersRes.status).toBe(200)
    const usersBody = await usersRes.text()
    expect(usersBody).not.toContain('passwordHash')
    expect(usersBody).toContain(ownerUserId)

    expect(
      (
        await fetch(`${baseUrl}/api/admin/users/${ownerUserId}/roles`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            cookie: adminCookie,
            origin: trustedOrigin,
          },
          body: JSON.stringify({ roleCode: 'MODERATOR' }),
        })
      ).status,
    ).toBe(201)
    expect(
      (
        await fetch(`${baseUrl}/api/admin/users/${ownerUserId}/roles/MODERATOR`, {
          method: 'DELETE',
          headers: { cookie: adminCookie, origin: trustedOrigin },
        })
      ).status,
    ).toBe(200)

    // Blocks ADMIN self-suspension and self-ADMIN role removal via HTTP
    expect(
      (
        await fetch(`${baseUrl}/api/admin/users/${adminUserId}/status`, {
          method: 'PATCH',
          headers: {
            'content-type': 'application/json',
            cookie: adminCookie,
            origin: trustedOrigin,
          },
          body: JSON.stringify({ status: 'SUSPENDED', reason: 'Tentativa auto-suspensão HTTP' }),
        })
      ).status,
    ).toBe(400)
    expect(
      (
        await fetch(`${baseUrl}/api/admin/users/${adminUserId}/roles/ADMIN`, {
          method: 'DELETE',
          headers: { cookie: adminCookie, origin: trustedOrigin },
        })
      ).status,
    ).toBe(400)

    // Suspend & reactivate moderator user
    expect(
      (
        await fetch(`${baseUrl}/api/admin/users/${modUserId}/status`, {
          method: 'PATCH',
          headers: {
            'content-type': 'application/json',
            cookie: adminCookie,
            origin: trustedOrigin,
          },
          body: JSON.stringify({ status: 'SUSPENDED', reason: 'Teste administrativo S7' }),
        })
      ).status,
    ).toBe(200)
    expect(
      (await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie: modCookie } })).status,
    ).toBe(401)
    expect(
      (
        await fetch(`${baseUrl}/api/admin/users/${modUserId}/status`, {
          method: 'PATCH',
          headers: {
            'content-type': 'application/json',
            cookie: adminCookie,
            origin: trustedOrigin,
          },
          body: JSON.stringify({ status: 'ACTIVE', reason: 'Reactivação pós teste S7' }),
        })
      ).status,
    ).toBe(200)

    // 6. Maintenance mode ON -> blocks public & owner with 503 while ADMIN continues bypassing cleanly
    try {
      const enableRes = await fetch(`${baseUrl}/api/admin/maintenance`, {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json',
          cookie: adminCookie,
          origin: trustedOrigin,
        },
        body: JSON.stringify({
          enabled: true,
          message: 'Actualização programada dos servidores.',
          estimatedEndAt: '2026-12-18T02:00:00.000Z',
        }),
      })
      expect(enableRes.status).toBe(200)

      const sysStatus = (await (await fetch(`${baseUrl}/api/system/maintenance`)).json()) as {
        enabled: boolean
        message: string
        estimatedEndAt: string
      }
      expect(sysStatus.enabled).toBe(true)
      expect(sysStatus.message).toBe('Actualização programada dos servidores.')

      const blockedSearch = await fetch(`${baseUrl}/api/public/search`)
      expect(blockedSearch.status).toBe(503)
      const blockedRegister = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: `s7-blocked-${runId}@example.test`,
          fullName: 'Blocked',
          password,
        }),
      })
      expect(blockedRegister.status).toBe(503)
      const blockedModerator = await fetch(`${baseUrl}/api/public/search`, {
        headers: { cookie: modCookie },
      })
      expect(blockedModerator.status).toBe(503)
      const blockedSupplier = await fetch(`${baseUrl}/api/suppliers/mine`, {
        headers: { cookie: ownerCookie },
      })
      expect(blockedSupplier.status).toBe(503)

      // /api/health and /api/auth/login stay accessible during maintenance, and ADMIN bypasses 503
      expect((await fetch(`${baseUrl}/api/health`)).status).toBe(200)
      expect(
        (
          await fetch(`${baseUrl}/api/auth/login`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ email: `s7-admin-${runId}@example.test`, password }),
          })
        ).status,
      ).toBe(200)
      expect(
        (await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie: adminCookie } })).status,
      ).toBe(200)
      expect(
        (await fetch(`${baseUrl}/api/admin/suppliers`, { headers: { cookie: adminCookie } })).status,
      ).toBe(200)
      expect(
        (await fetch(`${baseUrl}/api/public/search`, { headers: { cookie: adminCookie } })).status,
      ).toBe(200)
    } finally {
      const disableRes = await fetch(`${baseUrl}/api/admin/maintenance`, {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json',
          cookie: adminCookie,
          origin: trustedOrigin,
        },
        body: JSON.stringify({ enabled: false, message: null, estimatedEndAt: null }),
      })
      expect(disableRes.status).toBe(200)
    }

    const auditActions = await prisma.auditLog.findMany({
      where: {
        actorUserId: adminUserId,
        action: {
          in: [
            'SYSTEM_MAINTENANCE_UPDATED',
            'ADMIN_USER_STATUS_UPDATED',
            'ADMIN_USER_ROLE_ASSIGNED',
            'ADMIN_USER_ROLE_REMOVED',
          ],
        },
      },
      select: { action: true },
    })
    const actionNames = new Set(auditActions.map((entry) => entry.action))
    expect(actionNames).toEqual(
      new Set([
        'SYSTEM_MAINTENANCE_UPDATED',
        'ADMIN_USER_STATUS_UPDATED',
        'ADMIN_USER_ROLE_ASSIGNED',
        'ADMIN_USER_ROLE_REMOVED',
      ]),
    )

    expect((await fetch(`${baseUrl}/api/public/search`)).status).toBe(200)
  }, 60_000)
})
