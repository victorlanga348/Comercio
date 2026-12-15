import { ForbiddenException } from '@nestjs/common'
import { MembershipService } from './membership.service'

describe('MembershipService', () => {
  const prisma = {
    userRole: { findFirst: jest.fn() },
    supplierMembership: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    user: { findUnique: jest.fn() },
    supplier: { findUnique: jest.fn() },
    auditLog: { create: jest.fn() },
    $transaction: jest.fn(),
  }

  beforeEach(() => jest.clearAllMocks())

  it('allows an active supplier owner to add an editor', async () => {
    prisma.userRole.findFirst.mockResolvedValue(null)
    prisma.supplierMembership.findFirst
      .mockResolvedValueOnce({ role: 'OWNER', status: 'ACTIVE' })
      .mockResolvedValueOnce(null)
    prisma.user.findUnique.mockResolvedValue({ id: 'member-1' })
    prisma.$transaction.mockImplementation(async (callback: (tx: typeof prisma) => unknown) => callback(prisma))
    prisma.supplierMembership.create.mockResolvedValue({
      id: 'membership-1',
      role: 'EDITOR',
      status: 'ACTIVE',
    })

    const service = new MembershipService(prisma as never)
    await expect(
      service.addMember('owner-1', 'supplier-1', { userId: 'member-1', role: 'EDITOR' }),
    ).resolves.toMatchObject({ id: 'membership-1', role: 'EDITOR' })
  })

  it('rejects a regular member that tries to manage memberships', async () => {
    prisma.userRole.findFirst.mockResolvedValue(null)
    prisma.supplierMembership.findFirst.mockResolvedValue({ role: 'EDITOR', status: 'ACTIVE' })
    const service = new MembershipService(prisma as never)

    await expect(
      service.addMember('member-1', 'supplier-1', { userId: 'other-1', role: 'EDITOR' }),
    ).rejects.toBeInstanceOf(ForbiddenException)
    expect(prisma.supplierMembership.create).not.toHaveBeenCalled()
  })

  it('allows an administrator to list members from any supplier', async () => {
    prisma.userRole.findFirst.mockResolvedValue({ role: { code: 'ADMIN' } })
    prisma.supplierMembership.findMany.mockResolvedValue([])
    const service = new MembershipService(prisma as never)

    await expect(service.listMembers('admin-1', 'supplier-1')).resolves.toEqual([])
    expect(prisma.supplierMembership.findMany).toHaveBeenCalled()
  })
})
