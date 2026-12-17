import { UnauthorizedException } from '@nestjs/common'
import { SessionGuard } from './session.guard'

describe('SessionGuard', () => {
  const prisma = {
    userSession: { findFirst: jest.fn() },
  }

  const contextFor = (request: { headers?: { cookie?: string } }) =>
    ({ switchToHttp: () => ({ getRequest: () => request }) }) as never

  beforeEach(() => jest.clearAllMocks())

  it('authenticates an active user with a valid session cookie', async () => {
    prisma.userSession.findFirst.mockResolvedValue({
      user: {
        id: 'user-1',
        email: 'person@example.com',
        fullName: 'Person Example',
        status: 'ACTIVE',
        roles: [{ role: { code: 'MODERATOR' } }],
      },
    })
    const request: { headers?: { cookie?: string }; user?: object; sessionToken?: string } = {
      headers: { cookie: 'other=value; directorio_session=session-token' },
    }
    const guard = new SessionGuard(prisma as never)

    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true)
    expect(request.user).toEqual({
      id: 'user-1',
      email: 'person@example.com',
      fullName: 'Person Example',
      status: 'ACTIVE',
      roles: ['MODERATOR'],
    })
    expect(request.sessionToken).toBe('session-token')
  })

  it('rejects a request without a session cookie', async () => {
    const guard = new SessionGuard(prisma as never)

    await expect(guard.canActivate(contextFor({ headers: {} }))).rejects.toBeInstanceOf(
      UnauthorizedException,
    )
    expect(prisma.userSession.findFirst).not.toHaveBeenCalled()
  })

  it('rejects a revoked or expired session', async () => {
    prisma.userSession.findFirst.mockResolvedValue(null)
    const guard = new SessionGuard(prisma as never)

    await expect(
      guard.canActivate(contextFor({ headers: { cookie: 'directorio_session=session-token' } })),
    ).rejects.toBeInstanceOf(UnauthorizedException)
  })

  it('rejects a session belonging to a suspended user', async () => {
    prisma.userSession.findFirst.mockResolvedValue({
      user: {
        id: 'user-1',
        email: 'person@example.com',
        fullName: 'Person Example',
        status: 'SUSPENDED',
      },
    })
    const guard = new SessionGuard(prisma as never)

    await expect(
      guard.canActivate(contextFor({ headers: { cookie: 'directorio_session=session-token' } })),
    ).rejects.toBeInstanceOf(UnauthorizedException)
  })
})
