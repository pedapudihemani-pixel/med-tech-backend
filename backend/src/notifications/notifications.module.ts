import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Notification } from '../communications/entities/notification.entity';
import { User } from '../users/entities/user.entity';
import { FcmController } from './fcm.controller';
import { FirebaseNotificationService } from './firebase-notification.service';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([User, Notification])],
  controllers: [FcmController],
  providers: [FirebaseNotificationService],
  exports: [FirebaseNotificationService],
})
export class NotificationsModule { }
