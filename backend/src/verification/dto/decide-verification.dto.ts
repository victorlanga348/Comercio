import { IsIn, IsString, Matches, MaxLength, MinLength } from 'class-validator'

export type VerifierDecisionAction =
  | 'APPROVE'
  | 'REJECT'
  | 'REQUEST_UPDATE'
  | 'SUSPEND'
  | 'REOPEN'

export class DecideVerificationDto {
  @IsIn(['APPROVE', 'REJECT', 'REQUEST_UPDATE', 'SUSPEND', 'REOPEN'])
  decisionType!: VerifierDecisionAction

  @IsString()
  @Matches(/\S/)
  @MinLength(5)
  @MaxLength(500)
  reason!: string
}
