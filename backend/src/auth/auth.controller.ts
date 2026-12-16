import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common'
import { AuthService } from './auth.service'
import { AuthRateLimitGuard } from './auth-rate-limit.guard'
import { LoginDto } from './dto/login.dto'
import { RegisterDto } from './dto/register.dto'
import { AuthenticatedRequest, SessionGuard } from './session.guard'

interface HttpResponse {
  setHeader(name: string, value: string): void
}

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @UseGuards(AuthRateLimitGuard)
  async register(@Body() dto: RegisterDto) {
    return { user: await this.authService.register(dto) }
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthRateLimitGuard)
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

  @Get('me')
  @UseGuards(SessionGuard)
  me(@Req() request: AuthenticatedRequest) {
    return { user: request.user }
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SessionGuard)
  async logout(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: HttpResponse,
  ) {
    await this.authService.logout(request.sessionToken as string)
    const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
    response.setHeader(
      'Set-Cookie',
      `directorio_session=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax${secure}`,
    )
    return { message: 'Sessão terminada.' }
  }
}
