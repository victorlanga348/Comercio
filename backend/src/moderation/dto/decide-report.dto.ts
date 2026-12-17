import { IsIn, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength } from 'class-validator'
import {
  REPORT_DECISION_ACTION_TYPES,
  ReportDecisionActionType,
} from '../moderation-state-machine'

export type VerificationImpactInput = 'NONE' | 'SUSPEND_VERIFICATION' | 'REOPEN_VERIFICATION'

export class DecideReportDto {
  @IsIn(REPORT_DECISION_ACTION_TYPES)
  actionType!: ReportDecisionActionType

  @IsString()
  @Matches(/\S/)
  @MinLength(5)
  @MaxLength(1000)
  reason!: string

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  resolutionSummary?: string

  @IsOptional()
  @IsUUID()
  duplicateOfId?: string

  @IsOptional()
  @IsIn(['NONE', 'SUSPEND_VERIFICATION', 'REOPEN_VERIFICATION'])
  verificationImpact?: VerificationImpactInput
}
