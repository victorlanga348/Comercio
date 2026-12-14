import { ConflictException, UnauthorizedException } from '@nestjs/common'
import { AuthService } from './auth.service'

describe('AuthService', () => {
  const passwordService = {
    hash: jest.fn().mockResolvedValue('hashed-password'),
    verify: jest.fn().mockResolvedValue(true),
  }
  const prisma = {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    userSession: {
      create: jest.fn(),
      updateMany: jest.fn(),
    },
    auditLog: { create: jest.fn() },
  }

  beforeEach(() => jest.clearAllMocks())

  it('registers a user with a normalized email and never returns the password hash', async () => {
    prisma.user.findUnique.mockResolvedValue(null)
    prisma.user.create.mockResolvedValue({
      id: 'user-1',
      email: 'person@example.com',
      fullName: 'Person Example',
      status: 'ACTIVE',
      passwordHash: 'hashed-password',
    })

    const service = new AuthService(prisma as never, passwordService as never)
    const result = await service.register({
      email: ' Person@Example.com ',
      fullName: 'Person Example',
      password: 'correct horse battery staple',
    })

    expect(prisma.user.create).toHaveBeenCalledWith({
      data: {
        email: 'person@example.com',
        fullName: 'Person Example',
        passwordHash: 'hashed-password',
      },
    })
    expect(result).toEqual({
      id: 'user-1',
      email: 'person@example.com',
      fullName: 'Person Example',
      status: 'ACTIVE',
    })
    expect(result).not.toHaveProperty('passwordHash')
  })

  it('rejects registration when the email is already registered', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'existing-user' })
    const service = new AuthService(prisma as never, passwordService as never)

    await expect(
      service.register({
        email: 'person@example.com',
        fullName: 'Person Example',
        password: 'correct horse battery staple',
      }),
    ).rejects.toBeInstanceOf(ConflictException)
    expect(prisma.user.create).not.toHaveBeenCalled()
  })

  it('rejects login when the password is invalid', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      email: 'person@example.com',
      passwordHash: 'stored-hash',
      status: 'ACTIVE',
    })
    passwordService.verify.mockResolvedValue(false)
    const service = new AuthService(prisma as never, passwordService as never)

    await expect(
      service.login({ email: 'person@example.com', password: 'wrong password' }),
    ).rejects.toBeInstanceOf(UnauthorizedException)
    expect(prisma.userSession.create).not.toHaveBeenCalled()
  })

  it('revokes the session on logout', async () => {
    const service = new AuthService(prisma as never, passwordService as never)

    await service.logout('session-token')

    expect(prisma.userSession.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ revokedAt: null }),
        data: expect.objectContaining({ revokedAt: expect.any(Date) }),
      }),
    )
  })
})
