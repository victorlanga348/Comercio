import { IsBoolean, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength } from 'class-validator'

export class UpdateSupplierLocationDto {
  @IsOptional()
  @IsUUID()
  locationId?: string

  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MinLength(2)
  @MaxLength(160)
  name?: string

  @IsOptional()
  @IsString()
  @MaxLength(300)
  address?: string

  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean

  @IsOptional()
  @IsBoolean()
  isPublic?: boolean
}
