import { ReportReason, ReportSeverity, ReportStatus } from '@prisma/client'
import { IsEnum, IsOptional, IsUUID } from 'class-validator'

export class ListReportsQueryDto {
  @IsOptional()
  @IsEnum(ReportStatus)
  status?: ReportStatus

  @IsOptional()
  @IsEnum(ReportSeverity)
  severity?: ReportSeverity

  @IsOptional()
  @IsEnum(ReportReason)
  reason?: ReportReason

  @IsOptional()
  @IsUUID()
  supplierId?: string
}
