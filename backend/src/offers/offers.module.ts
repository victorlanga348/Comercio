import { Module } from '@nestjs/common'
import { OffersController } from './offers.controller'
import { OffersService } from './offers.service'
import { AdminOfferOriginController, PublicOffersController } from './public-offers.controller'

@Module({
  controllers: [OffersController, PublicOffersController, AdminOfferOriginController],
  providers: [OffersService],
  exports: [OffersService],
})
export class OffersModule {}
