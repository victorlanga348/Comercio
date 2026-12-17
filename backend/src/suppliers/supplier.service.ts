import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common'
import { Prisma, SupplierStatus } from '@prisma/client'
import { hasAdminRole } from '../common/authorization'
import { isPrismaKnownError, mapPrismaConstraintError } from '../common/prisma-errors'
import { PrismaService } from '../prisma/prisma.service'
import { serializePublicVerification } from '../verification/public-verification.serializer'
import { VerificationService } from '../verification/verification.service'
import { CreateContactDto } from './dto/create-contact.dto'
import { CreateSupplierLocationDto } from './dto/create-location.dto'
import { CreateSupplierDto } from './dto/create-supplier.dto'
import { CreateSupplyAreaDto } from './dto/create-supply-area.dto'
import { UpdateSupplierDto } from './dto/update-supplier.dto'
import { UpdateContactDto } from './dto/update-contact.dto'
import { UpdateSupplierLocationDto } from './dto/update-location.dto'
import { SupplierTypeDto } from './dto/supplier-type.dto'
import { ReviewChangeDto } from './dto/review-change.dto'

const CONTACT_AND_TYPE_MUTABLE_STATUSES: SupplierStatus[] = ['DRAFT', 'REJECTED', 'APPROVED']

type SupplierInput = CreateSupplierDto | UpdateSupplierDto

@Injectable()
export class SupplierService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly verificationService?: VerificationService,
  ) {}

  async create(actorUserId: string, input: CreateSupplierDto) {
    return this.prisma.$transaction(async (tx) => {
      const supplier = await tx.supplier.create({ data: input })
      await tx.supplierMembership.create({
        data: { supplierId: supplier.id, userId: actorUserId, role: 'OWNER', status: 'ACTIVE' },
      })
      await this.audit(tx, actorUserId, 'SUPPLIER_CREATED', 'SUPPLIER', supplier.id, input)
      return supplier
    })
  }

  async listMine(actorUserId: string) {
    const memberships = await this.prisma.supplierMembership.findMany({
      where: {
        userId: actorUserId,
        status: 'ACTIVE',
      },
      orderBy: { createdAt: 'desc' },
      include: {
        supplier: {
          include: {
            verificationCases: {
              where: { isActive: true },
              take: 1,
              select: { status: true, resolvedAt: true },
            },
          },
        },
      },
    })

    return memberships.map((membership) => ({
      id: membership.supplier.id,
      displayName: membership.supplier.displayName,
      legalName: membership.supplier.legalName,
      status: membership.supplier.status,
      membershipRole: membership.role,
      membershipStatus: membership.status,
      verificationStatus: membership.supplier.verificationCases[0]?.status ?? 'REGISTERED',
      createdAt: membership.supplier.createdAt,
      updatedAt: membership.supplier.updatedAt,
    }))
  }

  async publicProfile(supplierId: string) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { id: supplierId, status: 'APPROVED' },
      select: {
        id: true,
        displayName: true,
        legalName: true,
        status: true,
        contacts: { where: { isPublic: true }, select: { id: true, label: true, value: true } },
        locations: {
          where: { isPublic: true },
          select: {
            id: true, name: true, address: true, isPrimary: true,
            location: { select: { id: true, name: true, code: true, type: true } },
          },
        },
        supplyAreas: {
          select: {
            id: true,
            location: { select: { id: true, name: true, code: true, type: true } },
          },
        },
        types: { select: { supplierType: { select: { id: true, name: true, isActive: true } } } },
        verificationCases: {
          where: { isActive: true },
          take: 1,
          select: { status: true, resolvedAt: true },
        },
      },
    })
    if (supplier?.status !== 'APPROVED') return null
    const { verificationCases, ...publicData } = supplier
    return {
      ...publicData,
      verification: serializePublicVerification(verificationCases?.[0]),
    }
  }

  listTypes() {
    return this.prisma.supplierType.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } })
  }

  async createType(actorUserId: string, input: SupplierTypeDto) {
    await this.assertAdministrator(actorUserId)
    return this.prisma.$transaction(async (tx) => {
      let type
      try {
        type = await tx.supplierType.create({ data: input })
      } catch (error) {
        if (isPrismaKnownError(error, 'P2002')) {
          throw new ConflictException('Já existe um tipo com este nome.')
        }
        throw error
      }
      await this.audit(tx, actorUserId, 'SUPPLIER_TYPE_CREATED', 'SUPPLIER_TYPE', type.id, input)
      return type
    })
  }

  async manage(actorUserId: string, supplierId: string) {
    await this.assertCanManage(actorUserId, supplierId)
    const supplier = await this.prisma.supplier.findUnique({
      where: { id: supplierId },
      include: {
        contacts: true,
        locations: { include: { location: true } },
        supplyAreas: { include: { location: true } },
        types: true,
      },
    })
    if (!supplier) throw new NotFoundException('Fornecedor não encontrado.')
    return supplier
  }

  async update(actorUserId: string, supplierId: string, input: UpdateSupplierDto) {
    await this.assertCanManage(actorUserId, supplierId)
    const supplier = await this.prisma.supplier.findUnique({ where: { id: supplierId } })
    if (!supplier) throw new NotFoundException('Fornecedor não encontrado.')

    const data = this.supplierData(input)
    if (Object.keys(data).length === 0) throw new BadRequestException('Indique pelo menos uma alteração.')
    if (supplier.status === 'APPROVED') {
      return this.prisma.$transaction(async (tx) => {
        const claimed = await tx.supplier.updateMany({ where: { id: supplierId, status: 'APPROVED' }, data: { updatedAt: new Date() } })
        if (claimed.count !== 1) throw new BadRequestException('O fornecedor mudou de estado durante a alteração.')
        const current = await tx.supplier.findUnique({ where: { id: supplierId } })
        if (!current) throw new NotFoundException('Fornecedor não encontrado.')
        const request = await tx.supplierChangeRequest.create({
          data: { supplierId, requestedById: actorUserId, status: 'PENDING', beforeData: this.json(current), afterData: this.json({ ...current, ...data }) },
        })
        await this.audit(tx, actorUserId, 'SUPPLIER_CHANGE_REQUESTED', 'SUPPLIER_CHANGE_REQUEST', request.id, data)
        return request
      })
    }

    if (!['DRAFT', 'REJECTED'].includes(supplier.status)) {
      throw new BadRequestException('O perfil não pode ser alterado directamente neste estado.')
    }

    return this.prisma.$transaction(async (tx) => {
      const result = await tx.supplier.updateMany({ where: { id: supplierId, status: { in: ['DRAFT', 'REJECTED'] } }, data })
      if (result.count !== 1) throw new BadRequestException('O fornecedor mudou de estado durante a alteração.')
      const updated = await tx.supplier.findUnique({ where: { id: supplierId } })
      await this.audit(tx, actorUserId, 'SUPPLIER_UPDATED', 'SUPPLIER', supplierId, data, supplier)
      return updated
    })
  }

  async addContact(actorUserId: string, supplierId: string, input: CreateContactDto) {
    await this.assertCanManage(actorUserId, supplierId)
    await this.assertSupplierAllowsContactOrTypeMutation(supplierId)
    return this.prisma.$transaction(async (tx) => {
      await this.claimMutableContactOrTypeSupplier(tx, supplierId)
      const contact = await tx.supplierContact.create({
        data: { supplierId, label: input.label, value: input.value, isPublic: input.isPublic ?? false },
      })
      await this.audit(tx, actorUserId, 'SUPPLIER_CONTACT_ADDED', 'SUPPLIER_CONTACT', contact.id, input)
      return contact
    })
  }

  async updateContact(actorUserId: string, supplierId: string, contactId: string, input: UpdateContactDto) {
    await this.assertCanManage(actorUserId, supplierId)
    await this.assertSupplierAllowsContactOrTypeMutation(supplierId)
    const contact = await this.prisma.supplierContact.findFirst({ where: { id: contactId, supplierId } })
    if (!contact) throw new NotFoundException('Contacto não encontrado.')
    const data = {
      ...(input.label !== undefined ? { label: input.label } : {}),
      ...(input.value !== undefined ? { value: input.value } : {}),
      ...(input.isPublic !== undefined ? { isPublic: input.isPublic } : {}),
    }
    if (Object.keys(data).length === 0) throw new BadRequestException('Indique pelo menos uma alteração.')
    return this.prisma.$transaction(async (tx) => {
      await this.claimMutableContactOrTypeSupplier(tx, supplierId)
      const updated = await tx.supplierContact.update({ where: { id: contactId }, data })
      await this.audit(tx, actorUserId, 'SUPPLIER_CONTACT_UPDATED', 'SUPPLIER_CONTACT', contactId, data, contact)
      return updated
    })
  }

  async deleteContact(actorUserId: string, supplierId: string, contactId: string) {
    await this.assertCanManage(actorUserId, supplierId)
    await this.assertSupplierAllowsContactOrTypeMutation(supplierId)
    const contact = await this.prisma.supplierContact.findFirst({ where: { id: contactId, supplierId } })
    if (!contact) throw new NotFoundException('Contacto não encontrado.')
    return this.prisma.$transaction(async (tx) => {
      await this.claimMutableContactOrTypeSupplier(tx, supplierId)
      await tx.supplierContact.delete({ where: { id: contactId } })
      await this.audit(tx, actorUserId, 'SUPPLIER_CONTACT_DELETED', 'SUPPLIER_CONTACT', contactId, {}, contact)
      return { deleted: true }
    })
  }

  async addLocation(actorUserId: string, supplierId: string, input: CreateSupplierLocationDto) {
    await this.assertCanManage(actorUserId, supplierId)
    await this.assertSupplierAllowsContactOrTypeMutation(supplierId)
    await this.assertActiveLocation(input.locationId)
    return this.prisma.$transaction(async (tx) => {
      await this.claimMutableContactOrTypeSupplier(tx, supplierId)
      let created
      try {
        created = await tx.supplierLocation.create({
          data: {
            supplierId,
            locationId: input.locationId,
            name: input.name.trim(),
            ...(input.address !== undefined ? { address: input.address.trim() } : {}),
            isPrimary: input.isPrimary ?? false,
            isPublic: input.isPublic ?? false,
          },
          include: { location: true },
        })
      } catch (error) {
        mapPrismaConstraintError(error, {
          unique: 'Já existe uma instalação com este nome neste fornecedor.',
          foreignKey: 'Localidade administrativa inválida.',
        })
      }
      await this.audit(tx, actorUserId, 'SUPPLIER_LOCATION_ADDED', 'SUPPLIER_LOCATION', created.id, input)
      return created
    })
  }

  async updateLocation(
    actorUserId: string,
    supplierId: string,
    supplierLocationId: string,
    input: UpdateSupplierLocationDto,
  ) {
    await this.assertCanManage(actorUserId, supplierId)
    await this.assertSupplierAllowsContactOrTypeMutation(supplierId)
    const existing = await this.prisma.supplierLocation.findFirst({
      where: { id: supplierLocationId, supplierId },
    })
    if (!existing) throw new NotFoundException('Instalação não encontrada.')
    if (input.locationId !== undefined) {
      await this.assertActiveLocation(input.locationId)
    }
    const data = {
      ...(input.locationId !== undefined ? { locationId: input.locationId } : {}),
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.address !== undefined ? { address: input.address.trim() } : {}),
      ...(input.isPrimary !== undefined ? { isPrimary: input.isPrimary } : {}),
      ...(input.isPublic !== undefined ? { isPublic: input.isPublic } : {}),
    }
    if (Object.keys(data).length === 0) throw new BadRequestException('Indique pelo menos uma alteração.')
    return this.prisma.$transaction(async (tx) => {
      await this.claimMutableContactOrTypeSupplier(tx, supplierId)
      let updated
      try {
        updated = await tx.supplierLocation.update({
          where: { id: supplierLocationId },
          data,
          include: { location: true },
        })
      } catch (error) {
        mapPrismaConstraintError(error, {
          unique: 'Já existe uma instalação com este nome neste fornecedor.',
          foreignKey: 'Localidade administrativa inválida.',
        })
      }
      await this.audit(
        tx,
        actorUserId,
        'SUPPLIER_LOCATION_UPDATED',
        'SUPPLIER_LOCATION',
        supplierLocationId,
        data,
        existing,
      )
      return updated
    })
  }

  async deleteLocation(actorUserId: string, supplierId: string, supplierLocationId: string) {
    await this.assertCanManage(actorUserId, supplierId)
    await this.assertSupplierAllowsContactOrTypeMutation(supplierId)
    const existing = await this.prisma.supplierLocation.findFirst({
      where: { id: supplierLocationId, supplierId },
    })
    if (!existing) throw new NotFoundException('Instalação não encontrada.')
    return this.prisma.$transaction(async (tx) => {
      await this.claimMutableContactOrTypeSupplier(tx, supplierId)
      await tx.supplierLocation.delete({ where: { id: supplierLocationId } })
      await this.audit(
        tx,
        actorUserId,
        'SUPPLIER_LOCATION_DELETED',
        'SUPPLIER_LOCATION',
        supplierLocationId,
        {},
        existing,
      )
      return { deleted: true }
    })
  }

  async addSupplyArea(actorUserId: string, supplierId: string, input: CreateSupplyAreaDto) {
    await this.assertCanManage(actorUserId, supplierId)
    await this.assertSupplierAllowsContactOrTypeMutation(supplierId)
    await this.assertActiveLocation(input.locationId)
    return this.prisma.$transaction(async (tx) => {
      await this.claimMutableContactOrTypeSupplier(tx, supplierId)
      let area
      try {
        area = await tx.supplierSupplyArea.create({
          data: {
            supplierId,
            locationId: input.locationId,
            ...(input.notes !== undefined ? { notes: input.notes.trim() } : {}),
          },
          include: { location: true },
        })
      } catch (error) {
        mapPrismaConstraintError(error, {
          unique: 'Esta área de fornecimento já está associada ao fornecedor.',
          foreignKey: 'Localidade administrativa inválida.',
        })
      }
      await this.audit(tx, actorUserId, 'SUPPLIER_SUPPLY_AREA_ADDED', 'SUPPLIER_SUPPLY_AREA', area.id, input)
      return area
    })
  }

  async deleteSupplyArea(actorUserId: string, supplierId: string, supplyAreaId: string) {
    await this.assertCanManage(actorUserId, supplierId)
    await this.assertSupplierAllowsContactOrTypeMutation(supplierId)
    const existing = await this.prisma.supplierSupplyArea.findFirst({
      where: { id: supplyAreaId, supplierId },
    })
    if (!existing) throw new NotFoundException('Área de fornecimento não encontrada.')
    return this.prisma.$transaction(async (tx) => {
      await this.claimMutableContactOrTypeSupplier(tx, supplierId)
      await tx.supplierSupplyArea.delete({ where: { id: supplyAreaId } })
      await this.audit(
        tx,
        actorUserId,
        'SUPPLIER_SUPPLY_AREA_DELETED',
        'SUPPLIER_SUPPLY_AREA',
        supplyAreaId,
        {},
        existing,
      )
      return { deleted: true }
    })
  }

  async assignType(actorUserId: string, supplierId: string, supplierTypeId: string) {
    await this.assertCanManage(actorUserId, supplierId)
    const [supplier, type] = await Promise.all([
      this.prisma.supplier.findUnique({ where: { id: supplierId }, select: { id: true, status: true } }),
      this.prisma.supplierType.findFirst({ where: { id: supplierTypeId, isActive: true }, select: { id: true } }),
    ])
    if (!supplier) throw new NotFoundException('Fornecedor não encontrado.')
    if (!CONTACT_AND_TYPE_MUTABLE_STATUSES.includes(supplier.status)) {
      throw new BadRequestException('Contactos e tipos não podem ser alterados neste estado do fornecedor.')
    }
    if (!type) throw new NotFoundException('Tipo de fornecedor não encontrado.')
    return this.prisma.$transaction(async (tx) => {
      await this.claimMutableContactOrTypeSupplier(tx, supplierId)
      let assignment
      try {
        assignment = await tx.supplierTypeAssignment.create({ data: { supplierId, supplierTypeId } })
      } catch (error) {
        if (isPrismaKnownError(error, 'P2002')) {
          throw new ConflictException('O tipo já está associado a este fornecedor.')
        }
        throw error
      }
      await this.audit(tx, actorUserId, 'SUPPLIER_TYPE_ASSIGNED', 'SUPPLIER_TYPE_ASSIGNMENT', `${supplierId}:${supplierTypeId}`, { supplierId, supplierTypeId })
      return assignment
    })
  }

  async removeType(actorUserId: string, supplierId: string, supplierTypeId: string) {
    await this.assertCanManage(actorUserId, supplierId)
    await this.assertSupplierAllowsContactOrTypeMutation(supplierId)
    const assignment = await this.prisma.supplierTypeAssignment.findUnique({ where: { supplierId_supplierTypeId: { supplierId, supplierTypeId } } })
    if (!assignment) throw new NotFoundException('Tipo não associado ao fornecedor.')
    return this.prisma.$transaction(async (tx) => {
      await this.claimMutableContactOrTypeSupplier(tx, supplierId)
      await tx.supplierTypeAssignment.delete({ where: { supplierId_supplierTypeId: { supplierId, supplierTypeId } } })
      await this.audit(tx, actorUserId, 'SUPPLIER_TYPE_REMOVED', 'SUPPLIER_TYPE_ASSIGNMENT', `${supplierId}:${supplierTypeId}`, {}, assignment)
      return { deleted: true }
    })
  }

  async submit(actorUserId: string, supplierId: string) {
    await this.assertCanManage(actorUserId, supplierId)
    const supplier = await this.prisma.supplier.findUnique({ where: { id: supplierId } })
    if (!supplier) throw new NotFoundException('Fornecedor não encontrado.')
    if (!['DRAFT', 'REJECTED'].includes(supplier.status)) {
      throw new BadRequestException('O fornecedor não pode ser submetido neste estado.')
    }
    return this.prisma.$transaction(async (tx) => {
      const result = await tx.supplier.updateMany({ where: { id: supplierId, status: { in: ['DRAFT', 'REJECTED'] } }, data: { status: 'PENDING_APPROVAL' } })
      if (result.count !== 1) throw new BadRequestException('O fornecedor mudou de estado durante a submissão.')
      const updated = await tx.supplier.findUnique({ where: { id: supplierId } })
      await this.audit(tx, actorUserId, 'SUPPLIER_SUBMITTED', 'SUPPLIER', supplierId, { status: 'PENDING_APPROVAL' }, supplier)
      return updated
    })
  }

  async approve(actorUserId: string, supplierId: string, status: Extract<SupplierStatus, 'APPROVED' | 'REJECTED'>) {
    await this.assertAdministrator(actorUserId)
    const supplier = await this.prisma.supplier.findUnique({ where: { id: supplierId } })
    if (!supplier) throw new NotFoundException('Fornecedor não encontrado.')
    if (supplier.status !== 'PENDING_APPROVAL') throw new BadRequestException('Transição de estado inválida.')
    return this.prisma.$transaction(async (tx) => {
      const result = await tx.supplier.updateMany({ where: { id: supplierId, status: 'PENDING_APPROVAL' }, data: { status } })
      if (result.count !== 1) throw new BadRequestException('O fornecedor mudou de estado durante a decisão.')
      const updated = await tx.supplier.findUnique({ where: { id: supplierId } })
      await this.audit(tx, actorUserId, `SUPPLIER_${status}`, 'SUPPLIER', supplierId, { status }, supplier)
      return updated
    })
  }

  async changeState(actorUserId: string, supplierId: string, target: Extract<SupplierStatus, 'SUSPENDED' | 'APPROVED'>, reason: string) {
    await this.assertAdministrator(actorUserId)
    const supplier = await this.prisma.supplier.findUnique({ where: { id: supplierId } })
    if (!supplier) throw new NotFoundException('Fornecedor não encontrado.')
    const valid = (target === 'SUSPENDED' && supplier.status === 'APPROVED') || (target === 'APPROVED' && supplier.status === 'SUSPENDED')
    if (!valid) throw new BadRequestException('Transição de estado inválida.')
    return this.prisma.$transaction(async (tx) => {
      const expectedStatus = target === 'SUSPENDED' ? 'APPROVED' : 'SUSPENDED'
      const result = await tx.supplier.updateMany({ where: { id: supplierId, status: expectedStatus }, data: { status: target } })
      if (result.count !== 1) throw new BadRequestException('O fornecedor mudou de estado durante a operação.')
      const updated = await tx.supplier.findUnique({ where: { id: supplierId } })
      await this.audit(tx, actorUserId, `SUPPLIER_${target}`, 'SUPPLIER', supplierId, { status: target, reason }, supplier)
      return updated
    })
  }

  async listChangeRequests(actorUserId: string, supplierId?: string) {
    await this.assertAdministrator(actorUserId)
    return this.prisma.supplierChangeRequest.findMany({
      where: supplierId ? { supplierId } : undefined,
      orderBy: { createdAt: 'asc' },
    })
  }

  async reviewChange(actorUserId: string, requestId: string, input: ReviewChangeDto) {
    await this.assertAdministrator(actorUserId)
    if (!['APPROVED', 'REJECTED'].includes(input.status)) {
      throw new BadRequestException('Estado de revisão inválido.')
    }
    const request = await this.prisma.supplierChangeRequest.findUnique({ where: { id: requestId } })
    if (!request) throw new NotFoundException('Pedido de alteração não encontrado.')
    if (request.status !== 'PENDING') throw new BadRequestException('O pedido já foi revisto.')
    const data = input.status === 'APPROVED' ? this.approvedSupplierData(request.afterData) : undefined
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.supplier.findUnique({
        where: { id: request.supplierId },
        select: { status: true, displayName: true, legalName: true },
      })
      if (current?.status !== 'APPROVED') throw new BadRequestException('O fornecedor não está aprovado.')
      if (data) {
        const supplierUpdate = await tx.supplier.updateMany({ where: { id: request.supplierId, status: 'APPROVED' }, data })
        if (supplierUpdate.count !== 1) throw new BadRequestException('O fornecedor mudou de estado durante a revisão.')
      }
      const reviewedResult = await tx.supplierChangeRequest.updateMany({
        where: { id: requestId, status: 'PENDING' },
        data: { status: input.status, reviewNotes: input.reviewNotes, reviewedById: actorUserId, reviewedAt: new Date() },
      })
      if (reviewedResult.count !== 1) throw new BadRequestException('O pedido já foi revisto.')
      if (
        data &&
        ((data.displayName !== undefined && data.displayName !== current.displayName) ||
          (data.legalName !== undefined && data.legalName !== current.legalName))
      ) {
        await this.verificationService?.reopenForCriticalChangeInTx(
          tx,
          actorUserId,
          request.supplierId,
          'Alteração crítica de identidade aprovada',
        )
      }
      const reviewed = await tx.supplierChangeRequest.findUnique({ where: { id: requestId } })
      await this.audit(tx, actorUserId, `SUPPLIER_CHANGE_${input.status}`, 'SUPPLIER_CHANGE_REQUEST', requestId, { status: input.status, reviewNotes: input.reviewNotes, data }, { beforeData: request.beforeData, requestedById: request.requestedById })
      return reviewed
    })
  }

  private async assertCanManage(actorUserId: string, supplierId: string) {
    if (await this.isAdministrator(actorUserId)) return
    const membership = await this.prisma.supplierMembership.findFirst({
      where: { supplierId, userId: actorUserId, status: 'ACTIVE', role: { in: ['OWNER', 'MANAGER'] } },
    })
    if (!membership) throw new ForbiddenException('Sem permissão para gerir este fornecedor.')
  }

  private async assertAdministrator(actorUserId: string) {
    if (!(await this.isAdministrator(actorUserId))) {
      throw new ForbiddenException('Apenas administradores podem decidir sobre fornecedores.')
    }
  }

  private async assertSupplierAllowsContactOrTypeMutation(supplierId: string) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { id: supplierId },
      select: { id: true, status: true },
    })
    if (!supplier) throw new NotFoundException('Fornecedor não encontrado.')
    if (!CONTACT_AND_TYPE_MUTABLE_STATUSES.includes(supplier.status)) {
      throw new BadRequestException('Contactos e tipos não podem ser alterados neste estado do fornecedor.')
    }
  }

  private async claimMutableContactOrTypeSupplier(tx: Prisma.TransactionClient, supplierId: string) {
    const claimed = await tx.supplier.updateMany({
      where: { id: supplierId, status: { in: CONTACT_AND_TYPE_MUTABLE_STATUSES } },
      data: { updatedAt: new Date() },
    })
    if (claimed.count !== 1) {
      throw new BadRequestException('O fornecedor mudou de estado durante a operação.')
    }
  }

  private async assertActiveLocation(locationId: string) {
    const location = await this.prisma.administrativeLocation.findFirst({
      where: { id: locationId, isActive: true },
      select: { id: true },
    })
    if (!location) throw new BadRequestException('Localidade administrativa inválida ou inactiva.')
  }

  private async isAdministrator(actorUserId: string) {
    return hasAdminRole(this.prisma, actorUserId)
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

  private json(value: unknown): Prisma.InputJsonValue {
    return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue
  }

  private supplierData(input: SupplierInput): Prisma.SupplierUpdateInput {
    return {
      ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
      ...(input.legalName !== undefined ? { legalName: input.legalName } : {}),
    }
  }

  private approvedSupplierData(value: Prisma.JsonValue): Prisma.SupplierUpdateInput {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new BadRequestException('Dados de alteração inválidos.')
    const record = value as Record<string, unknown>
    return this.supplierData({
      displayName: typeof record.displayName === 'string' ? record.displayName : undefined,
      legalName: typeof record.legalName === 'string' ? record.legalName : undefined,
    })
  }
}
