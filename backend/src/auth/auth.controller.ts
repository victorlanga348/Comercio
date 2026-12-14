import { Body, Controller, HttpCode, HttpStatus, Post, Res, UseGuards } from '@nestjs/common'
import { AuthService } from './auth.service'
import { AuthRateLimitGuard } from './auth-rate-limit.guard'
import { LoginDto } from './dto/login.dto'
import { RegisterDto } from './dto/register.dto'

interface HttpResponse {
  setHeader(name: string, value: string): void
}

@Controller('auth')
@UseGuards(AuthRateLimitGuard)
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  async register(@Body() dto: RegisterDto) {
    return { user: await this.authService.register(dto) }
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) response: HttpResponse) {
    const result = await this.authService.login(dto)
    const maxAge = Math.max(0, Math.floor((result.expiresAt.getTime() - Date.now()) / 1000))
    const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''

    response.setHeader(
      'Set-Cookie',
      `directorio_session=${result.sessionToken}; HttpOnly; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`,
    )

    return { user: result.user }
  }
}
