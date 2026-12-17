import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { hashSessionToken, readSessionCookie } from './session-token.util'

export interface AuthenticatedRequest {
  headers?: { cookie?: string }
  user?: { id: string; email: string; fullName: string; status: string; roles: string[] }
  sessionToken?: string
}

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()
    const token = readSessionCookie(request.headers?.cookie)
    if (!token) throw new UnauthorizedException('Sessão inválida ou expirada.')

    const session = await this.prisma.userSession.findFirst({
      where: {
        tokenHash: hashSessionToken(token),
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      include: {
        user: {
          include: {
            roles: {
              include: {
                role: { select: { code: true } },
              },
            },
          },
        },
      },
    })

    if (!session || session.user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Sessão inválida ou expirada.')
    }

    const roles =
      (session.user as { roles?: Array<{ role?: { code: string } }> }).roles
        ?.map((entry) => entry.role?.code)
        .filter((code): code is string => Boolean(code)) ?? []

    request.user = {
      id: session.user.id,
      email: session.user.email,
      fullName: session.user.fullName,
      status: session.user.status,
      roles,
    }
    request.sessionToken = token
    return true
  }
}
