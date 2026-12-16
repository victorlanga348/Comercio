import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { hasAdminRole } from '../common/authorization'
import { isPrismaKnownError } from '../common/prisma-errors'
import { PrismaService } from '../prisma/prisma.service'
import { CreateOfferDto, OfferCapacityDto, OfferPriceDto } from './dto/create-offer.dto'
import { UpdateAvailabilityDto } from './dto/update-availability.dto'
import { UpdateOfferDto } from './dto/update-offer.dto'
import { VerifyOriginDto } from './dto/verify-origin.dto'
import {
  PUBLIC_OFFER_SELECT,
  RawPublicOffer,
  serializePublicOffer,
} from './public-offer.serializer'

const MANAGE_OFFER_INCLUDE = {
  product: { include: { category: true, unit: true } },
  prices: { where: { validTo: null }, orderBy: { validFrom: 'desc' as const } },
  capacities: { include: { unit: true }, orderBy: { updatedAt: 'desc' as const } },
  modalities: { include: { modality: true } },
  availabilityHistory: { orderBy: { effectiveFrom: 'desc' as const }, take: 20 },
}

@Injectable()
export class OffersService {
  constructor(private readonly prisma: PrismaService) {}

  async createOffer(actorUserId: string, supplierId: string, input: CreateOfferDto) {
    await this.assertCanManageOffers(actorUserId, supplierId)

    const supplier = await this.prisma.supplier.findUnique({
      where: { id: supplierId },
      select: { id: true, status: true },
    })
    if (!supplier) throw new NotFoundException('Fornecedor não encontrado.')
    if (supplier.status === 'SUSPENDED') {
      throw new BadRequestException('Fornecedores suspensos não podem criar ofertas.')
    }

    const product = await this.prisma.product.findFirst({
      where: { id: input.productId, isActive: true },
      select: { id: true },
    })
    if (!product) throw new NotFoundException('Produto não encontrado ou inactivo.')

    if (input.capacity) await this.assertUnitExists(input.capacity.unitId)
    if (input.modalityIds?.length) await this.assertActiveModalities(input.modalityIds)

    const initialAvailability = input.availabilityStatus ?? 'UNKNOWN'

    return this.prisma.$transaction(async (tx) => {
      let offer
      try {
        offer = await tx.supplierProduct.create({
          data: {
            supplierId,
            productId: input.productId,
            declaredOrigin: input.declaredOrigin,
            availabilityStatus: initialAvailability,
            ...(input.notes !== undefined ? { notes: input.notes.trim() } : {}),
          },
        })
      } catch (error) {
        if (isPrismaKnownError(error, 'P2002')) {
          throw new ConflictException('Já existe uma oferta deste fornecedor para este produto.')
        }
        throw error
      }

      await tx.supplierProductAvailabilityHistory.create({
        data: {
          supplierProductId: offer.id,
          status: initialAvailability,
          changedByUserId: actorUserId,
          reason: 'Registo inicial da oferta',
        },
      })

      if (input.price) await this.replacePrice(tx, offer.id, input.price)
      if (input.capacity) await this.replaceCapacity(tx, offer.id, input.capacity)
      if (input.modalityIds?.length) await this.replaceModalities(tx, offer.id, input.modalityIds)

      await this.audit(tx, actorUserId, 'OFFER_CREATED', 'SUPPLIER_PRODUCT', offer.id, input)
      return tx.supplierProduct.findUnique({ where: { id: offer.id }, include: MANAGE_OFFER_INCLUDE })
    })
  }

  async listOffers(actorUserId: string, supplierId: string) {
    await this.assertCanManageOffers(actorUserId, supplierId)
    return this.prisma.supplierProduct.findMany({
      where: { supplierId },
      orderBy: { updatedAt: 'desc' },
      include: MANAGE_OFFER_INCLUDE,
    })
  }

  async getOffer(actorUserId: string, supplierId: string, offerId: string) {
    await this.assertCanManageOffers(actorUserId, supplierId)
    const offer = await this.prisma.supplierProduct.findFirst({
      where: { id: offerId, supplierId },
      include: MANAGE_OFFER_INCLUDE,
    })
    if (!offer) throw new NotFoundException('Oferta não encontrada.')
    return offer
  }

  async updateOffer(
    actorUserId: string,
    supplierId: string,
    offerId: string,
    input: UpdateOfferDto,
  ) {
    await this.assertCanManageOffers(actorUserId, supplierId)
    await this.assertSupplierAllowsOffersMutation(supplierId)
    const existing = await this.prisma.supplierProduct.findFirst({
      where: { id: offerId, supplierId },
    })
    if (!existing) throw new NotFoundException('Oferta não encontrada.')
    if (existing.archivedAt && input.archived !== false) {
      throw new BadRequestException('Ofertas arquivadas não podem ser alteradas sem reactivação.')
    }

    if (input.capacity) await this.assertUnitExists(input.capacity.unitId)
    if (input.modalityIds) await this.assertActiveModalities(input.modalityIds)

    const hasMutation =
      input.declaredOrigin !== undefined ||
      input.notes !== undefined ||
      input.price !== undefined ||
      input.capacity !== undefined ||
      input.modalityIds !== undefined ||
      input.archived !== undefined
    if (!hasMutation) throw new BadRequestException('Indique pelo menos uma alteração.')

    const originChanged =
      input.declaredOrigin !== undefined && input.declaredOrigin !== existing.declaredOrigin

    const data: Prisma.SupplierProductUncheckedUpdateInput = {
      ...(input.declaredOrigin !== undefined ? { declaredOrigin: input.declaredOrigin } : {}),
      ...(originChanged
        ? { verifiedOrigin: null, verifiedOriginById: null, verifiedOriginAt: null }
        : {}),
      ...(input.notes !== undefined ? { notes: input.notes.trim() } : {}),
      ...(input.archived !== undefined
        ? { archivedAt: input.archived ? new Date() : null }
        : {}),
    }

    return this.prisma.$transaction(async (tx) => {
      if (Object.keys(data).length > 0) {
        await tx.supplierProduct.update({ where: { id: offerId }, data })
      }
      if (input.price) await this.replacePrice(tx, offerId, input.price)
      if (input.capacity) await this.replaceCapacity(tx, offerId, input.capacity)
      if (input.modalityIds) await this.replaceModalities(tx, offerId, input.modalityIds)

      await this.audit(tx, actorUserId, 'OFFER_UPDATED', 'SUPPLIER_PRODUCT', offerId, input, existing)
      return tx.supplierProduct.findUnique({ where: { id: offerId }, include: MANAGE_OFFER_INCLUDE })
    })
  }

  async updateAvailability(
    actorUserId: string,
    supplierId: string,
    offerId: string,
    input: UpdateAvailabilityDto,
  ) {
    await this.assertCanManageOffers(actorUserId, supplierId)
    await this.assertSupplierAllowsOffersMutation(supplierId)
    const existing = await this.prisma.supplierProduct.findFirst({
      where: { id: offerId, supplierId },
    })
    if (!existing) throw new NotFoundException('Oferta não encontrada.')
    if (existing.archivedAt) {
      throw new BadRequestException('Ofertas arquivadas não podem actualizar disponibilidade.')
    }

    return this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string; archived_at: Date | null }>>`
        SELECT id, archived_at
        FROM supplier_products
        WHERE id = ${offerId}::uuid
        FOR UPDATE
      `
      if (locked.length === 0) throw new NotFoundException('Oferta não encontrada.')
      if (locked[0].archived_at) {
        throw new BadRequestException('Ofertas arquivadas não podem actualizar disponibilidade.')
      }

      const now = new Date()
      await tx.supplierProductAvailabilityHistory.updateMany({
        where: { supplierProductId: offerId, effectiveTo: null },
        data: { effectiveTo: now },
      })

      await tx.supplierProductAvailabilityHistory.create({
        data: {
          supplierProductId: offerId,
          status: input.status,
          effectiveFrom: now,
          changedByUserId: actorUserId,
          ...(input.reason !== undefined ? { reason: input.reason.trim() } : {}),
        },
      })

      const updated = await tx.supplierProduct.update({
        where: { id: offerId },
        data: { availabilityStatus: input.status },
        include: MANAGE_OFFER_INCLUDE,
      })

      await this.audit(
        tx,
        actorUserId,
        'OFFER_AVAILABILITY_UPDATED',
        'SUPPLIER_PRODUCT',
        offerId,
        input,
        { availabilityStatus: existing.availabilityStatus },
      )
      return updated
    })
  }

  async verifyOrigin(actorUserId: string, offerId: string, input: VerifyOriginDto) {
    if (!(await hasAdminRole(this.prisma, actorUserId))) {
      throw new ForbiddenException('Apenas administradores podem verificar a origem da oferta.')
    }

    const existing = await this.prisma.supplierProduct.findUnique({ where: { id: offerId } })
    if (!existing) throw new NotFoundException('Oferta não encontrada.')
    if (existing.archivedAt) {
      throw new BadRequestException('Não é possível verificar origem de uma oferta arquivada.')
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.supplierProduct.update({
        where: { id: offerId },
        data: {
          verifiedOrigin: input.verifiedOrigin,
          verifiedOriginById: actorUserId,
          verifiedOriginAt: new Date(),
        },
      })
      await this.audit(
        tx,
        actorUserId,
        'OFFER_ORIGIN_VERIFIED',
        'SUPPLIER_PRODUCT',
        offerId,
        { verifiedOrigin: input.verifiedOrigin },
        { verifiedOrigin: existing.verifiedOrigin },
      )
      return updated
    })
  }

  async getPublicOffer(offerId: string) {
    const offer = await this.prisma.supplierProduct.findFirst({
      where: {
        id: offerId,
        archivedAt: null,
        supplier: { status: 'APPROVED' },
        product: { isActive: true },
      },
      select: PUBLIC_OFFER_SELECT,
    })

    if (!offer || offer.supplier.status !== 'APPROVED') return null
    return serializePublicOffer(offer as unknown as RawPublicOffer)
  }

  private async assertCanManageOffers(actorUserId: string, supplierId: string) {
    if (await hasAdminRole(this.prisma, actorUserId)) return
    const membership = await this.prisma.supplierMembership.findFirst({
      where: {
        supplierId,
        userId: actorUserId,
        status: 'ACTIVE',
        role: { in: ['OWNER', 'MANAGER', 'EDITOR'] },
      },
    })
    if (!membership) throw new ForbiddenException('Sem permissão para gerir ofertas deste fornecedor.')
  }

  private async assertSupplierAllowsOffersMutation(supplierId: string) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { id: supplierId },
      select: { id: true, status: true },
    })
    if (!supplier) throw new NotFoundException('Fornecedor não encontrado.')
    if (supplier.status === 'SUSPENDED') {
      throw new BadRequestException('Fornecedores suspensos não podem alterar ofertas.')
    }
  }

  private async assertUnitExists(unitId: string) {
    const unit = await this.prisma.unitOfMeasure.findUnique({ where: { id: unitId }, select: { id: true } })
    if (!unit) throw new BadRequestException('Unidade de medida inválida.')
  }

  private async assertActiveModalities(modalityIds: string[]) {
    if (modalityIds.length === 0) return
    const found = await this.prisma.salesModality.findMany({
      where: { id: { in: modalityIds }, isActive: true },
      select: { id: true },
    })
    if (found.length !== modalityIds.length) {
      throw new BadRequestException('Uma ou mais modalidades de venda são inválidas.')
    }
  }

  private async replacePrice(
    tx: Prisma.TransactionClient,
    supplierProductId: string,
    price: OfferPriceDto,
  ) {
    const now = new Date()
    await tx.supplierProductPrice.updateMany({
      where: { supplierProductId, validTo: null },
      data: { validTo: now },
    })
    await tx.supplierProductPrice.create({
      data: {
        supplierProductId,
        amount: price.amount,
        currency: price.currency,
        isPublic: price.isPublic ?? false,
        validFrom: now,
      },
    })
  }

  private async replaceCapacity(
    tx: Prisma.TransactionClient,
    supplierProductId: string,
    capacity: OfferCapacityDto,
  ) {
    await tx.supplierProductCapacity.deleteMany({ where: { supplierProductId } })
    await tx.supplierProductCapacity.create({
      data: {
        supplierProductId,
        quantity: capacity.quantity,
        unitId: capacity.unitId,
        ...(capacity.notes !== undefined ? { notes: capacity.notes.trim() } : {}),
      },
    })
  }

  private async replaceModalities(
    tx: Prisma.TransactionClient,
    supplierProductId: string,
    modalityIds: string[],
  ) {
    await tx.supplierProductModality.deleteMany({ where: { supplierProductId } })
    if (modalityIds.length > 0) {
      await tx.supplierProductModality.createMany({
        data: modalityIds.map((modalityId) => ({ supplierProductId, modalityId })),
      })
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
