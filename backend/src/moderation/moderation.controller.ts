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
  UseGuards,
} from '@nestjs/common'
import { AuthenticatedRequest, SessionGuard } from '../auth/session.guard'
import { CloseReportDto } from './dto/close-report.dto'
import { DecideReportDto } from './dto/decide-report.dto'
import { ListReportsQueryDto } from './dto/list-reports-query.dto'
import { ManageInvestigationDto } from './dto/manage-investigation.dto'
import { RequestResponseDto } from './dto/request-response.dto'
import { SupplierModerationActionDto } from './dto/supplier-moderation-action.dto'
import { TriageReportDto } from './dto/triage-report.dto'
import { ModerationService } from './moderation.service'
import { PrivateDownloadResponse, writePrivateDownloadHeaders } from './reports.controller'

@Controller('moderation')
@UseGuards(SessionGuard)
export class ModerationController {
  constructor(private readonly moderationService: ModerationService) {}

  @Get('reports')
  listReports(@Query() query: ListReportsQueryDto, @Req() request: AuthenticatedRequest) {
    return this.moderationService.listModerationReports(request.user!.id, query)
  }

  @Get('reports/:reportId')
  getReport(
    @Param('reportId', new ParseUUIDPipe()) reportId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.moderationService.getModerationReport(request.user!.id, reportId)
  }

  @Post('reports/:reportId/triage')
  triageReport(
    @Param('reportId', new ParseUUIDPipe()) reportId: string,
    @Body() dto: TriageReportDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.moderationService.triageReport(request.user!.id, reportId, dto)
  }

  @Post('reports/:reportId/investigation')
  manageInvestigation(
    @Param('reportId', new ParseUUIDPipe()) reportId: string,
    @Body() dto: ManageInvestigationDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.moderationService.manageInvestigation(request.user!.id, reportId, dto)
  }

  @Post('reports/:reportId/request-response')
  requestResponse(
    @Param('reportId', new ParseUUIDPipe()) reportId: string,
    @Body() dto: RequestResponseDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.moderationService.requestSupplierResponse(request.user!.id, reportId, dto)
  }

  @Post('reports/:reportId/decide')
  decideReport(
    @Param('reportId', new ParseUUIDPipe()) reportId: string,
    @Body() dto: DecideReportDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.moderationService.decideReport(request.user!.id, reportId, dto)
  }

  @Post('reports/:reportId/close')
  closeReport(
    @Param('reportId', new ParseUUIDPipe()) reportId: string,
    @Body() dto: CloseReportDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.moderationService.closeReport(request.user!.id, reportId, dto)
  }

  @Get('reports/:reportId/evidence/:evidenceId/download')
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

  @Post('suppliers/:supplierId/suspend')
  suspendSupplier(
    @Param('supplierId', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: SupplierModerationActionDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.moderationService.suspendSupplier(request.user!.id, supplierId, dto)
  }

  @Post('suppliers/:supplierId/reactivate')
  reactivateSupplier(
    @Param('supplierId', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: SupplierModerationActionDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.moderationService.reactivateSupplier(request.user!.id, supplierId, dto)
  }
}
