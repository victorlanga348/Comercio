import { IsBoolean, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator'

export class UpdateContactDto {
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MinLength(2)
  @MaxLength(80)
  label?: string

  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MinLength(2)
  @MaxLength(200)
  value?: string

  @IsOptional()
  @IsBoolean()
  isPublic?: boolean
}
