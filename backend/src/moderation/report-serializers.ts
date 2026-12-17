import {
  InvestigationStatus,
  ModerationActionType,
  ReportReason,
  ReportResponseAuthorType,
  ReportResponseType,
  ReportSeverity,
  ReportStatus,
  SupplierStatus,
} from '@prisma/client'

export interface SerializableReportRecord {
  id: string
  reporterId: string
  supplierId: string
  reason: ReportReason
  description: string
  severity: ReportSeverity
  status: ReportStatus
  assignedToId: string | null
  dedupeKey: string
  cooldownUntil: Date
  duplicateOfId: string | null
  moderatorSummary: string | null
  resolutionSummary: string | null
  supplierNotifiedAt: Date | null
  submittedAt: Date
  triagedAt: Date | null
  resolvedAt: Date | null
  closedAt: Date | null
  createdAt: Date
  updatedAt: Date
  reporter?: {
    id: string
    email: string
    fullName: string
  }
  supplier?: {
    id: string
    displayName: string
    status: SupplierStatus
  }
  evidence: Array<{
    id: string
    description: string | null
    createdAt: Date
    storedFile: {
      id: string
      storageKey: string
      originalName: string
      mimeType: string
      sizeBytes: number
      checksumSha256: string
    }
  }>
  investigations: Array<{
    id: string
    status: InvestigationStatus
    isActive: boolean
    summary: string | null
    outcome: string | null
    openedAt: Date
    pausedAt: Date | null
    concludedAt: Date | null
  }>
  responses: Array<{
    id: string
    authorUserId: string
    authorType: ReportResponseAuthorType
    responseType: ReportResponseType
    body: string
    createdAt: Date
  }>
  moderationActions: Array<{
    id: string
    actedById: string
    actionType: ModerationActionType
    fromReportStatus: ReportStatus | null
    toReportStatus: ReportStatus | null
    fromSupplierStatus: SupplierStatus | null
    toSupplierStatus: SupplierStatus | null
    reason: string
    createdAt: Date
  }>
}

export function serializeReportForReporter(report: SerializableReportRecord) {
  return {
    id: report.id,
    supplierId: report.supplierId,
    ...(report.supplier
      ? {
          supplier: {
            id: report.supplier.id,
            displayName: report.supplier.displayName,
            status: report.supplier.status,
          },
        }
      : {}),
    reason: report.reason,
    description: report.description,
    severity: report.severity,
    status: report.status,
    resolutionSummary: report.resolutionSummary,
    submittedAt: report.submittedAt,
    triagedAt: report.triagedAt,
    resolvedAt: report.resolvedAt,
    closedAt: report.closedAt,
    createdAt: report.createdAt,
    updatedAt: report.updatedAt,
    evidence: report.evidence.map((item) => ({
      id: item.id,
      description: item.description,
      originalName: item.storedFile.originalName,
      mimeType: item.storedFile.mimeType,
      sizeBytes: item.storedFile.sizeBytes,
      createdAt: item.createdAt,
    })),
    responses: report.responses
      .filter((response) => response.authorType === 'REPORTER')
      .map((response) => ({
        id: response.id,
        authorType: response.authorType,
        responseType: response.responseType,
        body: response.body,
        createdAt: response.createdAt,
      })),
    moderationHistory: report.moderationActions.map((action) => ({
      id: action.id,
      actionType: action.actionType,
      fromReportStatus: action.fromReportStatus,
      toReportStatus: action.toReportStatus,
      createdAt: action.createdAt,
    })),
  }
}

export function serializeReportForSupplier(report: SerializableReportRecord) {
  return {
    id: report.id,
    supplierId: report.supplierId,
    reason: report.reason,
    status: report.status,
    moderatorSummary: report.moderatorSummary,
    resolutionSummary: report.resolutionSummary,
    hasEvidence: report.evidence.length > 0,
    evidenceCount: report.evidence.length,
    supplierNotifiedAt: report.supplierNotifiedAt,
    canRespond: report.status === 'AWAITING_RESPONSE',
    createdAt: report.createdAt,
    updatedAt: report.updatedAt,
    responses: report.responses
      .filter(
        (response) =>
          response.authorType === 'SUPPLIER' ||
          (response.authorType === 'MODERATOR' &&
            response.responseType === 'CLARIFICATION_REQUEST'),
      )
      .map((response) => ({
        id: response.id,
        authorType: response.authorType,
        responseType: response.responseType,
        body: response.body,
        createdAt: response.createdAt,
      })),
    moderationHistory: report.moderationActions.map((action) => ({
      id: action.id,
      actionType: action.actionType,
      fromSupplierStatus: action.fromSupplierStatus,
      toSupplierStatus: action.toSupplierStatus,
      createdAt: action.createdAt,
    })),
  }
}

export function serializeReportForModerator(
  report: SerializableReportRecord,
  reusedEvidenceCounts: Record<string, number> = {},
) {
  return {
    id: report.id,
    reporterId: report.reporterId,
    ...(report.reporter ? { reporter: report.reporter } : {}),
    supplierId: report.supplierId,
    ...(report.supplier ? { supplier: report.supplier } : {}),
    reason: report.reason,
    description: report.description,
    severity: report.severity,
    status: report.status,
    assignedToId: report.assignedToId,
    duplicateOfId: report.duplicateOfId,
    moderatorSummary: report.moderatorSummary,
    resolutionSummary: report.resolutionSummary,
    supplierNotifiedAt: report.supplierNotifiedAt,
    cooldownUntil: report.cooldownUntil,
    submittedAt: report.submittedAt,
    triagedAt: report.triagedAt,
    resolvedAt: report.resolvedAt,
    closedAt: report.closedAt,
    createdAt: report.createdAt,
    updatedAt: report.updatedAt,
    evidence: report.evidence.map((item) => ({
      id: item.id,
      description: item.description,
      createdAt: item.createdAt,
      storedFileId: item.storedFile.id,
      originalName: item.storedFile.originalName,
      mimeType: item.storedFile.mimeType,
      sizeBytes: item.storedFile.sizeBytes,
      checksumSha256: item.storedFile.checksumSha256,
      reusedInOtherReportsCount: reusedEvidenceCounts[item.storedFile.checksumSha256] ?? 0,
    })),
    investigations: report.investigations,
    responses: report.responses,
    moderationActions: report.moderationActions,
  }
}
