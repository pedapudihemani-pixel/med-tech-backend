import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { User } from '../users/entities/user.entity';
import { DashboardService } from './dashboard.service';

@ApiTags('Dashboard')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('buyer')
  @ApiOperation({ summary: 'Consolidated Hospital Buyer Home Feed' })
  getBuyerDashboard(@CurrentUser() user: User) {
    return this.dashboardService.getBuyerDashboard(user);
  }

  @Get('buyer/stats')
  @ApiOperation({ summary: 'Hospital procurement summary & marketplace stats' })
  getBuyerStats(@CurrentUser() user: User) {
    return this.dashboardService.getBuyerStats(user);
  }

  @Get('vendor')
  @ApiOperation({ summary: 'Consolidated Medical Vendor Home Feed' })
  getVendorDashboard(@CurrentUser() user: User) {
    return this.dashboardService.getVendorDashboard(user);
  }

  @Get('vendor/kpis')
  @ApiOperation({ summary: 'Vendor 4-card pipeline KPIs' })
  getVendorKpis(@CurrentUser() user: User) {
    return this.dashboardService.getVendorKpis(user);
  }
}
