import { Module } from '@nestjs/common'
import { AuthController } from './auth.controller'
import { AuthRateLimitGuard } from './auth-rate-limit.guard'
import { AuthService } from './auth.service'
import { PasswordService } from './password.service'

@Module({
  controllers: [AuthController],
  providers: [AuthService, PasswordService, AuthRateLimitGuard],
  exports: [AuthService],
})
export class AuthModule {}
