import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../users/entities/user.entity';
import { DashboardController } from './dashboard.controller';
import { DashboardSeedService } from './dashboard.seed';
import { DashboardService } from './dashboard.service';
import { Banner } from './entities/banner.entity';
import { Category } from './entities/category.entity';
import { MedicalEvent } from './entities/event.entity';
import { PurchaseOrder } from './entities/order.entity';
import { Product } from './entities/product.entity';
import { Quotation } from './entities/quotation.entity';
import { Requirement } from './entities/requirement.entity';
import { MarketplaceController } from './marketplace.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      Banner,
      Category,
      Product,
      MedicalEvent,
      Requirement,
      Quotation,
      PurchaseOrder,
    ]),
  ],
  controllers: [DashboardController, MarketplaceController],
  providers: [DashboardService, DashboardSeedService],
  exports: [DashboardService],
})
export class DashboardModule {}
