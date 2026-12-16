import { AvailabilityStatus, OfferOrigin } from '@prisma/client'
import { Type } from 'class-transformer'
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator'

export class OfferPriceDto {
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  amount!: number

  @IsString()
  @Matches(/^[A-Z]{3}$/)
  currency!: string

  @IsOptional()
  @IsBoolean()
  isPublic?: boolean
}

export class OfferCapacityDto {
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  quantity!: number

  @IsUUID()
  unitId!: string

  @IsOptional()
  @IsString()
  @MaxLength(300)
  notes?: string
}

export class CreateOfferDto {
  @IsUUID()
  productId!: string

  @IsEnum(OfferOrigin)
  declaredOrigin!: OfferOrigin

  @IsOptional()
  @IsEnum(AvailabilityStatus)
  availabilityStatus?: AvailabilityStatus

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string

  @IsOptional()
  @ValidateNested()
  @Type(() => OfferPriceDto)
  price?: OfferPriceDto

  @IsOptional()
  @ValidateNested()
  @Type(() => OfferCapacityDto)
  capacity?: OfferCapacityDto

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsUUID('all', { each: true })
  modalityIds?: string[]
}
