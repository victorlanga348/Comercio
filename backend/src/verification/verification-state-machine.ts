import { BadRequestException } from '@nestjs/common'
import { VerificationDecisionType, VerificationStatus } from '@prisma/client'

type TransitionMap = Partial<Record<VerificationDecisionType, VerificationStatus>>

const TRANSITIONS: Record<VerificationStatus, TransitionMap> = {
  REGISTERED: {
    SUBMIT: 'DOCUMENTS_SUBMITTED',
  },
  DOCUMENTS_SUBMITTED: {
    START_REVIEW: 'UNDER_REVIEW',
    SUBMIT: 'DOCUMENTS_SUBMITTED',
    REQUEST_UPDATE: 'PENDING_UPDATE',
    REJECT: 'REJECTED',
    SUSPEND: 'SUSPENDED',
    REOPEN: 'PENDING_UPDATE',
  },
  UNDER_REVIEW: {
    APPROVE: 'VERIFIED',
    REQUEST_UPDATE: 'PENDING_UPDATE',
    REJECT: 'REJECTED',
    SUSPEND: 'SUSPENDED',
    REOPEN: 'PENDING_UPDATE',
  },
  VERIFIED: {
    REQUEST_UPDATE: 'PENDING_UPDATE',
    SUSPEND: 'SUSPENDED',
    REOPEN: 'PENDING_UPDATE',
  },
  PENDING_UPDATE: {
    SUBMIT: 'DOCUMENTS_SUBMITTED',
    START_REVIEW: 'UNDER_REVIEW',
    REJECT: 'REJECTED',
    SUSPEND: 'SUSPENDED',
    REOPEN: 'PENDING_UPDATE',
  },
  SUSPENDED: {
    REOPEN: 'PENDING_UPDATE',
  },
  REJECTED: {
    SUBMIT: 'DOCUMENTS_SUBMITTED',
    REOPEN: 'PENDING_UPDATE',
  },
}

export function assertVerificationTransition(
  currentStatus: VerificationStatus,
  decisionType: VerificationDecisionType,
): VerificationStatus {
  const nextStatus = TRANSITIONS[currentStatus]?.[decisionType]
  if (!nextStatus) {
    throw new BadRequestException(
      `Transição de verificação inválida: ${currentStatus} -> ${decisionType}.`,
    )
  }
  return nextStatus
}
