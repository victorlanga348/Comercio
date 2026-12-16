import { VerificationCheckResult } from '@prisma/client'
import { IsEnum, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength } from 'class-validator'

export class CreateCheckDto {
  @IsString()
  @Matches(/^[A-Z0-9_]+$/)
  @MinLength(2)
  @MaxLength(80)
  code!: string

  @IsEnum(VerificationCheckResult)
  result!: VerificationCheckResult

  @IsOptional()
  @IsUUID()
  verificationDocumentId?: string

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string
}
