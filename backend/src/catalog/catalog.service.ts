import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { hasAdminRole } from '../common/authorization'
import { mapPrismaConstraintError } from '../common/prisma-errors'
import { PrismaService } from '../prisma/prisma.service'
import { CreateCategoryDto } from './dto/create-category.dto'
import { CreateLocationDto } from './dto/create-location.dto'
import { CreateProductRequestDto } from './dto/create-product-request.dto'
import { CreateProductDto } from './dto/create-product.dto'
import { CreateSalesModalityDto } from './dto/create-sales-modality.dto'
import { CreateUnitDto } from './dto/create-unit.dto'
import { ReviewProductRequestDto } from './dto/review-product-request.dto'
import { UpdateCategoryDto } from './dto/update-category.dto'
import { UpdateProductDto } from './dto/update-product.dto'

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

  listUnits() {
    return this.prisma.unitOfMeasure.findMany({
      orderBy: { name: 'asc' },
    })
  }

  listSalesModalities() {
    return this.prisma.salesModality.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    })
  }

  async createUnit(actorUserId: string, input: CreateUnitDto) {
    await this.assertAdministrator(actorUserId)
    return this.prisma.$transaction(async (tx) => {
      let unit
      try {
        unit = await tx.unitOfMeasure.create({
          data: { name: input.name.trim(), symbol: input.symbol.trim() },
        })
      } catch (error) {
        mapPrismaConstraintError(error, {
          unique: 'Já existe uma unidade de medida com este nome ou símbolo.',
        })
      }
      await this.audit(tx, actorUserId, 'CATALOG_UNIT_CREATED', 'UNIT_OF_MEASURE', unit.id, input)
      return unit
    })
  }

  async createSalesModality(actorUserId: string, input: CreateSalesModalityDto) {
    await this.assertAdministrator(actorUserId)
    return this.prisma.$transaction(async (tx) => {
      let modality
      try {
        modality = await tx.salesModality.create({
          data: {
            name: input.name.trim(),
            slug: input.slug.trim(),
            ...(input.description !== undefined ? { description: input.description.trim() } : {}),
          },
        })
      } catch (error) {
        mapPrismaConstraintError(error, {
          unique: 'Já existe uma modalidade de venda com este nome ou slug.',
        })
      }
      await this.audit(
        tx,
        actorUserId,
        'CATALOG_SALES_MODALITY_CREATED',
        'SALES_MODALITY',
        modality.id,
        input,
      )
      return modality
    })
  }

  async createCategory(actorUserId: string, input: CreateCategoryDto) {
    await this.assertAdministrator(actorUserId)
    return this.prisma.$transaction(async (tx) => {
      let category
      try {
        category = await tx.category.create({ data: input })
      } catch (error) {
        mapPrismaConstraintError(error, {
          unique: 'Já existe uma categoria com este slug.',
          foreignKey: 'Categoria pai inválida.',
        })
      }
      await this.audit(tx, actorUserId, 'CATALOG_CATEGORY_CREATED', 'CATEGORY', category.id, input)
      return category
    })
  }

  async createProduct(actorUserId: string, input: CreateProductDto) {
    await this.assertAdministrator(actorUserId)
    return this.prisma.$transaction(async (tx) => {
      let product
      try {
        product = await tx.product.create({ data: input })
      } catch (error) {
        mapPrismaConstraintError(error, {
          unique: 'Já existe um produto com este slug.',
          foreignKey: 'Categoria ou unidade de medida inválida.',
        })
      }
      await this.audit(tx, actorUserId, 'CATALOG_PRODUCT_CREATED', 'PRODUCT', product.id, input)
      return product
    })
  }

  async updateCategory(actorUserId: string, categoryId: string, input: UpdateCategoryDto) {
    await this.assertAdministrator(actorUserId)
    const existing = await this.prisma.category.findUnique({ where: { id: categoryId } })
    if (!existing) throw new NotFoundException('Categoria não encontrada.')

    const data: Prisma.CategoryUpdateInput = {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.slug !== undefined ? { slug: input.slug.trim() } : {}),
      ...(input.description !== undefined ? { description: input.description.trim() } : {}),
      ...(input.parentId !== undefined
        ? input.parentId === null
          ? { parent: { disconnect: true } }
          : { parent: { connect: { id: input.parentId } } }
        : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    }
    if (Object.keys(data).length === 0) {
      throw new BadRequestException('Indique pelo menos uma alteração.')
    }
    if (input.parentId === categoryId) {
      throw new BadRequestException('Uma categoria não pode ser pai de si mesma.')
    }

    return this.prisma.$transaction(async (tx) => {
      let updated
      try {
        updated = await tx.category.update({ where: { id: categoryId }, data })
      } catch (error) {
        mapPrismaConstraintError(error, {
          unique: 'Já existe uma categoria com este slug.',
          foreignKey: 'Categoria pai inválida.',
        })
      }
      await this.audit(
        tx,
        actorUserId,
        'CATALOG_CATEGORY_UPDATED',
        'CATEGORY',
        categoryId,
        input,
        existing,
      )
      return updated
    })
  }

  async updateProduct(actorUserId: string, productId: string, input: UpdateProductDto) {
    await this.assertAdministrator(actorUserId)
    const existing = await this.prisma.product.findUnique({ where: { id: productId } })
    if (!existing) throw new NotFoundException('Produto não encontrado.')

    const data: Prisma.ProductUpdateInput = {
      ...(input.categoryId !== undefined ? { category: { connect: { id: input.categoryId } } } : {}),
      ...(input.unitId !== undefined
        ? input.unitId === null
          ? { unit: { disconnect: true } }
          : { unit: { connect: { id: input.unitId } } }
        : {}),
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.slug !== undefined ? { slug: input.slug.trim() } : {}),
      ...(input.description !== undefined ? { description: input.description.trim() } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    }
    if (Object.keys(data).length === 0) {
      throw new BadRequestException('Indique pelo menos uma alteração.')
    }

    return this.prisma.$transaction(async (tx) => {
      let updated
      try {
        updated = await tx.product.update({
          where: { id: productId },
          data,
          include: { category: true, unit: true },
        })
      } catch (error) {
        mapPrismaConstraintError(error, {
          unique: 'Já existe um produto com este slug.',
          foreignKey: 'Categoria ou unidade de medida inválida.',
        })
      }
      await this.audit(tx, actorUserId, 'CATALOG_PRODUCT_UPDATED', 'PRODUCT', productId, input, existing)
      return updated
    })
  }

  async requestProduct(requestedById: string, input: CreateProductRequestDto) {
    return this.prisma.$transaction(async (tx) => {
      const request = await tx.productRequest.create({
        data: { requestedById, ...input },
      })
      await this.audit(
        tx,
        requestedById,
        'CATALOG_PRODUCT_REQUESTED',
        'PRODUCT_REQUEST',
        request.id,
        input,
      )
      return request
    })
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
    if (!['APPROVED', 'REJECTED'].includes(input.status)) {
      throw new BadRequestException('Estado de revisão inválido.')
    }

    const existing = await this.prisma.productRequest.findUnique({ where: { id: requestId } })
    if (!existing) throw new NotFoundException('Pedido de produto não encontrado.')
    if (existing.status !== 'PENDING') {
      throw new ConflictException('O pedido de produto já foi revisto.')
    }

    return this.prisma.$transaction(async (tx) => {
      const claimed = await tx.productRequest.updateMany({
        where: { id: requestId, status: 'PENDING' },
        data: {
          status: input.status,
          reviewNotes: input.reviewNotes,
          reviewedById: actorUserId,
          reviewedAt: new Date(),
        },
      })
      if (claimed.count !== 1) {
        throw new ConflictException('O pedido de produto já foi revisto.')
      }
      const request = await tx.productRequest.findUnique({ where: { id: requestId } })
      await this.audit(
        tx,
        actorUserId,
        'CATALOG_PRODUCT_REQUEST_REVIEWED',
        'PRODUCT_REQUEST',
        requestId,
        input,
        { status: existing.status, reviewNotes: existing.reviewNotes },
      )
      return request
    })
  }

  async createLocation(actorUserId: string, input: CreateLocationDto) {
    await this.assertAdministrator(actorUserId)
    return this.prisma.$transaction(async (tx) => {
      let location
      try {
        location = await tx.administrativeLocation.create({ data: input })
      } catch (error) {
        mapPrismaConstraintError(error, {
          unique: 'Já existe uma localidade com este código.',
          foreignKey: 'Localidade pai inválida.',
        })
      }
      await this.audit(
        tx,
        actorUserId,
        'CATALOG_LOCATION_CREATED',
        'ADMINISTRATIVE_LOCATION',
        location.id,
        input,
      )
      return location
    })
  }

  private async assertAdministrator(actorUserId: string): Promise<void> {
    if (!(await hasAdminRole(this.prisma, actorUserId))) {
      throw new ForbiddenException('Apenas administradores podem alterar o catálogo.')
    }
  }

  private audit(
    client: PrismaService | Prisma.TransactionClient,
    actorUserId: string,
    action: string,
    entityType: string,
    entityId: string,
    afterData: object,
    beforeData?: object,
  ) {
    return client.auditLog.create({
      data: { actorUserId, action, entityType, entityId, result: 'SUCCESS', beforeData, afterData },
    })
  }
}
