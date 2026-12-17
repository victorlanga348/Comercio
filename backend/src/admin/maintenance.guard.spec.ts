import { ServiceUnavailableException } from '@nestjs/common'
import { MaintenanceGuard } from './maintenance.guard'

describe('MaintenanceGuard', () => {
  const buildPrisma = (enabled: boolean, roles: string[] = []) => ({
    maintenanceSetting: {
      findUnique: jest.fn().mockResolvedValue(
        enabled
          ? {
              id: 'default',
              enabled: true,
              message: 'Em manutenção',
              estimatedEndAt: null,
            }
          : null,
      ),
    },
    userSession: {
      findFirst: jest.fn().mockResolvedValue(
        roles.length > 0
          ? {
              user: {
                status: 'ACTIVE',
                roles: roles.map((code) => ({ role: { code } })),
              },
            }
          : null,
      ),
    },
  })

  const contextFor = (path: string, cookie?: string) =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({
          path,
          headers: cookie ? { cookie } : {},
        }),
      }),
    }) as never

  it('allows strict bypass paths even during active maintenance', async () => {
    const prisma = buildPrisma(true)
    const guard = new MaintenanceGuard(prisma as never)

    for (const allowedPath of [
      '/api/health',
      '/api/system/maintenance',
      '/api/auth/login',
      '/api/auth/me',
      '/api/auth/logout',
      '/api/admin/maintenance',
    ]) {
      await expect(guard.canActivate(contextFor(allowedPath))).resolves.toBe(true)
    }
    expect(prisma.maintenanceSetting.findUnique).not.toHaveBeenCalled()
  })

  it('blocks /api/auth/register and operational routes with 503 for anonymous or MODERATOR users, while allowing ACTIVE ADMIN', async () => {
    const modPrisma = buildPrisma(true, ['MODERATOR'])
    const modGuard = new MaintenanceGuard(modPrisma as never)

    await expect(
      modGuard.canActivate(contextFor('/api/auth/register')),
    ).rejects.toBeInstanceOf(ServiceUnavailableException)
    await expect(
      modGuard.canActivate(contextFor('/api/public/search', 'directorio_session=tok')),
    ).rejects.toBeInstanceOf(ServiceUnavailableException)

    const adminPrisma = buildPrisma(true, ['ADMIN'])
    const adminGuard = new MaintenanceGuard(adminPrisma as never)
    await expect(
      adminGuard.canActivate(contextFor('/api/public/search', 'directorio_session=tok')),
    ).resolves.toBe(true)
  })
})
