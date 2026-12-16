import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common'
import { getAllowedOrigins } from '../common/http-origins'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

interface CsrfRequest {
  method?: string
  headers?: Record<string, string | string[] | undefined>
}

@Injectable()
export class CsrfOriginGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<CsrfRequest>()
    const method = (request.method ?? 'GET').toUpperCase()
    if (SAFE_METHODS.has(method)) {
      return true
    }

    const secFetchSite = this.firstHeader(request.headers?.['sec-fetch-site'])?.toLowerCase()
    if (secFetchSite === 'cross-site') {
      throw new ForbiddenException('Pedido cross-site bloqueado.')
    }

    const allowedOrigins = new Set(getAllowedOrigins())
    const originHeader = this.firstHeader(request.headers?.origin)
    const refererHeader = this.firstHeader(request.headers?.referer)

    if (originHeader !== undefined) {
      const origin = this.parseOrigin(originHeader)
      if (!origin || !allowedOrigins.has(origin)) {
        throw new ForbiddenException('Origem não autorizada.')
      }
      return true
    }

    if (refererHeader !== undefined) {
      const refererOrigin = this.parseOrigin(refererHeader)
      if (!refererOrigin || !allowedOrigins.has(refererOrigin)) {
        throw new ForbiddenException('Origem não autorizada.')
      }
      return true
    }

    const cookieHeader = this.firstHeader(request.headers?.cookie) ?? ''
    if (this.hasSessionCookie(cookieHeader)) {
      throw new ForbiddenException('Origem obrigatória para mutações autenticadas.')
    }

    return true
  }

  private firstHeader(value: string | string[] | undefined): string | undefined {
    if (Array.isArray(value)) return value[0]?.trim()
    return value?.trim()
  }

  private parseOrigin(raw: string): string | null {
    try {
      const parsed = new URL(raw)
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
      return parsed.origin
    } catch {
      return null
    }
  }

  private hasSessionCookie(cookieHeader: string): boolean {
    return cookieHeader
      .split(';')
      .map((part) => part.trim())
      .some((part) => part.startsWith('directorio_session=') && part.length > 'directorio_session='.length)
  }
}
