import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { User } from '../users/entities/user.entity';
import { DashboardService } from './dashboard.service';

@ApiTags('Marketplace & Catalog')
@Controller()
export class MarketplaceController {
  constructor(private readonly dashboardService: DashboardService) { }

  @Get('banners')
  @ApiOperation({ summary: 'Promotional hero healthcare banners for carousel' })
  getBanners() {
    return this.dashboardService.getBanners();
  }

  @Get('categories')
  @ApiOperation({ summary: 'Medical product categories with item counts' })
  getCategories() {
    return this.dashboardService.getCategories();
  }

  @Get('categories/:id')
  @ApiOperation({ summary: 'Get single medical category details' })
  getCategoryById(@Param('id') id: string) {
    return this.dashboardService.getCategoryById(id);
  }

  @Get('categories/:id/products')
  @ApiOperation({ summary: 'Get all products belonging to a category' })
  getCategoryProducts(@Param('id') id: string) {
    return this.dashboardService.getCategoryProducts(id);
  }

  @Get('products/trending')
  @ApiOperation({ summary: 'Top-viewed & high-demand medical products' })
  @ApiQuery({ name: 'limit', required: false, example: 10 })
  getTrendingProducts(@Query('limit') limit?: string) {
    return this.dashboardService.getTrendingProducts(Number(limit) || 10);
  }

  @Get('products/latest')
  @ApiOperation({ summary: 'Latest medical equipment' })
  @ApiQuery({ name: 'limit', required: false, example: 10 })
  getLatestProducts(@Query('limit') limit?: string) {
    return this.dashboardService.getLatestProducts(Number(limit) || 10);
  }

  @Get('products')
  @ApiOperation({ summary: 'List & search products with filters & pagination' })
  @ApiQuery({
    name: 'sort',
    required: false,
    enum: ['trending', 'latest', 'price_asc', 'price_desc'],
  })
  @ApiQuery({ name: 'categoryId', required: false })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'minPrice', required: false })
  @ApiQuery({ name: 'maxPrice', required: false })
  @ApiQuery({ name: 'limit', required: false, example: 10 })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  listProducts(
    @Query('sort') sort?: string,
    @Query('categoryId') categoryId?: string,
    @Query('search') search?: string,
    @Query('minPrice') minPrice?: string,
    @Query('maxPrice') maxPrice?: string,
    @Query('limit') limit?: string,
    @Query('page') page?: string,
  ) {
    return this.dashboardService.listProducts({
      sort,
      categoryId,
      search,
      minPrice: minPrice ? Number(minPrice) : undefined,
      maxPrice: maxPrice ? Number(maxPrice) : undefined,
      limit: limit ? Number(limit) : undefined,
      page: page ? Number(page) : undefined,
    });
  }

  @Get('products/:id')
  @ApiOperation({ summary: 'Get full product specification sheet & bulk tiers' })
  getProductById(@Param('id') id: string) {
    return this.dashboardService.getProductById(id);
  }

  @Get('products/:id/reviews')
  @ApiOperation({ summary: 'Get hospital customer reviews for a product' })
  getProductReviews(@Param('id') id: string) {
    return this.dashboardService.getProductReviews(id);
  }

  @Get('suppliers/featured')
  @ApiOperation({ summary: 'Top verified OEM suppliers & distributors' })
  getFeaturedSuppliers() {
    return this.dashboardService.getFeaturedSuppliers();
  }

  @Get('suppliers')
  @ApiOperation({ summary: 'Search verified medical suppliers & distributors' })
  @ApiQuery({ name: 'search', required: false })
  listSuppliers(@Query('search') search?: string) {
    return this.dashboardService.listSuppliers(search);
  }

  @Get('suppliers/:id')
  @ApiOperation({ summary: 'Get supplier profile, certifications & catalog' })
  getSupplierById(@Param('id') id: string) {
    return this.dashboardService.getSupplierById(id);
  }

  @Get('events')
  @ApiOperation({ summary: 'List all medical technology expos & conferences' })
  listEvents() {
    return this.dashboardService.getUpcomingEvents();
  }

  @Get('events/upcoming')
  @ApiOperation({ summary: 'Upcoming healthcare conferences & trade shows' })
  getUpcomingEvents() {
    return this.dashboardService.getUpcomingEvents();
  }

  @Get('events/:id')
  @ApiOperation({ summary: 'Get medical event details, agenda & venue' })
  getEventById(@Param('id') id: string) {
    return this.dashboardService.getEventById(id);
  }

  @Get('requirements/recent-enquiries')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Recent hospital procurement enquiries' })
  getRecentEnquiries(@CurrentUser() user: User) {
    return this.dashboardService.getRecentEnquiries(user);
  }

  @Get('requirements/feed')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Open hospital requirements (RFQ feed for vendors)' })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['open', 'quoted', 'closed', 'all'],
  })
  @ApiQuery({ name: 'categoryId', required: false })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  getRequirementsFeed(
    @CurrentUser() user: User,
    @Query('status') status?: string,
    @Query('categoryId') categoryId?: string,
    @Query('limit') limit?: string,
    @Query('page') page?: string,
  ) {
    return this.dashboardService.getRequirementsFeed(user, {
      status,
      categoryId,
      limit: limit ? Number(limit) : undefined,
      page: page ? Number(page) : undefined,
    });
  }

  @Get('orders/actionable')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Orders requiring vendor dispatch, invoice, or acknowledgement',
  })
  getActionableOrders(@CurrentUser() user: User) {
    return this.dashboardService.getActionableOrders(user);
  }
}
