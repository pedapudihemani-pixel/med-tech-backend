import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { User } from '../users/entities/user.entity';
import { FirebaseNotificationService } from './firebase-notification.service';

@ApiTags('Push Notifications (FCM)')
@Controller()
export class FcmController {
  constructor(private readonly fcmService: FirebaseNotificationService) {}

  @Post('users/fcm-token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Register or update device FCM token (POST)' })
  registerFcmTokenPost(
    @CurrentUser() user: User | null,
    @Body() body: { fcmToken: string; userId?: string },
  ) {
    if (!body?.fcmToken) {
      throw new BadRequestException('fcmToken is required.');
    }
    const targetUserId = user?.id || body?.userId;
    if (!targetUserId) {
      throw new BadRequestException('User identification is required.');
    }
    return this.fcmService.saveFcmToken(targetUserId, body.fcmToken.trim());
  }

  @Patch('users/fcm-token')
  @ApiOperation({ summary: 'Register or update device FCM token (PATCH)' })
  registerFcmTokenPatch(
    @CurrentUser() user: User | null,
    @Body() body: { fcmToken: string; userId?: string },
  ) {
    if (!body?.fcmToken) {
      throw new BadRequestException('fcmToken is required.');
    }
    const targetUserId = user?.id || body?.userId;
    if (!targetUserId) {
      throw new BadRequestException('User identification is required.');
    }
    return this.fcmService.saveFcmToken(targetUserId, body.fcmToken.trim());
  }

  @Delete('users/fcm-token')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Remove device FCM token (e.g. on logout)' })
  removeFcmToken(@CurrentUser() user: User) {
    return this.fcmService.clearFcmToken(user.id);
  }

  @Post('notifications/test-push')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Send a test FCM push notification to the logged-in device',
  })
  async sendTestPush(
    @CurrentUser() user: User,
    @Body() body?: { title?: string; body?: string },
  ) {
    const title = body?.title || 'MED TECH Push Test';
    const message =
      body?.body || `Hello ${user.name}, Firebase Push Notifications are active!`;
    const result = await this.fcmService.sendPushToToken(
      user.fcmToken || '',
      title,
      message,
      { type: 'general', id: user.id },
      user.id,
    );
    return {
      success: result.sent,
      message: result.sent
        ? 'Test push notification sent to device'
        : result.reason || 'Push not delivered',
      data: {
        firebaseConfigured: this.fcmService.isEnabled(),
        hasToken: Boolean(user.fcmToken),
        messageId: result.messageId ?? null,
      },
    };
  }
}
