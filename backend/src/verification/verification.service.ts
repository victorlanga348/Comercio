import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common'
import { Prisma, VerificationStatus } from '@prisma/client'
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto'
import { hasVerifierRole } from '../common/authorization'
import { isPrismaKnownError } from '../common/prisma-errors'
import { PrismaService } from '../prisma/prisma.service'
import {
  PRIVATE_FILE_STORAGE,
  PrivateFileStoragePort,
  sanitizeOriginalFileName,
  UploadedVerificationFile,
  validateVerificationUpload,
} from '../storage/private-file-storage.port'
import { CreateCheckDto } from './dto/create-check.dto'
import { DecideVerificationDto } from './dto/decide-verification.dto'
import { SubmitDocumentDto } from './dto/submit-document.dto'
import { assertVerificationTransition } from './verification-state-machine'

const SUPPLIER_CASE_INCLUDE = {
  documents: {
    orderBy: { submittedAt: 'desc' as const },
    select: {
      id: true,
      documentType: true,
      submittedAt: true,
      validUntil: true,
      storedFile: {
        select: {
          id: true,
          originalName: true,
          mimeType: true,
          sizeBytes: true,
          checksumSha256: true,
          createdAt: true,
        },
      },
    },
  },
  checks: {
    orderBy: { checkedAt: 'desc' as const },
    select: {
      id: true,
      verificationDocumentId: true,
      code: true,
      result: true,
      checkedAt: true,
    },
  },
  decisions: {
    orderBy: { decidedAt: 'desc' as const },
    select: {
      id: true,
      decisionType: true,
      fromStatus: true,
      toStatus: true,
      reason: true,
      decidedAt: true,
    },
  },
}

const VERIFIER_CASE_INCLUDE = {
  supplier: { select: { id: true, displayName: true, status: true } },
  documents: {
    orderBy: { submittedAt: 'desc' as const },
    select: {
      id: true,
      documentType: true,
      submittedAt: true,
      validUntil: true,
      submittedById: true,
      storedFile: {
        select: {
          id: true,
          originalName: true,
          mimeType: true,
          sizeBytes: true,
          checksumSha256: true,
          createdAt: true,
        },
      },
    },
  },
  checks: {
    orderBy: { checkedAt: 'desc' as const },
    select: {
      id: true,
      verificationDocumentId: true,
      code: true,
      result: true,
      notes: true,
      checkedById: true,
      checkedAt: true,
    },
  },
  decisions: {
    orderBy: { decidedAt: 'desc' as const },
    select: {
      id: true,
      decisionType: true,
      fromStatus: true,
      toStatus: true,
      reason: true,
      decidedById: true,
      decidedAt: true,
    },
  },
}

@Injectable()
export class VerificationService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(PRIVATE_FILE_STORAGE)
    private readonly storage: PrivateFileStoragePort,
  ) {}

  async getSupplierVerification(actorUserId: string, supplierId: string) {
    const isVerifier = await hasVerifierRole(this.prisma, actorUserId)
    if (!isVerifier) {
      await this.assertSupplierManager(actorUserId, supplierId)
    }

    const activeCase = await this.prisma.verificationCase.findFirst({
      where: { supplierId, isActive: true },
      include: isVerifier ? VERIFIER_CASE_INCLUDE : SUPPLIER_CASE_INCLUDE,
    })

    if (!activeCase) {
      return { status: 'REGISTERED' as VerificationStatus, case: null }
    }

    return { status: activeCase.status, case: activeCase }
  }

  async submitDocument(
    actorUserId: string,
    supplierId: string,
    file: UploadedVerificationFile | undefined,
    input: SubmitDocumentDto,
  ) {
    await this.assertCanManageSupplierVerification(actorUserId, supplierId)

    const supplier = await this.prisma.supplier.findUnique({
      where: { id: supplierId },
      select: { id: true, status: true },
    })
    if (!supplier) throw new NotFoundException('Fornecedor não encontrado.')
    if (supplier.status === 'SUSPENDED') {
      throw new BadRequestException('Fornecedores suspensos não podem submeter documentos.')
    }

    validateVerificationUpload(file)
    const upload = file!
    const storageKey = randomUUID()
    const normalizedMime = upload.mimetype.trim().toLowerCase()
    const safeName = sanitizeOriginalFileName(upload.originalname)

    const stored = await this.storage.put({
      key: storageKey,
      buffer: upload.buffer,
      mimeType: normalizedMime,
    })

    let verificationCaseId: string
    try {
      verificationCaseId = await this.prisma.$transaction(async (tx) => {
        let activeCase = await tx.verificationCase.findFirst({
          where: { supplierId, isActive: true },
          select: { id: true, status: true },
        })

        if (!activeCase) {
          try {
            activeCase = await tx.verificationCase.create({
              data: { supplierId, status: 'REGISTERED', isActive: true },
              select: { id: true, status: true },
            })
          } catch (error) {
            if (isPrismaKnownError(error, 'P2002')) {
              throw new ConflictException(
                'Conflito concorrente ao iniciar processo de verificação. Tente novamente.',
              )
            }
            throw error
          }
        } else {
          const locked = await tx.$queryRaw<Array<{ id: string; status: VerificationStatus }>>`
            SELECT id, status
            FROM verification_cases
            WHERE id = ${activeCase.id}::uuid
            FOR UPDATE
          `
          if (locked.length > 0) {
            activeCase = locked[0]
          }
        }

        const nextStatus = assertVerificationTransition(activeCase.status, 'SUBMIT')

        const storedFile = await tx.storedFile.create({
          data: {
            storageKey: stored.storageKey,
            originalName: safeName,
            mimeType: normalizedMime,
            sizeBytes: stored.sizeBytes,
            checksumSha256: stored.checksumSha256,
            createdById: actorUserId,
          },
        })

        const doc = await tx.verificationDocument.create({
          data: {
            verificationCaseId: activeCase.id,
            storedFileId: storedFile.id,
            documentType: input.documentType,
            submittedById: actorUserId,
            ...(input.validUntil ? { validUntil: new Date(input.validUntil) } : {}),
          },
        })

        const now = new Date()
        await tx.verificationCase.update({
          where: { id: activeCase.id },
          data: {
            status: nextStatus,
            submittedAt: now,
          },
        })

        await tx.verificationDecision.create({
          data: {
            verificationCaseId: activeCase.id,
            decisionType: 'SUBMIT',
            fromStatus: activeCase.status,
            toStatus: nextStatus,
            reason: `Documento submetido (${input.documentType})`,
            decidedById: actorUserId,
            decidedAt: now,
          },
        })

        await this.audit(
          tx,
          actorUserId,
          'VERIFICATION_DOCUMENT_SUBMITTED',
          'VERIFICATION_DOCUMENT',
          doc.id,
          {
            verificationCaseId: activeCase.id,
            documentType: input.documentType,
            mimeType: normalizedMime,
            sizeBytes: stored.sizeBytes,
            checksumSha256: stored.checksumSha256,
          },
        )

        return activeCase.id
      })
    } catch (error) {
      await this.storage.delete(stored.storageKey).catch(() => undefined)
      throw error
    }

    return this.prisma.verificationCase.findUnique({
      where: { id: verificationCaseId },
      include: SUPPLIER_CASE_INCLUDE,
    })
  }

  async listCases(actorUserId: string, status?: VerificationStatus) {
    await this.assertVerifier(actorUserId)
    return this.prisma.verificationCase.findMany({
      where: {
        isActive: true,
        ...(status ? { status } : {}),
      },
      orderBy: { updatedAt: 'desc' },
      include: VERIFIER_CASE_INCLUDE,
    })
  }

  async getCase(actorUserId: string, caseId: string) {
    await this.assertVerifier(actorUserId)
    const verificationCase = await this.prisma.verificationCase.findUnique({
      where: { id: caseId },
      include: VERIFIER_CASE_INCLUDE,
    })
    if (!verificationCase) throw new NotFoundException('Processo de verificação não encontrado.')
    return verificationCase
  }

  async startReview(actorUserId: string, caseId: string) {
    await this.assertVerifier(actorUserId)

    await this.prisma.$transaction(async (tx) => {
      const current = await this.lockCaseForUpdate(tx, caseId)
      const nextStatus = assertVerificationTransition(current.status, 'START_REVIEW')
      const now = new Date()

      await tx.verificationCase.update({
        where: { id: caseId },
        data: {
          status: nextStatus,
          assignedToId: actorUserId,
          reviewStartedAt: now,
        },
      })

      await tx.verificationDecision.create({
        data: {
          verificationCaseId: caseId,
          decisionType: 'START_REVIEW',
          fromStatus: current.status,
          toStatus: nextStatus,
          reason: 'Análise documental iniciada',
          decidedById: actorUserId,
          decidedAt: now,
        },
      })

      await this.audit(
        tx,
        actorUserId,
        'VERIFICATION_REVIEW_STARTED',
        'VERIFICATION_CASE',
        caseId,
        { status: nextStatus },
        { status: current.status },
      )
    })

    return this.prisma.verificationCase.findUnique({
      where: { id: caseId },
      include: VERIFIER_CASE_INCLUDE,
    })
  }

  async addCheck(actorUserId: string, caseId: string, input: CreateCheckDto) {
    await this.assertVerifier(actorUserId)

    return this.prisma.$transaction(async (tx) => {
      const current = await this.lockCaseForUpdate(tx, caseId)
      if (current.status !== 'UNDER_REVIEW') {
        throw new BadRequestException(
          'Verificações individuais só podem ser registadas durante a análise (UNDER_REVIEW).',
        )
      }

      if (input.verificationDocumentId) {
        const doc = await tx.verificationDocument.findUnique({
          where: { id: input.verificationDocumentId },
          select: { id: true, verificationCaseId: true },
        })
        if (!doc || doc.verificationCaseId !== caseId) {
          throw new BadRequestException('Documento não pertence a este processo de verificação.')
        }
      }

      const check = await tx.verificationCheck.create({
        data: {
          verificationCaseId: caseId,
          verificationDocumentId: input.verificationDocumentId,
          code: input.code,
          result: input.result,
          ...(input.notes !== undefined ? { notes: input.notes.trim() } : {}),
          checkedById: actorUserId,
        },
      })

      await this.audit(tx, actorUserId, 'VERIFICATION_CHECK_RECORDED', 'VERIFICATION_CHECK', check.id, {
        verificationCaseId: caseId,
        code: input.code,
        result: input.result,
      })

      return check
    })
  }

  async decide(actorUserId: string, caseId: string, input: DecideVerificationDto) {
    await this.assertVerifier(actorUserId)

    await this.prisma.$transaction(async (tx) => {
      const current = await this.lockCaseForUpdate(tx, caseId)
      const nextStatus = assertVerificationTransition(current.status, input.decisionType)
      const now = new Date()
      const cleanReason = input.reason.trim()

      await tx.verificationCase.update({
        where: { id: caseId },
        data: {
          status: nextStatus,
          assignedToId: actorUserId,
          currentReason: cleanReason,
          ...(nextStatus === 'VERIFIED' || nextStatus === 'REJECTED' || nextStatus === 'SUSPENDED'
            ? { resolvedAt: now }
            : {}),
          ...(input.decisionType === 'REOPEN' || nextStatus === 'PENDING_UPDATE'
            ? { reopenedAt: now, reopenReason: cleanReason }
            : {}),
        },
      })

      await tx.verificationDecision.create({
        data: {
          verificationCaseId: caseId,
          decisionType: input.decisionType,
          fromStatus: current.status,
          toStatus: nextStatus,
          reason: cleanReason,
          decidedById: actorUserId,
          decidedAt: now,
        },
      })

      await this.audit(
        tx,
        actorUserId,
        `VERIFICATION_DECISION_${input.decisionType}`,
        'VERIFICATION_CASE',
        caseId,
        { status: nextStatus, reason: cleanReason },
        { status: current.status },
      )
    })

    return this.prisma.verificationCase.findUnique({
      where: { id: caseId },
      include: VERIFIER_CASE_INCLUDE,
    })
  }

  async downloadDocument(actorUserId: string, documentId: string) {
    const document = await this.prisma.verificationDocument.findUnique({
      where: { id: documentId },
      include: {
        verificationCase: { select: { supplierId: true } },
        storedFile: true,
      },
    })
    if (!document) throw new NotFoundException('Documento de verificação não encontrado.')

    await this.assertCanManageSupplierVerification(
      actorUserId,
      document.verificationCase.supplierId,
    )

    const buffer = await this.storage.get(document.storedFile.storageKey)
    const actualChecksum = createHash('sha256').update(buffer).digest('hex')
    const expectedChecksum = document.storedFile.checksumSha256
    if (
      actualChecksum.length !== expectedChecksum.length ||
      !timingSafeEqual(Buffer.from(actualChecksum), Buffer.from(expectedChecksum))
    ) {
      throw new InternalServerErrorException(
        'Integridade do ficheiro de verificação comprometida.',
      )
    }

    return {
      buffer,
      mimeType: document.storedFile.mimeType,
      originalName: sanitizeOriginalFileName(document.storedFile.originalName),
      checksumSha256: expectedChecksum,
    }
  }

  async reopenForCriticalChangeInTx(
    tx: Prisma.TransactionClient,
    actorUserId: string,
    supplierId: string,
    reason: string,
  ): Promise<void> {
    await this.transitionActiveCaseInTx(
      tx,
      actorUserId,
      supplierId,
      'REOPEN',
      ['VERIFIED', 'UNDER_REVIEW', 'DOCUMENTS_SUBMITTED'],
      reason,
      'VERIFICATION_CASE_REOPENED',
    )
  }

  async applyModerationImpactInTx(
    tx: Prisma.TransactionClient,
    actorUserId: string,
    supplierId: string,
    impact: 'SUSPEND_VERIFICATION' | 'REOPEN_VERIFICATION',
    reason: string,
  ): Promise<void> {
    if (impact === 'SUSPEND_VERIFICATION') {
      await this.transitionActiveCaseInTx(
        tx,
        actorUserId,
        supplierId,
        'SUSPEND',
        ['DOCUMENTS_SUBMITTED', 'UNDER_REVIEW', 'VERIFIED', 'PENDING_UPDATE'],
        reason,
        'VERIFICATION_DECISION_SUSPEND',
      )
      return
    }

    await this.transitionActiveCaseInTx(
      tx,
      actorUserId,
      supplierId,
      'REOPEN',
      ['VERIFIED', 'UNDER_REVIEW', 'DOCUMENTS_SUBMITTED'],
      reason,
      'VERIFICATION_CASE_REOPENED',
    )
  }

  private async transitionActiveCaseInTx(
    tx: Prisma.TransactionClient,
    actorUserId: string,
    supplierId: string,
    decisionType: 'SUSPEND' | 'REOPEN',
    allowedCurrentStatuses: VerificationStatus[],
    reason: string,
    auditAction: string,
  ): Promise<void> {
    const locked = await tx.$queryRaw<Array<{ id: string; status: VerificationStatus }>>`
      SELECT id, status
      FROM verification_cases
      WHERE supplier_id = ${supplierId}::uuid
        AND is_active = true
      FOR UPDATE
    `

    if (locked.length === 0) {
      return
    }

    const activeCase = locked[0]
    if (!allowedCurrentStatuses.includes(activeCase.status)) {
      return
    }

    const nextStatus = assertVerificationTransition(activeCase.status, decisionType)
    const now = new Date()

    await tx.verificationCase.update({
      where: { id: activeCase.id },
      data: {
        status: nextStatus,
        currentReason: reason,
        ...(decisionType === 'SUSPEND' ? { resolvedAt: now } : {}),
        ...(decisionType === 'REOPEN' ? { reopenedAt: now, reopenReason: reason } : {}),
      },
    })

    await tx.verificationDecision.create({
      data: {
        verificationCaseId: activeCase.id,
        decisionType,
        fromStatus: activeCase.status,
        toStatus: nextStatus,
        reason,
        decidedById: actorUserId,
        decidedAt: now,
      },
    })

    await this.audit(
      tx,
      actorUserId,
      auditAction,
      'VERIFICATION_CASE',
      activeCase.id,
      { status: nextStatus, reason },
      { status: activeCase.status },
    )
  }

  private async lockCaseForUpdate(tx: Prisma.TransactionClient, caseId: string) {
    const rows = await tx.$queryRaw<Array<{ id: string; status: VerificationStatus }>>`
      SELECT id, status
      FROM verification_cases
      WHERE id = ${caseId}::uuid
      FOR UPDATE
    `
    if (rows.length === 0) {
      throw new NotFoundException('Processo de verificação não encontrado.')
    }
    return rows[0]
  }

  private async assertCanManageSupplierVerification(actorUserId: string, supplierId: string) {
    if (await hasVerifierRole(this.prisma, actorUserId)) return
    await this.assertSupplierManager(actorUserId, supplierId)
  }

  private async assertSupplierManager(actorUserId: string, supplierId: string) {
    const membership = await this.prisma.supplierMembership.findFirst({
      where: {
        supplierId,
        userId: actorUserId,
        status: 'ACTIVE',
        role: { in: ['OWNER', 'MANAGER'] },
      },
    })
    if (!membership) {
      throw new ForbiddenException('Sem permissão para gerir a verificação deste fornecedor.')
    }
  }

  private async assertVerifier(actorUserId: string) {
    if (!(await hasVerifierRole(this.prisma, actorUserId))) {
      throw new ForbiddenException('Apenas verificadores ou administradores podem gerir casos.')
    }
  }

  private audit(
    client: PrismaService | Prisma.TransactionClient,
    actorUserId: string,
    action: string,
    entityType: string,
    entityId: string,
    afterData: object,
    beforeData?: object,
  ) {
    return client.auditLog.create({
      data: { actorUserId, action, entityType, entityId, result: 'SUCCESS', beforeData, afterData },
    })
  }
}
