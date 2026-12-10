import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import * as fs from 'fs';
import * as path from 'path';
import { In, Repository } from 'typeorm';
import { Notification } from '../communications/entities/notification.entity';
import { User } from '../users/entities/user.entity';

export interface NotifyUserInput {
  userId: string;
  title: string;
  body: string;
  type: 'order' | 'quotation' | 'requirement' | 'chat' | 'general';
  referenceId?: string;
  data?: Record<string, string>;
}

@Injectable()
export class FirebaseNotificationService implements OnModuleInit {
  private readonly logger = new Logger(FirebaseNotificationService.name);
  private firebaseReady = false;

  constructor(
    private readonly configService: ConfigService,
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
    @InjectRepository(Notification)
    private readonly notificationsRepo: Repository<Notification>,
  ) { }

  onModuleInit() {
    this.initFirebase();
  }

  private initFirebase() {
    if (getApps().length > 0) {
      this.firebaseReady = true;
      return;
    }

    // Option 1: serviceAccountKey.json file
    const configuredPath =
      this.configService.get<string>('FIREBASE_SERVICE_ACCOUNT_PATH') ||
      'serviceAccountKey.json';
    const fullPath = path.isAbsolute(configuredPath)
      ? configuredPath
      : path.join(process.cwd(), configuredPath);

    if (fs.existsSync(fullPath)) {
      try {
        const serviceAccount = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
        initializeApp({
          credential: cert(serviceAccount),
        });
        this.firebaseReady = true;
        this.logger.log(`Firebase Admin initialized using ${fullPath}`);
        return;
      } catch (err: any) {
        this.logger.error(
          `Failed to load Firebase service account at ${fullPath}: ${err.message}`,
        );
      }
    }

    // Option 2: Individual environment variables
    const projectId = this.configService.get<string>('FIREBASE_PROJECT_ID');
    const clientEmail = this.configService.get<string>('FIREBASE_CLIENT_EMAIL');
    const privateKey = this.configService
      .get<string>('FIREBASE_PRIVATE_KEY')
      ?.replace(/\\n/g, '\n');

    if (projectId && clientEmail && privateKey) {
      try {
        initializeApp({
          credential: cert({
            projectId,
            clientEmail,
            privateKey,
          }),
        });
        this.firebaseReady = true;
        this.logger.log('Firebase Admin initialized using environment variables');
        return;
      } catch (err: any) {
        this.logger.error(`Firebase env init failed: ${err.message}`);
      }
    }

    this.logger.warn(
      'Firebase serviceAccountKey.json not found — running FCM in dry-run mode (in-app notifications still saved to MySQL). Place serviceAccountKey.json in backend/ to enable live push delivery.',
    );
  }

  isEnabled(): boolean {
    return this.firebaseReady;
  }

  async saveFcmToken(userId: string, fcmToken: string) {
    await this.usersRepo.update({ id: userId }, { fcmToken });
    return {
      success: true,
      message: 'FCM token registered successfully',
      data: { firebaseConfigured: this.firebaseReady },
    };
  }

  async clearFcmToken(userId: string) {
    await this.usersRepo.update({ id: userId }, { fcmToken: null });
    return {
      success: true,
      message: 'FCM token cleared successfully',
    };
  }

  async sendPushToToken(
    fcmToken: string,
    title: string,
    body: string,
    data: Record<string, string> = {},
    userIdForCleanup?: string,
  ): Promise<{ sent: boolean; messageId?: string; reason?: string }> {
    if (!fcmToken) {
      return { sent: false, reason: 'No FCM token registered for user' };
    }

    if (!this.firebaseReady) {
      this.logger.log(
        `[FCM Dry-Run] to=${fcmToken.slice(0, 16)}... | title="${title}" | body="${body}" | data=${JSON.stringify(data)}`,
      );
      return { sent: false, reason: 'Firebase serviceAccountKey.json not configured' };
    }

    try {
      const messageId = await getMessaging().send({
        token: fcmToken,
        notification: { title, body },
        data,
        android: {
          priority: 'high',
          notification: {
            channelId: 'medtech_alerts_v3',
            defaultSound: true,
            defaultVibrateTimings: true,
          },
        },
        apns: {
          payload: {
            aps: {
              sound: 'default',
              badge: 1,
            },
          },
        },
      });
      return { sent: true, messageId };
    } catch (err: any) {
      this.logger.error(`FCM send failed: ${err.code || err.message}`);
      if (
        userIdForCleanup &&
        (err.code === 'messaging/registration-token-not-registered' ||
          err.code === 'messaging/invalid-registration-token')
      ) {
        await this.usersRepo.update({ id: userIdForCleanup }, { fcmToken: null });
      }
      return { sent: false, reason: err.message };
    }
  }

  /**
   * Saves an In-App Notification record, increments unread counter, and sends a real-time FCM push.
   */
  async notifyUser(input: NotifyUserInput) {
    const saved = await this.notificationsRepo.save(
      this.notificationsRepo.create({
        userId: input.userId,
        title: input.title,
        body: input.body,
        type: input.type,
        referenceId: input.referenceId ?? null,
        isRead: false,
      }),
    );

    await this.usersRepo.increment(
      { id: input.userId },
      'unreadNotificationsCount',
      1,
    );

    const user = await this.usersRepo.findOne({
      where: { id: input.userId },
      select: ['id', 'fcmToken'],
    });

    const payloadData: Record<string, string> = {
      type: input.type,
      id: input.referenceId || saved.id,
      notificationId: saved.id,
      ...(input.data || {}),
    };

    if (user?.fcmToken) {
      await this.sendPushToToken(
        user.fcmToken,
        input.title,
        input.body,
        payloadData,
        user.id,
      );
    }

    return saved;
  }

  /**
   * Broadcasts an In-App Notification + FCM multicast push to multiple users (e.g., all verified vendors on a new RFQ).
   */
  async notifyMultipleUsers(
    userIds: string[],
    payload: Omit<NotifyUserInput, 'userId'>,
  ) {
    if (!userIds.length) return;

    const notifications = userIds.map((userId) =>
      this.notificationsRepo.create({
        userId,
        title: payload.title,
        body: payload.body,
        type: payload.type,
        referenceId: payload.referenceId ?? null,
        isRead: false,
      }),
    );
    await this.notificationsRepo.save(notifications);

    await this.usersRepo
      .createQueryBuilder()
      .update(User)
      .set({ unreadNotificationsCount: () => 'unreadNotificationsCount + 1' })
      .whereInIds(userIds)
      .execute();

    const users = await this.usersRepo.find({
      where: { id: In(userIds) },
      select: ['id', 'fcmToken'],
    });
    const tokens = users
      .map((u) => u.fcmToken)
      .filter((t): t is string => Boolean(t));

    if (!tokens.length) return;

    const data: Record<string, string> = {
      type: payload.type,
      id: payload.referenceId || '',
      ...(payload.data || {}),
    };

    if (!this.firebaseReady) {
      this.logger.log(
        `[FCM Multicast Dry-Run] count=${tokens.length} | title="${payload.title}" | data=${JSON.stringify(data)}`,
      );
      return;
    }

    try {
      await getMessaging().sendEachForMulticast({
        tokens,
        notification: { title: payload.title, body: payload.body },
        data,
        android: {
          priority: 'high',
          notification: {
            channelId: 'medtech_alerts_v2',
            sound: 'medtech_chime',
          },
        },
      });
    } catch (err: any) {
      this.logger.error(`FCM multicast error: ${err.message}`);
    }
  }
}
