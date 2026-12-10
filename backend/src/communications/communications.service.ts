import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'crypto';
import { Repository } from 'typeorm';
import { MedicalEvent } from '../dashboard/entities/event.entity';
import { FirebaseNotificationService } from '../notifications/firebase-notification.service';
import { User, UserRole } from '../users/entities/user.entity';
import { ChatMessage } from './entities/chat-message.entity';
import { Conversation } from './entities/conversation.entity';
import { EventRegistration } from './entities/event-registration.entity';
import { Notification } from './entities/notification.entity';

@Injectable()
export class CommunicationsService implements OnModuleInit {
  private readonly logger = new Logger(CommunicationsService.name);

  constructor(
    @InjectRepository(Conversation)
    private readonly conversationsRepo: Repository<Conversation>,
    @InjectRepository(ChatMessage)
    private readonly messagesRepo: Repository<ChatMessage>,
    @InjectRepository(Notification)
    private readonly notificationsRepo: Repository<Notification>,
    @InjectRepository(EventRegistration)
    private readonly eventRegsRepo: Repository<EventRegistration>,
    @InjectRepository(MedicalEvent)
    private readonly eventsRepo: Repository<MedicalEvent>,
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
    private readonly fcmService: FirebaseNotificationService,
  ) { }

  async onModuleInit() {
    if ((await this.conversationsRepo.count()) === 0) {
      const conv = await this.conversationsRepo.save(
        this.conversationsRepo.create({
          id: 'conv_001',
          buyerId: 'buyer_101',
          vendorId: 'vendor_202',
          buyerName: 'Dr. Rajesh Sharma (Metro General)',
          vendorName: 'Apex MedTech Solutions Ltd.',
          subject: 'Mindray Resona 7 Ultrasound Quotation',
          lastMessage:
            'We can include 3-year CMC and on-site radiology training with delivery in 10 days.',
          lastMessageAt: new Date(),
        }),
      );
      await this.messagesRepo.save([
        this.messagesRepo.create({
          conversationId: conv.id,
          senderId: 'buyer_101',
          senderName: 'Dr. Rajesh Sharma',
          senderRole: 'buyer',
          content:
            'Hi Vikram, does your quote for Mindray Resona 7 include the cardiac probe and DICOM 3.0 pack?',
          isRead: true,
        }),
        this.messagesRepo.create({
          conversationId: conv.id,
          senderId: 'vendor_202',
          senderName: 'Vikram Malhotra',
          senderRole: 'vendor',
          content:
            'We can include 3-year CMC and on-site radiology training with delivery in 10 days.',
          isRead: false,
        }),
      ]);
      this.logger.log('Seeded initial B2B chat conversation.');
    }

    if ((await this.notificationsRepo.count()) === 0) {
      await this.notificationsRepo.save([
        this.notificationsRepo.create({
          userId: 'buyer_101',
          title: 'New Quotation Received',
          body: 'Apex MedTech Solutions submitted a quote for Multipara ICU Patient Monitors.',
          type: 'quotation',
          referenceId: 'quote_101',
          isRead: false,
        }),
        this.notificationsRepo.create({
          userId: 'vendor_202',
          title: 'Action Required: New Purchase Order',
          body: 'PO-2026-014 from Max Care Hospital is awaiting your acknowledgement.',
          type: 'order',
          referenceId: 'po_2026_014',
          isRead: false,
        }),
      ]);
      this.logger.log('Seeded initial notifications.');
    }
  }

  async getConversations(user: User) {
    const where =
      user.role === UserRole.VENDOR
        ? { vendorId: user.id }
        : { buyerId: user.id };
    const convs = await this.conversationsRepo.find({
      where,
      order: { lastMessageAt: 'DESC' },
    });

    const data = await Promise.all(
      convs.map(async (c) => {
        const unreadCount = await this.messagesRepo
          .createQueryBuilder('m')
          .where('m.conversationId = :cid', { cid: c.id })
          .andWhere('m.senderId != :uid', { uid: user.id })
          .andWhere('m.isRead = false')
          .getCount();
        return { ...c, unreadCount };
      }),
    );

    return { success: true, data };
  }

  async getMessages(conversationId: string) {
    const conv = await this.conversationsRepo.findOne({
      where: { id: conversationId },
    });
    if (!conv) {
      return {
        success: true,
        conversation: null,
        data: [],
      };
    }
    const messages = await this.messagesRepo.find({
      where: { conversationId },
      order: { createdAt: 'ASC' },
    });
    return {
      success: true,
      conversation: conv,
      data: messages,
    };
  }

  async sendMessage(user: User, body: any) {
    const content = body.content || body.message;
    if (!content) {
      throw new BadRequestException('content is required.');
    }

    let conversation: Conversation | null = null;
    if (body.conversationId) {
      conversation = await this.conversationsRepo.findOne({
        where: { id: body.conversationId },
      });
    }

    if (!conversation) {
      let recipientId = body.recipientId || body.vendorId || body.buyerId;
      if (!recipientId) {
        recipientId = user.role === UserRole.BUYER ? 'vendor_69352789' : 'buyer_793e77e5';
      }
      const recipient = await this.usersRepo.findOne({
        where: { id: recipientId },
      });
      const isBuyer = user.role === UserRole.BUYER;
      const isRecipientAdmin =
        recipient?.role === UserRole.ADMIN ||
        recipientId === 'admin' ||
        recipientId === 'admin_001';

      conversation = await this.conversationsRepo.save(
        this.conversationsRepo.create({
          id: body.conversationId || `conv_${randomBytes(4).toString('hex')}`,
          buyerId: isRecipientAdmin ? user.id : (isBuyer ? user.id : recipientId),
          vendorId: isRecipientAdmin ? recipientId : (isBuyer ? recipientId : user.id),
          buyerName: isBuyer
            ? user.hospitalName || user.name
            : recipient?.hospitalName || recipient?.name || 'Hospital Buyer',
          vendorName: isRecipientAdmin
            ? 'MED TECH Super Admin'
            : (isBuyer
              ? recipient?.companyName || recipient?.name || 'Medical Vendor'
              : user.companyName || user.name),
          subject: body.subject || (isRecipientAdmin ? 'Platform Support & Inquiries' : 'B2B Procurement Discussion'),
          lastMessage: content,
          lastMessageAt: new Date(),
        }),
      );
    }

    const msg = await this.messagesRepo.save(
      this.messagesRepo.create({
        conversationId: conversation.id,
        senderId: user.id,
        senderName: user.name,
        senderRole: user.role,
        content: String(content).trim(),
        attachmentUrl: body.attachmentUrl || null,
        isRead: false,
      }),
    );

    conversation.lastMessage = msg.content;
    conversation.lastMessageAt = new Date();
    await this.conversationsRepo.save(conversation);

    // Event 7: Notify chat recipient via In-App + FCM Push
    const recipientUserId =
      user.id === conversation.buyerId
        ? conversation.vendorId
        : conversation.buyerId;
    if (recipientUserId && recipientUserId !== user.id) {
      await this.fcmService.notifyUser({
        userId: recipientUserId,
        title: `New message from ${user.name}`,
        body: msg.content.slice(0, 140),
        type: 'chat',
        referenceId: conversation.id,
        data: { conversationId: conversation.id },
      });
    }

    return {
      success: true,
      message: 'Message sent',
      data: msg,
    };
  }

  async markConversationRead(user: User, conversationId: string) {
    await this.messagesRepo
      .createQueryBuilder()
      .update(ChatMessage)
      .set({ isRead: true })
      .where('conversationId = :cid', { cid: conversationId })
      .andWhere('senderId != :uid', { uid: user.id })
      .execute();

    return { success: true, message: 'Conversation marked as read' };
  }

  async getNotifications(user: User) {
    const items = await this.notificationsRepo.find({
      where: { userId: user.id },
      order: { createdAt: 'DESC' },
      take: 50,
    });
    return { success: true, data: items };
  }

  async getUnreadCount(user: User) {
    const count = await this.notificationsRepo.count({
      where: { userId: user.id, isRead: false },
    });
    return { success: true, data: { unreadCount: count } };
  }

  async markAllNotificationsRead(user: User) {
    await this.notificationsRepo.update(
      { userId: user.id, isRead: false },
      { isRead: true },
    );
    await this.usersRepo.update(
      { id: user.id },
      { unreadNotificationsCount: 0 },
    );
    return { success: true, message: 'All notifications marked as read' };
  }

  async markNotificationRead(user: User, id: string) {
    const notif = await this.notificationsRepo.findOne({
      where: { id, userId: user.id },
    });
    if (!notif) throw new NotFoundException('Notification not found.');
    if (!notif.isRead) {
      notif.isRead = true;
      await this.notificationsRepo.save(notif);
      const remaining = await this.notificationsRepo.count({
        where: { userId: user.id, isRead: false },
      });
      await this.usersRepo.update(
        { id: user.id },
        { unreadNotificationsCount: remaining },
      );
    }
    return { success: true, message: 'Notification marked as read' };
  }

  async registerForEvent(user: User, eventId: string) {
    const event = await this.eventsRepo.findOne({ where: { id: eventId } });
    if (!event) throw new NotFoundException('Event not found.');

    const existing = await this.eventRegsRepo.findOne({
      where: { eventId, userId: user.id },
    });
    if (existing) {
      return {
        success: true,
        message: 'Already registered for this event',
        data: existing,
      };
    }

    const reg = await this.eventRegsRepo.save(
      this.eventRegsRepo.create({
        eventId,
        userId: user.id,
        attendeeName: user.name,
        attendeeEmail: user.email,
        passCode: `MT-${randomBytes(3).toString('hex').toUpperCase()}`,
      }),
    );

    return {
      success: true,
      message: 'Free pass claimed successfully',
      data: reg,
    };
  }
}
