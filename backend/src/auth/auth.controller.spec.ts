import { AuthController } from './auth.controller'

describe('AuthController cookies', () => {
  const originalNodeEnv = process.env.NODE_ENV

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv
  })

  it('sets Secure on both login and logout cookies in production', async () => {
    process.env.NODE_ENV = 'production'
    const authService = {
      login: jest.fn().mockResolvedValue({
        user: { id: 'u1', email: 'a@b.mz', fullName: 'A', status: 'ACTIVE' },
        sessionToken: 'tok',
        expiresAt: new Date(Date.now() + 60_000),
      }),
      logout: jest.fn().mockResolvedValue(undefined),
    }
    const controller = new AuthController(authService as never)
    const headers: Record<string, string> = {}
    const response = {
      setHeader: (name: string, value: string) => {
        headers[name] = value
      },
    }

    await controller.login({ email: 'a@b.mz', password: 'secret-password' }, response)
    expect(headers['Set-Cookie']).toContain('; Secure')

    await controller.logout({ sessionToken: 'tok' } as never, response)
    expect(headers['Set-Cookie']).toContain('Max-Age=0')
    expect(headers['Set-Cookie']).toContain('; Secure')
  })
})
