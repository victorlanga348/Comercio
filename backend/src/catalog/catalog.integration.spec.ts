import { randomUUID } from 'node:crypto'
import { INestApplication, ValidationPipe } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { AdministrativeLocationType, ProductRequestStatus } from '@prisma/client'
import { AppModule } from '../app.module'
import { PrismaService } from '../prisma/prisma.service'

interface AuthUserResponse {
  user: {
    id: string
    email: string
    fullName: string
    status: string
  }
}

interface CategoryResponse {
  id: string
  name: string
  slug: string
  description: string | null
  isActive: boolean
}

interface ProductResponse {
  id: string
  categoryId: string
  name: string
  slug: string
  description: string | null
  isActive: boolean
  category?: {
    id: string
    slug: string
  }
}

interface LocationResponse {
  id: string
  type: AdministrativeLocationType
  name: string
  code: string
  isActive: boolean
}

interface ProductRequestResponse {
  id: string
  requestedById: string | null
  reviewedById: string | null
  name: string
  description: string | null
  status: ProductRequestStatus
  reviewNotes: string | null
  reviewedAt: string | null
  requestedBy?: {
    id: string
    email: string
    fullName: string
  } | null
}

function extractSessionCookie(response: Response): string {
  const headers = response.headers as Headers & { getSetCookie?: () => string[] }
  const setCookie = headers.getSetCookie?.()[0] ?? response.headers.get('set-cookie')
  expect(setCookie).toContain('directorio_session=')
  expect(setCookie).toContain('HttpOnly')
  return setCookie!.split(';')[0]
}

describe('Catalog HTTP flow', () => {
  let app: INestApplication | undefined
  let prisma!: PrismaService
  let baseUrl = ''

  const runId = `${Date.now()}-${randomUUID().slice(0, 8)}`
  const trustedOrigin = 'http://localhost:5173'
  const password = 'correct horse battery staple'
  const memberEmail = `s2-catalog-member-${runId}@example.test`
  const adminEmail = `s2-catalog-admin-${runId}@example.test`

  const categorySlug = `s2-cat-${runId}`
  const productSlug = `s2-prod-${runId}`
  const locationCode = `MZ-T-${randomUUID().slice(0, 10).toUpperCase()}`

  let memberUserId = ''
  let memberCookie = ''
  let adminUserId = ''
  let adminCookie = ''
  let createdAdminRoleId: string | null = null

  const createdUserIds: string[] = []
  const createdCategoryIds: string[] = []
  const createdProductIds: string[] = []
  const createdLocationIds: string[] = []
  const createdProductRequestIds: string[] = []

  async function registerAndLogin(email: string, fullName: string) {
    const registerResponse = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, fullName, password }),
    })
    expect(registerResponse.status).toBe(201)
    const registered = (await registerResponse.json()) as AuthUserResponse
    createdUserIds.push(registered.user.id)

    const loginResponse = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
    expect(loginResponse.status).toBe(200)

    return {
      userId: registered.user.id,
      cookie: extractSessionCookie(loginResponse),
    }
  }

  beforeAll(async () => {
    app = await NestFactory.create(AppModule)
    app.setGlobalPrefix('api')
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    )
    await app.listen(0, '127.0.0.1')
    baseUrl = await app.getUrl()
    prisma = app.get(PrismaService)

    const memberSession = await registerAndLogin(memberEmail, 'S2 Catalog Member')
    memberUserId = memberSession.userId
    memberCookie = memberSession.cookie

    const adminSession = await registerAndLogin(adminEmail, 'S2 Catalog Admin')
    adminUserId = adminSession.userId
    adminCookie = adminSession.cookie

    let adminRole = await prisma.role.findUnique({ where: { code: 'ADMIN' } })
    if (!adminRole) {
      adminRole = await prisma.role.create({
        data: {
          code: 'ADMIN',
          description: 'Administrador do directório',
        },
      })
      createdAdminRoleId = adminRole.id
    }

    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: adminUserId, roleId: adminRole.id } },
      update: {},
      create: { userId: adminUserId, roleId: adminRole.id },
    })
  }, 30_000)

  afterAll(async () => {
    try {
      if (prisma) {
        const entityIds = [
          ...createdProductIds,
          ...createdCategoryIds,
          ...createdLocationIds,
          ...createdProductRequestIds,
          ...createdUserIds,
        ]

        if (createdUserIds.length > 0 || entityIds.length > 0) {
          await prisma.auditLog.deleteMany({
            where: {
              OR: [
                ...(createdUserIds.length > 0 ? [{ actorUserId: { in: createdUserIds } }] : []),
                ...(entityIds.length > 0 ? [{ entityId: { in: entityIds } }] : []),
              ],
            },
          })
        }

        if (createdProductRequestIds.length > 0) {
          await prisma.productRequest.deleteMany({
            where: { id: { in: createdProductRequestIds } },
          })
        }

        await prisma.product.deleteMany({
          where: {
            OR: [
              ...(createdProductIds.length > 0 ? [{ id: { in: createdProductIds } }] : []),
              { slug: productSlug },
            ],
          },
        })

        await prisma.category.deleteMany({
          where: {
            OR: [
              ...(createdCategoryIds.length > 0 ? [{ id: { in: createdCategoryIds } }] : []),
              { slug: categorySlug },
            ],
          },
        })

        await prisma.administrativeLocation.deleteMany({
          where: {
            OR: [
              ...(createdLocationIds.length > 0 ? [{ id: { in: createdLocationIds } }] : []),
              { code: locationCode },
            ],
          },
        })

        await prisma.user.deleteMany({
          where: { email: { in: [memberEmail, adminEmail] } },
        })

        if (createdAdminRoleId) {
          await prisma.role.deleteMany({ where: { id: createdAdminRoleId } })
        }
      }
    } finally {
      if (app) {
        await app.close()
      }
    }
  })

  it('allows public reading of categories, products and administrative locations', async () => {
    const categoryName = `Categoria S2 ${runId}`
    const createCategoryResponse = await fetch(`${baseUrl}/api/catalog/categories`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: adminCookie,
        origin: trustedOrigin,
      },
      body: JSON.stringify({
        name: categoryName,
        slug: categorySlug,
        description: 'Categoria criada no teste HTTP do catálogo',
      }),
    })
    expect(createCategoryResponse.status).toBe(201)
    const createdCategory = (await createCategoryResponse.json()) as CategoryResponse
    createdCategoryIds.push(createdCategory.id)

    const productName = `Produto S2 ${runId}`
    const createProductResponse = await fetch(`${baseUrl}/api/catalog/products`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: adminCookie,
        origin: trustedOrigin,
      },
      body: JSON.stringify({
        categoryId: createdCategory.id,
        name: productName,
        slug: productSlug,
        description: 'Produto criado no teste HTTP do catálogo',
      }),
    })
    expect(createProductResponse.status).toBe(201)
    const createdProduct = (await createProductResponse.json()) as ProductResponse
    createdProductIds.push(createdProduct.id)

    const locationName = `Província S2 ${runId}`
    const createLocationResponse = await fetch(`${baseUrl}/api/catalog/locations`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: adminCookie,
        origin: trustedOrigin,
      },
      body: JSON.stringify({
        type: AdministrativeLocationType.PROVINCE,
        name: locationName,
        code: locationCode,
      }),
    })
    expect(createLocationResponse.status).toBe(201)
    const createdLocation = (await createLocationResponse.json()) as LocationResponse
    createdLocationIds.push(createdLocation.id)

    const categoriesResponse = await fetch(`${baseUrl}/api/catalog/categories`)
    expect(categoriesResponse.status).toBe(200)
    const categories = (await categoriesResponse.json()) as CategoryResponse[]
    expect(categories).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: createdCategory.id,
          name: categoryName,
          slug: categorySlug,
          isActive: true,
        }),
      ]),
    )

    const productsResponse = await fetch(`${baseUrl}/api/catalog/products`)
    expect(productsResponse.status).toBe(200)
    const products = (await productsResponse.json()) as ProductResponse[]
    expect(products).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: createdProduct.id,
          categoryId: createdCategory.id,
          name: productName,
          slug: productSlug,
          isActive: true,
          category: expect.objectContaining({
            id: createdCategory.id,
            slug: categorySlug,
          }),
        }),
      ]),
    )

    const locationsResponse = await fetch(`${baseUrl}/api/catalog/locations`)
    expect(locationsResponse.status).toBe(200)
    const locations = (await locationsResponse.json()) as LocationResponse[]
    expect(locations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: createdLocation.id,
          type: AdministrativeLocationType.PROVINCE,
          name: locationName,
          code: locationCode,
          isActive: true,
        }),
      ]),
    )

    const duplicateCategoryResponse = await fetch(`${baseUrl}/api/catalog/categories`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: adminCookie,
        origin: trustedOrigin,
      },
      body: JSON.stringify({
        name: 'Duplicada',
        slug: categorySlug,
      }),
    })
    expect(duplicateCategoryResponse.status).toBe(409)

    const invalidFkProductResponse = await fetch(`${baseUrl}/api/catalog/products`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: adminCookie,
        origin: trustedOrigin,
      },
      body: JSON.stringify({
        categoryId: randomUUID(),
        name: 'Produto FK invalida',
        slug: `s2-bad-fk-${runId}`,
      }),
    })
    expect(invalidFkProductResponse.status).toBe(400)
  }, 30_000)

  it('handles an authenticated product request and approved administrative review', async () => {
    const requestName = `Pedido Produto S2 ${runId}`
    const requestDescription = 'Produto alimentar sugerido no teste de integração HTTP'

    const unauthenticatedRequest = await fetch(`${baseUrl}/api/catalog/product-requests`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: requestName,
        description: requestDescription,
      }),
    })
    expect(unauthenticatedRequest.status).toBe(401)

    const createRequestResponse = await fetch(`${baseUrl}/api/catalog/product-requests`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: memberCookie,
        origin: trustedOrigin,
      },
      body: JSON.stringify({
        name: requestName,
        description: requestDescription,
      }),
    })
    expect(createRequestResponse.status).toBe(201)
    const createdRequest = (await createRequestResponse.json()) as ProductRequestResponse
    createdProductRequestIds.push(createdRequest.id)

    expect(createdRequest).toMatchObject({
      name: requestName,
      description: requestDescription,
      status: ProductRequestStatus.PENDING,
      requestedById: memberUserId,
    })

    const listRequestsResponse = await fetch(`${baseUrl}/api/catalog/product-requests`, {
      headers: { cookie: adminCookie },
    })
    expect(listRequestsResponse.status).toBe(200)
    const listedRequests = (await listRequestsResponse.json()) as ProductRequestResponse[]
    expect(listedRequests).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: createdRequest.id,
          status: ProductRequestStatus.PENDING,
          requestedBy: expect.objectContaining({
            id: memberUserId,
            email: memberEmail,
          }),
        }),
      ]),
    )

    const reviewNotes = `Aprovado em revisão administrativa ${runId}`
    const approveResponse = await fetch(
      `${baseUrl}/api/catalog/product-requests/${createdRequest.id}`,
      {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json',
          cookie: adminCookie,
          origin: trustedOrigin,
        },
        body: JSON.stringify({
          status: ProductRequestStatus.APPROVED,
          reviewNotes,
        }),
      },
    )
    expect(approveResponse.status).toBe(200)
    const reviewedRequest = (await approveResponse.json()) as ProductRequestResponse
    expect(reviewedRequest).toMatchObject({
      id: createdRequest.id,
      status: ProductRequestStatus.APPROVED,
      reviewNotes,
      reviewedById: adminUserId,
    })
    expect(reviewedRequest.reviewedAt).toBeTruthy()

    const pendingReviewResponse = await fetch(
      `${baseUrl}/api/catalog/product-requests/${createdRequest.id}`,
      {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json',
          cookie: adminCookie,
          origin: trustedOrigin,
        },
        body: JSON.stringify({
          status: ProductRequestStatus.PENDING,
        }),
      },
    )
    expect(pendingReviewResponse.status).toBe(400)

    const duplicateReviewResponse = await fetch(
      `${baseUrl}/api/catalog/product-requests/${createdRequest.id}`,
      {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json',
          cookie: adminCookie,
          origin: trustedOrigin,
        },
        body: JSON.stringify({
          status: ProductRequestStatus.REJECTED,
        }),
      },
    )
    expect(duplicateReviewResponse.status).toBe(409)
  }, 30_000)

  it('rejects non-administrator access to administrative catalog operations', async () => {
    const createRequestResponse = await fetch(`${baseUrl}/api/catalog/product-requests`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: memberCookie,
        origin: trustedOrigin,
      },
      body: JSON.stringify({
        name: `Pedido Rejeicao Admin ${runId}`,
        description: 'Pedido criado para validar bloqueio de revisão por não administrador',
      }),
    })
    expect(createRequestResponse.status).toBe(201)
    const createdRequest = (await createRequestResponse.json()) as ProductRequestResponse
    createdProductRequestIds.push(createdRequest.id)

    const createCategoryResponse = await fetch(`${baseUrl}/api/catalog/categories`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: memberCookie,
        origin: trustedOrigin,
      },
      body: JSON.stringify({
        name: `Categoria Proibida ${runId}`,
        slug: `s2-forbidden-cat-${runId}`,
      }),
    })
    expect(createCategoryResponse.status).toBe(403)

    const createProductResponse = await fetch(`${baseUrl}/api/catalog/products`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: memberCookie,
        origin: trustedOrigin,
      },
      body: JSON.stringify({
        categoryId: randomUUID(),
        name: `Produto Proibido ${runId}`,
        slug: `s2-forbidden-prod-${runId}`,
      }),
    })
    expect(createProductResponse.status).toBe(403)

    const createLocationResponse = await fetch(`${baseUrl}/api/catalog/locations`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: memberCookie,
        origin: trustedOrigin,
      },
      body: JSON.stringify({
        type: AdministrativeLocationType.PROVINCE,
        name: `Localidade Proibida ${runId}`,
        code: `MZ-F-${randomUUID().slice(0, 10).toUpperCase()}`,
      }),
    })
    expect(createLocationResponse.status).toBe(403)

    const listRequestsResponse = await fetch(`${baseUrl}/api/catalog/product-requests`, {
      headers: { cookie: memberCookie },
    })
    expect(listRequestsResponse.status).toBe(403)

    const reviewRequestResponse = await fetch(
      `${baseUrl}/api/catalog/product-requests/${createdRequest.id}`,
      {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json',
          cookie: memberCookie,
          origin: trustedOrigin,
        },
        body: JSON.stringify({
          status: ProductRequestStatus.APPROVED,
          reviewNotes: 'Tentativa sem privilégios administrativos',
        }),
      },
    )
    expect(reviewRequestResponse.status).toBe(403)
  }, 30_000)
})
