import { VerificationDocumentType } from '@prisma/client'
import { IsDateString, IsEnum, IsOptional } from 'class-validator'

export class SubmitDocumentDto {
  @IsEnum(VerificationDocumentType)
  documentType!: VerificationDocumentType

  @IsOptional()
  @IsDateString()
  validUntil?: string
}
