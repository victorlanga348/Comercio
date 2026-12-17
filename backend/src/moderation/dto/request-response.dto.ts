import { IsString, Matches, MaxLength, MinLength } from 'class-validator'

export class RequestResponseDto {
  @IsString()
  @Matches(/\S/)
  @MinLength(5)
  @MaxLength(1000)
  moderatorSummary!: string

  @IsString()
  @Matches(/\S/)
  @MinLength(5)
  @MaxLength(2000)
  promptBody!: string
}
