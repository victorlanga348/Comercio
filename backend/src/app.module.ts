import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { APP_GUARD } from '@nestjs/core'
import { AdminModule } from './admin/admin.module'
import { MaintenanceGuard } from './admin/maintenance.guard'
import { AuthModule } from './auth/auth.module'
import { CsrfOriginGuard } from './auth/csrf-origin.guard'
import { CatalogModule } from './catalog/catalog.module'
import { HealthModule } from './health/health.module'
import { ModerationModule } from './moderation/moderation.module'
import { OffersModule } from './offers/offers.module'
import { PrismaModule } from './prisma/prisma.module'
import { SearchModule } from './search/search.module'
import { StorageModule } from './storage/storage.module'
import { SupplierMembershipModule } from './suppliers/supplier-membership.module'
import { VerificationModule } from './verification/verification.module'

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    CatalogModule,
    SupplierMembershipModule,
    OffersModule,
    SearchModule,
    StorageModule,
    VerificationModule,
    ModerationModule,
    AdminModule,
    HealthModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: CsrfOriginGuard,
    },
    {
      provide: APP_GUARD,
      useClass: MaintenanceGuard,
    },
  ],
})
export class AppModule {}
