import { UserStatus } from '@prisma/client'
import { IsEnum, IsString, Matches, MaxLength, MinLength } from 'class-validator'

export class UpdateUserStatusDto {
  @IsEnum(UserStatus)
  status!: UserStatus

  @IsString()
  @Matches(/\S/)
  @MinLength(5)
  @MaxLength(500)
  reason!: string
}
