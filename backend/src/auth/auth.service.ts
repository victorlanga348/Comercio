import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common'
import { createHash, randomBytes } from 'node:crypto'
import { User } from '@prisma/client'
import { isPrismaKnownError } from '../common/prisma-errors'
import { PrismaService } from '../prisma/prisma.service'
import { PasswordService } from './password.service'

export interface RegisterInput {
  email: string
  fullName: string
  password: string
}

export interface LoginInput {
  email: string
  password: string
}

export interface LoginResult {
  user: PublicUser
  sessionToken: string
  expiresAt: Date
}

export type PublicUser = Pick<User, 'id' | 'email' | 'fullName' | 'status'> & {
  roles?: string[]
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
  ) {}

  async register(input: RegisterInput): Promise<PublicUser> {
    const email = this.normalizeEmail(input.email)
    const existingUser = await this.prisma.user.findUnique({ where: { email } })

    if (existingUser) {
      throw new ConflictException('Este email já está registado.')
    }

    const passwordHash = await this.passwordService.hash(input.password)

    let user: User
    try {
      user = await this.prisma.$transaction(async (tx) => {
        const created = await tx.user.create({
          data: {
            email,
            fullName: input.fullName.trim(),
            passwordHash,
          },
        })

        await tx.auditLog.create({
          data: {
            action: 'USER_REGISTERED',
            entityType: 'USER',
            entityId: created.id,
            result: 'SUCCESS',
            afterData: { email: created.email, fullName: created.fullName },
          },
        })

        return created
      })
    } catch (error) {
      if (isPrismaKnownError(error, 'P2002')) {
        throw new ConflictException('Este email já está registado.')
      }
      throw error
    }

    return this.toPublicUser(user)
  }

  async login(input: LoginInput): Promise<LoginResult> {
    const email = this.normalizeEmail(input.email)
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: {
        roles: {
          include: {
            role: { select: { code: true } },
          },
        },
      },
    })
    const passwordMatches = user
      ? await this.passwordService.verify(input.password, user.passwordHash)
      : false

    if (!user || user.status !== 'ACTIVE' || !passwordMatches) {
      throw new UnauthorizedException('Email ou password inválidos.')
    }

    const sessionToken = randomBytes(32).toString('hex')
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000)

    await this.prisma.$transaction(async (tx) => {
      await tx.userSession.create({
        data: {
          userId: user.id,
          tokenHash: this.hashSessionToken(sessionToken),
          expiresAt,
        },
      })

      await tx.auditLog.create({
        data: {
          actorUserId: user.id,
          action: 'USER_LOGIN',
          entityType: 'USER',
          entityId: user.id,
          result: 'SUCCESS',
        },
      })
    })

    const roles =
      (user as { roles?: Array<{ role?: { code: string } }> }).roles
        ?.map((entry) => entry.role?.code)
        .filter((code): code is string => Boolean(code)) ?? []

    return {
      user: {
        ...this.toPublicUser(user),
        roles,
      },
      sessionToken,
      expiresAt,
    }
  }

  async logout(sessionToken: string): Promise<void> {
    await this.prisma.userSession.updateMany({
      where: { tokenHash: this.hashSessionToken(sessionToken), revokedAt: null },
      data: { revokedAt: new Date() },
    })
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase()
  }

  private hashSessionToken(token: string): string {
    return createHash('sha256').update(token).digest('hex')
  }

  private toPublicUser(user: User): PublicUser {
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      status: user.status,
    }
  }
}
