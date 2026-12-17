import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common'
import { hashSessionToken, readSessionCookie } from '../auth/session-token.util'
import { PrismaService } from '../prisma/prisma.service'

const MAINTENANCE_BYPASS_PATHS = new Set([
  '/api/health',
  '/api/system/maintenance',
  '/api/auth/login',
  '/api/auth/me',
  '/api/auth/logout',
  '/api/admin/maintenance',
])

interface MaintenanceRequest {
  path?: string
  originalUrl?: string
  url?: string
  headers?: { cookie?: string }
}

@Injectable()
export class MaintenanceGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<MaintenanceRequest>()
    const path = (request.path ?? request.originalUrl ?? request.url ?? '').split('?')[0]

    if (MAINTENANCE_BYPASS_PATHS.has(path)) {
      return true
    }

    const setting = await this.prisma.maintenanceSetting.findUnique({
      where: { id: 'default' },
    })

    if (!setting?.enabled) {
      return true
    }

    const token = readSessionCookie(request.headers?.cookie)
    if (token) {
      const session = await this.prisma.userSession.findFirst({
        where: {
          tokenHash: hashSessionToken(token),
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
        select: {
          user: {
            select: {
              status: true,
              roles: { select: { role: { select: { code: true } } } },
            },
          },
        },
      })

      const isAdmin =
        session?.user.status === 'ACTIVE' &&
        session.user.roles.some((entry) => entry.role.code === 'ADMIN')
      if (isAdmin) {
        return true
      }
    }

    throw new ServiceUnavailableException({
      statusCode: 503,
      code: 'MAINTENANCE_MODE',
      message: setting.message || 'Plataforma temporariamente em manutenção programada.',
      estimatedEndAt: setting.estimatedEndAt ?? null,
    })
  }
}
