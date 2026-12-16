import { Module } from '@nestjs/common'
import { StorageModule } from '../storage/storage.module'
import { SupplierVerificationController } from './supplier-verification.controller'
import { VerificationController } from './verification.controller'
import { VerificationService } from './verification.service'

@Module({
  imports: [StorageModule],
  controllers: [SupplierVerificationController, VerificationController],
  providers: [VerificationService],
  exports: [VerificationService],
})
export class VerificationModule {}
