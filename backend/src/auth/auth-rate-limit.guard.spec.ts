import { HttpException, HttpStatus } from '@nestjs/common'
import { GUARDS_METADATA } from '@nestjs/common/constants'
import { AuthController } from './auth.controller'
import { AuthRateLimitGuard } from './auth-rate-limit.guard'

describe('AuthRateLimitGuard', () => {
  const contextFor = (ip: string, url: string) =>
    ({
      switchToHttp: () => ({ getRequest: () => ({ ip, url }) }),
    }) as never

  it('blocks requests exceeding the rate limit per IP and route', () => {
    const guard = new AuthRateLimitGuard()
    for (let i = 0; i < 10; i += 1) {
      expect(guard.canActivate(contextFor('127.0.0.1', '/api/auth/login'))).toBe(true)
    }

    try {
      guard.canActivate(contextFor('127.0.0.1', '/api/auth/login'))
      fail('Expected rate limit exception')
    } catch (error) {
      expect(error).toBeInstanceOf(HttpException)
      expect((error as HttpException).getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS)
    }
  })

  it('evicts expired entries and enforces a bounded map size', () => {
    let now = 1_000
    const guard = new AuthRateLimitGuard({ maxEntries: 2, windowMs: 1_000, now: () => now })

    expect(guard.canActivate(contextFor('10.0.0.1', '/api/auth/login'))).toBe(true)
    expect(guard.canActivate(contextFor('10.0.0.2', '/api/auth/login'))).toBe(true)

    // Bounded capacity rejects new distinct keys while existing entries are active (fail-closed)
    expect(() => guard.canActivate(contextFor('10.0.0.3', '/api/auth/login'))).toThrow(HttpException)

    // After window expires, expired entries are evicted and new keys succeed
    now += 1_500
    expect(guard.canActivate(contextFor('10.0.0.3', '/api/auth/login'))).toBe(true)
    expect(guard.size).toBe(1)
  })

  it('is attached only to register and login handlers on AuthController, not controller-wide', () => {
    const controllerGuards = Reflect.getMetadata(GUARDS_METADATA, AuthController) as unknown[] | undefined
    const registerGuards = Reflect.getMetadata(GUARDS_METADATA, AuthController.prototype.register) as unknown[] | undefined
    const loginGuards = Reflect.getMetadata(GUARDS_METADATA, AuthController.prototype.login) as unknown[] | undefined
    const meGuards = Reflect.getMetadata(GUARDS_METADATA, AuthController.prototype.me) as unknown[] | undefined
    const logoutGuards = Reflect.getMetadata(GUARDS_METADATA, AuthController.prototype.logout) as unknown[] | undefined

    expect(controllerGuards ?? []).not.toContain(AuthRateLimitGuard)
    expect(registerGuards ?? []).toContain(AuthRateLimitGuard)
    expect(loginGuards ?? []).toContain(AuthRateLimitGuard)
    expect(meGuards ?? []).not.toContain(AuthRateLimitGuard)
    expect(logoutGuards ?? []).not.toContain(AuthRateLimitGuard)
  })
})
