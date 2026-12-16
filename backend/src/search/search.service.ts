import { Injectable } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import {
  PUBLIC_OFFER_SELECT,
  RawPublicOffer,
  serializePublicOffer,
} from '../offers/public-offer.serializer'
import { PrismaService } from '../prisma/prisma.service'
import { SearchOffersQueryDto } from './dto/search-offers-query.dto'

interface HierarchyNode {
  id: string
  parentId: string | null
}

const DEFAULT_PAGE = 1
const DEFAULT_PAGE_SIZE = 20
const MAX_PAGE_SIZE = 50
const RANKING_POLICY_RELEVANCE = 'national-priority-v1'
const RANKING_POLICY_UPDATED_AT = 'updated-at-desc-v1'

@Injectable()
export class SearchService {
  constructor(private readonly prisma: PrismaService) {}

  async search(query: SearchOffersQueryDto) {
    const page = Math.max(DEFAULT_PAGE, query.page ?? DEFAULT_PAGE)
    const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, query.pageSize ?? DEFAULT_PAGE_SIZE))
    const offset = (page - 1) * pageSize
    const sort = query.sort ?? 'relevance'

    const rankingPolicy =
      sort === 'updatedAt' ? RANKING_POLICY_UPDATED_AT : RANKING_POLICY_RELEVANCE

    const [categoryIds, locationIds, supplyAreaIds] = await Promise.all([
      query.categoryId ? this.expandCategoryIds(query.categoryId) : Promise.resolve(undefined),
      query.locationId ? this.expandLocationIds(query.locationId) : Promise.resolve(undefined),
      query.supplyAreaLocationId
        ? this.expandLocationIds(query.supplyAreaLocationId)
        : Promise.resolve(undefined),
    ])

    const whereSql = this.buildWhereClause(query, categoryIds, locationIds, supplyAreaIds)
    const orderSql = this.buildOrderClause(query.q?.trim(), sort)

    const countRows = await this.prisma.$queryRaw<Array<{ total: bigint | number }>>(
      Prisma.sql`
        SELECT COUNT(*)::bigint AS total
        FROM supplier_products sp
        INNER JOIN suppliers s ON s.id = sp.supplier_id
        INNER JOIN products p ON p.id = sp.product_id
        INNER JOIN categories c ON c.id = p.category_id
        WHERE ${whereSql}
      `,
    )

    const total = Number(countRows[0]?.total ?? 0)
    if (total === 0) {
      return {
        items: [],
        total: 0,
        page,
        pageSize,
        hasNext: false,
        rankingPolicy,
      }
    }

    const idRows = await this.prisma.$queryRaw<Array<{ id: string }>>(
      Prisma.sql`
        SELECT sp.id
        FROM supplier_products sp
        INNER JOIN suppliers s ON s.id = sp.supplier_id
        INNER JOIN products p ON p.id = sp.product_id
        INNER JOIN categories c ON c.id = p.category_id
        WHERE ${whereSql}
        ORDER BY ${orderSql}
        LIMIT ${pageSize}
        OFFSET ${offset}
      `,
    )

    if (idRows.length === 0) {
      return {
        items: [],
        total,
        page,
        pageSize,
        hasNext: page * pageSize < total,
        rankingPolicy,
      }
    }

    const orderedIds = idRows.map((row) => row.id)
    const rawOffers = await this.prisma.supplierProduct.findMany({
      where: { id: { in: orderedIds } },
      select: PUBLIC_OFFER_SELECT,
    })

    const offerMap = new Map(
      rawOffers.map((offer) => [offer.id, serializePublicOffer(offer as unknown as RawPublicOffer)]),
    )
    const items = orderedIds
      .map((id) => offerMap.get(id))
      .filter((item): item is NonNullable<typeof item> => item !== undefined)

    return {
      items,
      total,
      page,
      pageSize,
      hasNext: page * pageSize < total,
      rankingPolicy,
    }
  }

  private buildWhereClause(
    query: SearchOffersQueryDto,
    categoryIds?: string[],
    locationIds?: string[],
    supplyAreaIds?: string[],
  ): Prisma.Sql {
    const conditions: Prisma.Sql[] = [
      Prisma.sql`s.status = 'APPROVED'`,
      Prisma.sql`sp.archived_at IS NULL`,
      Prisma.sql`p.is_active = true`,
      Prisma.sql`c.is_active = true`,
    ]

    const q = query.q?.trim()
    if (q) {
      const pattern = `%${this.escapeLike(q)}%`
      conditions.push(
        Prisma.sql`(p.name ILIKE ${pattern} ESCAPE '\\' OR c.name ILIKE ${pattern} ESCAPE '\\' OR s.display_name ILIKE ${pattern} ESCAPE '\\')`,
      )
    }

    if (query.supplierId) {
      conditions.push(Prisma.sql`sp.supplier_id = ${query.supplierId}::uuid`)
    }
    if (query.productId) {
      conditions.push(Prisma.sql`sp.product_id = ${query.productId}::uuid`)
    }
    if (categoryIds) {
      conditions.push(Prisma.sql`p.category_id IN (${this.uuidJoin(categoryIds)})`)
    }
    if (locationIds) {
      conditions.push(
        Prisma.sql`EXISTS (
          SELECT 1
          FROM supplier_locations sl
          WHERE sl.supplier_id = s.id
            AND sl.is_public = true
            AND sl.location_id IN (${this.uuidJoin(locationIds)})
        )`,
      )
    }
    if (supplyAreaIds) {
      conditions.push(
        Prisma.sql`EXISTS (
          SELECT 1
          FROM supplier_supply_areas sa
          WHERE sa.supplier_id = s.id
            AND sa.location_id IN (${this.uuidJoin(supplyAreaIds)})
        )`,
      )
    }
    if (query.origin) {
      conditions.push(
        Prisma.sql`COALESCE(sp.verified_origin, sp.declared_origin) = ${query.origin}::"OfferOrigin"`,
      )
    }
    if (query.availability) {
      conditions.push(
        Prisma.sql`sp.availability_status = ${query.availability}::"AvailabilityStatus"`,
      )
    }

    return Prisma.join(conditions, ' AND ')
  }

  private buildOrderClause(q: string | undefined, sort: 'relevance' | 'updatedAt'): Prisma.Sql {
    if (sort === 'updatedAt') {
      return Prisma.sql`sp.updated_at DESC, sp.id ASC`
    }

    const qMatchExpr = q
      ? Prisma.sql`
          CASE
            WHEN LOWER(p.name) = LOWER(${q}) THEN 3
            WHEN p.name ILIKE ${`${this.escapeLike(q)}%`} ESCAPE '\\' THEN 2
            ELSE 1
          END DESC,
        `
      : Prisma.empty

    return Prisma.sql`
      ${qMatchExpr}
      CASE
        WHEN sp.verified_origin = 'NATIONAL' THEN 5
        WHEN sp.verified_origin IS NULL AND sp.declared_origin = 'NATIONAL' THEN 4
        WHEN COALESCE(sp.verified_origin, sp.declared_origin) = 'MIXED' THEN 3
        WHEN COALESCE(sp.verified_origin, sp.declared_origin) = 'IMPORTED' THEN 2
        ELSE 1
      END DESC,
      CASE
        WHEN sp.availability_status = 'AVAILABLE' THEN 3
        WHEN sp.availability_status = 'UNKNOWN' THEN 2
        ELSE 1
      END DESC,
      sp.updated_at DESC,
      sp.id ASC
    `
  }

  private escapeLike(value: string): string {
    return value.replace(/[\\%_]/g, (match) => `\\${match}`)
  }

  private uuidJoin(ids: string[]): Prisma.Sql {
    return Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`))
  }

  private async expandCategoryIds(rootId: string): Promise<string[]> {
    const nodes = await this.prisma.category.findMany({
      where: { isActive: true },
      select: { id: true, parentId: true },
    })
    return this.expandDescendantIds(nodes, rootId)
  }

  private async expandLocationIds(rootId: string): Promise<string[]> {
    const nodes = await this.prisma.administrativeLocation.findMany({
      where: { isActive: true },
      select: { id: true, parentId: true },
    })
    return this.expandDescendantIds(nodes, rootId)
  }

  private expandDescendantIds(nodes: HierarchyNode[], rootId: string): string[] {
    const childrenByParent = new Map<string, string[]>()
    for (const node of nodes) {
      if (!node.parentId) continue
      const siblings = childrenByParent.get(node.parentId) ?? []
      siblings.push(node.id)
      childrenByParent.set(node.parentId, siblings)
    }

    const visited = new Set<string>([rootId])
    const queue = [rootId]
    while (queue.length > 0) {
      const current = queue.shift()!
      for (const childId of childrenByParent.get(current) ?? []) {
        if (!visited.has(childId)) {
          visited.add(childId)
          queue.push(childId)
        }
      }
    }

    return Array.from(visited)
  }
}
