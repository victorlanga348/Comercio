import { Body, Controller, Delete, Get, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards } from '@nestjs/common'
import { AuthenticatedRequest, SessionGuard } from '../auth/session.guard'
import { CreateContactDto } from './dto/create-contact.dto'
import { CreateSupplierLocationDto } from './dto/create-location.dto'
import { CreateSupplierDto } from './dto/create-supplier.dto'
import { CreateSupplyAreaDto } from './dto/create-supply-area.dto'
import { UpdateSupplierDto } from './dto/update-supplier.dto'
import { UpdateContactDto } from './dto/update-contact.dto'
import { UpdateSupplierLocationDto } from './dto/update-location.dto'
import { SupplierTypeDto } from './dto/supplier-type.dto'
import { AssignSupplierTypeDto } from './dto/assign-supplier-type.dto'
import { ReviewChangeDto } from './dto/review-change.dto'
import { SupplierStateDto } from './dto/supplier-state.dto'
import { SupplierService } from './supplier.service'

@Controller('suppliers')
export class SupplierController {
  constructor(private readonly supplierService: SupplierService) {}

  @Get('types')
  listTypes() {
    return this.supplierService.listTypes()
  }

  @Post('types')
  @UseGuards(SessionGuard)
  createType(@Body() dto: SupplierTypeDto, @Req() request: AuthenticatedRequest) {
    return this.supplierService.createType(request.user!.id, dto)
  }

  @Get('change-requests')
  @UseGuards(SessionGuard)
  listChangeRequests(@Req() request: AuthenticatedRequest) {
    return this.supplierService.listChangeRequests(request.user!.id)
  }

  @Patch('change-requests/:requestId')
  @UseGuards(SessionGuard)
  reviewChange(
    @Param('requestId', new ParseUUIDPipe()) requestId: string,
    @Body() dto: ReviewChangeDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.supplierService.reviewChange(request.user!.id, requestId, dto)
  }

  @Get('mine')
  @UseGuards(SessionGuard)
  listMine(@Req() request: AuthenticatedRequest) {
    return this.supplierService.listMine(request.user!.id)
  }

  @Get(':supplierId')
  async publicProfile(@Param('supplierId', new ParseUUIDPipe()) supplierId: string) {
    const profile = await this.supplierService.publicProfile(supplierId)
    if (!profile) throw new NotFoundException('Fornecedor não encontrado.')
    return profile
  }

  @Post()
  @UseGuards(SessionGuard)
  create(@Body() dto: CreateSupplierDto, @Req() request: AuthenticatedRequest) {
    return this.supplierService.create(request.user!.id, dto)
  }

  @Get(':supplierId/manage')
  @UseGuards(SessionGuard)
  manage(@Param('supplierId', new ParseUUIDPipe()) supplierId: string, @Req() request: AuthenticatedRequest) {
    return this.supplierService.manage(request.user!.id, supplierId)
  }

  @Patch(':supplierId')
  @UseGuards(SessionGuard)
  update(
    @Param('supplierId', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: UpdateSupplierDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.supplierService.update(request.user!.id, supplierId, dto)
  }

  @Post(':supplierId/contacts')
  @UseGuards(SessionGuard)
  addContact(
    @Param('supplierId', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: CreateContactDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.supplierService.addContact(request.user!.id, supplierId, dto)
  }

  @Patch(':supplierId/contacts/:contactId')
  @UseGuards(SessionGuard)
  updateContact(
    @Param('supplierId', new ParseUUIDPipe()) supplierId: string,
    @Param('contactId', new ParseUUIDPipe()) contactId: string,
    @Body() dto: UpdateContactDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.supplierService.updateContact(request.user!.id, supplierId, contactId, dto)
  }

  @Delete(':supplierId/contacts/:contactId')
  @UseGuards(SessionGuard)
  deleteContact(
    @Param('supplierId', new ParseUUIDPipe()) supplierId: string,
    @Param('contactId', new ParseUUIDPipe()) contactId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.supplierService.deleteContact(request.user!.id, supplierId, contactId)
  }

  @Post(':supplierId/locations')
  @UseGuards(SessionGuard)
  addLocation(
    @Param('supplierId', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: CreateSupplierLocationDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.supplierService.addLocation(request.user!.id, supplierId, dto)
  }

  @Patch(':supplierId/locations/:supplierLocationId')
  @UseGuards(SessionGuard)
  updateLocation(
    @Param('supplierId', new ParseUUIDPipe()) supplierId: string,
    @Param('supplierLocationId', new ParseUUIDPipe()) supplierLocationId: string,
    @Body() dto: UpdateSupplierLocationDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.supplierService.updateLocation(
      request.user!.id,
      supplierId,
      supplierLocationId,
      dto,
    )
  }

  @Delete(':supplierId/locations/:supplierLocationId')
  @UseGuards(SessionGuard)
  deleteLocation(
    @Param('supplierId', new ParseUUIDPipe()) supplierId: string,
    @Param('supplierLocationId', new ParseUUIDPipe()) supplierLocationId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.supplierService.deleteLocation(request.user!.id, supplierId, supplierLocationId)
  }

  @Post(':supplierId/supply-areas')
  @UseGuards(SessionGuard)
  addSupplyArea(
    @Param('supplierId', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: CreateSupplyAreaDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.supplierService.addSupplyArea(request.user!.id, supplierId, dto)
  }

  @Delete(':supplierId/supply-areas/:supplyAreaId')
  @UseGuards(SessionGuard)
  deleteSupplyArea(
    @Param('supplierId', new ParseUUIDPipe()) supplierId: string,
    @Param('supplyAreaId', new ParseUUIDPipe()) supplyAreaId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.supplierService.deleteSupplyArea(request.user!.id, supplierId, supplyAreaId)
  }

  @Post(':supplierId/types')
  @UseGuards(SessionGuard)
  assignType(
    @Param('supplierId', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: AssignSupplierTypeDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.supplierService.assignType(request.user!.id, supplierId, dto.supplierTypeId)
  }

  @Delete(':supplierId/types/:supplierTypeId')
  @UseGuards(SessionGuard)
  removeType(
    @Param('supplierId', new ParseUUIDPipe()) supplierId: string,
    @Param('supplierTypeId', new ParseUUIDPipe()) supplierTypeId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.supplierService.removeType(request.user!.id, supplierId, supplierTypeId)
  }

  @Post(':supplierId/submit')
  @UseGuards(SessionGuard)
  submit(@Param('supplierId', new ParseUUIDPipe()) supplierId: string, @Req() request: AuthenticatedRequest) {
    return this.supplierService.submit(request.user!.id, supplierId)
  }

  @Post(':supplierId/approve')
  @UseGuards(SessionGuard)
  approve(@Param('supplierId', new ParseUUIDPipe()) supplierId: string, @Req() request: AuthenticatedRequest) {
    return this.supplierService.approve(request.user!.id, supplierId, 'APPROVED')
  }

  @Post(':supplierId/reject')
  @UseGuards(SessionGuard)
  reject(@Param('supplierId', new ParseUUIDPipe()) supplierId: string, @Req() request: AuthenticatedRequest) {
    return this.supplierService.approve(request.user!.id, supplierId, 'REJECTED')
  }

  @Post(':supplierId/suspend')
  @UseGuards(SessionGuard)
  suspend(
    @Param('supplierId', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: SupplierStateDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.supplierService.changeState(request.user!.id, supplierId, 'SUSPENDED', dto.reason)
  }

  @Post(':supplierId/reactivate')
  @UseGuards(SessionGuard)
  reactivate(
    @Param('supplierId', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: SupplierStateDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.supplierService.changeState(request.user!.id, supplierId, 'APPROVED', dto.reason)
  }
}
