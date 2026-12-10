import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminModule } from './admin/admin.module';
import { AuditLog } from './admin/entities/audit-log.entity';
import { AuthModule } from './auth/auth.module';
import { PasswordResetToken } from './auth/entities/password-reset-token.entity';
import { RefreshToken } from './auth/entities/refresh-token.entity';
import { EmailVerificationToken } from './auth/entities/email-verification-token.entity';
import { CommunicationsModule } from './communications/communications.module';
import { ChatMessage } from './communications/entities/chat-message.entity';
import { Conversation } from './communications/entities/conversation.entity';
import { EventRegistration } from './communications/entities/event-registration.entity';
import { Notification } from './communications/entities/notification.entity';
import { DashboardModule } from './dashboard/dashboard.module';
import { Banner } from './dashboard/entities/banner.entity';
import { Category } from './dashboard/entities/category.entity';
import { MedicalEvent } from './dashboard/entities/event.entity';
import { PurchaseOrder } from './dashboard/entities/order.entity';
import { Product } from './dashboard/entities/product.entity';
import { Quotation } from './dashboard/entities/quotation.entity';
import { Requirement } from './dashboard/entities/requirement.entity';
import { Payment } from './orders/entities/payment.entity';
import { NotificationsModule } from './notifications/notifications.module';
import { OrdersModule } from './orders/orders.module';
import { ProcurementModule } from './procurement/procurement.module';
import { User } from './users/entities/user.entity';
import { VendorModule } from './vendor/vendor.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: (configService.get<string>('DB_TYPE') as 'mysql') || 'mysql',
        host: configService.get<string>('DB_HOST') || '127.0.0.1',
        port: Number(configService.get<string>('DB_PORT') || 3306),
        username: configService.get<string>('DB_USERNAME') || 'root',
        password: configService.get<string>('DB_PASSWORD') || '',
        database: configService.get<string>('DB_DATABASE') || 'med_tech',
        entities: [
          User,
          RefreshToken,
          PasswordResetToken,
          EmailVerificationToken,
          Banner,
          Category,
          Product,
          MedicalEvent,
          Requirement,
          Quotation,
          PurchaseOrder,
          Payment,
          Conversation,
          ChatMessage,
          Notification,
          EventRegistration,
          AuditLog,
        ],
        synchronize: configService.get<string>('DB_SYNCHRONIZE') !== 'false',
        logging: configService.get<string>('DB_LOGGING') === 'true',
        charset: 'utf8mb4',
      }),
    }),
    AuthModule,
    NotificationsModule,
    DashboardModule,
    ProcurementModule,
    OrdersModule,
    VendorModule,
    CommunicationsModule,
    AdminModule,
  ],
})
export class AppModule {}
