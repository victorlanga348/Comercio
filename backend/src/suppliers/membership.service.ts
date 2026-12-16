import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { hasAdminRole } from '../common/authorization'
import { isPrismaKnownError } from '../common/prisma-errors'
import { PrismaService } from '../prisma/prisma.service'

export type MembershipRole = 'OWNER' | 'MANAGER' | 'EDITOR'

export interface AddMemberInput {
  userId: string
  role: MembershipRole
}

interface ManagementContext {
  isAdmin: boolean
}

@Injectable()
export class MembershipService {
  constructor(private readonly prisma: PrismaService) {}

  async listMembers(actorUserId: string, supplierId: string) {
    await this.assertCanManage(actorUserId, supplierId)

    return this.prisma.supplierMembership.findMany({
      where: { supplierId },
      orderBy: { createdAt: 'asc' },
      include: {
        user: { select: { id: true, email: true, fullName: true, status: true } },
      },
    })
  }

  async addMember(actorUserId: string, supplierId: string, input: AddMemberInput) {
    const context = await this.assertCanManage(actorUserId, supplierId)
    if (input.role === 'OWNER' && !context.isAdmin) {
      throw new ForbiddenException('Apenas administradores podem atribuir proprietários.')
    }

    if (context.isAdmin) {
      const supplier = await this.prisma.supplier.findUnique({ where: { id: supplierId }, select: { id: true } })
      if (!supplier) throw new NotFoundException('Fornecedor não encontrado.')
    }
    const user = await this.prisma.user.findUnique({ where: { id: input.userId } })
    if (!user) throw new NotFoundException('Utilizador não encontrado.')

    const existing = await this.prisma.supplierMembership.findFirst({
      where: { supplierId, userId: input.userId },
    })
    if (existing) throw new ConflictException('O utilizador já pertence a este fornecedor.')

    return this.prisma.$transaction(async (tx) => {
      let membership
      try {
        membership = await tx.supplierMembership.create({
          data: { supplierId, userId: input.userId, role: input.role, status: 'ACTIVE' },
          include: { user: { select: { id: true, email: true, fullName: true, status: true } } },
        })
      } catch (error) {
        if (isPrismaKnownError(error, 'P2002')) {
          throw new ConflictException('O utilizador já pertence a este fornecedor.')
        }
        throw error
      }
      await tx.auditLog.create({ data: { actorUserId, action: 'SUPPLIER_MEMBER_ADDED', entityType: 'SUPPLIER_MEMBERSHIP', entityId: membership.id, result: 'SUCCESS', afterData: { supplierId, userId: input.userId, role: input.role } } })
      return membership
    })
  }

  private async assertCanManage(actorUserId: string, supplierId: string): Promise<ManagementContext> {
    if (await hasAdminRole(this.prisma, actorUserId)) return { isAdmin: true }

    const membership = await this.prisma.supplierMembership.findFirst({
      where: { supplierId, userId: actorUserId, status: 'ACTIVE' },
    })
    if (!membership || !['OWNER', 'MANAGER'].includes(membership.role)) {
      throw new ForbiddenException('Sem permissão para gerir este fornecedor.')
    }

    return { isAdmin: false }
  }
}
