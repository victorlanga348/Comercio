import { IsString, Matches, MaxLength, MinLength } from 'class-validator'

export class SupplierStateDto {
  @IsString()
  @Matches(/\S/)
  @MinLength(3)
  @MaxLength(500)
  reason!: string
}
