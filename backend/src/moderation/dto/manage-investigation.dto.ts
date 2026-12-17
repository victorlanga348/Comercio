import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator'

export type InvestigationActionInput = 'START' | 'PAUSE' | 'RESUME' | 'CONCLUDE' | 'CANCEL'

export class ManageInvestigationDto {
  @IsIn(['START', 'PAUSE', 'RESUME', 'CONCLUDE', 'CANCEL'])
  action!: InvestigationActionInput

  @IsOptional()
  @IsUUID()
  assignedToId?: string

  @IsOptional()
  @IsString()
  @MaxLength(1500)
  summary?: string

  @IsOptional()
  @IsString()
  @MaxLength(500)
  outcome?: string

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string
}
