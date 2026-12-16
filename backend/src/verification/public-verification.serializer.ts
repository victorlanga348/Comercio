import { VerificationStatus } from '@prisma/client'

export const PUBLIC_VERIFICATION_DISCLAIMER =
  'A verificação documental reflecte evidências analisadas na data indicada e não constitui garantia absoluta de qualidade, idoneidade ou cumprimento comercial.'

export interface PublicVerificationProjectionInput {
  status: VerificationStatus
  resolvedAt: Date | null
}

export interface PublicVerificationSummary {
  status: VerificationStatus
  verifiedAt: Date | null
  disclaimer: string
}

export function serializePublicVerification(
  activeCase?: PublicVerificationProjectionInput | null,
): PublicVerificationSummary {
  if (!activeCase) {
    return {
      status: 'REGISTERED',
      verifiedAt: null,
      disclaimer: PUBLIC_VERIFICATION_DISCLAIMER,
    }
  }

  return {
    status: activeCase.status,
    verifiedAt: activeCase.status === 'VERIFIED' ? activeCase.resolvedAt : null,
    disclaimer: PUBLIC_VERIFICATION_DISCLAIMER,
  }
}
