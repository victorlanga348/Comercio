import { BadRequestException, ForbiddenException } from '@nestjs/common'
import { SupplierService } from './supplier.service'

describe('SupplierService', () => {
  const prisma = {
    supplier: { create: jest.fn(), findUnique: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
    supplierMembership: { create: jest.fn(), findFirst: jest.fn() },
    supplierContact: { create: jest.fn(), findFirst: jest.fn(), update: jest.fn(), delete: jest.fn() },
    supplierType: { findMany: jest.fn(), create: jest.fn(), findFirst: jest.fn() },
    supplierTypeAssignment: { create: jest.fn(), findUnique: jest.fn(), delete: jest.fn() },
    auditLog: { create: jest.fn() },
    userRole: { findFirst: jest.fn() },
    supplierChangeRequest: { create: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
    $transaction: jest.fn(),
  }

  beforeEach(() => jest.clearAllMocks())

  it('creates a draft supplier and makes the requester its active owner', async () => {
    prisma.supplier.create.mockResolvedValue({ id: 'supplier-1', status: 'DRAFT' })
    prisma.supplierMembership.create.mockResolvedValue({})
    prisma.$transaction.mockImplementation(async (callback: (tx: typeof prisma) => unknown) => callback(prisma))
    const service = new SupplierService(prisma as never)

    await expect(service.create('user-1', { displayName: 'Fornecedor Um' })).resolves.toMatchObject({
      id: 'supplier-1',
      status: 'DRAFT',
    })
    expect(prisma.supplierMembership.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ userId: 'user-1', role: 'OWNER', status: 'ACTIVE' }),
    }))
  })

  it('rejects management by a member of another supplier', async () => {
    prisma.userRole.findFirst.mockResolvedValue(null)
    prisma.supplierMembership.findFirst.mockResolvedValue(null)
    const service = new SupplierService(prisma as never)

    await expect(service.update('user-2', 'supplier-1', { displayName: 'Tentativa' }))
      .rejects.toBeInstanceOf(ForbiddenException)
  })

  it('does not publish a supplier without administrative approval', async () => {
    prisma.supplier.findUnique.mockResolvedValue({ id: 'supplier-1', status: 'DRAFT' })
    prisma.supplierMembership.findFirst.mockResolvedValue({ role: 'OWNER', status: 'ACTIVE' })
    const service = new SupplierService(prisma as never)

    await expect(service.publicProfile('supplier-1')).resolves.toBeNull()
  })

  it('allows an administrator to suspend and reactivate an approved supplier', async () => {
    prisma.userRole.findFirst.mockResolvedValue({ role: { code: 'ADMIN' } })
    prisma.supplier.findUnique
      .mockResolvedValueOnce({ id: 'supplier-1', status: 'APPROVED' })
      .mockResolvedValueOnce({ id: 'supplier-1', status: 'SUSPENDED' })
    prisma.supplier.updateMany.mockResolvedValue({ count: 1 })
    prisma.$transaction.mockImplementation(async (callback: (tx: typeof prisma) => unknown) => callback(prisma))
    const service = new SupplierService(prisma as never)

    await expect(service.changeState('admin-1', 'supplier-1', 'SUSPENDED', 'Revisão necessária'))
      .resolves.toMatchObject({ status: 'SUSPENDED' })
  })

  it('reviews a pending critical change and applies only allowed supplier fields', async () => {
    prisma.userRole.findFirst.mockResolvedValue({ role: { code: 'ADMIN' } })
    prisma.supplier.findUnique.mockResolvedValue({ id: 'supplier-1', status: 'APPROVED' })
    prisma.supplier.updateMany.mockResolvedValue({ count: 1 })
    prisma.supplierChangeRequest.updateMany.mockResolvedValue({ count: 1 })
    prisma.supplierChangeRequest.findUnique
      .mockResolvedValueOnce({
        id: 'change-1', supplierId: 'supplier-1', status: 'PENDING',
        afterData: { displayName: 'Nome novo', status: 'SUSPENDED', ignored: 'campo' },
      })
      .mockResolvedValueOnce({ id: 'change-1', status: 'APPROVED' })
    prisma.$transaction.mockImplementation(async (callback: (tx: typeof prisma) => unknown) => callback(prisma))
    const service = new SupplierService(prisma as never)

    await expect(service.reviewChange('admin-1', 'change-1', { status: 'APPROVED' }))
      .resolves.toMatchObject({ status: 'APPROVED' })
    expect(prisma.supplier.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: { displayName: 'Nome novo' },
    }))
  })

  it('blocks contact and type mutations when supplier is SUSPENDED or PENDING_APPROVAL', async () => {
    prisma.userRole.findFirst.mockResolvedValue({ role: { code: 'ADMIN' } })
    prisma.$transaction.mockImplementation(async (callback: (tx: typeof prisma) => unknown) => callback(prisma))
    const service = new SupplierService(prisma as never)

    prisma.supplier.findUnique.mockResolvedValue({ id: 'supplier-1', status: 'SUSPENDED' })
    await expect(
      service.addContact('admin-1', 'supplier-1', { label: 'Telefone', value: '+258 84 000 0000' }),
    ).rejects.toBeInstanceOf(BadRequestException)

    prisma.supplier.findUnique.mockResolvedValue({ id: 'supplier-1', status: 'PENDING_APPROVAL' })
    prisma.supplierType.findFirst.mockResolvedValue({ id: 'type-1' })
    await expect(
      service.assignType('admin-1', 'supplier-1', 'type-1'),
    ).rejects.toBeInstanceOf(BadRequestException)

    prisma.supplierContact.findFirst.mockResolvedValue({ id: 'contact-1', supplierId: 'supplier-1' })
    prisma.supplier.findUnique.mockResolvedValue({ id: 'supplier-1', status: 'SUSPENDED' })
    await expect(
      service.updateContact('admin-1', 'supplier-1', 'contact-1', { isPublic: true }),
    ).rejects.toBeInstanceOf(BadRequestException)

    await expect(
      service.deleteContact('admin-1', 'supplier-1', 'contact-1'),
    ).rejects.toBeInstanceOf(BadRequestException)

    prisma.supplierTypeAssignment.findUnique.mockResolvedValue({ supplierId: 'supplier-1', supplierTypeId: 'type-1' })
    await expect(
      service.removeType('admin-1', 'supplier-1', 'type-1'),
    ).rejects.toBeInstanceOf(BadRequestException)
  })
})
