import { IsString, Matches, MaxLength, MinLength } from 'class-validator'

export class SupplierTypeDto {
  @IsString()
  @Matches(/\S/)
  @MinLength(2)
  @MaxLength(120)
  name!: string

  @IsString()
  @Matches(/\S/)
  @MaxLength(300)
  description!: string
}
