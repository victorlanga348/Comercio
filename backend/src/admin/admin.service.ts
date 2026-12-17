import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { hasAdminRole, hasVerifierRole } from '../common/authorization'
import { PrismaService } from '../prisma/prisma.service'
import { AssignRoleDto, MANAGEABLE_ROLE_CODES, ManageableRoleCode } from './dto/assign-role.dto'
import { ListAdminSuppliersQueryDto } from './dto/list-admin-suppliers-query.dto'
import { UpdateMaintenanceDto } from './dto/update-maintenance.dto'
import { UpdateUserStatusDto } from './dto/update-user-status.dto'

const MAINTENANCE_RECORD_ID = 'default'

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async getPublicMaintenanceStatus() {
    const setting = await this.prisma.maintenanceSetting.findUnique({
      where: { id: MAINTENANCE_RECORD_ID },
    })

    return {
      enabled: setting?.enabled ?? false,
      message: setting?.message ?? null,
      estimatedEndAt: setting?.estimatedEndAt ?? null,
      updatedAt: setting?.updatedAt ?? null,
    }
  }

  async updateMaintenance(actorUserId: string, input: UpdateMaintenanceDto) {
    await this.assertAdmin(actorUserId)
    const cleanMessage = input.message !== undefined ? input.message?.trim() || null : undefined
    const parsedEstimated =
      input.estimatedEndAt === undefined
        ? undefined
        : input.estimatedEndAt === null
          ? null
          : new Date(input.estimatedEndAt)

    return this.prisma.$transaction(async (tx) => {
      const previous = await tx.maintenanceSetting.findUnique({
        where: { id: MAINTENANCE_RECORD_ID },
      })

      const updated = await tx.maintenanceSetting.upsert({
        where: { id: MAINTENANCE_RECORD_ID },
        create: {
          id: MAINTENANCE_RECORD_ID,
          enabled: input.enabled,
          message: cleanMessage ?? null,
          estimatedEndAt: parsedEstimated ?? null,
          updatedById: actorUserId,
        },
        update: {
          enabled: input.enabled,
          ...(cleanMessage !== undefined ? { message: cleanMessage } : {}),
          ...(parsedEstimated !== undefined ? { estimatedEndAt: parsedEstimated } : {}),
          updatedById: actorUserId,
        },
      })

      await this.audit(
        tx,
        actorUserId,
        'SYSTEM_MAINTENANCE_UPDATED',
        'MAINTENANCE_SETTING',
        MAINTENANCE_RECORD_ID,
        {
          enabled: updated.enabled,
          message: updated.message,
          estimatedEndAt: updated.estimatedEndAt,
        },
        previous
          ? {
              enabled: previous.enabled,
              message: previous.message,
              estimatedEndAt: previous.estimatedEndAt,
            }
          : undefined,
      )

      return {
        enabled: updated.enabled,
        message: updated.message,
        estimatedEndAt: updated.estimatedEndAt,
        updatedAt: updated.updatedAt,
      }
    })
  }

  async listSuppliers(actorUserId: string, query?: ListAdminSuppliersQueryDto) {
    await this.assertStaff(actorUserId)
    const page = query?.page ?? 1
    const pageSize = query?.pageSize ?? 20
    const q = query?.q?.trim()

    const where: Prisma.SupplierWhereInput = {
      ...(query?.status ? { status: query.status } : {}),
      ...(q
        ? {
            OR: [
              { displayName: { contains: q, mode: 'insensitive' } },
              { legalName: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    }

    const [total, suppliers] = await Promise.all([
      this.prisma.supplier.count({ where }),
      this.prisma.supplier.findMany({
        where,
        orderBy: [{ updatedAt: 'desc' }, { displayName: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          displayName: true,
          legalName: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          types: {
            select: {
              supplierType: { select: { id: true, name: true } },
            },
          },
          verificationCases: {
            where: { isActive: true },
            take: 1,
            select: { id: true, status: true, updatedAt: true },
          },
        },
      }),
    ])

    const items = suppliers.map((supplier) => ({
      id: supplier.id,
      displayName: supplier.displayName,
      legalName: supplier.legalName,
      status: supplier.status,
      verificationStatus: supplier.verificationCases[0]?.status ?? 'REGISTERED',
      verificationCaseId: supplier.verificationCases[0]?.id ?? null,
      types: supplier.types.map((entry) => entry.supplierType),
      createdAt: supplier.createdAt,
      updatedAt: supplier.updatedAt,
    }))

    return {
      items,
      total,
      page,
      pageSize,
      hasNext: page * pageSize < total,
    }
  }

  async listAllCategories(actorUserId: string) {
    await this.assertAdmin(actorUserId)
    return this.prisma.category.findMany({
      orderBy: { name: 'asc' },
      include: { parent: { select: { id: true, name: true } } },
    })
  }

  async listAllProducts(actorUserId: string) {
    await this.assertAdmin(actorUserId)
    return this.prisma.product.findMany({
      orderBy: { name: 'asc' },
      include: { category: true, unit: true },
    })
  }

  async listUsers(actorUserId: string, q?: string) {
    await this.assertAdmin(actorUserId)
    const search = q?.trim()

    const users = await this.prisma.user.findMany({
      where: search
        ? {
            OR: [
              { email: { contains: search, mode: 'insensitive' } },
              { fullName: { contains: search, mode: 'insensitive' } },
            ],
          }
        : undefined,
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        email: true,
        fullName: true,
        status: true,
        createdAt: true,
        roles: {
          select: {
            role: { select: { code: true } },
          },
        },
      },
    })

    return users.map((user) => ({
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      status: user.status,
      createdAt: user.createdAt,
      roles: user.roles.map((entry) => entry.role.code),
    }))
  }

  async updateUserStatus(actorUserId: string, targetUserId: string, input: UpdateUserStatusDto) {
    await this.assertAdmin(actorUserId)
    if (actorUserId === targetUserId && input.status === 'SUSPENDED') {
      throw new BadRequestException('O administrador não pode suspender a própria conta.')
    }

    const existing = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, status: true, email: true, fullName: true },
    })
    if (!existing) {
      throw new NotFoundException('Utilizador não encontrado.')
    }

    const cleanReason = input.reason.trim()
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: targetUserId },
        data: { status: input.status },
        select: {
          id: true,
          email: true,
          fullName: true,
          status: true,
          roles: { select: { role: { select: { code: true } } } },
        },
      })

      if (input.status === 'SUSPENDED') {
        await tx.userSession.updateMany({
          where: { userId: targetUserId, revokedAt: null },
          data: { revokedAt: new Date() },
        })
      }

      await this.audit(
        tx,
        actorUserId,
        'ADMIN_USER_STATUS_UPDATED',
        'USER',
        targetUserId,
        { status: updated.status, reason: cleanReason },
        { status: existing.status },
      )

      return {
        id: updated.id,
        email: updated.email,
        fullName: updated.fullName,
        status: updated.status,
        roles: updated.roles.map((entry) => entry.role.code),
      }
    })
  }

  async assignRole(actorUserId: string, targetUserId: string, input: AssignRoleDto) {
    await this.assertAdmin(actorUserId)
    this.assertManageableRole(input.roleCode)

    const user = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true },
    })
    if (!user) throw new NotFoundException('Utilizador não encontrado.')

    return this.prisma.$transaction(async (tx) => {
      const role = await tx.role.upsert({
        where: { code: input.roleCode },
        update: {},
        create: { code: input.roleCode, description: `Papel operacional ${input.roleCode}` },
      })

      await tx.userRole.upsert({
        where: { userId_roleId: { userId: targetUserId, roleId: role.id } },
        update: {},
        create: { userId: targetUserId, roleId: role.id },
      })

      await this.audit(tx, actorUserId, 'ADMIN_USER_ROLE_ASSIGNED', 'USER', targetUserId, {
        roleCode: input.roleCode,
      })

      const roles = await tx.userRole.findMany({
        where: { userId: targetUserId },
        select: { role: { select: { code: true } } },
      })
      return { userId: targetUserId, roles: roles.map((entry) => entry.role.code) }
    })
  }

  async removeRole(actorUserId: string, targetUserId: string, roleCode: string) {
    await this.assertAdmin(actorUserId)
    this.assertManageableRole(roleCode)

    if (actorUserId === targetUserId && roleCode === 'ADMIN') {
      throw new BadRequestException('O administrador não pode remover o seu próprio papel ADMIN.')
    }

    const user = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true },
    })
    if (!user) throw new NotFoundException('Utilizador não encontrado.')

    return this.prisma.$transaction(async (tx) => {
      const role = await tx.role.findUnique({ where: { code: roleCode } })
      if (role) {
        await tx.userRole.deleteMany({
          where: { userId: targetUserId, roleId: role.id },
        })
      }

      await this.audit(tx, actorUserId, 'ADMIN_USER_ROLE_REMOVED', 'USER', targetUserId, {
        roleCode,
      })

      const roles = await tx.userRole.findMany({
        where: { userId: targetUserId },
        select: { role: { select: { code: true } } },
      })
      return { userId: targetUserId, roles: roles.map((entry) => entry.role.code) }
    })
  }

  async revokeUserSessions(actorUserId: string, targetUserId: string) {
    await this.assertAdmin(actorUserId)
    const user = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true },
    })
    if (!user) throw new NotFoundException('Utilizador não encontrado.')

    return this.prisma.$transaction(async (tx) => {
      const result = await tx.userSession.updateMany({
        where: { userId: targetUserId, revokedAt: null },
        data: { revokedAt: new Date() },
      })

      await this.audit(tx, actorUserId, 'ADMIN_USER_SESSIONS_REVOKED', 'USER', targetUserId, {
        revokedCount: result.count,
      })

      return { revokedCount: result.count }
    })
  }

  private assertManageableRole(roleCode: string): asserts roleCode is ManageableRoleCode {
    if (!MANAGEABLE_ROLE_CODES.includes(roleCode as ManageableRoleCode)) {
      throw new BadRequestException('Papel inválido. Permitidos: ADMIN, MODERATOR.')
    }
  }

  private async assertAdmin(actorUserId: string) {
    if (!(await hasAdminRole(this.prisma, actorUserId))) {
      throw new ForbiddenException('Apenas administradores podem executar esta operação.')
    }
  }

  private async assertStaff(actorUserId: string) {
    if (!(await hasVerifierRole(this.prisma, actorUserId))) {
      throw new ForbiddenException('Apenas moderadores ou administradores podem consultar esta área.')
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
