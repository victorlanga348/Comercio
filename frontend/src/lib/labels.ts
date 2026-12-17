import type {
  AvailabilityStatus,
  OfferOrigin,
  ReportReason,
  ReportStatus,
  SupplierStatus,
  VerificationStatus,
} from './api/types'

export const ORIGIN_LABELS: Record<OfferOrigin, string> = {
  NATIONAL: 'Nacional',
  IMPORTED: 'Importado',
  MIXED: 'Misto',
  UNKNOWN: 'Desconhecido',
}

export const AVAILABILITY_LABELS: Record<AvailabilityStatus, string> = {
  AVAILABLE: 'Disponível',
  UNAVAILABLE: 'Indisponível',
  UNKNOWN: 'Por confirmar',
}

export const SUPPLIER_STATUS_LABELS: Record<SupplierStatus, string> = {
  DRAFT: 'Rascunho',
  PENDING_APPROVAL: 'Aguarda aprovação',
  APPROVED: 'Aprovado',
  SUSPENDED: 'Suspenso',
  REJECTED: 'Rejeitado',
}

export const VERIFICATION_LABELS: Record<VerificationStatus, string> = {
  REGISTERED: 'Registado',
  DOCUMENTS_SUBMITTED: 'Documentos submetidos',
  UNDER_REVIEW: 'Em verificação',
  VERIFIED: 'Verificado',
  PENDING_UPDATE: 'Pendente de actualização',
  SUSPENDED: 'Suspenso',
  REJECTED: 'Rejeitado',
}

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  FALSE_OR_MISLEADING_INFO: 'Informação falsa ou enganosa',
  IMPERSONATION_OR_FRAUD: 'Usurpação de identidade ou fraude',
  INACTIVE_OR_UNREACHABLE: 'Fornecedor inactivo ou incontactável',
  FOOD_SAFETY_OR_QUALITY: 'Segurança alimentar ou qualidade',
  PROHIBITED_OR_ILLEGAL_PRODUCT: 'Produto proibido ou ilegal',
  PRICE_OR_ORIGIN_MISREPRESENTATION: 'Preço ou origem deturpados',
  ABUSE_OR_HARASSMENT: 'Abuso ou assédio',
  OTHER: 'Outro motivo',
}

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  SUBMITTED: 'Submetida',
  TRIAGED: 'Triada',
  UNDER_INVESTIGATION: 'Em investigação',
  AWAITING_RESPONSE: 'Aguarda resposta',
  RESOLVED: 'Resolvida',
  DISMISSED: 'Arquivada sem medida',
  DUPLICATE: 'Duplicada',
  ABUSIVE: 'Abusiva',
  CLOSED: 'Encerrada',
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('pt-MZ', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}
