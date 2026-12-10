import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User, UserRole } from '../users/entities/user.entity';
import { Banner } from './entities/banner.entity';
import { Category } from './entities/category.entity';
import { MedicalEvent } from './entities/event.entity';
import { PurchaseOrder } from './entities/order.entity';
import { Product } from './entities/product.entity';
import { Quotation } from './entities/quotation.entity';
import { Requirement, RequirementStatus } from './entities/requirement.entity';

const MARKETPLACE_STATS = {
  verifiedSuppliers: '12,500+',
  listedProducts: '65,000+',
  hospitalsConnected: '4,200+',
  ordersFulfilled: '98,000+',
};

const AVATAR_COLORS = ['#0F766E', '#1D4ED8', '#B45309', '#7C3AED', '#0E7490'];
const SUPPLIER_COVERS = [
  'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=800&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=800&auto=format&fit=crop&q=80',
];

@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(User) private readonly usersRepo: Repository<User>,
    @InjectRepository(Banner) private readonly bannersRepo: Repository<Banner>,
    @InjectRepository(Category)
    private readonly categoriesRepo: Repository<Category>,
    @InjectRepository(Product)
    private readonly productsRepo: Repository<Product>,
    @InjectRepository(MedicalEvent)
    private readonly eventsRepo: Repository<MedicalEvent>,
    @InjectRepository(Requirement)
    private readonly requirementsRepo: Repository<Requirement>,
    @InjectRepository(Quotation)
    private readonly quotationsRepo: Repository<Quotation>,
    @InjectRepository(PurchaseOrder)
    private readonly ordersRepo: Repository<PurchaseOrder>,
  ) {}

  private formatProduct(p: Product) {
    return {
      id: p.id,
      sku: p.sku,
      name: p.name,
      categoryId: p.categoryId,
      categoryName: p.categoryName,
      subcategory: p.subcategory ?? null,
      brand: p.brand,
      description: p.description,
      price: Number(p.price),
      unit: p.unit,
      stockQuantity: p.stockQuantity,
      minOrderQuantity: p.minOrderQuantity,
      rating: Number(p.rating),
      reviewCount: p.reviewCount,
      isSterile: Boolean(p.isSterile),
      vendor: p.vendor,
      location: p.location,
      isQuoteOnly: Boolean(p.isQuoteOnly),
      certifications: p.certifications ?? [],
      imageUrl: p.imageUrl,
      specifications: p.specifications ?? {},
      bulkTiers: (p.bulkTiers ?? []).map((t) => ({
        minQuantity: Number(t.minQuantity),
        pricePerUnit: Number(t.pricePerUnit),
        discountPercent: Number(t.discountPercent),
      })),
    };
  }

  private daysRemaining(targetDate: Date): number {
    const diff = new Date(targetDate).getTime() - Date.now();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  }

  private timeAgo(date: Date): string {
    const mins = Math.max(
      1,
      Math.floor((Date.now() - new Date(date).getTime()) / 60000),
    );
    if (mins < 60) return `${mins} mins ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours} hours ago`;
    return `${Math.floor(hours / 24)} days ago`;
  }

  async getBanners() {
    const banners = await this.bannersRepo.find({
      where: { isActive: true },
      order: { sortOrder: 'ASC' },
    });
    return {
      success: true,
      data: banners.map((b) => ({
        id: b.id,
        title: b.title,
        subtitle: b.subtitle,
        buttonText: b.buttonText,
        targetTab: b.targetTab,
        imageUrl: b.imageUrl,
        gradientColors: b.gradientColors,
        buttonColor: b.buttonColor,
        buttonTextColor: b.buttonTextColor,
      })),
    };
  }

  async getCategories() {
    const categories = await this.categoriesRepo.find({
      order: { sortOrder: 'ASC' },
    });
    return {
      success: true,
      data: categories.map((c) => ({
        id: c.id,
        name: c.name,
        description: c.description,
        itemCount: c.itemCount,
        imageUrl: c.imageUrl,
        subcategories: c.subcategories ?? [],
      })),
    };
  }

  async getTrendingProducts(limit = 10) {
    const products = await this.productsRepo.find({
      where: { isTrending: true },
      order: { rating: 'DESC' },
      take: limit,
    });
    return {
      success: true,
      total: products.length,
      page: 1,
      limit,
      data: products.map((p) => this.formatProduct(p)),
    };
  }

  async getLatestProducts(limit = 10) {
    const products = await this.productsRepo.find({
      order: { createdAt: 'DESC' },
      take: limit,
    });
    return {
      success: true,
      total: products.length,
      page: 1,
      limit,
      data: products.map((p) => this.formatProduct(p)),
    };
  }

  async listProducts(query: {
    sort?: string;
    categoryId?: string;
    search?: string;
    minPrice?: number;
    maxPrice?: number;
    limit?: number;
    page?: number;
  }) {
    const limit = Math.min(Math.max(Number(query.limit) || 10, 1), 50);
    const page = Math.max(Number(query.page) || 1, 1);

    const qb = this.productsRepo.createQueryBuilder('p');
    if (query.categoryId) {
      qb.andWhere('p.categoryId = :categoryId', {
        categoryId: query.categoryId,
      });
    }
    if (query.search && query.search.trim()) {
      const q = `%${query.search.trim().toLowerCase()}%`;
      qb.andWhere(
        '(LOWER(p.name) LIKE :q OR LOWER(p.brand) LIKE :q OR LOWER(p.description) LIKE :q)',
        { q },
      );
    }
    if (query.minPrice !== undefined) {
      qb.andWhere('p.price >= :minPrice', { minPrice: Number(query.minPrice) });
    }
    if (query.maxPrice !== undefined) {
      qb.andWhere('p.price <= :maxPrice', { maxPrice: Number(query.maxPrice) });
    }

    if (query.sort === 'trending') {
      qb.orderBy('p.isTrending', 'DESC').addOrderBy('p.rating', 'DESC');
    } else if (query.sort === 'price_asc') {
      qb.orderBy('p.price', 'ASC');
    } else if (query.sort === 'price_desc') {
      qb.orderBy('p.price', 'DESC');
    } else {
      qb.orderBy('p.createdAt', 'DESC');
    }

    const [items, total] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return {
      success: true,
      total,
      page,
      limit,
      data: items.map((p) => this.formatProduct(p)),
    };
  }

  async getProductById(id: string) {
    const product = await this.productsRepo.findOne({ where: { id } });
    if (!product) throw new NotFoundException('Product not found.');
    return {
      success: true,
      data: this.formatProduct(product),
    };
  }

  async getProductReviews(id: string) {
    const product = await this.productsRepo.findOne({ where: { id } });
    if (!product) throw new NotFoundException('Product not found.');
    return {
      success: true,
      productId: product.id,
      averageRating: Number(product.rating),
      totalReviews: product.reviewCount,
      data: [],
    };
  }

  async getCategoryById(id: string) {
    const cat = await this.categoriesRepo.findOne({ where: { id } });
    if (!cat) throw new NotFoundException('Category not found.');
    return {
      success: true,
      data: {
        id: cat.id,
        name: cat.name,
        description: cat.description,
        itemCount: cat.itemCount,
        imageUrl: cat.imageUrl,
        subcategories: cat.subcategories ?? [],
      },
    };
  }

  async getCategoryProducts(id: string) {
    const cat = await this.categoriesRepo.findOne({ where: { id } });
    if (!cat) throw new NotFoundException('Category not found.');
    const products = await this.productsRepo.find({
      where: { categoryId: id },
      order: { createdAt: 'DESC' },
    });
    return {
      success: true,
      category: { id: cat.id, name: cat.name },
      total: products.length,
      data: products.map((p) => this.formatProduct(p)),
    };
  }

  async getEventById(id: string) {
    const event = await this.eventsRepo.findOne({ where: { id } });
    if (!event) throw new NotFoundException('Event not found.');
    return {
      success: true,
      data: {
        id: event.id,
        title: event.title,
        theme: event.theme,
        dateDay: event.dateDay,
        dateMonth: event.dateMonth,
        location: event.location,
        timing: event.timing,
        attendees: event.attendees,
        imageUrl: event.imageUrl,
        isFreePass: Boolean(event.isFreePass),
        registrationUrl: event.registrationUrl,
        agenda: [
          '09:30 AM — Keynote: AI & Next-Gen Clinical Diagnostics',
          '11:30 AM — OEM Live Equipment Demonstrations',
          '02:30 PM — Hospital Procurement & NABH Compliance Roundtable',
        ],
      },
    };
  }

  async listSuppliers(search?: string) {
    const qb = this.usersRepo
      .createQueryBuilder('u')
      .where('u.role = :role', { role: UserRole.VENDOR })
      .andWhere('u.isVerified = true')
      .orderBy('u.createdAt', 'ASC');

    if (search && search.trim()) {
      const q = `%${search.trim().toLowerCase()}%`;
      qb.andWhere(
        '(LOWER(COALESCE(u.companyName, u.name)) LIKE :q OR LOWER(COALESCE(u.address, "")) LIKE :q)',
        { q },
      );
    }

    const vendors = await qb.getMany();
    const data = await Promise.all(
      vendors.map(async (v, idx) => {
        const count = await this.productsRepo.count({
          where: { vendorId: v.id },
        });
        const displayName = v.companyName || v.name;
        const initials = displayName
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase() || '')
          .join('');
        return {
          id: v.id,
          name: displayName,
          contactPerson: v.name,
          businessType: v.businessType || 'Authorized Distributor',
          location: v.address || 'India',
          gstin: v.gstin,
          productCount: `${count} Products`,
          rating: 4.9,
          avatarText: initials || 'MT',
          avatarColor: AVATAR_COLORS[idx % AVATAR_COLORS.length],
          coverUrl: SUPPLIER_COVERS[idx % SUPPLIER_COVERS.length],
          certifications: Array.isArray(v.certifications)
            ? v.certifications
            : ['ISO 13485', 'CDSCO'],
        };
      }),
    );

    return { success: true, total: data.length, data };
  }

  async getSupplierById(id: string) {
    const vendor = await this.usersRepo.findOne({
      where: { id, role: UserRole.VENDOR },
    });
    if (!vendor) throw new NotFoundException('Supplier not found.');
    const products = await this.productsRepo.find({
      where: { vendorId: vendor.id },
      order: { createdAt: 'DESC' },
    });
    return {
      success: true,
      data: {
        id: vendor.id,
        name: vendor.companyName || vendor.name,
        contactPerson: vendor.name,
        email: vendor.email,
        phone: vendor.phone,
        address: vendor.address,
        businessType: vendor.businessType,
        gstin: vendor.gstin,
        certifications: vendor.certifications ?? [],
        isVerified: vendor.isVerified,
        rating: 4.9,
        products: products.map((p) => this.formatProduct(p)),
      },
    };
  }

  async getFeaturedSuppliers() {
    const vendors = await this.usersRepo.find({
      where: { role: UserRole.VENDOR, isVerified: true },
      order: { createdAt: 'ASC' },
      take: 10,
    });

    const data = await Promise.all(
      vendors.map(async (v, idx) => {
        const count = await this.productsRepo.count({
          where: { vendorId: v.id },
        });
        const displayName = v.companyName || v.name;
        const initials = displayName
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase() || '')
          .join('');
        return {
          id: v.id,
          name: displayName,
          location: v.address || 'India',
          productCount: `${count} Products`,
          rating: 4.9,
          avatarText: initials || 'MT',
          avatarColor: AVATAR_COLORS[idx % AVATAR_COLORS.length],
          coverUrl: SUPPLIER_COVERS[idx % SUPPLIER_COVERS.length],
          certifications: Array.isArray(v.certifications)
            ? v.certifications.join(' | ')
            : 'ISO 13485 | CDSCO',
        };
      }),
    );

    return { success: true, data };
  }

  async getUpcomingEvents() {
    const events = await this.eventsRepo.find({ order: { createdAt: 'ASC' } });
    return {
      success: true,
      data: events.map((e) => ({
        id: e.id,
        title: e.title,
        theme: e.theme,
        dateDay: e.dateDay,
        dateMonth: e.dateMonth,
        location: e.location,
        timing: e.timing,
        attendees: e.attendees,
        imageUrl: e.imageUrl,
        isFreePass: Boolean(e.isFreePass),
        registrationUrl: e.registrationUrl,
      })),
    };
  }

  async getRecentEnquiries(user?: User) {
    const reqs = await this.requirementsRepo.find({
      order: { createdAt: 'DESC' },
      take: 4,
    });

    const data = await Promise.all(
      reqs.map(async (r) => {
        const quotesCount = await this.quotationsRepo.count({
          where: { requirementId: r.id },
        });
        return {
          id: r.id,
          title: `${r.title} (${r.quantity} ${r.unit})`,
          hospitalName: r.hospitalName || user?.hospitalName || 'Hospital',
          quantity: `${r.quantity} ${r.unit}`,
          location: r.location,
          postedTime: this.timeAgo(r.createdAt),
          status:
            quotesCount > 0
              ? `${quotesCount} Quotations Received`
              : 'Awaiting Quotations',
          isUrgent: Boolean(r.isUrgent),
        };
      }),
    );

    return { success: true, data };
  }

  private async getLiveMarketplaceStats() {
    const [verifiedSuppliers, listedProducts, hospitalsConnected, ordersFulfilled] =
      await Promise.all([
        this.usersRepo.count({ where: { role: UserRole.VENDOR, isVerified: true } }),
        this.productsRepo.count(),
        this.usersRepo.count({ where: { role: UserRole.BUYER } }),
        this.ordersRepo.count(),
      ]);
    return {
      verifiedSuppliers: `${verifiedSuppliers}`,
      listedProducts: `${listedProducts}`,
      hospitalsConnected: `${hospitalsConnected}`,
      ordersFulfilled: `${ordersFulfilled}`,
    };
  }

  async getBuyerStats(user: User) {
    const [activeRfqs, orders, marketplaceOverview] = await Promise.all([
      this.requirementsRepo.count({
        where: { buyerId: user.id, status: RequirementStatus.OPEN },
      }),
      this.ordersRepo.find({ where: { buyerId: user.id } }),
      this.getLiveMarketplaceStats(),
    ]);

    const buyerReqs = await this.requirementsRepo.find({
      where: { buyerId: user.id },
      select: ['id'],
    });
    let pendingQuotations = 0;
    for (const r of buyerReqs) {
      pendingQuotations += await this.quotationsRepo.count({
        where: { requirementId: r.id, status: 'pending' },
      });
    }

    const totalSpend = orders.reduce(
      (sum, o) => sum + Number(o.totalAmount || 0),
      0,
    );

    return {
      success: true,
      data: {
        myStats: {
          activeRfqs,
          pendingQuotations,
          activeOrders: orders.length,
          totalSpend,
        },
        marketplaceOverview,
      },
    };
  }

  async getBuyerDashboard(user: User) {
    const [banners, categories, trending, suppliers, events, enquiries, marketplaceStats] =
      await Promise.all([
        this.getBanners(),
        this.getCategories(),
        this.getTrendingProducts(10),
        this.getFeaturedSuppliers(),
        this.getUpcomingEvents(),
        this.getRecentEnquiries(user),
        this.getLiveMarketplaceStats(),
      ]);

    return {
      success: true,
      message: 'Buyer dashboard loaded successfully',
      data: {
        greeting: {
          hospitalName: user.hospitalName || 'Hospital Procurement Portal',
          userName: user.name,
          unreadNotifications: user.unreadNotificationsCount ?? 0,
        },
        marketplaceStats,
        heroBanners: banners.data,
        categories: categories.data,
        trendingProducts: trending.data,
        topSuppliers: suppliers.data,
        upcomingEvents: events.data,
        recentEnquiries: enquiries.data.slice(0, 4),
      },
    };
  }

  async getVendorKpis(user: User) {
    const [newRequests, quotationsSent, activeOrders, myProducts] =
      await Promise.all([
        this.requirementsRepo.count({
          where: { status: RequirementStatus.OPEN },
        }),
        this.quotationsRepo.count({ where: { vendorId: user.id } }),
        this.ordersRepo.count({ where: { vendorId: user.id } }),
        this.productsRepo.count({ where: { vendorId: user.id } }),
      ]);

    return {
      success: true,
      data: {
        newRequests: {
          count: newRequests,
          label: 'New Requests',
          subtitle: 'Open for quotation',
        },
        quotationsSent: {
          count: quotationsSent,
          label: 'Quotations Sent',
          subtitle: 'Awaiting decision',
        },
        activeOrders: {
          count: activeOrders,
          label: 'Active Orders',
          subtitle: 'In fulfilment',
        },
        myProducts: {
          count: myProducts,
          label: 'My Products',
          subtitle: 'Listed in catalogue',
        },
      },
    };
  }

  async getActionableOrders(user: User) {
    const orders = await this.ordersRepo.find({
      where: { vendorId: user.id, isActionable: true },
      order: { orderDate: 'DESC' },
    });

    return {
      success: true,
      data: orders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        hospitalName: o.hospitalName,
        productName: o.productName,
        status: o.status,
        statusDisplay: o.statusDisplay,
        orderDate: o.orderDate,
        totalAmount: Number(o.totalAmount),
      })),
    };
  }

  async getRequirementsFeed(
    user: User,
    query: {
      status?: string;
      categoryId?: string;
      limit?: number;
      page?: number;
    },
  ) {
    const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 50);
    const page = Math.max(Number(query.page) || 1, 1);

    const qb = this.requirementsRepo
      .createQueryBuilder('r')
      .orderBy('r.createdAt', 'DESC');

    if (query.status && query.status !== 'all' && query.status !== 'quoted') {
      qb.andWhere('r.status = :status', { status: query.status });
    }
    if (query.categoryId) {
      qb.andWhere('r.categoryId = :categoryId', {
        categoryId: query.categoryId,
      });
    }

    const [items, total] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    const mapped = await Promise.all(
      items.map(async (r) => {
        const [myQuote, quotes] = await Promise.all([
          this.quotationsRepo.findOne({
            where: { requirementId: r.id, vendorId: user.id },
          }),
          this.quotationsRepo.find({
            where: { requirementId: r.id },
            order: { createdAt: 'DESC' },
          }),
        ]);

        const formattedQuotes = await Promise.all(
          quotes.map(async (q) => {
            const vendor = await this.usersRepo.findOne({
              where: { id: q.vendorId },
            });
            return {
              id: q.id,
              requirementId: q.requirementId,
              vendorId: q.vendorId,
              vendorName:
                q.vendorName || vendor?.companyName || vendor?.name || 'Authorized Vendor',
              vendorRating: 4.9,
              vendorCertifications: vendor?.certifications ?? ['ISO 13485', 'CE'],
              vendorLocation: vendor?.address || 'India',
              quantity: q.quantity,
              unitPrice: Number(q.unitPrice),
              totalPrice: Number(q.totalPrice),
              deliveryDays: q.deliveryDays,
              warrantyMonths: q.warrantyMonths,
              paymentTerms: q.paymentTerms,
              additionalNotes: q.additionalNotes,
              status: q.status,
              createdAt: q.createdAt,
            };
          }),
        );

        const quotesReceivedCount = quotes.length;
        let effStatus = r.status;
        if (quotesReceivedCount > 0 && r.status === RequirementStatus.OPEN) {
          effStatus = RequirementStatus.QUOTED;
        }

        return {
          id: r.id,
          rfqNumber: r.rfqNumber,
          title: r.title,
          productName: r.title,
          buyerId: r.buyerId,
          buyerName: r.buyerName,
          hospitalName: r.hospitalName,
          location: r.location,
          deliveryLocation: r.location,
          isNabhVerified: Boolean(r.isNabhVerified),
          categoryId: r.categoryId,
          quantity: r.quantity,
          unit: r.unit,
          targetPrice: Number(r.targetBudget),
          targetBudget: Number(r.targetBudget),
          deliveryTargetDate: r.deliveryTargetDate,
          neededByDate: r.deliveryTargetDate,
          daysRemaining: this.daysRemaining(r.deliveryTargetDate),
          specifications: r.specifications,
          specificationsSnippet: r.specifications,
          attachmentUrl: r.attachmentUrl,
          attachmentName: r.attachmentUrl,
          status: effStatus,
          quotations: formattedQuotes,
          hasQuoted: Boolean(myQuote),
          ...(myQuote
            ? {
                myQuotation: {
                  id: myQuote.id,
                  requirementId: myQuote.requirementId,
                  vendorId: myQuote.vendorId,
                  vendorName: myQuote.vendorName,
                  quantity: myQuote.quantity,
                  unitPrice: Number(myQuote.unitPrice),
                  totalPrice: Number(myQuote.totalPrice),
                  deliveryDays: myQuote.deliveryDays,
                  warrantyMonths: myQuote.warrantyMonths,
                  paymentTerms: myQuote.paymentTerms,
                  additionalNotes: myQuote.additionalNotes,
                  status: myQuote.status,
                },
              }
            : {}),
          quotesReceivedCount,
          createdAt: r.createdAt,
        };
      }),
    );

    const filtered =
      query.status === 'quoted' ? mapped.filter((m) => m.hasQuoted) : mapped;

    return {
      success: true,
      total: query.status === 'quoted' ? filtered.length : total,
      data: filtered,
    };
  }

  async getVendorDashboard(user: User) {
    const [kpisRes, ordersRes, feedRes] = await Promise.all([
      this.getVendorKpis(user),
      this.getActionableOrders(user),
      this.getRequirementsFeed(user, { status: 'open', limit: 20, page: 1 }),
    ]);

    return {
      success: true,
      message: 'Vendor dashboard loaded successfully',
      data: {
        companyName: user.companyName || user.name,
        contactPerson: user.name,
        unreadNotifications: user.unreadNotificationsCount ?? 0,
        kpis: {
          newRequests: kpisRes.data.newRequests.count,
          quotationsSent: kpisRes.data.quotationsSent.count,
          activeOrders: kpisRes.data.activeOrders.count,
          myProducts: kpisRes.data.myProducts.count,
        },
        actionableOrders: ordersRes.data,
        openRequirements: feedRes.data,
      },
    };
  }
}
