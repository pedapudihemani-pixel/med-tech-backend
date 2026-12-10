import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Category } from '../dashboard/entities/category.entity';
import { Product } from '../dashboard/entities/product.entity';
import { VendorProductsController } from './vendor-products.controller';
import { VendorProductsService } from './vendor-products.service';

@Module({
  imports: [TypeOrmModule.forFeature([Product, Category])],
  controllers: [VendorProductsController],
  providers: [VendorProductsService],
})
export class VendorModule {}
