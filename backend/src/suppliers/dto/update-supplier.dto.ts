import { IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator'

export class UpdateSupplierDto {
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MinLength(2)
  @MaxLength(160)
  displayName?: string

  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(200)
  legalName?: string
}
