import { ForbiddenException } from '@nestjs/common'
import { CatalogService } from './catalog.service'

describe('CatalogService', () => {
  const prisma = {
    userRole: { findFirst: jest.fn() },
    category: { findMany: jest.fn(), create: jest.fn() },
    product: { findMany: jest.fn(), create: jest.fn() },
    productRequest: { create: jest.fn() },
    administrativeLocation: { findMany: jest.fn(), create: jest.fn() },
    auditLog: { create: jest.fn() },
  }

  beforeEach(() => jest.clearAllMocks())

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
})
