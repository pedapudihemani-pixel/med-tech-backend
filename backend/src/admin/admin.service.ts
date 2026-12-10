import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { Repository } from 'typeorm';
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
import {
  Requirement,
  RequirementStatus,
} from '../dashboard/entities/requirement.entity';
import { Payment } from '../orders/entities/payment.entity';
import {
  User,
  UserRole,
  VerificationStatus,
} from '../users/entities/user.entity';
import { AuditLog } from './entities/audit-log.entity';

export interface AdminSession {
  userId: string;
  email: string;
  name: string;
  expiresAt: number;
}

@Injectable()
export class AdminService implements OnModuleInit {
  private readonly logger = new Logger(AdminService.name);
  private readonly sessions = new Map<string, AdminSession>();

  constructor(
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
    @InjectRepository(RefreshToken)
    private readonly refreshTokensRepo: Repository<RefreshToken>,
    @InjectRepository(PasswordResetToken)
    private readonly resetTokensRepo: Repository<PasswordResetToken>,
    @InjectRepository(Product)
    private readonly productsRepo: Repository<Product>,
    @InjectRepository(Category)
    private readonly categoriesRepo: Repository<Category>,
    @InjectRepository(Banner)
    private readonly bannersRepo: Repository<Banner>,
    @InjectRepository(MedicalEvent)
    private readonly eventsRepo: Repository<MedicalEvent>,
    @InjectRepository(EventRegistration)
    private readonly eventRegsRepo: Repository<EventRegistration>,
    @InjectRepository(Requirement)
    private readonly requirementsRepo: Repository<Requirement>,
    @InjectRepository(Quotation)
    private readonly quotationsRepo: Repository<Quotation>,
    @InjectRepository(PurchaseOrder)
    private readonly ordersRepo: Repository<PurchaseOrder>,
    @InjectRepository(Payment)
    private readonly paymentsRepo: Repository<Payment>,
    @InjectRepository(AuditLog)
    private readonly auditLogsRepo: Repository<AuditLog>,
    @InjectRepository(Conversation)
    private readonly conversationsRepo: Repository<Conversation>,
    @InjectRepository(ChatMessage)
    private readonly chatMessagesRepo: Repository<ChatMessage>,
    @InjectRepository(Notification)
    private readonly notificationsRepo: Repository<Notification>,
    private readonly configService: ConfigService,
  ) {}

  private async logAudit(
    adminId: string,
    adminEmail: string,
    action: string,
    entityType: string,
    entityId?: string | null,
    details?: string,
  ) {
    await this.auditLogsRepo.save(
      this.auditLogsRepo.create({
        adminId,
        adminEmail,
        action,
        entityType,
        entityId: entityId ?? null,
        details: details ?? null,
      }),
    );
  }

  async onModuleInit() {
    await this.seedInitialData();
  }

  private async seedInitialData() {
    const email = (
      this.configService.get<string>('ADMIN_DEFAULT_EMAIL') ||
      'admin@medtech.com'
    )
      .trim()
      .toLowerCase();
    const password =
      this.configService.get<string>('ADMIN_DEFAULT_PASSWORD') || 'Admin@123!';

    const existingAdmin = await this.usersRepo.findOne({ where: { email } });
    if (!existingAdmin) {
      await this.usersRepo.save(
        this.usersRepo.create({
          id: 'admin_001',
          role: UserRole.ADMIN,
          name: 'MED TECH Super Admin',
          email,
          passwordHash: await bcrypt.hash(password, 12),
          phone: '+91 11 4000 0000',
          address: 'MED TECH HQ, New Delhi',
          isVerified: true,
          verificationStatus: VerificationStatus.APPROVED,
        }),
      );
      this.logger.log(`Seeded default admin: ${email}`);
    }

    const totalUsers = await this.usersRepo.count();
    if (totalUsers <= 1) {
      const sampleUsers: Partial<User>[] = [
        {
          id: 'buyer_101',
          role: UserRole.BUYER,
          name: 'Dr. Rajesh Sharma',
          email: 'dr.sharma@metrogeneral.org',
          passwordHash: await bcrypt.hash('Password123!', 12),
          phone: '+91 98110 23456',
          address: 'Dock 4, Radiology Complex, Metro General Hospital, New Delhi',
          hospitalName: 'Metro General Multi-Specialty Hospital',
          hospitalRegNo: 'DEL/HOSP/2019/8492',
          bedCount: 450,
          isVerified: true,
          verificationStatus: VerificationStatus.APPROVED,
          unreadNotificationsCount: 3,
        },
        {
          id: 'vendor_202',
          role: UserRole.VENDOR,
          name: 'Vikram Malhotra',
          email: 'sales@apexmedtech.com',
          passwordHash: await bcrypt.hash('Password123!', 12),
          phone: '+91 98200 87654',
          address: 'Plot 42, Okhla Industrial Area Phase-III, New Delhi',
          companyName: 'Apex MedTech Solutions Ltd.',
          businessType: 'Authorized Distributor',
          certifications: ['ISO 13485', 'CDSCO Registered', 'CE Certified'],
          gstin: '07AABCA1234F1Z5',
          isVerified: true,
          verificationStatus: VerificationStatus.APPROVED,
          unreadNotificationsCount: 4,
        },
        {
          id: 'buyer_103',
          role: UserRole.BUYER,
          name: 'Dr. Meera Iyer',
          email: 'procurement@cityclinic.org',
          passwordHash: await bcrypt.hash('Password123!', 12),
          phone: '+91 98100 55555',
          address: 'MG Road, Bengaluru, Karnataka',
          hospitalName: 'City Specialty Hospital',
          hospitalRegNo: 'KA/HOSP/2025/1022',
          bedCount: 180,
          isVerified: false,
          verificationStatus: VerificationStatus.PENDING,
          unreadNotificationsCount: 1,
        },
        {
          id: 'vendor_204',
          role: UserRole.VENDOR,
          name: 'Suresh Nair',
          email: 'contracts@biohealth.in',
          passwordHash: await bcrypt.hash('Password123!', 12),
          phone: '+91 98450 11223',
          address: 'Peenya Industrial Area, Bengaluru, Karnataka',
          companyName: 'BioHealth Instruments Corp.',
          businessType: 'Manufacturer',
          certifications: ['ISO 13485:2016', 'CDSCO Class C/D', 'CE Marked'],
          gstin: '29AAAAA0000A1Z5',
          isVerified: false,
          verificationStatus: VerificationStatus.PENDING,
          unreadNotificationsCount: 0,
        },
      ];

      for (const sample of sampleUsers) {
        const exists = await this.usersRepo.findOne({
          where: { email: sample.email },
        });
        if (!exists) {
          await this.usersRepo.save(this.usersRepo.create(sample));
        }
      }
      this.logger.log('Seeded initial sample buyers & vendors in med_tech.');
    }
  }

  private sanitizeUser(user: User) {
    const { passwordHash, ...safe } = user;
    return safe;
  }

  async login(email: string, password: string) {
    if (!email || !password) {
      throw new BadRequestException('Email and password are required.');
    }
    const admin = await this.usersRepo.findOne({
      where: { email: email.trim().toLowerCase(), role: UserRole.ADMIN },
    });
    if (!admin) {
      throw new UnauthorizedException('Invalid admin credentials.');
    }
    const valid = await bcrypt.compare(password, admin.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid admin credentials.');
    }

    const token = randomBytes(32).toString('hex');
    const session: AdminSession = {
      userId: admin.id,
      email: admin.email,
      name: admin.name,
      expiresAt: Date.now() + 24 * 60 * 60 * 1000,
    };
    this.sessions.set(token, session);

    return {
      success: true,
      token,
      admin: {
        id: admin.id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
      },
    };
  }

  validateToken(token?: string): AdminSession {
    if (!token) {
      throw new UnauthorizedException('Admin session required.');
    }
    const session = this.sessions.get(token);
    if (!session || session.expiresAt < Date.now()) {
      if (session) this.sessions.delete(token);
      throw new UnauthorizedException('Admin session expired.');
    }
    return session;
  }

  logout(token?: string) {
    if (token) this.sessions.delete(token);
    return { success: true, message: 'Logged out' };
  }

  async getDashboard() {
    const [
      totalUsers,
      totalBuyers,
      totalVendors,
      pendingVerifications,
      pendingHospitalApprovals,
      pendingVendorApprovals,
      approvedAccounts,
      rejectedAccounts,
      activeSessions,
      resetRequests,
      totalProducts,
      openRfqs,
      totalOrders,
      allOrders,
      allPayments,
      recentUsers,
      pendingUsers,
    ] = await Promise.all([
      this.usersRepo.count(),
      this.usersRepo.count({ where: { role: UserRole.BUYER } }),
      this.usersRepo.count({ where: { role: UserRole.VENDOR } }),
      this.usersRepo.count({
        where: { verificationStatus: VerificationStatus.PENDING },
      }),
      this.usersRepo.count({
        where: {
          role: UserRole.BUYER,
          verificationStatus: VerificationStatus.PENDING,
        },
      }),
      this.usersRepo.count({
        where: {
          role: UserRole.VENDOR,
          verificationStatus: VerificationStatus.PENDING,
        },
      }),
      this.usersRepo.count({
        where: { verificationStatus: VerificationStatus.APPROVED },
      }),
      this.usersRepo.count({
        where: { verificationStatus: VerificationStatus.REJECTED },
      }),
      this.refreshTokensRepo.count({ where: { isRevoked: false } }),
      this.resetTokensRepo.count(),
      this.productsRepo.count(),
      this.requirementsRepo.count({ where: { status: RequirementStatus.OPEN } }),
      this.ordersRepo.count(),
      this.ordersRepo.find({ select: ['totalAmount', 'status'] }),
      this.paymentsRepo.find({ select: ['amount', 'status'] }),
      this.usersRepo.find({ order: { createdAt: 'DESC' }, take: 8 }),
      this.usersRepo.find({
        where: { verificationStatus: VerificationStatus.PENDING },
        order: { createdAt: 'DESC' },
        take: 10,
      }),
    ]);

    const totalOrderVolume = allOrders.reduce(
      (sum, o) => sum + Number(o.totalAmount || 0),
      0,
    );
    const escrowBalanceHeld = allPayments
      .filter((p) => ['escrow_held', 'completed', 'verified'].includes(p.status))
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);

    return {
      success: true,
      stats: {
        totalUsers,
        totalBuyers,
        totalVendors,
        pendingVerifications,
        pendingHospitalApprovals,
        pendingVendorApprovals,
        approvedAccounts,
        rejectedAccounts,
        activeSessions,
        resetRequests,
        totalProducts,
        openRfqs,
        totalOrders,
        totalOrderVolume,
        gmvTotal: totalOrderVolume,
        escrowBalanceHeld,
      },
      recentUsers: recentUsers.map((u) => this.sanitizeUser(u)),
      pendingUsers: pendingUsers.map((u) => this.sanitizeUser(u)),
    };
  }

  async listUsers(filters: { role?: string; status?: string; search?: string }) {
    const qb = this.usersRepo
      .createQueryBuilder('user')
      .orderBy('user.createdAt', 'DESC');

    if (filters.role && filters.role !== 'all') {
      qb.andWhere('user.role = :role', { role: filters.role });
    }
    if (filters.status && filters.status !== 'all') {
      qb.andWhere('user.verificationStatus = :status', {
        status: filters.status,
      });
    }
    if (filters.search && filters.search.trim()) {
      const q = `%${filters.search.trim().toLowerCase()}%`;
      qb.andWhere(
        '(LOWER(user.name) LIKE :q OR LOWER(user.email) LIKE :q OR LOWER(COALESCE(user.hospitalName, "")) LIKE :q OR LOWER(COALESCE(user.companyName, "")) LIKE :q)',
        { q },
      );
    }

    const users = await qb.getMany();
    return {
      success: true,
      users: users.map((u) => this.sanitizeUser(u)),
    };
  }

  async createUser(body: any) {
    if (!body?.email || !body?.name || !body?.password) {
      throw new BadRequestException('Name, email, and password are required.');
    }
    const email = String(body.email).trim().toLowerCase();
    const existing = await this.usersRepo.findOne({ where: { email } });
    if (existing) {
      throw new ConflictException('A user with this email already exists.');
    }

    const role = (body.role as UserRole) || UserRole.BUYER;
    const isVerified = body.isVerified !== false;
    const certifications =
      typeof body.certifications === 'string'
        ? body.certifications
            .split(',')
            .map((s: string) => s.trim())
            .filter(Boolean)
        : Array.isArray(body.certifications)
          ? body.certifications
          : null;

    const user = this.usersRepo.create({
      role,
      name: String(body.name).trim(),
      email,
      passwordHash: await bcrypt.hash(String(body.password), 12),
      phone: body.phone ? String(body.phone).trim() : null,
      address: body.address ? String(body.address).trim() : null,
      hospitalName: body.hospitalName ? String(body.hospitalName).trim() : null,
      hospitalRegNo: body.hospitalRegNo
        ? String(body.hospitalRegNo).trim()
        : null,
      bedCount: body.bedCount ? Number(body.bedCount) : null,
      companyName: body.companyName ? String(body.companyName).trim() : null,
      businessType: body.businessType ? String(body.businessType).trim() : null,
      certifications,
      gstin: body.gstin ? String(body.gstin).trim() : null,
      isVerified,
      verificationStatus: isVerified
        ? VerificationStatus.APPROVED
        : VerificationStatus.PENDING,
    });

    const saved = await this.usersRepo.save(user);
    return { success: true, user: this.sanitizeUser(saved) };
  }

  async updateUser(id: string, body: any) {
    const user = await this.usersRepo.findOne({ where: { id } });
    if (!user) throw new NotFoundException('User not found.');

    if (body.name !== undefined) user.name = String(body.name).trim();
    if (body.phone !== undefined) user.phone = String(body.phone).trim() || null;
    if (body.address !== undefined)
      user.address = String(body.address).trim() || null;
    if (body.hospitalName !== undefined)
      user.hospitalName = String(body.hospitalName).trim() || null;
    if (body.hospitalRegNo !== undefined)
      user.hospitalRegNo = String(body.hospitalRegNo).trim() || null;
    if (body.bedCount !== undefined)
      user.bedCount = body.bedCount ? Number(body.bedCount) : null;
    if (body.companyName !== undefined)
      user.companyName = String(body.companyName).trim() || null;
    if (body.businessType !== undefined)
      user.businessType = String(body.businessType).trim() || null;
    if (body.gstin !== undefined) user.gstin = String(body.gstin).trim() || null;
    if (body.certifications !== undefined) {
      user.certifications =
        typeof body.certifications === 'string'
          ? body.certifications
              .split(',')
              .map((s: string) => s.trim())
              .filter(Boolean)
          : Array.isArray(body.certifications)
            ? body.certifications
            : null;
    }
    if (body.password && String(body.password).length >= 8) {
      user.passwordHash = await bcrypt.hash(String(body.password), 12);
    }

    const saved = await this.usersRepo.save(user);
    return { success: true, user: this.sanitizeUser(saved) };
  }

  async approveUser(id: string, adminEmail: string, notes?: string) {
    const user = await this.usersRepo.findOne({ where: { id } });
    if (!user) throw new NotFoundException('User not found.');
    user.isVerified = true;
    user.verificationStatus = VerificationStatus.APPROVED;
    user.verificationNotes =
      notes?.trim() || `Approved by ${adminEmail} on ${new Date().toISOString()}`;
    const saved = await this.usersRepo.save(user);
    await this.logAudit(
      'admin',
      adminEmail,
      'USER_APPROVED',
      'User',
      user.id,
      `Approved ${user.role} ${user.email}. ${notes || ''}`.trim(),
    );
    return {
      success: true,
      message: 'User approved. Verification badge awarded.',
      user: this.sanitizeUser(saved),
    };
  }

  async rejectUser(id: string, adminEmail: string, notes?: string) {
    const user = await this.usersRepo.findOne({ where: { id } });
    if (!user) throw new NotFoundException('User not found.');
    user.isVerified = false;
    user.verificationStatus = VerificationStatus.REJECTED;
    user.verificationNotes =
      notes?.trim() || `Rejected by ${adminEmail} on ${new Date().toISOString()}`;
    const saved = await this.usersRepo.save(user);
    await this.logAudit(
      'admin',
      adminEmail,
      'USER_REJECTED',
      'User',
      user.id,
      `Rejected ${user.role} ${user.email}. ${notes || ''}`.trim(),
    );
    return {
      success: true,
      message: 'User registration rejected with feedback.',
      user: this.sanitizeUser(saved),
    };
  }

  async deleteUser(id: string, currentAdminId: string) {
    if (id === currentAdminId) {
      throw new BadRequestException('Cannot delete your own admin account.');
    }
    const user = await this.usersRepo.findOne({ where: { id } });
    if (!user) throw new NotFoundException('User not found.');
    await this.usersRepo.remove(user);
    return { success: true, message: 'User deleted successfully.' };
  }

  async listSessions() {
    const tokens = await this.refreshTokensRepo.find({
      relations: ['user'],
      order: { createdAt: 'DESC' },
      take: 100,
    });
    return {
      success: true,
      sessions: tokens.map((t) => ({
        id: t.id,
        userId: t.userId,
        userName: t.user?.name || 'Unknown',
        userEmail: t.user?.email || 'Unknown',
        userRole: t.user?.role || '-',
        isRevoked: t.isRevoked,
        expiresAt: t.expiresAt,
        createdAt: t.createdAt,
      })),
    };
  }

  async revokeSession(id: string) {
    const token = await this.refreshTokensRepo.findOne({ where: { id } });
    if (!token) throw new NotFoundException('Session not found.');
    token.isRevoked = true;
    await this.refreshTokensRepo.save(token);
    return { success: true, message: 'Session revoked.' };
  }

  // --- Marketplace Products ---
  async listProducts(search?: string) {
    const qb = this.productsRepo
      .createQueryBuilder('p')
      .orderBy('p.createdAt', 'DESC');
    if (search && search.trim()) {
      const q = `%${search.trim().toLowerCase()}%`;
      qb.andWhere(
        '(LOWER(p.name) LIKE :q OR LOWER(p.brand) LIKE :q OR LOWER(p.sku) LIKE :q OR LOWER(p.vendor) LIKE :q)',
        { q },
      );
    }
    const items = await qb.getMany();
    return {
      success: true,
      products: items.map((p) => ({
        ...p,
        price: Number(p.price),
        rating: Number(p.rating),
      })),
    };
  }

  async toggleProductTrending(id: string) {
    const product = await this.productsRepo.findOne({ where: { id } });
    if (!product) throw new NotFoundException('Product not found.');
    product.isTrending = !product.isTrending;
    await this.productsRepo.save(product);
    return { success: true, isTrending: product.isTrending };
  }

  async deleteProduct(id: string) {
    const product = await this.productsRepo.findOne({ where: { id } });
    if (!product) throw new NotFoundException('Product not found.');
    await this.productsRepo.remove(product);
    return { success: true, message: 'Product deleted.' };
  }

  async createProduct(body: any) {
    if (!body.name || !body.price) {
      throw new BadRequestException('name and price are required.');
    }
    const cat = body.categoryId
      ? await this.categoriesRepo.findOne({ where: { id: body.categoryId } })
      : null;
    const subcategory = body.subcategory
      ? String(body.subcategory).trim()
      : null;
    if (cat && subcategory) {
      const existingSubs = Array.isArray(cat.subcategories)
        ? cat.subcategories
        : [];
      if (
        !existingSubs.some(
          (s) => s.toLowerCase() === subcategory.toLowerCase(),
        )
      ) {
        cat.subcategories = [...existingSubs, subcategory];
        await this.categoriesRepo.save(cat);
      }
    }
    const saved = await this.productsRepo.save(
      this.productsRepo.create({
        id: `prod_${randomBytes(4).toString('hex')}`,
        sku: body.sku || `MED-${randomBytes(3).toString('hex').toUpperCase()}`,
        name: String(body.name).trim(),
        brand: body.brand || 'OEM',
        categoryId: body.categoryId || 'cat_diagnostic',
        categoryName: cat?.name || 'Diagnostic Equipment',
        subcategory,
        description: body.description || '',
        price: Number(body.price),
        unit: body.unit || 'Unit',
        stockQuantity: Number(body.stockQuantity || 5),
        minOrderQuantity: Number(body.minOrderQuantity || 1),
        vendor: body.vendor || 'Apex MedTech Solutions Ltd.',
        vendorId: 'vendor_202',
        location: body.location || 'New Delhi, India',
        isTrending: Boolean(body.isTrending),
        isQuoteOnly: Boolean(body.isQuoteOnly),
        certifications: ['ISO 13485', 'CE Marked'],
        imageUrl:
          body.imageUrl ||
          'https://images.unsplash.com/photo-1579684385127-1ef15d508118?w=800&auto=format&fit=crop&q=80',
      }),
    );
    return { success: true, product: { ...saved, price: Number(saved.price) } };
  }

  // --- RFQs & Quotations ---
  async listRequirements() {
    const reqs = await this.requirementsRepo.find({
      order: { createdAt: 'DESC' },
    });
    const data = await Promise.all(
      reqs.map(async (r) => {
        const quotesCount = await this.quotationsRepo.count({
          where: { requirementId: r.id },
        });
        return {
          ...r,
          targetBudget: Number(r.targetBudget),
          quotesCount,
        };
      }),
    );
    return { success: true, requirements: data };
  }

  async closeRequirement(id: string) {
    const req = await this.requirementsRepo.findOne({ where: { id } });
    if (!req) throw new NotFoundException('Requirement not found.');
    req.status = RequirementStatus.CLOSED;
    await this.requirementsRepo.save(req);
    return { success: true, message: 'RFQ closed.' };
  }

  // --- Orders ---
  async listOrders() {
    const orders = await this.ordersRepo.find({
      order: { orderDate: 'DESC' },
    });
    const data = await Promise.all(
      orders.map(async (o) => {
        const payments = await this.paymentsRepo.find({
          where: { orderId: o.id },
        });
        const paidAmount = payments.reduce((s, p) => s + Number(p.amount), 0);
        const rawOtp = o.deliveryOtp && o.deliveryOtp.trim() ? o.deliveryOtp.trim() : null;
        const seed = o.id || o.orderNumber || '1000';
        const fallbackOtp = ((Math.abs(seed.split('').reduce((acc, c) => ((acc << 5) - acc) + c.charCodeAt(0), 0)) % 9000) + 1000).toString();
        const deliveryOtp = rawOtp || fallbackOtp;
        return {
          ...o,
          deliveryOtp,
          totalAmount: Number(o.totalAmount),
          paidAmount,
        };
      }),
    );
    return { success: true, orders: data };
  }

  // --- Categories, Banners & Events ---
  async getCatalogContent() {
    const [categories, banners, events] = await Promise.all([
      this.categoriesRepo.find({ order: { sortOrder: 'ASC' } }),
      this.bannersRepo.find({ order: { sortOrder: 'ASC' } }),
      this.eventsRepo.find({ order: { createdAt: 'ASC' } }),
    ]);

    const eventsWithRegs = await Promise.all(
      events.map(async (e) => ({
        ...e,
        registrationsCount: await this.eventRegsRepo.count({
          where: { eventId: e.id },
        }),
      })),
    );

    return {
      success: true,
      categories,
      banners,
      events: eventsWithRegs,
    };
  }

  async toggleBanner(id: string) {
    const banner = await this.bannersRepo.findOne({ where: { id } });
    if (!banner) throw new NotFoundException('Banner not found.');
    banner.isActive = !banner.isActive;
    await this.bannersRepo.save(banner);
    return { success: true, isActive: banner.isActive };
  }

  async createBanner(session: AdminSession, body: any) {
    if (!body?.imageUrl) {
      throw new BadRequestException('Banner image is required.');
    }
    const count = await this.bannersRepo.count();
    const saved = await this.bannersRepo.save(
      this.bannersRepo.create({
        id: `ban_${randomBytes(3).toString('hex')}`,
        title: String(body.title || '').trim(),
        subtitle: String(body.subtitle || '').trim(),
        buttonText: String(body.buttonText || '').trim(),
        targetTab: String(body.targetTab || 'marketplace').trim(),
        imageUrl: String(body.imageUrl).trim(),
        gradientColors: [
          body.gradientStart || '#0F172A',
          body.gradientEnd || '#0D9488',
        ],
        buttonColor: body.buttonColor || '#F59E0B',
        buttonTextColor: body.buttonTextColor || '#0F172A',
        isActive: true,
        sortOrder: count + 1,
      }),
    );
    await this.logAudit(
      session.userId,
      session.email,
      'BANNER_CREATED',
      'Banner',
      saved.id,
      `Uploaded hero banner image (${saved.id}).`,
    );
    return { success: true, banner: saved };
  }

  async deleteBanner(session: AdminSession, id: string) {
    const banner = await this.bannersRepo.findOne({ where: { id } });
    if (!banner) throw new NotFoundException('Banner not found.');
    await this.bannersRepo.remove(banner);
    await this.logAudit(
      session.userId,
      session.email,
      'BANNER_DELETED',
      'Banner',
      id,
      `Deleted banner "${banner.title}".`,
    );
    return { success: true, message: 'Banner deleted.' };
  }

  async createEvent(session: AdminSession, body: any) {
    if (!body?.title || !body?.location) {
      throw new BadRequestException('Event title and location are required.');
    }
    const saved = await this.eventsRepo.save(
      this.eventsRepo.create({
        id: `evt_${randomBytes(4).toString('hex')}`,
        title: String(body.title).trim(),
        theme: String(body.theme || 'Healthcare Innovation & MedTech').trim(),
        dateDay: String(body.dateDay || '15-17').trim(),
        dateMonth: String(body.dateMonth || 'MAY').trim().toUpperCase(),
        location: String(body.location).trim(),
        timing: String(body.timing || '09:30 AM - 06:00 PM IST').trim(),
        attendees: String(body.attendees || '5,000+ Healthcare Leaders').trim(),
        imageUrl:
          body.imageUrl ||
          'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800&auto=format&fit=crop&q=80',
        isFreePass: body.isFreePass !== false,
        registrationUrl: body.registrationUrl || null,
      }),
    );
    await this.logAudit(
      session.userId,
      session.email,
      'EVENT_CREATED',
      'MedicalEvent',
      saved.id,
      `Created event "${saved.title}" at ${saved.location}.`,
    );
    return { success: true, event: saved };
  }

  async deleteEvent(session: AdminSession, id: string) {
    const event = await this.eventsRepo.findOne({ where: { id } });
    if (!event) throw new NotFoundException('Event not found.');
    await this.eventsRepo.remove(event);
    await this.logAudit(
      session.userId,
      session.email,
      'EVENT_DELETED',
      'MedicalEvent',
      id,
      `Deleted event "${event.title}".`,
    );
    return { success: true, message: 'Event deleted.' };
  }

  // --- Escrow & Settlements ---
  async listEscrow() {
    const [orders, payments] = await Promise.all([
      this.ordersRepo.find({ order: { orderDate: 'DESC' } }),
      this.paymentsRepo.find({ order: { createdAt: 'DESC' } }),
    ]);

    const items = orders.map((o) => {
      const orderPayments = payments.filter((p) => p.orderId === o.id);
      const held = orderPayments
        .filter((p) =>
          ['escrow_held', 'completed', 'verified'].includes(p.status),
        )
        .reduce((s, p) => s + Number(p.amount), 0);
      const released = orderPayments
        .filter((p) => p.status === 'released_to_vendor')
        .reduce((s, p) => s + Number(p.amount), 0);
      const refunded = orderPayments
        .filter((p) => p.status === 'refunded')
        .reduce((s, p) => s + Number(p.amount), 0);

      let escrowStatus = 'awaiting_payment';
      if (released > 0 && held === 0) escrowStatus = 'released_to_vendor';
      else if (refunded > 0 && held === 0) escrowStatus = 'refunded';
      else if (held > 0) escrowStatus = 'escrow_held';

      return {
        orderId: o.id,
        orderNumber: o.orderNumber,
        hospitalName: o.hospitalName,
        vendorName: o.vendorName || 'Apex MedTech Solutions Ltd.',
        productName: o.productName,
        orderStatus: o.status,
        totalAmount: Number(o.totalAmount),
        heldAmount: held,
        releasedAmount: released,
        refundedAmount: refunded,
        escrowStatus,
        orderDate: o.orderDate,
      };
    });

    const summary = {
      escrowBalanceHeld: items.reduce((s, i) => s + i.heldAmount, 0),
      totalReleased: items.reduce((s, i) => s + i.releasedAmount, 0),
      totalRefunded: items.reduce((s, i) => s + i.refundedAmount, 0),
      totalGmv: items.reduce((s, i) => s + i.totalAmount, 0),
    };

    return { success: true, summary, items };
  }

  async releaseEscrow(
    orderId: string,
    session: AdminSession,
    body: {
      amount?: number;
      releaseReason?: string;
      bankReferenceNumber?: string;
    },
  ) {
    const order = await this.ordersRepo.findOne({ where: { id: orderId } });
    if (!order) throw new NotFoundException('Order not found.');

    const existing = await this.paymentsRepo.find({ where: { orderId } });
    if (existing.length > 0) {
      await this.paymentsRepo.update(
        { orderId },
        {
          status: 'released_to_vendor',
          transactionRef:
            body?.bankReferenceNumber ||
            `CMS-NEFT-${randomBytes(4).toString('hex').toUpperCase()}`,
        },
      );
    } else {
      await this.paymentsRepo.save(
        this.paymentsRepo.create({
          orderId: order.id,
          buyerId: order.buyerId,
          milestone: 'final_settlement',
          amount: Number(body?.amount || order.totalAmount),
          method: 'escrow_bank_transfer',
          status: 'released_to_vendor',
          transactionRef:
            body?.bankReferenceNumber ||
            `CMS-NEFT-${randomBytes(4).toString('hex').toUpperCase()}`,
        }),
      );
    }

    await this.logAudit(
      session.userId,
      session.email,
      'ESCROW_RELEASED',
      'PurchaseOrder',
      order.id,
      `Released ₹${Number(body?.amount || order.totalAmount)} for ${order.orderNumber}. Ref: ${body?.bankReferenceNumber || 'Auto'} — ${body?.releaseReason || 'Delivery verified'}`,
    );

    return {
      success: true,
      message: 'Funds released from Escrow to vendor bank account.',
    };
  }

  async refundEscrow(
    orderId: string,
    session: AdminSession,
    body: { amount?: number; reason?: string },
  ) {
    const order = await this.ordersRepo.findOne({ where: { id: orderId } });
    if (!order) throw new NotFoundException('Order not found.');

    await this.paymentsRepo.update({ orderId }, { status: 'refunded' });
    await this.logAudit(
      session.userId,
      session.email,
      'ESCROW_REFUNDED',
      'PurchaseOrder',
      order.id,
      `Refunded escrow for ${order.orderNumber}. Reason: ${body?.reason || 'Dispute settled'}`,
    );

    return {
      success: true,
      message: 'Escrow funds refunded to hospital buyer.',
    };
  }

  async listAuditLogs() {
    const logs = await this.auditLogsRepo.find({
      order: { createdAt: 'DESC' },
      take: 100,
    });
    return { success: true, logs };
  }

  // --- Categories & Subcategories CRUD ---
  async listCategories() {
    const categories = await this.categoriesRepo.find({
      order: { sortOrder: 'ASC', createdAt: 'ASC' },
    });
    return { success: true, categories };
  }

  async createCategory(session: AdminSession, body: any) {
    if (!body?.name) {
      throw new BadRequestException('Category name is required.');
    }
    const slug = String(body.name)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    const id = `cat_${slug}_${randomBytes(2).toString('hex')}`;
    const count = await this.categoriesRepo.count();
    const subcategories = Array.isArray(body.subcategories)
      ? body.subcategories.map((s: string) => s.trim()).filter(Boolean)
      : typeof body.subcategories === 'string'
        ? body.subcategories
            .split(',')
            .map((s: string) => s.trim())
            .filter(Boolean)
        : [];

    const saved = await this.categoriesRepo.save(
      this.categoriesRepo.create({
        id,
        name: String(body.name).trim(),
        description: body.description ? String(body.description).trim() : '',
        itemCount: Number(body.itemCount ?? 0),
        imageUrl:
          body.imageUrl ||
          'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=800&auto=format&fit=crop&q=80',
        subcategories,
        sortOrder: Number(body.sortOrder ?? count + 1),
      }),
    );

    await this.logAudit(
      session.userId,
      session.email,
      'CATEGORY_CREATED',
      'Category',
      saved.id,
      `Created category "${saved.name}" with ${subcategories.length} subcategories.`,
    );

    return { success: true, category: saved };
  }

  async updateCategory(session: AdminSession, id: string, body: any) {
    const cat = await this.categoriesRepo.findOne({ where: { id } });
    if (!cat) throw new NotFoundException('Category not found.');

    if (body.name !== undefined) cat.name = String(body.name).trim();
    if (body.description !== undefined)
      cat.description = String(body.description).trim();
    if (body.imageUrl !== undefined)
      cat.imageUrl = String(body.imageUrl).trim();
    if (body.itemCount !== undefined) cat.itemCount = Number(body.itemCount);
    if (body.sortOrder !== undefined) cat.sortOrder = Number(body.sortOrder);
    if (body.subcategories !== undefined) {
      cat.subcategories = Array.isArray(body.subcategories)
        ? body.subcategories.map((s: string) => s.trim()).filter(Boolean)
        : typeof body.subcategories === 'string'
          ? body.subcategories
              .split(',')
              .map((s: string) => s.trim())
              .filter(Boolean)
          : [];
    }

    const saved = await this.categoriesRepo.save(cat);
    await this.logAudit(
      session.userId,
      session.email,
      'CATEGORY_UPDATED',
      'Category',
      saved.id,
      `Updated category "${saved.name}" (${(saved.subcategories || []).length} subcategories).`,
    );

    return { success: true, category: saved };
  }

  async deleteCategory(session: AdminSession, id: string) {
    const cat = await this.categoriesRepo.findOne({ where: { id } });
    if (!cat) throw new NotFoundException('Category not found.');
    const name = cat.name;
    await this.categoriesRepo.remove(cat);
    await this.logAudit(
      session.userId,
      session.email,
      'CATEGORY_DELETED',
      'Category',
      id,
      `Deleted category "${name}".`,
    );
    return { success: true, message: 'Category deleted.' };
  }

  // --- Admin Chat Monitor & Notifications ---
  async listAllChats() {
    const conversations = await this.conversationsRepo.find({
      order: { lastMessageAt: 'DESC', createdAt: 'DESC' },
      take: 50,
    });
    return { success: true, conversations };
  }

  async getChatMessages(conversationId: string) {
    const conversation = await this.conversationsRepo.findOne({
      where: { id: conversationId },
    });
    if (!conversation) throw new NotFoundException('Conversation not found.');
    const messages = await this.chatMessagesRepo.find({
      where: { conversationId },
      order: { createdAt: 'ASC' },
    });
    return { success: true, conversation, messages };
  }

  async sendAdminChatMessage(
    session: AdminSession,
    conversationId: string,
    content: string,
  ) {
    if (!content?.trim()) {
      throw new BadRequestException('Message content is required.');
    }
    const conversation = await this.conversationsRepo.findOne({
      where: { id: conversationId },
    });
    if (!conversation) throw new NotFoundException('Conversation not found.');

    const msg = await this.chatMessagesRepo.save(
      this.chatMessagesRepo.create({
        conversationId,
        senderId: session.userId,
        senderName: `${session.name} (Admin)`,
        senderRole: 'admin',
        content: content.trim(),
        isRead: false,
      }),
    );

    conversation.lastMessage = msg.content;
    conversation.lastMessageAt = new Date();
    await this.conversationsRepo.save(conversation);

    return { success: true, message: msg };
  }

  async listAllNotifications() {
    const notifications = await this.notificationsRepo.find({
      order: { createdAt: 'DESC' },
      take: 60,
    });
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    return { success: true, unreadCount, notifications };
  }

  async markNotificationRead(id: string) {
    await this.notificationsRepo.update({ id }, { isRead: true });
    return { success: true };
  }
}
