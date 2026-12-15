import { IsBoolean, IsOptional, IsString, MaxLength, MinLength } from 'class-validator'

export class CreateContactDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  label!: string

  @IsString()
  @MinLength(2)
  @MaxLength(200)
  value!: string

  @IsOptional()
  @IsBoolean()
  isPublic?: boolean
}
