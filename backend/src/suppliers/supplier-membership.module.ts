import { Module } from '@nestjs/common'
import { VerificationModule } from '../verification/verification.module'
import { SupplierMembershipController } from './supplier-membership.controller'
import { MembershipService } from './membership.service'
import { SupplierController } from './supplier.controller'
import { SupplierService } from './supplier.service'

@Module({
  imports: [VerificationModule],
  controllers: [SupplierMembershipController, SupplierController],
  providers: [MembershipService, SupplierService],
})
export class SupplierMembershipModule {}
