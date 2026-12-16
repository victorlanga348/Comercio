import { OfferOrigin } from '@prisma/client'
import { IsEnum } from 'class-validator'

export class VerifyOriginDto {
  @IsEnum(OfferOrigin)
  verifiedOrigin!: OfferOrigin
}
