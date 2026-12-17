import { BadRequestException } from '@nestjs/common'
import {
  InvestigationStatus,
  ModerationActionType,
  ReportReason,
  ReportStatus,
} from '@prisma/client'
import { createHash } from 'node:crypto'

export const ACTIVE_REPORT_STATUSES: ReportStatus[] = [
  'SUBMITTED',
  'TRIAGED',
  'UNDER_INVESTIGATION',
  'AWAITING_RESPONSE',
]

export const REPORT_DECISION_ACTION_TYPES = [
  'NO_ACTION',
  'WARNING',
  'REQUEST_CORRECTION',
  'SUSPEND_SUPPLIER',
  'DISMISS',
  'MARK_DUPLICATE',
  'MARK_ABUSIVE',
] as const

export type ReportDecisionActionType = (typeof REPORT_DECISION_ACTION_TYPES)[number]

export type InvestigationCommand = 'PAUSE' | 'RESUME' | 'CONCLUDE' | 'CANCEL'

type ReportTransitionMap = Partial<Record<ModerationActionType, ReportStatus>>
type InvestigationTransitionMap = Partial<Record<InvestigationCommand, InvestigationStatus>>

const REPORT_TRANSITIONS: Record<ReportStatus, ReportTransitionMap> = {
  SUBMITTED: {
    TRIAGE: 'TRIAGED',
    START_INVESTIGATION: 'UNDER_INVESTIGATION',
    MARK_DUPLICATE: 'DUPLICATE',
    MARK_ABUSIVE: 'ABUSIVE',
    DISMISS: 'DISMISSED',
  },
  TRIAGED: {
    START_INVESTIGATION: 'UNDER_INVESTIGATION',
    REQUEST_RESPONSE: 'AWAITING_RESPONSE',
    DISMISS: 'DISMISSED',
    MARK_DUPLICATE: 'DUPLICATE',
    MARK_ABUSIVE: 'ABUSIVE',
  },
  UNDER_INVESTIGATION: {
    REQUEST_RESPONSE: 'AWAITING_RESPONSE',
    NO_ACTION: 'RESOLVED',
    WARNING: 'RESOLVED',
    REQUEST_CORRECTION: 'RESOLVED',
    SUSPEND_SUPPLIER: 'RESOLVED',
    DISMISS: 'DISMISSED',
    MARK_DUPLICATE: 'DUPLICATE',
    MARK_ABUSIVE: 'ABUSIVE',
  },
  AWAITING_RESPONSE: {
    RESUME_INVESTIGATION: 'UNDER_INVESTIGATION',
    NO_ACTION: 'RESOLVED',
    WARNING: 'RESOLVED',
    REQUEST_CORRECTION: 'RESOLVED',
    SUSPEND_SUPPLIER: 'RESOLVED',
    DISMISS: 'DISMISSED',
    MARK_DUPLICATE: 'DUPLICATE',
    MARK_ABUSIVE: 'ABUSIVE',
  },
  RESOLVED: {
    CLOSE: 'CLOSED',
  },
  DISMISSED: {
    CLOSE: 'CLOSED',
  },
  DUPLICATE: {
    CLOSE: 'CLOSED',
  },
  ABUSIVE: {
    CLOSE: 'CLOSED',
  },
  CLOSED: {},
}

const INVESTIGATION_TRANSITIONS: Record<InvestigationStatus, InvestigationTransitionMap> = {
  OPEN: {
    PAUSE: 'PAUSED',
    CONCLUDE: 'CONCLUDED',
    CANCEL: 'CANCELLED',
  },
  PAUSED: {
    RESUME: 'OPEN',
    CONCLUDE: 'CONCLUDED',
    CANCEL: 'CANCELLED',
  },
  CONCLUDED: {},
  CANCELLED: {},
}

export function assertReportTransition(
  currentStatus: ReportStatus,
  actionType: ModerationActionType,
): ReportStatus {
  const nextStatus = REPORT_TRANSITIONS[currentStatus]?.[actionType]
  if (!nextStatus) {
    throw new BadRequestException(
      `Transição de denúncia inválida: ${currentStatus} -> ${actionType}.`,
    )
  }
  return nextStatus
}

export function assertInvestigationTransition(
  currentStatus: InvestigationStatus,
  command: InvestigationCommand,
): InvestigationStatus {
  const nextStatus = INVESTIGATION_TRANSITIONS[currentStatus]?.[command]
  if (!nextStatus) {
    throw new BadRequestException(
      `Transição de investigação inválida: ${currentStatus} -> ${command}.`,
    )
  }
  return nextStatus
}

export function normalizeReportText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function computeReportDedupeKey(
  reporterId: string,
  supplierId: string,
  reason: ReportReason,
  description: string,
): string {
  const normalized = normalizeReportText(description)
  return createHash('sha256')
    .update(`${reporterId}:${supplierId}:${reason}:${normalized}`)
    .digest('hex')
}
