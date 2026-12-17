import { Controller, Get, Param, ParseUUIDPipe, Req, UseGuards } from '@nestjs/common'
import { AuthenticatedRequest, SessionGuard } from '../auth/session.guard'
import { ModerationService } from './moderation.service'

@Controller('suppliers/:supplierId/reports')
@UseGuards(SessionGuard)
export class SupplierReportsController {
  constructor(private readonly moderationService: ModerationService) {}

  @Get()
  listForSupplier(
    @Param('supplierId', new ParseUUIDPipe()) supplierId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.moderationService.listSupplierReports(request.user!.id, supplierId)
  }
}
