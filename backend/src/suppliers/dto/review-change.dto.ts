import { SupplierChangeRequestStatus } from '@prisma/client'
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator'

export class ReviewChangeDto {
  @IsIn([SupplierChangeRequestStatus.APPROVED, SupplierChangeRequestStatus.REJECTED])
  status!: SupplierChangeRequestStatus

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reviewNotes?: string
}
