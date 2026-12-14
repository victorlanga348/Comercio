import { Module } from '@nestjs/common'
import { SupplierMembershipController } from './supplier-membership.controller'
import { MembershipService } from './membership.service'

@Module({
  controllers: [SupplierMembershipController],
  providers: [MembershipService],
})
export class SupplierMembershipModule {}
