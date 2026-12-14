import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Req, UseGuards } from '@nestjs/common'
import { AuthenticatedRequest, SessionGuard } from '../auth/session.guard'
import { AddMemberDto } from './dto/add-member.dto'
import { MembershipService } from './membership.service'

@Controller('suppliers/:supplierId/members')
@UseGuards(SessionGuard)
export class SupplierMembershipController {
  constructor(private readonly membershipService: MembershipService) {}

  @Get()
  list(
    @Param('supplierId', new ParseUUIDPipe()) supplierId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.membershipService.listMembers(request.user!.id, supplierId)
  }

  @Post()
  add(
    @Param('supplierId', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: AddMemberDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.membershipService.addMember(request.user!.id, supplierId, dto)
  }
}
