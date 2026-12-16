import { AvailabilityStatus, OfferOrigin } from '@prisma/client'
import {
  PublicVerificationProjectionInput,
  serializePublicVerification,
} from '../verification/public-verification.serializer'

export const PUBLIC_OFFER_SELECT = {
  id: true,
  declaredOrigin: true,
  verifiedOrigin: true,
  availabilityStatus: true,
  updatedAt: true,
  product: {
    select: {
      id: true,
      name: true,
      slug: true,
      category: { select: { id: true, name: true, slug: true } },
      unit: { select: { id: true, name: true, symbol: true } },
    },
  },
  supplier: {
    select: {
      id: true,
      displayName: true,
      status: true,
      contacts: {
        where: { isPublic: true },
        select: { id: true, label: true, value: true },
      },
      locations: {
        where: { isPublic: true },
        select: {
          id: true,
          name: true,
          address: true,
          isPrimary: true,
          location: { select: { id: true, name: true, code: true, type: true } },
        },
      },
      supplyAreas: {
        select: {
          id: true,
          location: { select: { id: true, name: true, code: true, type: true } },
        },
      },
      verificationCases: {
        where: { isActive: true },
        take: 1,
        select: { status: true, resolvedAt: true },
      },
    },
  },
  prices: {
    where: { isPublic: true, validTo: null },
    orderBy: { validFrom: 'desc' as const },
    take: 1,
    select: { id: true, amount: true, currency: true, validFrom: true },
  },
  capacities: {
    orderBy: { updatedAt: 'desc' as const },
    take: 1,
    select: {
      id: true,
      quantity: true,
      unit: { select: { id: true, name: true, symbol: true } },
    },
  },
  modalities: {
    where: { modality: { isActive: true } },
    select: { modality: { select: { id: true, name: true, slug: true } } },
  },
  availabilityHistory: {
    orderBy: { effectiveFrom: 'desc' as const },
    take: 5,
    select: { status: true, effectiveFrom: true, effectiveTo: true },
  },
}

export interface RawPublicOffer {
  id: string
  declaredOrigin: OfferOrigin
  verifiedOrigin: OfferOrigin | null
  availabilityStatus: AvailabilityStatus
  updatedAt: Date
  product: {
    id: string
    name: string
    slug: string
    category: { id: string; name: string; slug: string }
    unit: { id: string; name: string; symbol: string } | null
  }
  supplier: {
    id: string
    displayName: string
    status: string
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
    verificationCases?: PublicVerificationProjectionInput[]
  }
  prices: Array<{ id: string; amount: unknown; currency: string; validFrom: Date }>
  capacities: Array<{
    id: string
    quantity: unknown
    unit: { id: string; name: string; symbol: string }
  }>
  modalities: Array<{ modality: { id: string; name: string; slug: string } }>
  availabilityHistory?: Array<{
    status: AvailabilityStatus
    effectiveFrom: Date
    effectiveTo: Date | null
  }>
}

export function serializePublicOffer(offer: RawPublicOffer) {
  const latestPrice = offer.prices[0] ?? null
  const latestCapacity = offer.capacities[0] ?? null

  return {
    id: offer.id,
    declaredOrigin: offer.declaredOrigin,
    verifiedOrigin: offer.verifiedOrigin,
    originStatus: offer.verifiedOrigin ? 'VERIFIED' : 'DECLARED',
    availabilityStatus: offer.availabilityStatus,
    updatedAt: offer.updatedAt,
    product: offer.product,
    supplier: {
      id: offer.supplier.id,
      displayName: offer.supplier.displayName,
      contacts: offer.supplier.contacts,
      locations: offer.supplier.locations,
      supplyAreas: offer.supplier.supplyAreas.map((area) => ({
        id: area.id,
        location: area.location,
      })),
      verification: serializePublicVerification(offer.supplier.verificationCases?.[0]),
    },
    price: latestPrice
      ? {
          id: latestPrice.id,
          amount: String(latestPrice.amount),
          currency: latestPrice.currency,
          validFrom: latestPrice.validFrom,
        }
      : null,
    capacity: latestCapacity
      ? {
          id: latestCapacity.id,
          quantity: String(latestCapacity.quantity),
          unit: latestCapacity.unit,
        }
      : null,
    modalities: offer.modalities.map((entry) => entry.modality),
    availabilityHistory: offer.availabilityHistory ?? [],
  }
}
