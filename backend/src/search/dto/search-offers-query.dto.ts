import { AvailabilityStatus, OfferOrigin } from '@prisma/client'
import { Transform, Type } from 'class-transformer'
import { IsEnum, IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator'

export class SearchOffersQueryDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim() === '' ? undefined : value,
  )
  @IsString()
  @MaxLength(120)
  q?: string

  @IsOptional()
  @IsUUID()
  supplierId?: string

  @IsOptional()
  @IsUUID()
  productId?: string

  @IsOptional()
  @IsUUID()
  categoryId?: string

  @IsOptional()
  @IsUUID()
  locationId?: string

  @IsOptional()
  @IsUUID()
  supplyAreaLocationId?: string

  @IsOptional()
  @IsEnum(OfferOrigin)
  origin?: OfferOrigin

  @IsOptional()
  @IsEnum(AvailabilityStatus)
  availability?: AvailabilityStatus

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  pageSize?: number

  @IsOptional()
  @IsIn(['relevance', 'updatedAt'])
  sort?: 'relevance' | 'updatedAt'
}
