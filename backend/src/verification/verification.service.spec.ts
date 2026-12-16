import {
  BadRequestException,
  ForbiddenException,
  InternalServerErrorException,
} from '@nestjs/common'
import { createHash } from 'node:crypto'
import { VerificationService } from './verification.service'

describe('VerificationService', () => {
  const storage = {
    put: jest.fn(),
    get: jest.fn(),
    delete: jest.fn(),
  }

  const prisma = {
    userRole: { findFirst: jest.fn() },
    supplierMembership: { findFirst: jest.fn() },
    supplier: { findUnique: jest.fn() },
    storedFile: { create: jest.fn() },
    verificationCase: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    verificationDocument: { create: jest.fn(), findUnique: jest.fn() },
    verificationCheck: { create: jest.fn() },
    verificationDecision: { create: jest.fn() },
    auditLog: { create: jest.fn() },
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
  }

  beforeEach(() => {
    jest.clearAllMocks()
    prisma.$transaction.mockImplementation(async (callback: (tx: typeof prisma) => unknown) =>
      callback(prisma),
    )
  })

  it('isolates supplier verification access and rejects cross-supplier document submission', async () => {
    prisma.userRole.findFirst.mockResolvedValue(null)
    prisma.supplierMembership.findFirst.mockResolvedValue(null)
    const service = new VerificationService(prisma as never, storage as never)

    await expect(service.getSupplierVerification('user-2', 'supplier-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    )

    await expect(
      service.submitDocument(
        'user-2',
        'supplier-1',
        {
          originalname: 'alvara.pdf',
          mimetype: 'application/pdf',
          size: 9,
          buffer: Buffer.from('%PDF-1.7\n'),
        },
        { documentType: 'TAX_OR_LICENSE' },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException)
    expect(storage.put).not.toHaveBeenCalled()
  })

  it('stores document privately, opens/updates active verification case, appends SUBMIT decision, and audits', async () => {
    prisma.userRole.findFirst.mockResolvedValue(null)
    prisma.supplierMembership.findFirst.mockResolvedValue({ role: 'OWNER', status: 'ACTIVE' })
    prisma.supplier.findUnique.mockResolvedValue({ id: 'supplier-1', status: 'APPROVED' })
    storage.put.mockResolvedValue({
      storageKey: 'key-1',
      sizeBytes: 9,
      checksumSha256: 'a'.repeat(64),
    })
    prisma.verificationCase.findFirst.mockResolvedValue(null)
    prisma.verificationCase.create.mockResolvedValue({
      id: 'case-1',
      supplierId: 'supplier-1',
      status: 'REGISTERED',
    })
    prisma.storedFile.create.mockResolvedValue({ id: 'file-1', storageKey: 'key-1' })
    prisma.verificationDocument.create.mockResolvedValue({ id: 'doc-1' })
    prisma.verificationCase.update.mockResolvedValue({
      id: 'case-1',
      status: 'DOCUMENTS_SUBMITTED',
    })
    prisma.verificationCase.findUnique.mockResolvedValue({
      id: 'case-1',
      status: 'DOCUMENTS_SUBMITTED',
      documents: [],
      checks: [],
      decisions: [],
    })

    const service = new VerificationService(prisma as never, storage as never)
    const result = await service.submitDocument(
      'user-1',
      'supplier-1',
      {
        originalname: 'alvara.pdf',
        mimetype: 'application/pdf',
        size: 9,
        buffer: Buffer.from('%PDF-1.7\n'),
      },
      { documentType: 'TAX_OR_LICENSE' },
    )

    expect(result).toMatchObject({ id: 'case-1', status: 'DOCUMENTS_SUBMITTED' })
    expect(storage.put).toHaveBeenCalledTimes(1)
    expect(prisma.verificationDecision.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          verificationCaseId: 'case-1',
          decisionType: 'SUBMIT',
          toStatus: 'DOCUMENTS_SUBMITTED',
        }),
      }),
    )
    expect(prisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'VERIFICATION_DOCUMENT_SUBMITTED' }),
      }),
    )
  })

  it('restricts verifier decisions and checks to ADMIN/MODERATOR, locks row FOR UPDATE, and preserves history', async () => {
    prisma.userRole.findFirst.mockResolvedValueOnce(null)
    const service = new VerificationService(prisma as never, storage as never)

    await expect(
      service.decide('user-1', 'case-1', { decisionType: 'APPROVE', reason: 'Documentos ok' }),
    ).rejects.toBeInstanceOf(ForbiddenException)

    prisma.userRole.findFirst.mockResolvedValue({ role: { code: 'MODERATOR' } })
    prisma.$queryRaw.mockResolvedValue([{ id: 'case-1', status: 'DOCUMENTS_SUBMITTED' }])

    await expect(
      service.decide('mod-1', 'case-1', { decisionType: 'APPROVE', reason: 'Sem análise prévia' }),
    ).rejects.toBeInstanceOf(BadRequestException)

    prisma.$queryRaw.mockResolvedValue([{ id: 'case-1', status: 'UNDER_REVIEW' }])
    prisma.verificationCase.update.mockResolvedValue({ id: 'case-1', status: 'VERIFIED' })
    prisma.verificationCase.findUnique.mockResolvedValue({ id: 'case-1', status: 'VERIFIED' })

    await expect(
      service.decide('mod-1', 'case-1', { decisionType: 'APPROVE', reason: 'Documentação válida' }),
    ).resolves.toMatchObject({ status: 'VERIFIED' })

    expect(prisma.$queryRaw).toHaveBeenCalled()
    expect(prisma.verificationDecision.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          decisionType: 'APPROVE',
          fromStatus: 'UNDER_REVIEW',
          toStatus: 'VERIFIED',
          decidedById: 'mod-1',
        }),
      }),
    )
    expect(prisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'VERIFICATION_DECISION_APPROVE' }),
      }),
    )
  })

  it('enforces download authorization and reopens active verification case atomically on critical change', async () => {
    const pdfPayload = Buffer.from('%PDF-1.7\n')
    const validSha256 = createHash('sha256').update(pdfPayload).digest('hex')
    prisma.verificationDocument.findUnique.mockResolvedValue({
      id: 'doc-1',
      verificationCase: { supplierId: 'supplier-1' },
      storedFile: {
        storageKey: '11111111-1111-4111-8111-111111111111',
        mimeType: 'application/pdf',
        originalName: 'alvara.pdf',
        checksumSha256: validSha256,
      },
    })
    prisma.userRole.findFirst.mockResolvedValueOnce(null)
    prisma.supplierMembership.findFirst.mockResolvedValueOnce(null)

    const service = new VerificationService(prisma as never, storage as never)
    await expect(service.downloadDocument('user-2', 'doc-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    )

    prisma.userRole.findFirst.mockResolvedValueOnce({ role: { code: 'MODERATOR' } })
    storage.get.mockResolvedValueOnce(pdfPayload)
    const file = await service.downloadDocument('mod-1', 'doc-1')
    expect(file.mimeType).toBe('application/pdf')

    prisma.userRole.findFirst.mockResolvedValueOnce({ role: { code: 'MODERATOR' } })
    storage.get.mockResolvedValueOnce(Buffer.from('%PDF-1.7-corrupted'))
    await expect(service.downloadDocument('mod-1', 'doc-1')).rejects.toBeInstanceOf(
      InternalServerErrorException,
    )

    prisma.userRole.findFirst.mockResolvedValue({ role: { code: 'MODERATOR' } })
    prisma.$queryRaw.mockResolvedValueOnce([{ id: 'case-1', status: 'VERIFIED' }])
    await expect(
      service.addCheck('mod-1', 'case-1', { code: 'LATE_CHECK', result: 'PASS' }),
    ).rejects.toBeInstanceOf(BadRequestException)

    prisma.$queryRaw.mockResolvedValueOnce([{ id: 'case-1', status: 'VERIFIED' }])
    await service.reopenForCriticalChangeInTx(
      prisma as never,
      'admin-1',
      'supplier-1',
      'Alteração crítica de identidade',
    )
    expect(prisma.verificationCase.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'case-1' },
        data: expect.objectContaining({ status: 'PENDING_UPDATE' }),
      }),
    )
    expect(prisma.verificationDecision.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          decisionType: 'REOPEN',
          fromStatus: 'VERIFIED',
          toStatus: 'PENDING_UPDATE',
        }),
      }),
    )

    jest.clearAllMocks()
    prisma.$queryRaw.mockResolvedValueOnce([{ id: 'case-2', status: 'SUSPENDED' }])
    await service.reopenForCriticalChangeInTx(
      prisma as never,
      'admin-1',
      'supplier-2',
      'Alteração crítica de identidade',
    )
    expect(prisma.verificationCase.update).not.toHaveBeenCalled()
    expect(prisma.verificationDecision.create).not.toHaveBeenCalled()
  })
})
