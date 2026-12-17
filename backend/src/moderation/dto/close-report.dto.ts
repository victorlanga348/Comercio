import { IsOptional, IsString, MaxLength } from 'class-validator'

export class CloseReportDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string
}
