import { IsBoolean, IsDateString, IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator'

export class UpdateMaintenanceDto {
  @IsBoolean()
  enabled!: boolean

  @IsOptional()
  @IsString()
  @MaxLength(500)
  message?: string | null

  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsDateString()
  estimatedEndAt?: string | null
}
