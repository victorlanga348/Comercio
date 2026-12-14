import { IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator'

export class CreateProductDto {
  @IsUUID()
  categoryId!: string

  @IsOptional()
  @IsUUID()
  unitId?: string

  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name!: string

  @IsString()
  @MinLength(2)
  @MaxLength(180)
  slug!: string

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string
}
