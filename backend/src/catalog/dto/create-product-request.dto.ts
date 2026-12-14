import { IsString, MaxLength, MinLength } from 'class-validator'

export class CreateProductRequestDto {
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name!: string

  @IsString()
  @MinLength(2)
  @MaxLength(500)
  description!: string
}
