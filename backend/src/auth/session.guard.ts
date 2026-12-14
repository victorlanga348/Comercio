import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common'
import { createHash } from 'node:crypto'
import { PrismaService } from '../prisma/prisma.service'

export interface AuthenticatedRequest {
  headers?: { cookie?: string }
  user?: { id: string; email: string; fullName: string; status: string }
  sessionToken?: string
}

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()
    const token = this.readCookie(request.headers?.cookie, 'directorio_session')
    if (!token) throw new UnauthorizedException('Sessão inválida ou expirada.')

    const session = await this.prisma.userSession.findFirst({
      where: {
        tokenHash: this.hashToken(token),
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      include: { user: true },
    })

    if (!session || session.user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Sessão inválida ou expirada.')
    }

    request.user = {
      id: session.user.id,
      email: session.user.email,
      fullName: session.user.fullName,
      status: session.user.status,
    }
    request.sessionToken = token
    return true
  }

  private readCookie(header: string | undefined, name: string): string | undefined {
    return header
      ?.split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${name}=`))
      ?.slice(name.length + 1)
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex')
  }
}
