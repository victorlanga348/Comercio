import { AdministrativeLocationType } from '@prisma/client'
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator'

export class CreateLocationDto {
  @IsEnum(AdministrativeLocationType)
  type!: AdministrativeLocationType

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string

  @IsString()
  @MinLength(2)
  @MaxLength(40)
  code!: string

  @IsOptional()
  @IsUUID()
  parentId?: string
}
