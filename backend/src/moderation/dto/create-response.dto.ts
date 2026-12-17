import { IsString, Matches, MaxLength, MinLength } from 'class-validator'

export class CreateResponseDto {
  @IsString()
  @Matches(/\S/)
  @MinLength(5)
  @MaxLength(2000)
  body!: string
}
