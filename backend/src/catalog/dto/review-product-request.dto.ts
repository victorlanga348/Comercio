import { ProductRequestStatus } from '@prisma/client'
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator'

export class ReviewProductRequestDto {
  @IsEnum(ProductRequestStatus)
  status!: ProductRequestStatus

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reviewNotes?: string
}
