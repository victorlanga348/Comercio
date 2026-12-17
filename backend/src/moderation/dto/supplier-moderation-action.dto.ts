import { IsIn, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength } from 'class-validator'
import { VerificationImpactInput } from './decide-report.dto'

export class SupplierModerationActionDto {
  @IsString()
  @Matches(/\S/)
  @MinLength(5)
  @MaxLength(1000)
  reason!: string

  @IsOptional()
  @IsUUID()
  reportId?: string

  @IsOptional()
  @IsIn(['NONE', 'SUSPEND_VERIFICATION', 'REOPEN_VERIFICATION'])
  verificationImpact?: VerificationImpactInput
}
