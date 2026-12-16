import { ProductRequestStatus } from '@prisma/client'
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator'

export class ReviewProductRequestDto {
  @IsIn([ProductRequestStatus.APPROVED, ProductRequestStatus.REJECTED])
  status!: ProductRequestStatus

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reviewNotes?: string
}
