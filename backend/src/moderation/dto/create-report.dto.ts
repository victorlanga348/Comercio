import { ReportReason, ReportSeverity } from '@prisma/client'
import { IsEnum, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength } from 'class-validator'

export class CreateReportDto {
  @IsUUID()
  supplierId!: string

  @IsEnum(ReportReason)
  reason!: ReportReason

  @IsString()
  @Matches(/\S/)
  @MinLength(10)
  @MaxLength(2000)
  description!: string

  @IsOptional()
  @IsEnum(ReportSeverity)
  severity?: ReportSeverity
}
