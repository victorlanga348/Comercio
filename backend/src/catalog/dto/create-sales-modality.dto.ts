import { IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator'

export class CreateSalesModalityDto {
  @IsString()
  @Matches(/\S/)
  @MinLength(2)
  @MaxLength(120)
  name!: string

  @IsString()
  @Matches(/^[a-z0-9-]+$/)
  @MinLength(2)
  @MaxLength(140)
  slug!: string

  @IsOptional()
  @IsString()
  @MaxLength(300)
  description?: string
}
