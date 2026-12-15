import { SupplierChangeRequestStatus } from '@prisma/client'
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator'

export class ReviewChangeDto {
  @IsEnum(SupplierChangeRequestStatus)
  status!: SupplierChangeRequestStatus

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reviewNotes?: string
}
