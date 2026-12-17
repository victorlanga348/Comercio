import { BadRequestException, ForbiddenException } from '@nestjs/common'
import { AdminService } from './admin.service'

describe('AdminService', () => {
  const buildPrisma = () => {
    const tx = {
      maintenanceSetting: { upsert: jest.fn(), findUnique: jest.fn() },
      user: { update: jest.fn() },
      userSession: { updateMany: jest.fn() },
      userRole: { upsert: jest.fn(), deleteMany: jest.fn() },
      role: { upsert: jest.fn() },
      auditLog: { create: jest.fn() },
    }
    return {
      tx,
      prisma: {
        maintenanceSetting: { findUnique: jest.fn() },
        userRole: { findFirst: jest.fn().mockResolvedValue(null) },
        user: { findUnique: jest.fn(), findMany: jest.fn() },
        supplier: { count: jest.fn(), findMany: jest.fn() },
        $transaction: jest.fn((cb: (client: typeof tx) => unknown) => cb(tx)),
      },
    }
  }

  it('returns disabled defaults when maintenance setting row does not exist', async () => {
    const { prisma } = buildPrisma()
    prisma.maintenanceSetting.findUnique.mockResolvedValue(null)
    const service = new AdminService(prisma as never)

    await expect(service.getPublicMaintenanceStatus()).resolves.toEqual({
      enabled: false,
      message: null,
      estimatedEndAt: null,
      updatedAt: null,
    })
  })

  it('forbids non-ADMIN users from toggling maintenance mode', async () => {
    const { prisma } = buildPrisma()
    prisma.userRole.findFirst.mockResolvedValue(null)
    const service = new AdminService(prisma as never)

    await expect(
      service.updateMaintenance('mod-1', { enabled: true, message: 'Actualização planeada' }),
    ).rejects.toThrow(ForbiddenException)
  })

  it('forbids an ADMIN from suspending their own account or removing their own ADMIN role', async () => {
    const { prisma } = buildPrisma()
    prisma.userRole.findFirst.mockResolvedValue({ userId: 'admin-1', roleId: 'r1' })
    prisma.user.findUnique.mockResolvedValue({ id: 'admin-1', status: 'ACTIVE' })
    const service = new AdminService(prisma as never)

    await expect(
      service.updateUserStatus('admin-1', 'admin-1', {
        status: 'SUSPENDED',
        reason: 'Auto-suspensão',
      }),
    ).rejects.toThrow(BadRequestException)

    await expect(service.removeRole('admin-1', 'admin-1', 'ADMIN')).rejects.toThrow(
      BadRequestException,
    )
  })

  it('rejects unsupported role codes outside ADMIN/MODERATOR', async () => {
    const { prisma } = buildPrisma()
    prisma.userRole.findFirst.mockResolvedValue({ userId: 'admin-1', roleId: 'r1' })
    const service = new AdminService(prisma as never)

    await expect(
      service.assignRole('admin-1', 'user-2', { roleCode: 'SUPERUSER' as never }),
    ).rejects.toThrow(BadRequestException)
  })
})
