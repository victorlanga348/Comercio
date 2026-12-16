import { ForbiddenException } from '@nestjs/common'
import { CsrfOriginGuard } from './csrf-origin.guard'

describe('CsrfOriginGuard', () => {
  const guard = new CsrfOriginGuard()
  const contextFor = (request: {
    method: string
    headers?: Record<string, string | undefined>
  }) =>
    ({
      switchToHttp: () => ({ getRequest: () => request }),
    }) as never

  it('allows safe HTTP methods without origin checks', () => {
    expect(
      guard.canActivate(
        contextFor({
          method: 'GET',
          headers: { cookie: 'directorio_session=abc', 'sec-fetch-site': 'cross-site' },
        }),
      ),
    ).toBe(true)
  })

  it('allows cookie-authenticated mutations from a trusted Origin', () => {
    expect(
      guard.canActivate(
        contextFor({
          method: 'POST',
          headers: {
            cookie: 'directorio_session=abc',
            origin: 'http://localhost:5173',
            'sec-fetch-site': 'same-site',
          },
        }),
      ),
    ).toBe(true)
  })

  it('allows cookie-authenticated mutations with a trusted Referer when Origin is absent', () => {
    expect(
      guard.canActivate(
        contextFor({
          method: 'PATCH',
          headers: {
            cookie: 'directorio_session=abc',
            referer: 'http://localhost:5173/painel/fornecedores',
          },
        }),
      ),
    ).toBe(true)
  })

  it('rejects cookie-authenticated mutations when both Origin and Referer are missing', () => {
    expect(() =>
      guard.canActivate(
        contextFor({
          method: 'POST',
          headers: { cookie: 'directorio_session=abc' },
        }),
      ),
    ).toThrow(ForbiddenException)
  })

  it('rejects mutations from an untrusted Origin', () => {
    expect(() =>
      guard.canActivate(
        contextFor({
          method: 'POST',
          headers: {
            cookie: 'directorio_session=abc',
            origin: 'https://evil.example',
          },
        }),
      ),
    ).toThrow(ForbiddenException)
  })

  it('rejects cross-site mutations even without an existing session cookie', () => {
    expect(() =>
      guard.canActivate(
        contextFor({
          method: 'POST',
          headers: {
            origin: 'https://evil.example',
            'sec-fetch-site': 'cross-site',
          },
        }),
      ),
    ).toThrow(ForbiddenException)
  })

  it('lets unauthenticated mutations without Origin reach SessionGuard for 401 handling', () => {
    expect(
      guard.canActivate(
        contextFor({
          method: 'POST',
          headers: {},
        }),
      ),
    ).toBe(true)
  })
})
