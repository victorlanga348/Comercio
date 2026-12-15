import { Module } from '@nestjs/common'
import { SupplierMembershipController } from './supplier-membership.controller'
import { MembershipService } from './membership.service'
import { SupplierController } from './supplier.controller'
import { SupplierService } from './supplier.service'

@Module({
  controllers: [SupplierMembershipController, SupplierController],
  providers: [MembershipService, SupplierService],
})
export class SupplierMembershipModule {}
