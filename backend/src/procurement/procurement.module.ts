import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Notification } from '../communications/entities/notification.entity';
import { PurchaseOrder } from '../dashboard/entities/order.entity';
import { Quotation } from '../dashboard/entities/quotation.entity';
import { Requirement } from '../dashboard/entities/requirement.entity';
import { User } from '../users/entities/user.entity';
import { ProcurementController } from './procurement.controller';
import { ProcurementService } from './procurement.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Requirement,
      Quotation,
      PurchaseOrder,
      User,
      Notification,
    ]),
  ],
  controllers: [ProcurementController],
  providers: [ProcurementService],
})
export class ProcurementModule {}
