export type UserStatus = 'ACTIVE' | 'SUSPENDED'
export type SupplierStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'SUSPENDED' | 'REJECTED'
export type OfferOrigin = 'NATIONAL' | 'IMPORTED' | 'MIXED' | 'UNKNOWN'
export type AvailabilityStatus = 'AVAILABLE' | 'UNAVAILABLE' | 'UNKNOWN'
export type VerificationStatus =
  | 'REGISTERED'
  | 'DOCUMENTS_SUBMITTED'
  | 'UNDER_REVIEW'
  | 'VERIFIED'
  | 'PENDING_UPDATE'
  | 'SUSPENDED'
  | 'REJECTED'

export type ReportReason =
  | 'FALSE_OR_MISLEADING_INFO'
  | 'IMPERSONATION_OR_FRAUD'
  | 'INACTIVE_OR_UNREACHABLE'
  | 'FOOD_SAFETY_OR_QUALITY'
  | 'PROHIBITED_OR_ILLEGAL_PRODUCT'
  | 'PRICE_OR_ORIGIN_MISREPRESENTATION'
  | 'ABUSE_OR_HARASSMENT'
  | 'OTHER'

export type ReportStatus =
  | 'SUBMITTED'
  | 'TRIAGED'
  | 'UNDER_INVESTIGATION'
  | 'AWAITING_RESPONSE'
  | 'RESOLVED'
  | 'DISMISSED'
  | 'DUPLICATE'
  | 'ABUSIVE'
  | 'CLOSED'

export interface SessionUser {
  id: string
  email: string
  fullName: string
  status: UserStatus
  roles: string[]
}

export interface MaintenanceStatus {
  enabled: boolean
  message: string | null
  estimatedEndAt: string | null
  updatedAt: string | null
}

export interface PublicVerificationProjection {
  status: VerificationStatus
  verifiedAt: string | null
  disclaimer: string
}

export interface CategoryItem {
  id: string
  name: string
  slug: string
  description?: string | null
  parentId?: string | null
  isActive: boolean
  children?: CategoryItem[]
  parent?: { id: string; name: string } | null
}

export interface ProductItem {
  id: string
  categoryId: string
  unitId?: string | null
  name: string
  slug: string
  description?: string | null
  isActive: boolean
  category?: CategoryItem
  unit?: UnitItem | null
}

export interface UnitItem {
  id: string
  name: string
  symbol: string
}

export interface SalesModalityItem {
  id: string
  name: string
  slug: string
  description?: string | null
  isActive: boolean
}

export interface LocationItem {
  id: string
  parentId?: string | null
  type: 'PROVINCE' | 'DISTRICT' | 'LOCALITY'
  name: string
  code: string
  isActive: boolean
}

export interface SupplierTypeItem {
  id: string
  name: string
  description?: string | null
  isActive: boolean
}

export interface PublicSearchItem {
  id: string
  declaredOrigin: OfferOrigin
  verifiedOrigin: OfferOrigin | null
  effectiveOrigin: OfferOrigin
  originStatus: 'DECLARED' | 'VERIFIED'
  availabilityStatus: AvailabilityStatus
  updatedAt: string
  product: {
    id: string
    name: string
    slug: string
    category: { id: string; name: string; slug: string }
    unit: UnitItem | null
  }
  supplier: {
    id: string
    displayName: string
    verification: PublicVerificationProjection
    publicLocations: Array<{
      id: string
      name: string
      location: { id: string; name: string; code: string; type: string }
    }>
    supplyAreas: Array<{
      id: string
      location: { id: string; name: string; code: string; type: string }
    }>
  }
  publicPrice: { amount: string; currency: string } | null
  capacity: { quantity: string; unit: UnitItem } | null
  modalities: Array<{ id: string; name: string; slug: string }>
}

export interface PublicSearchResponse {
  items: PublicSearchItem[]
  total: number
  page: number
  pageSize: number
  hasNext: boolean
  rankingPolicy: string
}

export interface PublicSupplierProfile {
  id: string
  displayName: string
  legalName: string | null
  status: SupplierStatus
  contacts: Array<{ id: string; label: string; value: string }>
  locations: Array<{
    id: string
    name: string
    address: string | null
    isPrimary: boolean
    location: { id: string; name: string; code: string; type: string }
  }>
  supplyAreas: Array<{
    id: string
    location: { id: string; name: string; code: string; type: string }
  }>
  types: Array<{ supplierType: { id: string; name: string; isActive: boolean } }>
  verification: PublicVerificationProjection
}

export interface PublicOfferDetail {
  id: string
  declaredOrigin: OfferOrigin
  verifiedOrigin: OfferOrigin | null
  originStatus: 'DECLARED' | 'VERIFIED'
  availabilityStatus: AvailabilityStatus
  updatedAt: string
  product: ProductItem
  supplier: PublicSupplierProfile
  prices: Array<{ id: string; amount: string; currency: string; isPublic: boolean }>
  capacities: Array<{ id: string; quantity: string; notes: string | null; unit: UnitItem }>
  modalities: Array<{ modality: SalesModalityItem }>
  availabilityHistory: Array<{
    id: string
    status: AvailabilityStatus
    effectiveFrom: string
    effectiveTo: string | null
  }>
}

export interface MySupplierSummary {
  id: string
  displayName: string
  legalName: string | null
  status: SupplierStatus
  membershipRole: 'OWNER' | 'MANAGER' | 'EDITOR'
  membershipStatus: 'ACTIVE' | 'PENDING' | 'REVOKED'
  verificationStatus: VerificationStatus
  updatedAt: string
}

export interface NotificationItem {
  id: string
  recipientUserId: string
  type: string
  reportId: string | null
  supplierId: string | null
  title: string
  body: string
  isRead: boolean
  createdAt: string
  readAt: string | null
}
