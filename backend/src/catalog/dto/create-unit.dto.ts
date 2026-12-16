import { IsString, Matches, MaxLength, MinLength } from 'class-validator'

export class CreateUnitDto {
  @IsString()
  @Matches(/\S/)
  @MinLength(2)
  @MaxLength(80)
  name!: string

  @IsString()
  @Matches(/\S/)
  @MinLength(1)
  @MaxLength(20)
  symbol!: string
}
