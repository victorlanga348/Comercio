import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  Optional,
} from '@nestjs/common'
import {
  InvestigationStatus,
  ModerationActionType,
  NotificationType,
  Prisma,
  ReportStatus,
  SupplierStatus,
} from '@prisma/client'
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto'
import { hasAdminRole, hasVerifierRole } from '../common/authorization'
import { PrismaService } from '../prisma/prisma.service'
import {
  PRIVATE_FILE_STORAGE,
  PrivateFileStoragePort,
  UploadedVerificationFile,
  sanitizeOriginalFileName,
  validateReportEvidenceUpload,
} from '../storage/private-file-storage.port'
import { VerificationService } from '../verification/verification.service'
import { CloseReportDto } from './dto/close-report.dto'
import { CreateReportDto } from './dto/create-report.dto'
import { CreateResponseDto } from './dto/create-response.dto'
import { DecideReportDto, VerificationImpactInput } from './dto/decide-report.dto'
import { ListReportsQueryDto } from './dto/list-reports-query.dto'
import { ManageInvestigationDto } from './dto/manage-investigation.dto'
import { RequestResponseDto } from './dto/request-response.dto'
import { SupplierModerationActionDto } from './dto/supplier-moderation-action.dto'
import { TriageReportDto } from './dto/triage-report.dto'
import { UploadEvidenceDto } from './dto/upload-evidence.dto'
import {
  ACTIVE_REPORT_STATUSES,
  assertInvestigationTransition,
  assertReportTransition,
  computeReportDedupeKey,
} from './moderation-state-machine'
import {
  SerializableReportRecord,
  serializeReportForModerator,
  serializeReportForReporter,
  serializeReportForSupplier,
} from './report-serializers'

const MAX_EVIDENCE_FILES_PER_REPORT = 5
const MAX_REPORTS_PER_HOUR = 5
const REPORT_COOLDOWN_MS = 24 * 60 * 60 * 1000

const REPORT_FULL_INCLUDE = {
  reporter: {
    select: {
      id: true,
      email: true,
      fullName: true,
    },
  },
  supplier: {
    select: {
      id: true,
      displayName: true,
      status: true,
    },
  },
  evidence: {
    orderBy: { createdAt: 'asc' as const },
    include: {
      storedFile: true,
    },
  },
  investigations: {
    orderBy: { createdAt: 'desc' as const },
  },
  responses: {
    orderBy: { createdAt: 'asc' as const },
  },
  moderationActions: {
    orderBy: { createdAt: 'asc' as const },
  },
} satisfies Prisma.ReportInclude

interface LockedReportRow {
  id: string
  reporter_id: string
  supplier_id: string
  status: ReportStatus
  supplier_notified_at: Date | null
  triaged_at: Date | null
}

@Injectable()
export class ModerationService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(PRIVATE_FILE_STORAGE) private readonly storage: PrivateFileStoragePort,
    @Optional() private readonly verificationService?: VerificationService,
  ) {}

  async createReport(actorUserId: string, input: CreateReportDto) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { id: input.supplierId },
      select: { id: true, displayName: true, status: true },
    })
    if (!supplier) {
      throw new NotFoundException('Fornecedor não encontrado.')
    }

    const cleanDescription = input.description.trim()
    const dedupeKey = computeReportDedupeKey(
      actorUserId,
      input.supplierId,
      input.reason,
      cleanDescription,
    )

    const reportId = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`report:${actorUserId}`}))`

      const now = new Date()
      const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000)

      const recentCount = await tx.report.count({
        where: {
          reporterId: actorUserId,
          createdAt: { gte: oneHourAgo },
        },
      })
      if (recentCount >= MAX_REPORTS_PER_HOUR) {
        throw new HttpException(
          'Limite de submissão de denúncias atingido. Tente novamente mais tarde.',
          HttpStatus.TOO_MANY_REQUESTS,
        )
      }

      const activeDuplicate = await tx.report.findFirst({
        where: {
          dedupeKey,
          status: { in: ACTIVE_REPORT_STATUSES },
        },
        select: { id: true },
      })
      if (activeDuplicate) {
        throw new ConflictException('Já existe uma denúncia activa equivalente.')
      }

      const activeCooldown = await tx.report.findFirst({
        where: {
          reporterId: actorUserId,
          supplierId: input.supplierId,
          reason: input.reason,
          cooldownUntil: { gt: now },
        },
        select: { id: true },
      })
      if (activeCooldown) {
        throw new ConflictException(
          'Aguarde o período de intervalo antes de submeter nova denúncia semelhante.',
        )
      }

      const cooldownUntil = new Date(now.getTime() + REPORT_COOLDOWN_MS)
      const created = await tx.report.create({
        data: {
          reporterId: actorUserId,
          supplierId: input.supplierId,
          reason: input.reason,
          description: cleanDescription,
          severity: input.severity ?? 'MEDIUM',
          status: 'SUBMITTED',
          dedupeKey,
          cooldownUntil,
          submittedAt: now,
        },
      })

      await tx.notification.create({
        data: {
          recipientUserId: actorUserId,
          type: 'REPORT_RECEIVED',
          reportId: created.id,
          supplierId: input.supplierId,
          title: 'Denúncia registada',
          body: `A sua denúncia contra ${supplier.displayName} foi recebida para triagem.`,
        },
      })

      await this.audit(tx, actorUserId, 'REPORT_SUBMITTED', 'REPORT', created.id, {
        supplierId: input.supplierId,
        reason: input.reason,
        severity: created.severity,
        status: created.status,
      })

      return created.id
    })

    const loaded = await this.prisma.report.findUnique({
      where: { id: reportId },
      include: REPORT_FULL_INCLUDE,
    })
    return loaded ? serializeReportForReporter(loaded) : { id: reportId }
  }

  async uploadEvidence(
    actorUserId: string,
    reportId: string,
    file: UploadedVerificationFile | undefined,
    input?: UploadEvidenceDto,
  ) {
    validateReportEvidenceUpload(file)
    const upload = file!
    const isVerifier = await hasVerifierRole(this.prisma, actorUserId)

    await this.prisma.$transaction(async (tx) => {
      const current = await this.lockReportForUpdate(tx, reportId)
      if (!isVerifier && current.reporter_id !== actorUserId) {
        throw new NotFoundException('Denúncia não encontrada.')
      }
      if (!ACTIVE_REPORT_STATUSES.includes(current.status)) {
        throw new BadRequestException(
          'Não é possível anexar evidências neste estado da denúncia.',
        )
      }

      const existingCount = await tx.reportEvidence.count({ where: { reportId } })
      if (existingCount >= MAX_EVIDENCE_FILES_PER_REPORT) {
        throw new BadRequestException(
          'Limite máximo de 5 evidências por denúncia atingido.',
        )
      }

      const normalizedMime = upload.mimetype.trim().toLowerCase()
      const cleanName = sanitizeOriginalFileName(upload.originalname)
      const stored = await this.storage.put({
        key: randomUUID(),
        buffer: upload.buffer,
        mimeType: normalizedMime,
      })

      try {
        const storedFile = await tx.storedFile.create({
          data: {
            storageKey: stored.storageKey,
            originalName: cleanName,
            mimeType: normalizedMime,
            sizeBytes: stored.sizeBytes,
            checksumSha256: stored.checksumSha256,
            createdById: actorUserId,
          },
        })

        const evidence = await tx.reportEvidence.create({
          data: {
            reportId,
            storedFileId: storedFile.id,
            submittedById: actorUserId,
            ...(input?.description?.trim() ? { description: input.description.trim() } : {}),
          },
        })

        await this.audit(tx, actorUserId, 'REPORT_EVIDENCE_UPLOADED', 'REPORT_EVIDENCE', evidence.id, {
          reportId,
          mimeType: normalizedMime,
          sizeBytes: stored.sizeBytes,
          checksumSha256: stored.checksumSha256,
        })
      } catch (error) {
        await this.storage.delete(stored.storageKey).catch(() => undefined)
        throw error
      }
    })

    const updated = await this.prisma.report.findUnique({
      where: { id: reportId },
      include: REPORT_FULL_INCLUDE,
    })
    if (!updated) throw new NotFoundException('Denúncia não encontrada.')
    return isVerifier
      ? this.buildModeratorReportView(updated)
      : serializeReportForReporter(updated)
  }

  async listMyReports(actorUserId: string, query?: ListReportsQueryDto) {
    const reports = await this.prisma.report.findMany({
      where: {
        reporterId: actorUserId,
        ...(query?.status ? { status: query.status } : {}),
        ...(query?.reason ? { reason: query.reason } : {}),
        ...(query?.supplierId ? { supplierId: query.supplierId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      include: REPORT_FULL_INCLUDE,
    })
    return reports.map(serializeReportForReporter)
  }

  async getReportForActor(actorUserId: string, reportId: string) {
    const report = await this.prisma.report.findUnique({
      where: { id: reportId },
      include: REPORT_FULL_INCLUDE,
    })
    if (!report) {
      throw new NotFoundException('Denúncia não encontrada.')
    }

    if (report.reporterId === actorUserId) {
      return serializeReportForReporter(report)
    }

    if (await hasVerifierRole(this.prisma, actorUserId)) {
      return this.buildModeratorReportView(report)
    }

    if (
      report.supplierNotifiedAt !== null &&
      (await this.isActiveSupplierManager(actorUserId, report.supplierId))
    ) {
      return serializeReportForSupplier(report)
    }

    throw new NotFoundException('Denúncia não encontrada.')
  }

  async listSupplierReports(actorUserId: string, supplierId: string) {
    const isVerifier = await hasVerifierRole(this.prisma, actorUserId)
    if (!isVerifier && !(await this.isActiveSupplierManager(actorUserId, supplierId))) {
      throw new ForbiddenException('Sem permissão para consultar denúncias deste fornecedor.')
    }

    const reports = await this.prisma.report.findMany({
      where: {
        supplierId,
        ...(isVerifier ? {} : { supplierNotifiedAt: { not: null } }),
      },
      orderBy: { createdAt: 'desc' },
      include: REPORT_FULL_INCLUDE,
    })

    if (isVerifier) {
      return this.buildModeratorReportViews(reports)
    }
    return reports.map(serializeReportForSupplier)
  }

  async submitResponse(actorUserId: string, reportId: string, input: CreateResponseDto) {
    const cleanBody = input.body.trim()

    const actorRole = await this.prisma.$transaction(async (tx) => {
      const current = await this.lockReportForUpdate(tx, reportId)

      if (current.reporter_id === actorUserId) {
        if (!ACTIVE_REPORT_STATUSES.includes(current.status)) {
          throw new BadRequestException('A denúncia já foi finalizada para novos comentários.')
        }
        const activeInvestigation = await tx.investigation.findFirst({
          where: { reportId, isActive: true },
          select: { id: true },
        })
        const created = await tx.reportResponse.create({
          data: {
            reportId,
            investigationId: activeInvestigation?.id ?? null,
            authorUserId: actorUserId,
            authorType: 'REPORTER',
            responseType: 'REPORTER_FOLLOW_UP',
            body: cleanBody,
          },
        })
        await this.audit(tx, actorUserId, 'REPORT_REPORTER_FOLLOW_UP', 'REPORT_RESPONSE', created.id, {
          reportId,
        })
        return 'REPORTER' as const
      }

      const supplierMember = await tx.supplierMembership.findFirst({
        where: {
          supplierId: current.supplier_id,
          userId: actorUserId,
          status: 'ACTIVE',
          role: { in: ['OWNER', 'MANAGER'] },
        },
        select: { id: true },
      })

      if (!supplierMember || current.supplier_notified_at === null) {
        throw new NotFoundException('Denúncia não encontrada.')
      }

      if (current.status !== 'AWAITING_RESPONSE') {
        throw new BadRequestException(
          'Esta denúncia não está a aguardar resposta do fornecedor.',
        )
      }

      const activeInvestigation = await tx.investigation.findFirst({
        where: { reportId, isActive: true },
        select: { id: true },
      })

      const created = await tx.reportResponse.create({
        data: {
          reportId,
          investigationId: activeInvestigation?.id ?? null,
          authorUserId: actorUserId,
          authorType: 'SUPPLIER',
          responseType: 'SUPPLIER_RESPONSE',
          body: cleanBody,
        },
      })

      await tx.report.update({
        where: { id: reportId },
        data: { status: 'UNDER_INVESTIGATION' },
      })

      await this.audit(tx, actorUserId, 'REPORT_SUPPLIER_RESPONDED', 'REPORT_RESPONSE', created.id, {
        reportId,
        fromReportStatus: current.status,
        toReportStatus: 'UNDER_INVESTIGATION',
      })

      return 'SUPPLIER' as const
    })

    const updated = await this.prisma.report.findUnique({
      where: { id: reportId },
      include: REPORT_FULL_INCLUDE,
    })
    if (!updated) throw new NotFoundException('Denúncia não encontrada.')
    return actorRole === 'REPORTER'
      ? serializeReportForReporter(updated)
      : serializeReportForSupplier(updated)
  }

  async listModerationReports(actorUserId: string, query?: ListReportsQueryDto) {
    await this.assertVerifier(actorUserId)
    const reports = await this.prisma.report.findMany({
      where: {
        ...(query?.status ? { status: query.status } : {}),
        ...(query?.severity ? { severity: query.severity } : {}),
        ...(query?.reason ? { reason: query.reason } : {}),
        ...(query?.supplierId ? { supplierId: query.supplierId } : {}),
      },
      orderBy: [{ status: 'asc' }, { severity: 'desc' }, { createdAt: 'desc' }],
      include: REPORT_FULL_INCLUDE,
    })
    return this.buildModeratorReportViews(reports)
  }

  async getModerationReport(actorUserId: string, reportId: string) {
    await this.assertVerifier(actorUserId)
    const report = await this.prisma.report.findUnique({
      where: { id: reportId },
      include: REPORT_FULL_INCLUDE,
    })
    if (!report) throw new NotFoundException('Denúncia não encontrada.')
    return this.buildModeratorReportView(report)
  }

  async triageReport(actorUserId: string, reportId: string, input: TriageReportDto) {
    await this.assertVerifier(actorUserId)
    if (input.assignedToId && !(await hasVerifierRole(this.prisma, input.assignedToId))) {
      throw new BadRequestException('O responsável indicado não tem perfil de moderação.')
    }

    await this.prisma.$transaction(async (tx) => {
      const current = await this.lockReportForUpdate(tx, reportId)
      const nextStatus = assertReportTransition(current.status, 'TRIAGE')
      const now = new Date()
      const assigneeId = input.assignedToId ?? actorUserId
      const reason = input.reason?.trim() || 'Triagem de denúncia concluída.'

      await tx.report.update({
        where: { id: reportId },
        data: {
          status: nextStatus,
          assignedToId: assigneeId,
          triagedAt: now,
          ...(input.severity ? { severity: input.severity } : {}),
        },
      })

      await tx.moderationAction.create({
        data: {
          reportId,
          supplierId: current.supplier_id,
          actedById: actorUserId,
          actionType: 'TRIAGE',
          fromReportStatus: current.status,
          toReportStatus: nextStatus,
          reason,
        },
      })

      await this.audit(
        tx,
        actorUserId,
        'REPORT_TRIAGED',
        'REPORT',
        reportId,
        { status: nextStatus, assignedToId: assigneeId, severity: input.severity },
        { status: current.status },
      )
    })

    return this.getModerationReport(actorUserId, reportId)
  }

  async manageInvestigation(actorUserId: string, reportId: string, input: ManageInvestigationDto) {
    await this.assertVerifier(actorUserId)
    if (input.assignedToId && !(await hasVerifierRole(this.prisma, input.assignedToId))) {
      throw new BadRequestException('O responsável indicado não tem perfil de moderação.')
    }

    await this.prisma.$transaction(async (tx) => {
      const current = await this.lockReportForUpdate(tx, reportId)
      const now = new Date()

      if (input.action === 'START') {
        const nextStatus = assertReportTransition(current.status, 'START_INVESTIGATION')
        const activeExisting = await tx.investigation.findFirst({
          where: { reportId, isActive: true },
          select: { id: true },
        })
        if (activeExisting) {
          throw new ConflictException('Já existe uma investigação activa para esta denúncia.')
        }

        const assigneeId = input.assignedToId ?? actorUserId
        const inv = await tx.investigation.create({
          data: {
            reportId,
            assignedToId: assigneeId,
            status: 'OPEN',
            isActive: true,
            ...(input.summary?.trim() ? { summary: input.summary.trim() } : {}),
            openedAt: now,
          },
        })

        await tx.report.update({
          where: { id: reportId },
          data: {
            status: nextStatus,
            assignedToId: assigneeId,
            triagedAt: current.triaged_at ?? now,
          },
        })

        await tx.moderationAction.create({
          data: {
            reportId,
            investigationId: inv.id,
            supplierId: current.supplier_id,
            actedById: actorUserId,
            actionType: 'START_INVESTIGATION',
            fromReportStatus: current.status,
            toReportStatus: nextStatus,
            reason: input.reason?.trim() || 'Investigação formal iniciada.',
          },
        })

        await this.audit(tx, actorUserId, 'INVESTIGATION_STARTED', 'INVESTIGATION', inv.id, {
          reportId,
          status: 'OPEN',
        })
        return
      }

      const active = await this.lockActiveInvestigationForUpdate(tx, reportId)
      const nextInvStatus = assertInvestigationTransition(active.status, input.action)
      const isTerminal = nextInvStatus === 'CONCLUDED' || nextInvStatus === 'CANCELLED'
      if (isTerminal && !input.outcome?.trim()) {
        throw new BadRequestException('Indique o resultado (outcome) ao concluir ou cancelar.')
      }

      await tx.investigation.update({
        where: { id: active.id },
        data: {
          status: nextInvStatus,
          isActive: !isTerminal,
          ...(input.summary?.trim() ? { summary: input.summary.trim() } : {}),
          ...(input.outcome?.trim() ? { outcome: input.outcome.trim() } : {}),
          ...(nextInvStatus === 'PAUSED' ? { pausedAt: now } : {}),
          ...(isTerminal ? { concludedAt: now } : {}),
        },
      })

      if (input.action === 'PAUSE' || input.action === 'RESUME') {
        const actionType: ModerationActionType =
          input.action === 'PAUSE' ? 'PAUSE_INVESTIGATION' : 'RESUME_INVESTIGATION'
        await tx.moderationAction.create({
          data: {
            reportId,
            investigationId: active.id,
            supplierId: current.supplier_id,
            actedById: actorUserId,
            actionType,
            fromReportStatus: current.status,
            toReportStatus: current.status,
            reason: input.reason?.trim() || `Investigação ${nextInvStatus.toLowerCase()}.`,
          },
        })
      }

      await this.audit(
        tx,
        actorUserId,
        `INVESTIGATION_${nextInvStatus}`,
        'INVESTIGATION',
        active.id,
        { reportId, status: nextInvStatus, outcome: input.outcome },
        { status: active.status },
      )
    })

    return this.getModerationReport(actorUserId, reportId)
  }

  async requestSupplierResponse(actorUserId: string, reportId: string, input: RequestResponseDto) {
    await this.assertVerifier(actorUserId)
    const cleanSummary = input.moderatorSummary.trim()
    const cleanPrompt = input.promptBody.trim()

    await this.prisma.$transaction(async (tx) => {
      const current = await this.lockReportForUpdate(tx, reportId)
      const nextStatus = assertReportTransition(current.status, 'REQUEST_RESPONSE')
      const now = new Date()

      const activeInv = await tx.investigation.findFirst({
        where: { reportId, isActive: true },
        select: { id: true },
      })

      await tx.report.update({
        where: { id: reportId },
        data: {
          status: nextStatus,
          assignedToId: actorUserId,
          moderatorSummary: cleanSummary,
          supplierNotifiedAt: current.supplier_notified_at ?? now,
        },
      })

      await tx.reportResponse.create({
        data: {
          reportId,
          investigationId: activeInv?.id ?? null,
          authorUserId: actorUserId,
          authorType: 'MODERATOR',
          responseType: 'CLARIFICATION_REQUEST',
          body: cleanPrompt,
        },
      })

      await tx.moderationAction.create({
        data: {
          reportId,
          investigationId: activeInv?.id ?? null,
          supplierId: current.supplier_id,
          actedById: actorUserId,
          actionType: 'REQUEST_RESPONSE',
          fromReportStatus: current.status,
          toReportStatus: nextStatus,
          reason: cleanSummary,
        },
      })

      await this.notifySupplierManagersInTx(
        tx,
        current.supplier_id,
        'RESPONSE_REQUESTED',
        'Pedido de esclarecimento da moderação',
        cleanSummary,
        reportId,
      )

      await this.audit(
        tx,
        actorUserId,
        'REPORT_RESPONSE_REQUESTED',
        'REPORT',
        reportId,
        { status: nextStatus, moderatorSummary: cleanSummary },
        { status: current.status },
      )
    })

    return this.getModerationReport(actorUserId, reportId)
  }

  async decideReport(actorUserId: string, reportId: string, input: DecideReportDto) {
    await this.assertVerifier(actorUserId)
    const cleanReason = input.reason.trim()
    const cleanResolution = input.resolutionSummary?.trim() || null
    const impact: VerificationImpactInput = input.verificationImpact ?? 'NONE'

    if (input.actionType === 'MARK_DUPLICATE' && input.duplicateOfId === reportId) {
      throw new BadRequestException('Uma denúncia não pode ser marcada como duplicada de si mesma.')
    }

    await this.prisma.$transaction(async (tx) => {
      const current = await this.lockReportForUpdate(tx, reportId)
      const nextStatus = assertReportTransition(current.status, input.actionType)
      const now = new Date()

      if (input.actionType === 'MARK_DUPLICATE' && input.duplicateOfId) {
        const target = await tx.report.findUnique({
          where: { id: input.duplicateOfId },
          select: { id: true },
        })
        if (!target) {
          throw new BadRequestException('Denúncia original de referência não encontrada.')
        }
      }

      const activeInv = await tx.investigation.findFirst({
        where: { reportId, isActive: true },
        select: { id: true, status: true },
      })
      if (activeInv) {
        await tx.investigation.update({
          where: { id: activeInv.id },
          data: {
            status: 'CONCLUDED',
            isActive: false,
            outcome: cleanResolution || cleanReason,
            concludedAt: now,
          },
        })
      }

      let fromSupplierStatus: SupplierStatus | null = null
      let toSupplierStatus: SupplierStatus | null = null

      if (input.actionType === 'SUSPEND_SUPPLIER') {
        const supplierChange = await this.changeSupplierStatusInTx(
          tx,
          actorUserId,
          current.supplier_id,
          'SUSPENDED',
          cleanReason,
          reportId,
          false,
        )
        fromSupplierStatus = supplierChange.fromStatus
        toSupplierStatus = supplierChange.toStatus
      }

      if (impact !== 'NONE') {
        await this.verificationService?.applyModerationImpactInTx(
          tx,
          actorUserId,
          current.supplier_id,
          impact,
          cleanReason,
        )
      }

      await tx.report.update({
        where: { id: reportId },
        data: {
          status: nextStatus,
          assignedToId: actorUserId,
          resolutionSummary: cleanResolution,
          resolvedAt: now,
          ...(input.actionType === 'MARK_DUPLICATE' && input.duplicateOfId
            ? { duplicateOfId: input.duplicateOfId }
            : {}),
        },
      })

      await tx.moderationAction.create({
        data: {
          reportId,
          investigationId: activeInv?.id ?? null,
          supplierId: current.supplier_id,
          actedById: actorUserId,
          actionType: input.actionType,
          fromReportStatus: current.status,
          toReportStatus: nextStatus,
          fromSupplierStatus,
          toSupplierStatus,
          reason: cleanReason,
          ...(impact !== 'NONE' ? { metadata: { verificationImpact: impact } } : {}),
        },
      })

      await tx.notification.create({
        data: {
          recipientUserId: current.reporter_id,
          type: 'REPORT_DECIDED',
          reportId,
          supplierId: current.supplier_id,
          title: 'Actualização da sua denúncia',
          body: `A denúncia passou ao estado ${nextStatus}.`,
        },
      })

      if (current.supplier_notified_at !== null) {
        await this.notifySupplierManagersInTx(
          tx,
          current.supplier_id,
          'REPORT_DECIDED',
          'Decisão da moderação sobre ocorrência',
          cleanResolution || 'A análise da ocorrência foi concluída pela moderação.',
          reportId,
        )
      }

      await this.audit(
        tx,
        actorUserId,
        `REPORT_DECISION_${input.actionType}`,
        'REPORT',
        reportId,
        {
          status: nextStatus,
          actionType: input.actionType,
          verificationImpact: impact,
          fromSupplierStatus,
          toSupplierStatus,
        },
        { status: current.status },
      )
    })

    return this.getModerationReport(actorUserId, reportId)
  }

  async closeReport(actorUserId: string, reportId: string, input?: CloseReportDto) {
    await this.assertVerifier(actorUserId)
    const reason = input?.reason?.trim() || 'Processo de denúncia encerrado.'

    await this.prisma.$transaction(async (tx) => {
      const current = await this.lockReportForUpdate(tx, reportId)
      const nextStatus = assertReportTransition(current.status, 'CLOSE')
      const now = new Date()

      await tx.report.update({
        where: { id: reportId },
        data: {
          status: nextStatus,
          closedAt: now,
        },
      })

      await tx.moderationAction.create({
        data: {
          reportId,
          supplierId: current.supplier_id,
          actedById: actorUserId,
          actionType: 'CLOSE',
          fromReportStatus: current.status,
          toReportStatus: nextStatus,
          reason,
        },
      })

      await this.audit(
        tx,
        actorUserId,
        'REPORT_CLOSED',
        'REPORT',
        reportId,
        { status: nextStatus, reason },
        { status: current.status },
      )
    })

    return this.getModerationReport(actorUserId, reportId)
  }

  async suspendSupplier(actorUserId: string, supplierId: string, input: SupplierModerationActionDto) {
    await this.assertVerifier(actorUserId)
    return this.executeSupplierStateModeration(
      actorUserId,
      supplierId,
      'SUSPENDED',
      'SUSPEND_SUPPLIER',
      input,
    )
  }

  async reactivateSupplier(
    actorUserId: string,
    supplierId: string,
    input: SupplierModerationActionDto,
  ) {
    if (!(await hasAdminRole(this.prisma, actorUserId))) {
      throw new ForbiddenException(
        'Apenas administradores podem reactivar um fornecedor suspenso.',
      )
    }
    return this.executeSupplierStateModeration(
      actorUserId,
      supplierId,
      'APPROVED',
      'REACTIVATE_SUPPLIER',
      input,
    )
  }

  async downloadEvidence(actorUserId: string, reportId: string, evidenceId: string) {
    const evidence = await this.prisma.reportEvidence.findFirst({
      where: { id: evidenceId, reportId },
      include: {
        report: { select: { reporterId: true } },
        storedFile: true,
      },
    })
    if (!evidence) {
      throw new NotFoundException('Evidência não encontrada.')
    }

    const isVerifier = await hasVerifierRole(this.prisma, actorUserId)
    if (!isVerifier && evidence.report.reporterId !== actorUserId) {
      throw new NotFoundException('Evidência não encontrada.')
    }

    const buffer = await this.storage.get(evidence.storedFile.storageKey)
    const actualChecksum = createHash('sha256').update(buffer).digest('hex')
    const expectedChecksum = evidence.storedFile.checksumSha256
    if (
      actualChecksum.length !== expectedChecksum.length ||
      !timingSafeEqual(Buffer.from(actualChecksum), Buffer.from(expectedChecksum))
    ) {
      throw new InternalServerErrorException('Integridade do ficheiro de evidência comprometida.')
    }

    return {
      buffer,
      mimeType: evidence.storedFile.mimeType,
      originalName: sanitizeOriginalFileName(evidence.storedFile.originalName),
      checksumSha256: expectedChecksum,
    }
  }

  async listMyNotifications(actorUserId: string, unreadOnly = false) {
    return this.prisma.notification.findMany({
      where: {
        recipientUserId: actorUserId,
        ...(unreadOnly ? { isRead: false } : {}),
      },
      orderBy: { createdAt: 'desc' },
    })
  }

  async markNotificationRead(actorUserId: string, notificationId: string) {
    const existing = await this.prisma.notification.findFirst({
      where: { id: notificationId, recipientUserId: actorUserId },
    })
    if (!existing) {
      throw new NotFoundException('Notificação não encontrada.')
    }
    if (existing.isRead) {
      return existing
    }
    return this.prisma.notification.update({
      where: { id: notificationId },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    })
  }

  private async executeSupplierStateModeration(
    actorUserId: string,
    supplierId: string,
    targetStatus: Extract<SupplierStatus, 'SUSPENDED' | 'APPROVED'>,
    actionType: Extract<ModerationActionType, 'SUSPEND_SUPPLIER' | 'REACTIVATE_SUPPLIER'>,
    input: SupplierModerationActionDto,
  ) {
    const cleanReason = input.reason.trim()
    const impact: VerificationImpactInput = input.verificationImpact ?? 'NONE'

    const updated = await this.prisma.$transaction(async (tx) => {
      if (input.reportId) {
        const rep = await tx.report.findUnique({
          where: { id: input.reportId },
          select: { id: true, supplierId: true },
        })
        if (!rep || rep.supplierId !== supplierId) {
          throw new BadRequestException('Denúncia associada não pertence a este fornecedor.')
        }
      }

      const { fromStatus, toStatus, supplier } = await this.changeSupplierStatusInTx(
        tx,
        actorUserId,
        supplierId,
        targetStatus,
        cleanReason,
        input.reportId,
        true,
      )

      if (impact !== 'NONE') {
        await this.verificationService?.applyModerationImpactInTx(
          tx,
          actorUserId,
          supplierId,
          impact,
          cleanReason,
        )
      }

      await tx.moderationAction.create({
        data: {
          reportId: input.reportId ?? null,
          supplierId,
          actedById: actorUserId,
          actionType,
          fromSupplierStatus: fromStatus,
          toSupplierStatus: toStatus,
          reason: cleanReason,
          ...(impact !== 'NONE' ? { metadata: { verificationImpact: impact } } : {}),
        },
      })

      return supplier
    })

    return updated
  }

  private async changeSupplierStatusInTx(
    tx: Prisma.TransactionClient,
    actorUserId: string,
    supplierId: string,
    targetStatus: Extract<SupplierStatus, 'SUSPENDED' | 'APPROVED'>,
    reason: string,
    reportId: string | undefined,
    strictTransition: boolean,
  ) {
    const rows = await tx.$queryRaw<Array<{ id: string; status: SupplierStatus }>>`
      SELECT id, status
      FROM suppliers
      WHERE id = ${supplierId}::uuid
      FOR UPDATE
    `
    if (rows.length === 0) {
      throw new NotFoundException('Fornecedor não encontrado.')
    }

    const currentStatus = rows[0].status
    if (targetStatus === 'SUSPENDED') {
      if (currentStatus === 'SUSPENDED' && !strictTransition) {
        const existing = await tx.supplier.findUnique({ where: { id: supplierId } })
        return { fromStatus: currentStatus, toStatus: currentStatus, supplier: existing! }
      }
      if (currentStatus !== 'APPROVED') {
        throw new BadRequestException('Apenas fornecedores aprovados podem ser suspensos.')
      }
    } else if (currentStatus !== 'SUSPENDED') {
      throw new BadRequestException('Apenas fornecedores suspensos podem ser reactivados.')
    }

    const supplier = await tx.supplier.update({
      where: { id: supplierId },
      data: { status: targetStatus },
    })

    const notificationType: NotificationType =
      targetStatus === 'SUSPENDED' ? 'SUPPLIER_SUSPENDED' : 'SUPPLIER_REACTIVATED'
    const title =
      targetStatus === 'SUSPENDED' ? 'Fornecedor suspenso pela moderação' : 'Fornecedor reactivado'

    await this.notifySupplierManagersInTx(tx, supplierId, notificationType, title, reason, reportId)

    await this.audit(
      tx,
      actorUserId,
      `MODERATION_SUPPLIER_${targetStatus}`,
      'SUPPLIER',
      supplierId,
      { status: targetStatus, reason, reportId },
      { status: currentStatus },
    )

    return {
      fromStatus: currentStatus,
      toStatus: targetStatus,
      supplier,
    }
  }

  private async notifySupplierManagersInTx(
    tx: Prisma.TransactionClient,
    supplierId: string,
    type: NotificationType,
    title: string,
    body: string,
    reportId?: string,
  ) {
    const managers = await tx.supplierMembership.findMany({
      where: {
        supplierId,
        status: 'ACTIVE',
        role: { in: ['OWNER', 'MANAGER'] },
      },
      select: { userId: true },
    })
    if (managers.length === 0) return

    await tx.notification.createMany({
      data: managers.map((member) => ({
        recipientUserId: member.userId,
        type,
        supplierId,
        ...(reportId ? { reportId } : {}),
        title,
        body,
      })),
    })
  }

  private async buildModeratorReportView(report: SerializableReportRecord) {
    const checksums = report.evidence.map((item) => item.storedFile.checksumSha256)
    const reuseMap = await this.resolveEvidenceReuseCounts(checksums)
    return serializeReportForModerator(report, reuseMap)
  }

  private async buildModeratorReportViews(reports: SerializableReportRecord[]) {
    const checksums = reports.flatMap((report) =>
      report.evidence.map((item) => item.storedFile.checksumSha256),
    )
    const reuseMap = await this.resolveEvidenceReuseCounts(checksums)
    return reports.map((report) => serializeReportForModerator(report, reuseMap))
  }

  private async resolveEvidenceReuseCounts(
    checksums: string[],
  ): Promise<Record<string, number>> {
    const uniqueChecksums = [...new Set(checksums)]
    if (uniqueChecksums.length === 0) return {}

    const rows = await this.prisma.reportEvidence.findMany({
      where: {
        storedFile: {
          checksumSha256: { in: uniqueChecksums },
        },
      },
      select: {
        reportId: true,
        storedFile: { select: { checksumSha256: true } },
      },
    })

    const distinctReportsByChecksum = new Map<string, Set<string>>()
    for (const row of rows) {
      const hash = row.storedFile.checksumSha256
      let set = distinctReportsByChecksum.get(hash)
      if (!set) {
        set = new Set<string>()
        distinctReportsByChecksum.set(hash, set)
      }
      set.add(row.reportId)
    }

    const result: Record<string, number> = {}
    for (const [hash, reportIds] of distinctReportsByChecksum.entries()) {
      result[hash] = Math.max(0, reportIds.size - 1)
    }
    return result
  }

  private async lockReportForUpdate(tx: Prisma.TransactionClient, reportId: string) {
    const rows = await tx.$queryRaw<LockedReportRow[]>`
      SELECT id, reporter_id, supplier_id, status, supplier_notified_at, triaged_at
      FROM reports
      WHERE id = ${reportId}::uuid
      FOR UPDATE
    `
    if (rows.length === 0) {
      throw new NotFoundException('Denúncia não encontrada.')
    }
    return rows[0]
  }

  private async lockActiveInvestigationForUpdate(tx: Prisma.TransactionClient, reportId: string) {
    const rows = await tx.$queryRaw<Array<{ id: string; status: InvestigationStatus }>>`
      SELECT id, status
      FROM investigations
      WHERE report_id = ${reportId}::uuid
        AND is_active = true
      FOR UPDATE
    `
    if (rows.length === 0) {
      throw new NotFoundException('Nenhuma investigação activa encontrada para esta denúncia.')
    }
    return rows[0]
  }

  private async isActiveSupplierManager(actorUserId: string, supplierId: string) {
    const membership = await this.prisma.supplierMembership.findFirst({
      where: {
        supplierId,
        userId: actorUserId,
        status: 'ACTIVE',
        role: { in: ['OWNER', 'MANAGER'] },
      },
      select: { id: true },
    })
    return Boolean(membership)
  }

  private async assertVerifier(actorUserId: string) {
    if (!(await hasVerifierRole(this.prisma, actorUserId))) {
      throw new ForbiddenException('Apenas moderadores ou administradores podem gerir denúncias.')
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
