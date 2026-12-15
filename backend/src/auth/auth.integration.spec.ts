import { ValidationPipe } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { INestApplication } from '@nestjs/common'
import { AppModule } from '../app.module'
import { PrismaService } from '../prisma/prisma.service'

describe('Authentication HTTP flow', () => {
  let app: INestApplication
  let prisma: PrismaService
  let baseUrl: string
  const email = `s1-http-${Date.now()}@example.test`
  const password = 'correct horse battery staple'

  beforeAll(async () => {
    app = await NestFactory.create(AppModule)
    app.setGlobalPrefix('api')
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }))
    await app.listen(0, '127.0.0.1')
    baseUrl = await app.getUrl()
    prisma = app.get(PrismaService)
  })

  afterAll(async () => {
    if (prisma) {
      await prisma.user.deleteMany({ where: { email } })
    }
    await app.close()
  })

  it('completes registration, session use and logout over HTTP', async () => {
    const register = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, fullName: 'S1 HTTP Test', password }),
    })
    expect(register.status).toBe(201)

    const login = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
    expect(login.status).toBe(200)

    const headers = login.headers as Headers & { getSetCookie?: () => string[] }
    const setCookie = headers.getSetCookie?.()[0] ?? login.headers.get('set-cookie')
    expect(setCookie).toContain('directorio_session=')
    expect(setCookie).toContain('HttpOnly')
    const sessionCookie = setCookie!.split(';')[0]

    const me = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { cookie: sessionCookie },
    })
    expect(me.status).toBe(200)
    await expect(me.json()).resolves.toMatchObject({
      user: { email, fullName: 'S1 HTTP Test', status: 'ACTIVE' },
    })

    const logout = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { cookie: sessionCookie },
    })
    expect(logout.status).toBe(200)

    const afterLogout = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { cookie: sessionCookie },
    })
    expect(afterLogout.status).toBe(401)
  }, 30_000)
})
