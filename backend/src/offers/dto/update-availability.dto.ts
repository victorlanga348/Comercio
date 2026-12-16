import { AvailabilityStatus } from '@prisma/client'
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator'

export class UpdateAvailabilityDto {
  @IsEnum(AvailabilityStatus)
  status!: AvailabilityStatus

  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string
}
