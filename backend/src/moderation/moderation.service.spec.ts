import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common'
import { ModerationService } from './moderation.service'

describe('ModerationService', () => {
  const buildPrismaMock = () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      $executeRaw: jest.fn().mockResolvedValue(1),
      report: {
        count: jest.fn().mockResolvedValue(0),
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
        update: jest.fn(),
      },
      reportEvidence: {
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn(),
      },
      auditLog: { create: jest.fn() },
      notification: { create: jest.fn(), createMany: jest.fn() },
      moderationAction: { create: jest.fn() },
      supplier: { findUnique: jest.fn(), updateMany: jest.fn() },
    }
    const prisma = {
      supplier: { findUnique: jest.fn() },
      report: { findUnique: jest.fn(), findMany: jest.fn() },
      userRole: { findFirst: jest.fn().mockResolvedValue(null) },
      supplierMembership: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn((cb: (client: typeof tx) => unknown) => cb(tx)),
    }
    return { prisma, tx }
  }

  const buildStorageMock = () => ({
    put: jest.fn(),
    get: jest.fn(),
    delete: jest.fn().mockResolvedValue(undefined),
  })

  it('rejects report submission with 429 when reporter exceeds 5 reports in 1 hour', async () => {
    const { prisma, tx } = buildPrismaMock()
    prisma.supplier.findUnique.mockResolvedValue({ id: 'sup-1' })
    tx.report.count.mockResolvedValue(5)
    const service = new ModerationService(prisma as never, buildStorageMock() as never)

    await expect(
      service.createReport('user-1', {
        supplierId: 'sup-1',
        reason: 'FALSE_OR_MISLEADING_INFO',
        description: 'Informação enganosa repetida no perfil.',
      }),
    ).rejects.toThrow(
      new HttpException(
        'Limite de submissão de denúncias atingido. Tente novamente mais tarde.',
        HttpStatus.TOO_MANY_REQUESTS,
      ),
    )
  })

  it('rejects duplicate or cooldown-blocked report with 409 Conflict', async () => {
    const { prisma, tx } = buildPrismaMock()
    prisma.supplier.findUnique.mockResolvedValue({ id: 'sup-1' })
    tx.report.count.mockResolvedValue(1)
    tx.report.findFirst.mockResolvedValueOnce({ id: 'existing-active' })
    const service = new ModerationService(prisma as never, buildStorageMock() as never)

    await expect(
      service.createReport('user-1', {
        supplierId: 'sup-1',
        reason: 'FALSE_OR_MISLEADING_INFO',
        description: 'Informação enganosa repetida no perfil.',
      }),
    ).rejects.toThrow(ConflictException)

    tx.report.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'cooldown-hit' })
    await expect(
      service.createReport('user-1', {
        supplierId: 'sup-1',
        reason: 'FALSE_OR_MISLEADING_INFO',
        description: 'Outra descrição no mesmo período de cooldown.',
      }),
    ).rejects.toThrow(ConflictException)
  })

  it('rejects uploading more than 5 evidence files per report', async () => {
    const { prisma, tx } = buildPrismaMock()
    tx.$queryRaw.mockResolvedValue([
      {
        id: 'rep-1',
        reporter_id: 'user-1',
        status: 'SUBMITTED',
      },
    ])
    tx.reportEvidence.count.mockResolvedValue(5)
    const service = new ModerationService(prisma as never, buildStorageMock() as never)

    const validPdf = {
      originalname: 'evidencia.pdf',
      mimetype: 'application/pdf',
      size: 16,
      buffer: Buffer.from('%PDF-1.4\nconteudo'),
    }

    await expect(service.uploadEvidence('user-1', 'rep-1', validPdf)).rejects.toThrow(
      BadRequestException,
    )
  })

  it('forbids MODERATOR from reactivating a suspended supplier directly (ADMIN only)', async () => {
    const { prisma } = buildPrismaMock()
    prisma.userRole.findFirst.mockResolvedValue(null)
    const service = new ModerationService(prisma as never, buildStorageMock() as never)

    await expect(
      service.reactivateSupplier('mod-1', 'sup-1', {
        reason: 'Tentativa de reactivação por moderador.',
      }),
    ).rejects.toThrow(ForbiddenException)
  })

  it('hides non-notified report from target supplier with 404 NotFoundException', async () => {
    const { prisma } = buildPrismaMock()
    prisma.report.findUnique.mockResolvedValue({
      id: 'rep-1',
      reporterId: 'other-reporter',
      supplierId: 'sup-1',
      supplierNotifiedAt: null,
      evidence: [],
      investigations: [],
      responses: [],
      moderationActions: [],
    })
    prisma.userRole.findFirst.mockResolvedValue(null)
    prisma.supplierMembership.findFirst.mockResolvedValue({ id: 'mem-1', role: 'OWNER' })
    const service = new ModerationService(prisma as never, buildStorageMock() as never)

    await expect(service.getReportForActor('supplier-user', 'rep-1')).rejects.toThrow(
      NotFoundException,
    )
  })
})
