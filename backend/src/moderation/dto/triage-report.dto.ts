import { ReportSeverity } from '@prisma/client'
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator'

export class TriageReportDto {
  @IsOptional()
  @IsEnum(ReportSeverity)
  severity?: ReportSeverity

  @IsOptional()
  @IsUUID()
  assignedToId?: string

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string
}
