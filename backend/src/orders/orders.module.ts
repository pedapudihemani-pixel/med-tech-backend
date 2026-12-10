import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Notification } from '../communications/entities/notification.entity';
import { PurchaseOrder } from '../dashboard/entities/order.entity';
import { Product } from '../dashboard/entities/product.entity';
import { User } from '../users/entities/user.entity';
import { Payment } from './entities/payment.entity';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PurchaseOrder,
      Payment,
      Product,
      User,
      Notification,
    ]),
  ],
  controllers: [OrdersController],
  providers: [OrdersService],
})
export class OrdersModule {}
