import { Body, Controller, Get, NotFoundException, Param, ParseUUIDPipe, Patch, Req, UseGuards } from '@nestjs/common'
import { AuthenticatedRequest, SessionGuard } from '../auth/session.guard'
import { VerifyOriginDto } from './dto/verify-origin.dto'
import { OffersService } from './offers.service'

@Controller('public/offers')
export class PublicOffersController {
  constructor(private readonly offersService: OffersService) {}

  @Get(':offerId')
  async getPublicOffer(@Param('offerId', new ParseUUIDPipe()) offerId: string) {
    const offer = await this.offersService.getPublicOffer(offerId)
    if (!offer) throw new NotFoundException('Oferta não encontrada.')
    return offer
  }
}

@Controller('offers')
@UseGuards(SessionGuard)
export class AdminOfferOriginController {
  constructor(private readonly offersService: OffersService) {}

  @Patch(':offerId/origin-verification')
  verifyOrigin(
    @Param('offerId', new ParseUUIDPipe()) offerId: string,
    @Body() dto: VerifyOriginDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.offersService.verifyOrigin(request.user!.id, offerId, dto)
  }
}
