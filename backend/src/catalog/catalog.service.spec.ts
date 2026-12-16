import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { CatalogService } from './catalog.service'

describe('CatalogService', () => {
  const prisma = {
    userRole: { findFirst: jest.fn() },
    category: { findMany: jest.fn(), create: jest.fn() },
    product: { findMany: jest.fn(), create: jest.fn() },
    productRequest: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      findMany: jest.fn(),
    },
    administrativeLocation: { findMany: jest.fn(), create: jest.fn() },
    unitOfMeasure: { findMany: jest.fn(), create: jest.fn() },
    salesModality: { findMany: jest.fn(), create: jest.fn() },
    auditLog: { create: jest.fn() },
    $transaction: jest.fn(),
  }

  beforeEach(() => {
    jest.clearAllMocks()
    prisma.$transaction.mockImplementation(async (callback: (tx: typeof prisma) => unknown) =>
      callback(prisma),
    )
  })

  it('allows public category listing without an actor', async () => {
    prisma.category.findMany.mockResolvedValue([])
    const service = new CatalogService(prisma as never)

    await expect(service.listCategories()).resolves.toEqual([])
    expect(prisma.userRole.findFirst).not.toHaveBeenCalled()
  })

  it('rejects category creation by a non-administrator', async () => {
    prisma.userRole.findFirst.mockResolvedValue(null)
    const service = new CatalogService(prisma as never)

    await expect(
      service.createCategory('user-1', { name: 'Alimentos', slug: 'alimentos' }),
    ).rejects.toBeInstanceOf(ForbiddenException)
  })

  it('allows an administrator to review a pending product request atomically', async () => {
    prisma.userRole.findFirst.mockResolvedValue({ role: { code: 'ADMIN' } })
    prisma.productRequest.findUnique
      .mockResolvedValueOnce({ id: 'request-1', status: 'PENDING' })
      .mockResolvedValueOnce({ id: 'request-1', status: 'APPROVED' })
    prisma.productRequest.updateMany.mockResolvedValue({ count: 1 })
    const service = new CatalogService(prisma as never)

    await expect(
      service.reviewProductRequest('admin-1', 'request-1', { status: 'APPROVED' }),
    ).resolves.toMatchObject({ status: 'APPROVED' })
    expect(prisma.$transaction).toHaveBeenCalledTimes(1)
    expect(prisma.productRequest.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'request-1', status: 'PENDING' },
      }),
    )
  })

  it('rejects reviewing a product request with PENDING status or already reviewed', async () => {
    prisma.userRole.findFirst.mockResolvedValue({ role: { code: 'ADMIN' } })
    const service = new CatalogService(prisma as never)

    await expect(
      service.reviewProductRequest('admin-1', 'request-1', { status: 'PENDING' }),
    ).rejects.toBeInstanceOf(BadRequestException)

    prisma.productRequest.findUnique.mockResolvedValue({ id: 'request-1', status: 'APPROVED' })
    await expect(
      service.reviewProductRequest('admin-1', 'request-1', { status: 'REJECTED' }),
    ).rejects.toBeInstanceOf(ConflictException)
  })

  it('maps Prisma P2002 to ConflictException and P2003 to BadRequestException in catalog mutations', async () => {
    prisma.userRole.findFirst.mockResolvedValue({ role: { code: 'ADMIN' } })
    prisma.category.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '6.12.0',
      }),
    )
    prisma.product.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Foreign key constraint failed', {
        code: 'P2003',
        clientVersion: '6.12.0',
      }),
    )
    const service = new CatalogService(prisma as never)

    await expect(
      service.createCategory('admin-1', { name: 'Alimentos', slug: 'alimentos' }),
    ).rejects.toBeInstanceOf(ConflictException)

    await expect(
      service.createProduct('admin-1', {
        categoryId: '00000000-0000-0000-0000-000000000000',
        name: 'Milho',
        slug: 'milho',
      }),
    ).rejects.toBeInstanceOf(BadRequestException)
  })

  it('lists units and sales modalities publicly and restricts creation to administrators with audit and conflict handling', async () => {
    prisma.unitOfMeasure.findMany.mockResolvedValue([])
    prisma.salesModality.findMany.mockResolvedValue([])
    const service = new CatalogService(prisma as never)

    await expect(service.listUnits()).resolves.toEqual([])
    await expect(service.listSalesModalities()).resolves.toEqual([])
    expect(prisma.userRole.findFirst).not.toHaveBeenCalled()

    prisma.userRole.findFirst.mockResolvedValueOnce(null)
    await expect(
      service.createUnit('user-1', { name: 'Quilograma', symbol: 'kg' }),
    ).rejects.toBeInstanceOf(ForbiddenException)

    prisma.userRole.findFirst.mockResolvedValue({ role: { code: 'ADMIN' } })
    prisma.unitOfMeasure.create.mockResolvedValue({ id: 'unit-1', name: 'Quilograma', symbol: 'kg' })
    await expect(
      service.createUnit('admin-1', { name: 'Quilograma', symbol: 'kg' }),
    ).resolves.toMatchObject({ symbol: 'kg' })
    expect(prisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'CATALOG_UNIT_CREATED', entityType: 'UNIT_OF_MEASURE' }),
      }),
    )

    prisma.salesModality.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '6.12.0',
      }),
    )
    await expect(
      service.createSalesModality('admin-1', { name: 'Grosso', slug: 'grosso' }),
    ).rejects.toBeInstanceOf(ConflictException)
  })
})
