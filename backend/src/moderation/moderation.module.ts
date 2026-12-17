import { Module } from '@nestjs/common'
import { StorageModule } from '../storage/storage.module'
import { VerificationModule } from '../verification/verification.module'
import { ModerationController } from './moderation.controller'
import { ModerationService } from './moderation.service'
import { NotificationsController } from './notifications.controller'
import { ReportsController } from './reports.controller'
import { SupplierReportsController } from './supplier-reports.controller'

@Module({
  imports: [StorageModule, VerificationModule],
  controllers: [
    ReportsController,
    SupplierReportsController,
    ModerationController,
    NotificationsController,
  ],
  providers: [ModerationService],
  exports: [ModerationService],
})
export class ModerationModule {}
