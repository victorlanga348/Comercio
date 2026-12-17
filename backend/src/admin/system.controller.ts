import { Controller, Get } from '@nestjs/common'
import { AdminService } from './admin.service'

@Controller('system')
export class SystemController {
  constructor(private readonly adminService: AdminService) {}

  @Get('maintenance')
  getMaintenance() {
    return this.adminService.getPublicMaintenanceStatus()
  }
}
