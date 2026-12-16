import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards } from '@nestjs/common'
import { AuthenticatedRequest, SessionGuard } from '../auth/session.guard'
import { CreateOfferDto } from './dto/create-offer.dto'
import { UpdateAvailabilityDto } from './dto/update-availability.dto'
import { UpdateOfferDto } from './dto/update-offer.dto'
import { OffersService } from './offers.service'

@Controller('suppliers/:supplierId/offers')
@UseGuards(SessionGuard)
export class OffersController {
  constructor(private readonly offersService: OffersService) {}

  @Post()
  create(
    @Param('supplierId', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: CreateOfferDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.offersService.createOffer(request.user!.id, supplierId, dto)
  }

  @Get()
  list(
    @Param('supplierId', new ParseUUIDPipe()) supplierId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.offersService.listOffers(request.user!.id, supplierId)
  }

  @Get(':offerId')
  getOne(
    @Param('supplierId', new ParseUUIDPipe()) supplierId: string,
    @Param('offerId', new ParseUUIDPipe()) offerId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.offersService.getOffer(request.user!.id, supplierId, offerId)
  }

  @Patch(':offerId')
  update(
    @Param('supplierId', new ParseUUIDPipe()) supplierId: string,
    @Param('offerId', new ParseUUIDPipe()) offerId: string,
    @Body() dto: UpdateOfferDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.offersService.updateOffer(request.user!.id, supplierId, offerId, dto)
  }

  @Post(':offerId/availability')
  updateAvailability(
    @Param('supplierId', new ParseUUIDPipe()) supplierId: string,
    @Param('offerId', new ParseUUIDPipe()) offerId: string,
    @Body() dto: UpdateAvailabilityDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.offersService.updateAvailability(request.user!.id, supplierId, offerId, dto)
  }
}
