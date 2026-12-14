import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards } from '@nestjs/common'
import { AuthenticatedRequest, SessionGuard } from '../auth/session.guard'
import { CatalogService } from './catalog.service'
import { CreateCategoryDto } from './dto/create-category.dto'
import { CreateLocationDto } from './dto/create-location.dto'
import { CreateProductRequestDto } from './dto/create-product-request.dto'
import { CreateProductDto } from './dto/create-product.dto'
import { ReviewProductRequestDto } from './dto/review-product-request.dto'

@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get('categories')
  listCategories() {
    return this.catalogService.listCategories()
  }

  @Get('products')
  listProducts() {
    return this.catalogService.listProducts()
  }

  @Get('locations')
  listLocations() {
    return this.catalogService.listLocations()
  }

  @Post('categories')
  @UseGuards(SessionGuard)
  createCategory(@Body() dto: CreateCategoryDto, @Req() request: AuthenticatedRequest) {
    return this.catalogService.createCategory(request.user!.id, dto)
  }

  @Post('products')
  @UseGuards(SessionGuard)
  createProduct(@Body() dto: CreateProductDto, @Req() request: AuthenticatedRequest) {
    return this.catalogService.createProduct(request.user!.id, dto)
  }

  @Post('product-requests')
  @UseGuards(SessionGuard)
  requestProduct(@Body() dto: CreateProductRequestDto, @Req() request: AuthenticatedRequest) {
    return this.catalogService.requestProduct(request.user!.id, dto)
  }

  @Get('product-requests')
  @UseGuards(SessionGuard)
  listProductRequests(@Req() request: AuthenticatedRequest) {
    return this.catalogService.listProductRequests(request.user!.id)
  }

  @Patch('product-requests/:requestId')
  @UseGuards(SessionGuard)
  reviewProductRequest(
    @Param('requestId', new ParseUUIDPipe()) requestId: string,
    @Body() dto: ReviewProductRequestDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.catalogService.reviewProductRequest(request.user!.id, requestId, dto)
  }

  @Post('locations')
  @UseGuards(SessionGuard)
  createLocation(@Body() dto: CreateLocationDto, @Req() request: AuthenticatedRequest) {
    return this.catalogService.createLocation(request.user!.id, dto)
  }
}
