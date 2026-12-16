import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { OffersService } from './offers.service'

describe('OffersService', () => {
  const prisma = {
    userRole: { findFirst: jest.fn() },
    supplier: { findUnique: jest.fn() },
    supplierMembership: { findFirst: jest.fn() },
    product: { findFirst: jest.fn() },
    unitOfMeasure: { findUnique: jest.fn() },
    salesModality: { findMany: jest.fn() },
    supplierProduct: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    supplierProductAvailabilityHistory: {
      create: jest.fn(),
      updateMany: jest.fn(),
    },
    supplierProductPrice: {
      create: jest.fn(),
      updateMany: jest.fn(),
    },
    supplierProductCapacity: {
      create: jest.fn(),
      deleteMany: jest.fn(),
    },
    supplierProductModality: {
      createMany: jest.fn(),
      deleteMany: jest.fn(),
    },
    auditLog: { create: jest.fn() },
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
  }

  beforeEach(() => {
    jest.clearAllMocks()
    prisma.$transaction.mockImplementation(async (callback: (tx: typeof prisma) => unknown) =>
      callback(prisma),
    )
  })

  it('rejects offer management for non-members of the supplier', async () => {
    prisma.userRole.findFirst.mockResolvedValue(null)
    prisma.supplierMembership.findFirst.mockResolvedValue(null)
    const service = new OffersService(prisma as never)

    await expect(
      service.createOffer('user-2', 'supplier-1', {
        productId: 'prod-1',
        declaredOrigin: 'NATIONAL',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException)
  })

  it('creates an offer for an active EDITOR/OWNER with initial availability history, optional private price, capacity, and audit', async () => {
    prisma.userRole.findFirst.mockResolvedValue(null)
    prisma.supplierMembership.findFirst.mockResolvedValue({ role: 'EDITOR', status: 'ACTIVE' })
    prisma.supplier.findUnique.mockResolvedValue({ id: 'supplier-1', status: 'APPROVED' })
    prisma.product.findFirst.mockResolvedValue({ id: 'prod-1', isActive: true })
    prisma.unitOfMeasure.findUnique.mockResolvedValue({ id: 'unit-1', symbol: 'kg' })
    prisma.salesModality.findMany.mockResolvedValue([{ id: 'mod-1' }])
    prisma.supplierProduct.create.mockResolvedValue({
      id: 'offer-1',
      supplierId: 'supplier-1',
      productId: 'prod-1',
      declaredOrigin: 'NATIONAL',
      verifiedOrigin: null,
      availabilityStatus: 'AVAILABLE',
    })
    prisma.supplierProduct.findUnique.mockResolvedValue({
      id: 'offer-1',
      supplierId: 'supplier-1',
      productId: 'prod-1',
      declaredOrigin: 'NATIONAL',
      verifiedOrigin: null,
      availabilityStatus: 'AVAILABLE',
      prices: [{ id: 'price-1', amount: '120.00', currency: 'MZN', isPublic: false }],
      capacities: [{ id: 'cap-1', quantity: '500.000', unitId: 'unit-1' }],
      modalities: [{ modalityId: 'mod-1' }],
      availabilityHistory: [{ id: 'hist-1', status: 'AVAILABLE' }],
    })
    const service = new OffersService(prisma as never)

    const created = await service.createOffer('user-1', 'supplier-1', {
      productId: 'prod-1',
      declaredOrigin: 'NATIONAL',
      availabilityStatus: 'AVAILABLE',
      price: { amount: 120, currency: 'MZN' },
      capacity: { quantity: 500, unitId: 'unit-1' },
      modalityIds: ['mod-1'],
    })

    expect(created).toMatchObject({ id: 'offer-1', declaredOrigin: 'NATIONAL' })
    expect(prisma.supplierProductAvailabilityHistory.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          supplierProductId: 'offer-1',
          status: 'AVAILABLE',
          changedByUserId: 'user-1',
        }),
      }),
    )
    expect(prisma.supplierProductPrice.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          currency: 'MZN',
          isPublic: false,
        }),
      }),
    )
    expect(prisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'OFFER_CREATED', entityType: 'SUPPLIER_PRODUCT' }),
      }),
    )
  })

  it('rejects missing/inactive product and maps duplicate offer (supplierId, productId) to 409', async () => {
    prisma.userRole.findFirst.mockResolvedValue(null)
    prisma.supplierMembership.findFirst.mockResolvedValue({ role: 'OWNER', status: 'ACTIVE' })
    prisma.supplier.findUnique.mockResolvedValue({ id: 'supplier-1', status: 'DRAFT' })
    prisma.product.findFirst.mockResolvedValueOnce(null)
    const service = new OffersService(prisma as never)

    await expect(
      service.createOffer('user-1', 'supplier-1', {
        productId: 'prod-missing',
        declaredOrigin: 'IMPORTED',
      }),
    ).rejects.toBeInstanceOf(NotFoundException)

    prisma.product.findFirst.mockResolvedValue({ id: 'prod-1', isActive: true })
    prisma.supplierProduct.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '6.12.0',
      }),
    )

    await expect(
      service.createOffer('user-1', 'supplier-1', {
        productId: 'prod-1',
        declaredOrigin: 'IMPORTED',
      }),
    ).rejects.toBeInstanceOf(ConflictException)
  })

  it('closes previous availability history entry and inserts a new one when updating availability', async () => {
    prisma.userRole.findFirst.mockResolvedValue(null)
    prisma.supplierMembership.findFirst.mockResolvedValue({ role: 'MANAGER', status: 'ACTIVE' })
    prisma.supplier.findUnique.mockResolvedValue({ id: 'supplier-1', status: 'APPROVED' })
    prisma.supplierProduct.findFirst.mockResolvedValue({
      id: 'offer-1',
      supplierId: 'supplier-1',
      availabilityStatus: 'AVAILABLE',
      archivedAt: null,
    })
    prisma.$queryRaw.mockResolvedValue([{ id: 'offer-1', archived_at: null }])
    prisma.supplierProduct.update.mockResolvedValue({
      id: 'offer-1',
      availabilityStatus: 'UNAVAILABLE',
    })
    const service = new OffersService(prisma as never)

    const updated = await service.updateAvailability('user-1', 'supplier-1', 'offer-1', {
      status: 'UNAVAILABLE',
      reason: 'Fim de época',
    })

    expect(updated).toMatchObject({ availabilityStatus: 'UNAVAILABLE' })
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1)
    expect(prisma.supplierProductAvailabilityHistory.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { supplierProductId: 'offer-1', effectiveTo: null },
      }),
    )
    expect(prisma.supplierProductAvailabilityHistory.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          supplierProductId: 'offer-1',
          status: 'UNAVAILABLE',
          reason: 'Fim de época',
        }),
      }),
    )
    expect(prisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'OFFER_AVAILABILITY_UPDATED' }),
      }),
    )
  })

  it('resets verifiedOrigin when declaredOrigin changes and restricts origin verification to ADMIN', async () => {
    prisma.userRole.findFirst.mockResolvedValue(null)
    prisma.supplierMembership.findFirst.mockResolvedValue({ role: 'OWNER', status: 'ACTIVE' })
    prisma.supplier.findUnique.mockResolvedValue({ id: 'supplier-1', status: 'APPROVED' })
    prisma.supplierProduct.findFirst.mockResolvedValue({
      id: 'offer-1',
      supplierId: 'supplier-1',
      declaredOrigin: 'NATIONAL',
      verifiedOrigin: 'NATIONAL',
      archivedAt: null,
    })
    prisma.supplierProduct.update.mockResolvedValue({
      id: 'offer-1',
      declaredOrigin: 'MIXED',
      verifiedOrigin: null,
    })
    prisma.supplierProduct.findUnique.mockResolvedValue({
      id: 'offer-1',
      declaredOrigin: 'MIXED',
      verifiedOrigin: null,
    })
    const service = new OffersService(prisma as never)

    await service.updateOffer('user-1', 'supplier-1', 'offer-1', { declaredOrigin: 'MIXED' })
    expect(prisma.supplierProduct.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          declaredOrigin: 'MIXED',
          verifiedOrigin: null,
          verifiedOriginById: null,
          verifiedOriginAt: null,
        }),
      }),
    )

    prisma.userRole.findFirst.mockResolvedValueOnce(null)
    await expect(
      service.verifyOrigin('user-1', 'offer-1', { verifiedOrigin: 'NATIONAL' }),
    ).rejects.toBeInstanceOf(ForbiddenException)

    prisma.userRole.findFirst.mockResolvedValueOnce({ role: { code: 'ADMIN' } })
    prisma.supplierProduct.findUnique.mockResolvedValueOnce({
      id: 'offer-1',
      declaredOrigin: 'MIXED',
      verifiedOrigin: null,
      archivedAt: null,
    })
    prisma.supplierProduct.update.mockResolvedValueOnce({
      id: 'offer-1',
      verifiedOrigin: 'NATIONAL',
    })
    await expect(
      service.verifyOrigin('admin-1', 'offer-1', { verifiedOrigin: 'NATIONAL' }),
    ).resolves.toMatchObject({ verifiedOrigin: 'NATIONAL' })
    expect(prisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'OFFER_ORIGIN_VERIFIED' }),
      }),
    )
  })

  it('rejects archived offer updates and enforces strict public allowlist on getPublicOffer', async () => {
    prisma.userRole.findFirst.mockResolvedValue(null)
    prisma.supplierMembership.findFirst.mockResolvedValue({ role: 'OWNER', status: 'ACTIVE' })
    prisma.supplier.findUnique.mockResolvedValue({ id: 'supplier-1', status: 'APPROVED' })
    prisma.supplierProduct.findFirst.mockResolvedValue({
      id: 'offer-1',
      supplierId: 'supplier-1',
      archivedAt: new Date(),
    })
    const service = new OffersService(prisma as never)

    await expect(
      service.updateAvailability('user-1', 'supplier-1', 'offer-1', { status: 'AVAILABLE' }),
    ).rejects.toBeInstanceOf(BadRequestException)

    prisma.supplierProduct.findFirst.mockResolvedValueOnce(null)
    await expect(service.getPublicOffer('offer-hidden')).resolves.toBeNull()

    prisma.supplierProduct.findFirst.mockResolvedValueOnce({
      id: 'offer-1',
      declaredOrigin: 'NATIONAL',
      verifiedOrigin: null,
      availabilityStatus: 'AVAILABLE',
      notes: 'Colheita fresca',
      updatedAt: new Date('2026-12-16T00:00:00Z'),
      product: {
        id: 'prod-1',
        name: 'Milho Branco',
        slug: 'milho-branco',
        category: { id: 'cat-1', name: 'Cereais', slug: 'cereais' },
        unit: { id: 'unit-1', name: 'Quilograma', symbol: 'kg' },
      },
      supplier: {
        id: 'supplier-1',
        displayName: 'Cooperativa Sul',
        status: 'APPROVED',
        contacts: [{ id: 'c-1', label: 'Telefone', value: '+258 84 111 2222' }],
        locations: [
          {
            id: 'sloc-1',
            name: 'Armazém Boane',
            address: 'EN2',
            isPrimary: true,
            location: { id: 'loc-1', name: 'Boane', code: 'MPM-BOANE', type: 'DISTRICT' },
          },
        ],
        supplyAreas: [
          {
            id: 'area-1',
            notes: 'Grande Maputo',
            location: { id: 'loc-2', name: 'Maputo', code: 'MPM', type: 'PROVINCE' },
          },
        ],
      },
      prices: [{ id: 'p-1', amount: '95.00', currency: 'MZN', validFrom: new Date('2026-12-16T00:00:00Z') }],
      capacities: [
        {
          id: 'cap-1',
          quantity: '1000.000',
          notes: 'Por semana',
          unit: { id: 'unit-1', name: 'Quilograma', symbol: 'kg' },
        },
      ],
      modalities: [{ modality: { id: 'mod-1', name: 'Grosso', slug: 'grosso' } }],
    })

    const publicOffer = await service.getPublicOffer('offer-1')
    expect(publicOffer).toMatchObject({
      id: 'offer-1',
      declaredOrigin: 'NATIONAL',
      verifiedOrigin: null,
      originStatus: 'DECLARED',
      price: { amount: '95.00', currency: 'MZN' },
      modalities: [{ id: 'mod-1', name: 'Grosso', slug: 'grosso' }],
    })
    expect(publicOffer).not.toHaveProperty('notes')
    expect(publicOffer?.capacity).not.toHaveProperty('notes')
    expect(publicOffer?.supplier.supplyAreas[0]).not.toHaveProperty('notes')
    expect(publicOffer?.supplier.verification).toMatchObject({
      status: 'REGISTERED',
      verifiedAt: null,
      disclaimer: expect.stringContaining('não constitui garantia absoluta'),
    })
    expect(prisma.supplierProduct.findFirst).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'offer-1',
          archivedAt: null,
          supplier: { status: 'APPROVED' },
          product: { isActive: true },
        }),
      }),
    )
  })
})
