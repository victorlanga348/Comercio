import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { CreateCategoryDto } from './dto/create-category.dto'
import { CreateLocationDto } from './dto/create-location.dto'
import { CreateProductRequestDto } from './dto/create-product-request.dto'
import { CreateProductDto } from './dto/create-product.dto'
import { ReviewProductRequestDto } from './dto/review-product-request.dto'

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  listCategories() {
    return this.prisma.category.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      include: { children: { where: { isActive: true }, orderBy: { name: 'asc' } } },
    })
  }

  listProducts() {
    return this.prisma.product.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      include: { category: true, unit: true },
    })
  }

  listLocations() {
    return this.prisma.administrativeLocation.findMany({
      where: { isActive: true },
      orderBy: [{ type: 'asc' }, { name: 'asc' }],
    })
  }

  async createCategory(actorUserId: string, input: CreateCategoryDto) {
    await this.assertAdministrator(actorUserId)
    const category = await this.prisma.category.create({ data: input })
    await this.audit(actorUserId, 'CATALOG_CATEGORY_CREATED', 'CATEGORY', category.id, input)
    return category
  }

  async createProduct(actorUserId: string, input: CreateProductDto) {
    await this.assertAdministrator(actorUserId)
    const product = await this.prisma.product.create({ data: input })
    await this.audit(actorUserId, 'CATALOG_PRODUCT_CREATED', 'PRODUCT', product.id, input)
    return product
  }

  async requestProduct(requestedById: string, input: CreateProductRequestDto) {
    const request = await this.prisma.productRequest.create({
      data: { requestedById, ...input },
    })
    await this.audit(requestedById, 'CATALOG_PRODUCT_REQUESTED', 'PRODUCT_REQUEST', request.id, input)
    return request
  }

  async listProductRequests(actorUserId: string) {
    await this.assertAdministrator(actorUserId)
    return this.prisma.productRequest.findMany({
      orderBy: { createdAt: 'asc' },
      include: {
        requestedBy: { select: { id: true, email: true, fullName: true } },
        reviewedBy: { select: { id: true, email: true, fullName: true } },
      },
    })
  }

  async reviewProductRequest(
    actorUserId: string,
    requestId: string,
    input: ReviewProductRequestDto,
  ) {
    await this.assertAdministrator(actorUserId)
    const existing = await this.prisma.productRequest.findUnique({ where: { id: requestId } })
    if (!existing) throw new NotFoundException('Pedido de produto não encontrado.')

    const request = await this.prisma.productRequest.update({
      where: { id: requestId },
      data: {
        status: input.status,
        reviewNotes: input.reviewNotes,
        reviewedById: actorUserId,
        reviewedAt: new Date(),
      },
    })
    await this.audit(actorUserId, 'CATALOG_PRODUCT_REQUEST_REVIEWED', 'PRODUCT_REQUEST', request.id, input)
    return request
  }

  async createLocation(actorUserId: string, input: CreateLocationDto) {
    await this.assertAdministrator(actorUserId)
    const location = await this.prisma.administrativeLocation.create({ data: input })
    await this.audit(actorUserId, 'CATALOG_LOCATION_CREATED', 'ADMINISTRATIVE_LOCATION', location.id, input)
    return location
  }

  private async assertAdministrator(actorUserId: string): Promise<void> {
    const administrator = await this.prisma.userRole.findFirst({
      where: { userId: actorUserId, role: { code: 'ADMIN' } },
    })
    if (!administrator) throw new ForbiddenException('Apenas administradores podem alterar o catálogo.')
  }

  private audit(actorUserId: string, action: string, entityType: string, entityId: string, afterData: object) {
    return this.prisma.auditLog.create({
      data: { actorUserId, action, entityType, entityId, result: 'SUCCESS', afterData },
    })
  }
}
