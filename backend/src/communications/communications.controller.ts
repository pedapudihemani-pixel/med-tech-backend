import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import * as fs from 'fs';
import { diskStorage } from 'multer';
import * as path from 'path';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { User } from '../users/entities/user.entity';
import { CommunicationsService } from './communications.service';

const chatAttachmentStorage = diskStorage({
  destination: (_req, _file, cb) => {
    const dir = path.join(process.cwd(), 'uploads', 'chat');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '.bin');
    cb(null, `chat_${Date.now()}${ext}`);
  },
});

@ApiTags('Chat, Notifications & Events')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class CommunicationsController {
  constructor(private readonly commsService: CommunicationsService) {}

  @Get('chats/conversations')
  @ApiOperation({ summary: 'List active B2B chat threads' })
  getConversations(@CurrentUser() user: User) {
    return this.commsService.getConversations(user);
  }

  @Get('chats/conversations/:id/messages')
  @ApiOperation({ summary: 'Get message history for a conversation' })
  getMessages(@Param('id') id: string) {
    return this.commsService.getMessages(id);
  }

  @Post('chats/messages')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Send a chat message' })
  sendMessage(@CurrentUser() user: User, @Body() body: any) {
    return this.commsService.sendMessage(user, body);
  }

  @Post('chats/upload-attachment')
  @UseInterceptors(FileInterceptor('file', { storage: chatAttachmentStorage }))
  @ApiOperation({
    summary: 'Upload spec sheet, brochure, or proposal document into chat',
  })
  uploadAttachment(@UploadedFile() file: any) {
    if (!file) {
      throw new BadRequestException('No file uploaded (field name: "file").');
    }
    return {
      success: true,
      message: 'Attachment uploaded successfully',
      data: {
        attachmentUrl: `/uploads/chat/${file.filename}`,
        filename: file.filename,
        size: file.size,
      },
    };
  }

  @Patch('chats/conversations/:id/read')
  @ApiOperation({ summary: 'Mark all messages in a conversation as read' })
  markConversationRead(@CurrentUser() user: User, @Param('id') id: string) {
    return this.commsService.markConversationRead(user, id);
  }

  @Get('notifications')
  @ApiOperation({ summary: 'List user notifications' })
  getNotifications(@CurrentUser() user: User) {
    return this.commsService.getNotifications(user);
  }

  @Get('notifications/unread-count')
  @ApiOperation({ summary: 'Get unread notification badge count' })
  getUnreadCount(@CurrentUser() user: User) {
    return this.commsService.getUnreadCount(user);
  }

  @Patch('notifications/read-all')
  @ApiOperation({ summary: 'Mark all notifications as read' })
  markAllNotificationsRead(@CurrentUser() user: User) {
    return this.commsService.markAllNotificationsRead(user);
  }

  @Patch('notifications/:id/read')
  @ApiOperation({ summary: 'Mark a notification as read' })
  markNotificationRead(@CurrentUser() user: User, @Param('id') id: string) {
    return this.commsService.markNotificationRead(user, id);
  }

  @Post('events/:id/register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register / claim free pass for a medical event' })
  registerForEvent(@CurrentUser() user: User, @Param('id') id: string) {
    return this.commsService.registerForEvent(user, id);
  }
}
