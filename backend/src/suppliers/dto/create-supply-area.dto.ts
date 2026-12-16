import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator'

export class CreateSupplyAreaDto {
  @IsUUID()
  locationId!: string

  @IsOptional()
  @IsString()
  @MaxLength(300)
  notes?: string
}
