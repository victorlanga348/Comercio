import { OfferOrigin } from '@prisma/client'
import { Type } from 'class-transformer'
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator'
import { OfferCapacityDto, OfferPriceDto } from './create-offer.dto'

export class UpdateOfferDto {
  @IsOptional()
  @IsEnum(OfferOrigin)
  declaredOrigin?: OfferOrigin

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

  @IsOptional()
  @IsBoolean()
  archived?: boolean
}
