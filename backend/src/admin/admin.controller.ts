import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common'
import { AuthenticatedRequest, SessionGuard } from '../auth/session.guard'
import { AdminService } from './admin.service'
import { AssignRoleDto } from './dto/assign-role.dto'
import { ListAdminSuppliersQueryDto } from './dto/list-admin-suppliers-query.dto'
import { ListUsersQueryDto } from './dto/list-users-query.dto'
import { UpdateMaintenanceDto } from './dto/update-maintenance.dto'
import { UpdateUserStatusDto } from './dto/update-user-status.dto'

@Controller('admin')
@UseGuards(SessionGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Patch('maintenance')
  updateMaintenance(@Body() dto: UpdateMaintenanceDto, @Req() request: AuthenticatedRequest) {
    return this.adminService.updateMaintenance(request.user!.id, dto)
  }

  @Get('suppliers')
  listSuppliers(
    @Query() query: ListAdminSuppliersQueryDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.adminService.listSuppliers(request.user!.id, query)
  }

  @Get('catalog/categories')
  listAllCategories(@Req() request: AuthenticatedRequest) {
    return this.adminService.listAllCategories(request.user!.id)
  }

  @Get('catalog/products')
  listAllProducts(@Req() request: AuthenticatedRequest) {
    return this.adminService.listAllProducts(request.user!.id)
  }

  @Get('users')
  listUsers(@Query() query: ListUsersQueryDto, @Req() request: AuthenticatedRequest) {
    return this.adminService.listUsers(request.user!.id, query.q)
  }

  @Patch('users/:userId/status')
  updateUserStatus(
    @Param('userId', new ParseUUIDPipe()) userId: string,
    @Body() dto: UpdateUserStatusDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.adminService.updateUserStatus(request.user!.id, userId, dto)
  }

  @Post('users/:userId/roles')
  assignRole(
    @Param('userId', new ParseUUIDPipe()) userId: string,
    @Body() dto: AssignRoleDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.adminService.assignRole(request.user!.id, userId, dto)
  }

  @Delete('users/:userId/roles/:roleCode')
  removeRole(
    @Param('userId', new ParseUUIDPipe()) userId: string,
    @Param('roleCode') roleCode: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.adminService.removeRole(request.user!.id, userId, roleCode)
  }

  @Post('users/:userId/revoke-sessions')
  revokeUserSessions(
    @Param('userId', new ParseUUIDPipe()) userId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.adminService.revokeUserSessions(request.user!.id, userId)
  }
}
