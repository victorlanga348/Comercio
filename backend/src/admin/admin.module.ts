import { Module } from '@nestjs/common'
import { AdminController } from './admin.controller'
import { AdminService } from './admin.service'
import { SystemController } from './system.controller'

@Module({
  controllers: [AdminController, SystemController],
  providers: [AdminService],
  exports: [AdminService],
})
export class AdminModule {}
