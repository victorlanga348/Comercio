import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Optional,
} from '@nestjs/common'

const DEFAULT_WINDOW_MS = 60_000
const DEFAULT_MAX_ATTEMPTS = 10
const DEFAULT_MAX_ENTRIES = 10_000

export const AUTH_RATE_LIMIT_OPTIONS = 'AUTH_RATE_LIMIT_OPTIONS'

export interface AuthRateLimitOptions {
  windowMs?: number
  maxAttempts?: number
  maxEntries?: number
  now?: () => number
}

@Injectable()
export class AuthRateLimitGuard implements CanActivate {
  private readonly attempts = new Map<string, { count: number; resetAt: number }>()
  private readonly windowMs: number
  private readonly maxAttempts: number
  private readonly maxEntries: number
  private readonly now: () => number

  constructor(
    @Optional() @Inject(AUTH_RATE_LIMIT_OPTIONS) options: AuthRateLimitOptions = {},
  ) {
    this.windowMs = options.windowMs ?? DEFAULT_WINDOW_MS
    this.maxAttempts = options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS
    this.maxEntries = options.maxEntries ?? DEFAULT_MAX_ENTRIES
    this.now = options.now ?? (() => Date.now())
  }

  get size(): number {
    return this.attempts.size
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{ ip?: string; url?: string }>()
    const ip = (request.ip ?? 'unknown').trim()
    const path = (request.url ?? 'auth').split('?')[0]
    const key = `${ip}:${path}`
    const now = this.now()

    this.evictExpired(now)
    const current = this.attempts.get(key)

    if (!current || current.resetAt <= now) {
      if (!current && this.attempts.size >= this.maxEntries) {
        throw new HttpException(
          'Demasiadas tentativas. Tente novamente mais tarde.',
          HttpStatus.TOO_MANY_REQUESTS,
        )
      }
      this.attempts.set(key, { count: 1, resetAt: now + this.windowMs })
      return true
    }

    current.count += 1
    if (current.count > this.maxAttempts) {
      throw new HttpException(
        'Demasiadas tentativas. Tente novamente mais tarde.',
        HttpStatus.TOO_MANY_REQUESTS,
      )
    }

    return true
  }

  private evictExpired(now: number): void {
    for (const [entryKey, entry] of this.attempts.entries()) {
      if (entry.resetAt <= now) {
        this.attempts.delete(entryKey)
      }
    }
  }
}
