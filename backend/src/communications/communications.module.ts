import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MedicalEvent } from '../dashboard/entities/event.entity';
import { User } from '../users/entities/user.entity';
import { CommunicationsController } from './communications.controller';
import { CommunicationsService } from './communications.service';
import { ChatMessage } from './entities/chat-message.entity';
import { Conversation } from './entities/conversation.entity';
import { EventRegistration } from './entities/event-registration.entity';
import { Notification } from './entities/notification.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Conversation,
      ChatMessage,
      Notification,
      EventRegistration,
      MedicalEvent,
      User,
    ]),
  ],
  controllers: [CommunicationsController],
  providers: [CommunicationsService],
})
export class CommunicationsModule {}
