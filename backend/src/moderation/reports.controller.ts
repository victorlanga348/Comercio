import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import { AuthenticatedRequest, SessionGuard } from '../auth/session.guard'
import {
  MAX_VERIFICATION_FILE_BYTES,
  UploadedVerificationFile,
} from '../storage/private-file-storage.port'
import { CreateReportDto } from './dto/create-report.dto'
import { CreateResponseDto } from './dto/create-response.dto'
import { ListReportsQueryDto } from './dto/list-reports-query.dto'
import { UploadEvidenceDto } from './dto/upload-evidence.dto'
import { ModerationService } from './moderation.service'

export interface PrivateDownloadResponse {
  setHeader(name: string, value: string): void
  send(body: Buffer): void
}

export function writePrivateDownloadHeaders(
  response: PrivateDownloadResponse,
  file: { buffer: Buffer; mimeType: string; originalName: string },
) {
  response.setHeader('Content-Type', file.mimeType)
  response.setHeader('Content-Disposition', `attachment; filename="${file.originalName}"`)
  response.setHeader('X-Content-Type-Options', 'nosniff')
  response.setHeader('Cache-Control', 'private, no-store')
  response.send(file.buffer)
}

@Controller('reports')
@UseGuards(SessionGuard)
export class ReportsController {
  constructor(private readonly moderationService: ModerationService) {}

  @Post()
  create(@Body() dto: CreateReportDto, @Req() request: AuthenticatedRequest) {
    return this.moderationService.createReport(request.user!.id, dto)
  }

  @Get('mine')
  listMine(@Query() query: ListReportsQueryDto, @Req() request: AuthenticatedRequest) {
    return this.moderationService.listMyReports(request.user!.id, query)
  }

  @Get(':reportId')
  getOne(
    @Param('reportId', new ParseUUIDPipe()) reportId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.moderationService.getReportForActor(request.user!.id, reportId)
  }

  @Post(':reportId/evidence')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_VERIFICATION_FILE_BYTES, files: 1 },
    }),
  )
  uploadEvidence(
    @Param('reportId', new ParseUUIDPipe()) reportId: string,
    @UploadedFile() file: UploadedVerificationFile | undefined,
    @Body() dto: UploadEvidenceDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.moderationService.uploadEvidence(request.user!.id, reportId, file, dto)
  }

  @Get(':reportId/evidence/:evidenceId/download')
  async downloadEvidence(
    @Param('reportId', new ParseUUIDPipe()) reportId: string,
    @Param('evidenceId', new ParseUUIDPipe()) evidenceId: string,
    @Req() request: AuthenticatedRequest,
    @Res() response: PrivateDownloadResponse,
  ) {
    const file = await this.moderationService.downloadEvidence(
      request.user!.id,
      reportId,
      evidenceId,
    )
    writePrivateDownloadHeaders(response, file)
  }

  @Post(':reportId/responses')
  submitResponse(
    @Param('reportId', new ParseUUIDPipe()) reportId: string,
    @Body() dto: CreateResponseDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.moderationService.submitResponse(request.user!.id, reportId, dto)
  }
}
