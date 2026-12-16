import { Controller, Get, Query } from '@nestjs/common'
import { SearchOffersQueryDto } from './dto/search-offers-query.dto'
import { SearchService } from './search.service'

@Controller('public')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Get('search')
  search(@Query() query: SearchOffersQueryDto) {
    return this.searchService.search(query)
  }
}
