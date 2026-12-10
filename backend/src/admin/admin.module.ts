import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PasswordResetToken } from '../auth/entities/password-reset-token.entity';
import { RefreshToken } from '../auth/entities/refresh-token.entity';
import { ChatMessage } from '../communications/entities/chat-message.entity';
import { Conversation } from '../communications/entities/conversation.entity';
import { EventRegistration } from '../communications/entities/event-registration.entity';
import { Notification } from '../communications/entities/notification.entity';
import { Banner } from '../dashboard/entities/banner.entity';
import { Category } from '../dashboard/entities/category.entity';
import { MedicalEvent } from '../dashboard/entities/event.entity';
import { PurchaseOrder } from '../dashboard/entities/order.entity';
import { Product } from '../dashboard/entities/product.entity';
import { Quotation } from '../dashboard/entities/quotation.entity';
import { Requirement } from '../dashboard/entities/requirement.entity';
import { Payment } from '../orders/entities/payment.entity';
import { User } from '../users/entities/user.entity';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AuditLog } from './entities/audit-log.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      RefreshToken,
      PasswordResetToken,
      Banner,
      Category,
      Product,
      MedicalEvent,
      EventRegistration,
      Requirement,
      Quotation,
      PurchaseOrder,
      Payment,
      AuditLog,
      Conversation,
      ChatMessage,
      Notification,
    ]),
  ],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
