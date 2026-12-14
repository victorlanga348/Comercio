import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common'

const WINDOW_MS = 60_000
const MAX_ATTEMPTS = 10

@Injectable()
export class AuthRateLimitGuard implements CanActivate {
  private readonly attempts = new Map<string, { count: number; resetAt: number }>()

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{ ip?: string; url?: string }>()
    const key = `${request.ip ?? 'unknown'}:${request.url ?? 'auth'}`
    const now = Date.now()
    const current = this.attempts.get(key)

    if (!current || current.resetAt <= now) {
      this.attempts.set(key, { count: 1, resetAt: now + WINDOW_MS })
      return true
    }

    current.count += 1
    if (current.count > MAX_ATTEMPTS) {
      throw new HttpException(
        'Demasiadas tentativas. Tente novamente mais tarde.',
        HttpStatus.TOO_MANY_REQUESTS,
      )
    }

    return true
  }
}
