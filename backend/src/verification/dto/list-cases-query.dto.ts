import { VerificationStatus } from '@prisma/client'
import { IsEnum, IsOptional } from 'class-validator'

export class ListCasesQueryDto {
  @IsOptional()
  @IsEnum(VerificationStatus)
  status?: VerificationStatus
}
