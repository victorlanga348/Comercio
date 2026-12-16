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
import { CreateCheckDto } from './dto/create-check.dto'
import { DecideVerificationDto } from './dto/decide-verification.dto'
import { ListCasesQueryDto } from './dto/list-cases-query.dto'
import { VerificationService } from './verification.service'

interface DownloadResponse {
  setHeader(name: string, value: string): void
  send(body: Buffer): void
}

@Controller('verification')
@UseGuards(SessionGuard)
export class VerificationController {
  constructor(private readonly verificationService: VerificationService) {}

  @Get('cases')
  listCases(@Query() query: ListCasesQueryDto, @Req() request: AuthenticatedRequest) {
    return this.verificationService.listCases(request.user!.id, query.status)
  }

  @Get('cases/:caseId')
  getCase(
    @Param('caseId', new ParseUUIDPipe()) caseId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.verificationService.getCase(request.user!.id, caseId)
  }

  @Post('cases/:caseId/start-review')
  startReview(
    @Param('caseId', new ParseUUIDPipe()) caseId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.verificationService.startReview(request.user!.id, caseId)
  }

  @Post('cases/:caseId/checks')
  addCheck(
    @Param('caseId', new ParseUUIDPipe()) caseId: string,
    @Body() dto: CreateCheckDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.verificationService.addCheck(request.user!.id, caseId, dto)
  }

  @Post('cases/:caseId/decide')
  decide(
    @Param('caseId', new ParseUUIDPipe()) caseId: string,
    @Body() dto: DecideVerificationDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.verificationService.decide(request.user!.id, caseId, dto)
  }

  @Get('documents/:documentId/download')
  async downloadDocument(
    @Param('documentId', new ParseUUIDPipe()) documentId: string,
    @Req() request: AuthenticatedRequest,
    @Res() response: DownloadResponse,
  ) {
    const file = await this.verificationService.downloadDocument(request.user!.id, documentId)
    response.setHeader('Content-Type', file.mimeType)
    response.setHeader('Content-Disposition', `attachment; filename="${file.originalName}"`)
    response.setHeader('X-Content-Type-Options', 'nosniff')
    response.setHeader('Cache-Control', 'private, no-store')
    response.send(file.buffer)
  }
}
