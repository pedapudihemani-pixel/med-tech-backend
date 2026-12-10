import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'crypto';
import { Repository } from 'typeorm';
import { Notification } from '../communications/entities/notification.entity';
import { PurchaseOrder } from '../dashboard/entities/order.entity';
import { Quotation } from '../dashboard/entities/quotation.entity';
import {
  Requirement,
  RequirementStatus,
} from '../dashboard/entities/requirement.entity';
import { FirebaseNotificationService } from '../notifications/firebase-notification.service';
import { User, UserRole } from '../users/entities/user.entity';

@Injectable()
export class ProcurementService {
  constructor(
    @InjectRepository(Requirement)
    private readonly requirementsRepo: Repository<Requirement>,
    @InjectRepository(Quotation)
    private readonly quotationsRepo: Repository<Quotation>,
    @InjectRepository(PurchaseOrder)
    private readonly ordersRepo: Repository<PurchaseOrder>,
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
    @InjectRepository(Notification)
    private readonly notificationsRepo: Repository<Notification>,
    private readonly fcmService: FirebaseNotificationService,
  ) {}

  private daysRemaining(date: Date): number {
    const diff = new Date(date).getTime() - Date.now();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  }

  private async notify(
    userId: string,
    title: string,
    body: string,
    type: 'order' | 'quotation' | 'requirement' | 'chat' | 'general',
    referenceId?: string,
    data?: Record<string, string>,
  ) {
    await this.fcmService.notifyUser({
      userId,
      title,
      body,
      type,
      referenceId,
      data,
    });
  }

  async createRequirement(user: User, body: any) {
    const title = body.productName || body.title;
    if (!title) {
      throw new BadRequestException('productName (or title) is required.');
    }

    const totalCount = await this.requirementsRepo.count();
    const id = `rfq_${randomBytes(4).toString('hex')}`;
    const rfqNumber = `RFQ #${totalCount + 1}`;
    const neededBy = body.neededByDate || body.deliveryTargetDate;

    const req = this.requirementsRepo.create({
      id,
      rfqNumber,
      title: String(title).trim(),
      buyerId: user.id,
      buyerName: user.name,
      hospitalName: user.hospitalName || user.name,
      location: body.deliveryLocation || body.location || user.address || 'India',
      isNabhVerified: Boolean(user.isVerified),
      categoryId: body.categoryId || 'cat_diagnostic',
      quantity: Number(body.quantity) || 1,
      unit: body.unit || 'Units',
      targetBudget: Number(body.targetPrice ?? body.targetBudget ?? 0),
      deliveryTargetDate: neededBy
        ? new Date(neededBy)
        : new Date(Date.now() + 14 * 86400 * 1000),
      specifications: body.specifications || '',
      attachmentUrl: body.attachment || body.attachmentUrl || null,
      isUrgent: Boolean(body.isUrgent),
      status: RequirementStatus.OPEN,
    });

    const saved = await this.requirementsRepo.save(req);

    // Event 1: Broadcast New RFQ to all verified Vendors
    const verifiedVendors = await this.usersRepo.find({
      where: { role: UserRole.VENDOR, isVerified: true },
      select: ['id'],
    });
    if (verifiedVendors.length > 0) {
      await this.fcmService.notifyMultipleUsers(
        verifiedVendors.map((v) => v.id),
        {
          title: `New RFQ: ${saved.title}`,
          body: `${saved.hospitalName} needs ${saved.quantity} ${saved.unit}. Submit your quotation now.`,
          type: 'requirement',
          referenceId: saved.id,
          data: { requirementId: saved.id, rfqNumber: saved.rfqNumber },
        },
      );
    }

    return {
      success: true,
      message: 'Hospital requirement published successfully',
      data: {
        ...saved,
        targetBudget: Number(saved.targetBudget),
        daysRemaining: this.daysRemaining(saved.deliveryTargetDate),
        quotesReceivedCount: 0,
      },
    };
  }

  async getMyRequirements(user: User, status?: string) {
    let items = await this.requirementsRepo.find({
      where: { buyerId: user.id },
      order: { createdAt: 'DESC' },
    });

    if (items.length === 0) {
      items = await this.requirementsRepo.find({
        order: { createdAt: 'DESC' },
        take: 10,
      });
    }

    const enriched = await Promise.all(
      items.map(async (r) => {
        const quotes = await this.quotationsRepo.find({
          where: { requirementId: r.id },
          order: { createdAt: 'DESC' },
        });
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
          ...r,
          productName: r.title,
          targetPrice: Number(r.targetBudget),
          targetBudget: Number(r.targetBudget),
          daysRemaining: this.daysRemaining(r.deliveryTargetDate),
          quotesReceivedCount,
          status: effStatus,
          quotations: formattedQuotes,
        };
      }),
    );

    let filtered = enriched;
    if (status === 'active') {
      filtered = enriched.filter((r) => r.status === RequirementStatus.OPEN);
    } else if (status === 'quoted') {
      filtered = enriched.filter(
        (r) =>
          r.quotesReceivedCount > 0 && r.status !== RequirementStatus.FINALIZED,
      );
    } else if (status === 'finalized') {
      filtered = enriched.filter(
        (r) =>
          r.status === RequirementStatus.FINALIZED ||
          r.status === RequirementStatus.CLOSED,
      );
    }

    return {
      success: true,
      total: filtered.length,
      data: filtered,
    };
  }

  async getRequirementById(user: User, id: string) {
    const req = await this.requirementsRepo.findOne({ where: { id } });
    if (!req) {
      throw new NotFoundException('Requirement not found.');
    }
    const [quotesReceivedCount, myQuote] = await Promise.all([
      this.quotationsRepo.count({ where: { requirementId: req.id } }),
      user.role === UserRole.VENDOR
        ? this.quotationsRepo.findOne({
            where: { requirementId: req.id, vendorId: user.id },
          })
        : Promise.resolve(null),
    ]);

    return {
      success: true,
      data: {
        ...req,
        targetBudget: Number(req.targetBudget),
        daysRemaining: this.daysRemaining(req.deliveryTargetDate),
        quotesReceivedCount,
        hasQuoted: Boolean(myQuote),
        ...(myQuote
          ? {
              myQuotation: {
                ...myQuote,
                unitPrice: Number(myQuote.unitPrice),
                totalPrice: Number(myQuote.totalPrice),
              },
            }
          : {}),
      },
    };
  }

  async getRequirementQuotations(id: string) {
    const req = await this.requirementsRepo.findOne({ where: { id } });
    if (!req) {
      throw new NotFoundException('Requirement not found.');
    }
    const quotes = await this.quotationsRepo.find({
      where: { requirementId: id },
      order: { totalPrice: 'ASC' },
    });

    const data = await Promise.all(
      quotes.map(async (q) => {
        const vendor = await this.usersRepo.findOne({
          where: { id: q.vendorId },
        });
        return {
          id: q.id,
          requirementId: q.requirementId,
          vendorId: q.vendorId,
          vendorName:
            q.vendorName || vendor?.companyName || vendor?.name || 'Vendor',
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

    return {
      success: true,
      total: data.length,
      data,
    };
  }

  async submitQuotation(user: User, body: any) {
    if (!body.requirementId || !body.unitPrice) {
      throw new BadRequestException('requirementId and unitPrice are required.');
    }
    const req = await this.requirementsRepo.findOne({
      where: { id: body.requirementId },
    });
    if (!req) {
      throw new NotFoundException('Requirement not found.');
    }
    if (
      req.status === RequirementStatus.CLOSED ||
      req.status === RequirementStatus.FINALIZED
    ) {
      throw new BadRequestException('This requirement is no longer accepting quotes.');
    }

    const qty = Number(body.quantity) || req.quantity || 1;
    const unitPrice = Number(body.unitPrice);
    const totalPrice = Number(body.totalPrice) || unitPrice * qty;

    const quote = this.quotationsRepo.create({
      id: `quote_${randomBytes(4).toString('hex')}`,
      requirementId: req.id,
      vendorId: user.id,
      vendorName: user.companyName || user.name,
      quantity: qty,
      unitPrice,
      totalPrice,
      deliveryDays: Number(body.deliveryDays) || 7,
      warrantyMonths: Number(body.warrantyMonths) || 12,
      paymentTerms: body.paymentTerms || '30% Advance, 70% On Delivery',
      additionalNotes: body.additionalNotes || null,
      status: 'pending',
    });

    const saved = await this.quotationsRepo.save(quote);

    if (req.status === RequirementStatus.OPEN) {
      req.status = RequirementStatus.QUOTED;
      await this.requirementsRepo.save(req);
    }

    await this.notify(
      req.buyerId,
      'New Quotation Received',
      `${quote.vendorName} quoted ₹${Number(saved.totalPrice).toLocaleString('en-IN')} for ${req.title}.`,
      'quotation',
      req.id,
      { requirementId: req.id, quoteId: saved.id },
    );

    return {
      success: true,
      message: 'Quotation submitted successfully',
      data: {
        ...saved,
        unitPrice: Number(saved.unitPrice),
        totalPrice: Number(saved.totalPrice),
      },
    };
  }

  async updateQuotation(user: User, id: string, body: any) {
    const quote = await this.quotationsRepo.findOne({ where: { id } });
    if (!quote) {
      throw new NotFoundException('Quotation not found.');
    }
    if (quote.vendorId !== user.id && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('You can only edit your own quotations.');
    }
    if (quote.status === 'accepted') {
      throw new BadRequestException('Accepted quotation cannot be edited.');
    }

    const unitPrice =
      body.unitPrice !== undefined ? Number(body.unitPrice) : Number(quote.unitPrice);
    const quantity =
      body.quantity !== undefined ? Number(body.quantity) : quote.quantity;
    quote.unitPrice = unitPrice;
    quote.quantity = quantity;
    quote.totalPrice =
      body.totalPrice !== undefined
        ? Number(body.totalPrice)
        : unitPrice * quantity;
    if (body.deliveryDays !== undefined)
      quote.deliveryDays = Number(body.deliveryDays);
    if (body.warrantyMonths !== undefined)
      quote.warrantyMonths = Number(body.warrantyMonths);
    if (body.paymentTerms !== undefined)
      quote.paymentTerms = String(body.paymentTerms).trim();
    if (body.additionalNotes !== undefined)
      quote.additionalNotes = String(body.additionalNotes).trim();

    const saved = await this.quotationsRepo.save(quote);

    const req = await this.requirementsRepo.findOne({
      where: { id: quote.requirementId },
    });
    if (req) {
      await this.fcmService.notifyUser({
        userId: req.buyerId,
        title: 'Quotation Updated',
        body: `${quote.vendorName} revised their quotation for ${req.title} to ₹${Number(saved.totalPrice).toLocaleString('en-IN')}.`,
        type: 'quotation',
        referenceId: req.id,
        data: { requirementId: req.id, quotationId: saved.id },
      });
    }

    return {
      success: true,
      message: 'Quotation updated successfully',
      data: {
        ...saved,
        unitPrice: Number(saved.unitPrice),
        totalPrice: Number(saved.totalPrice),
      },
    };
  }

  async getQuotationById(id: string) {
    const quote = await this.quotationsRepo.findOne({ where: { id } });
    if (!quote) throw new NotFoundException('Quotation not found.');
    const req = await this.requirementsRepo.findOne({
      where: { id: quote.requirementId },
    });
    return {
      success: true,
      data: {
        ...quote,
        unitPrice: Number(quote.unitPrice),
        totalPrice: Number(quote.totalPrice),
        requirementTitle: req?.title || null,
        hospitalName: req?.hospitalName || null,
      },
    };
  }

  async acceptQuotation(user: User, quoteId: string) {
    const quote = await this.quotationsRepo.findOne({ where: { id: quoteId } });
    if (!quote) {
      throw new NotFoundException('Quotation not found.');
    }
    const req = await this.requirementsRepo.findOne({
      where: { id: quote.requirementId },
    });
    if (!req) {
      throw new NotFoundException('Associated requirement not found.');
    }
    if (req.buyerId !== user.id && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Only the buyer who posted this RFQ can accept a quote.');
    }

    // Mark accepted & reject competing bids
    await this.quotationsRepo.update(
      { requirementId: req.id },
      { status: 'rejected' },
    );
    quote.status = 'accepted';
    await this.quotationsRepo.save(quote);

    // Finalize RFQ
    req.status = RequirementStatus.FINALIZED;
    await this.requirementsRepo.save(req);

    // Auto-create Purchase Order
    const orderCount = await this.ordersRepo.count();
    const orderId = `po_${new Date().getFullYear()}_${String(orderCount + 15).padStart(3, '0')}`;
    const orderNumber = `PO-${new Date().getFullYear()}-${String(orderCount + 15).padStart(3, '0')}`;
    const nowIso = new Date().toISOString();

    const order = this.ordersRepo.create({
      id: orderId,
      orderNumber,
      buyerId: req.buyerId,
      vendorId: quote.vendorId,
      requirementId: req.id,
      quotationId: quote.id,
      hospitalName: req.hospitalName,
      vendorName: quote.vendorName || 'Verified Vendor',
      productName: req.title,
      quantity: quote.quantity,
      status: 'awaiting_vendor_confirmation',
      statusDisplay: 'Action Required: Acknowledge Purchase Order',
      totalAmount: Number(quote.totalPrice),
      isActionable: true,
      milestones: [
        {
          step: 'po_created',
          label: 'Purchase Order Issued',
          completed: true,
          timestamp: nowIso,
        },
        {
          step: 'acknowledged',
          label: 'Vendor Acknowledged',
          completed: false,
          timestamp: null,
        },
        {
          step: 'dispatched',
          label: 'Shipment Dispatched',
          completed: false,
          timestamp: null,
        },
        {
          step: 'delivered',
          label: 'Delivered & Verified',
          completed: false,
          timestamp: null,
        },
      ],
    });
    const savedOrder = await this.ordersRepo.save(order);

    await this.notify(
      quote.vendorId,
      'Quotation Accepted & PO Issued',
      `${req.hospitalName} accepted your quote for ${req.title}. Order ${orderNumber} is ready for acknowledgement.`,
      'order',
      savedOrder.id,
    );

    return {
      success: true,
      message: 'Quotation accepted and Purchase Order generated',
      data: {
        quotation: {
          ...quote,
          unitPrice: Number(quote.unitPrice),
          totalPrice: Number(quote.totalPrice),
        },
        requirementStatus: req.status,
        order: {
          ...savedOrder,
          totalAmount: Number(savedOrder.totalAmount),
        },
      },
    };
  }

  async closeRequirement(user: User, id: string) {
    const req = await this.requirementsRepo.findOne({ where: { id } });
    if (!req) {
      throw new NotFoundException('Requirement not found.');
    }
    if (req.buyerId !== user.id && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('You can only close your own requirements.');
    }
    req.status = RequirementStatus.CLOSED;
    await this.requirementsRepo.save(req);
    return {
      success: true,
      message: 'Requirement closed successfully',
      data: req,
    };
  }

  async getVendorQuotations(user: User, status?: string) {
    const where: any = { vendorId: user.id };
    if (status && status !== 'all') {
      where.status = status;
    }
    const quotes = await this.quotationsRepo.find({
      where,
      order: { createdAt: 'DESC' },
    });

    const data = await Promise.all(
      quotes.map(async (q) => {
        const req = await this.requirementsRepo.findOne({
          where: { id: q.requirementId },
        });
        return {
          ...q,
          unitPrice: Number(q.unitPrice),
          totalPrice: Number(q.totalPrice),
          requirementTitle: req?.title || 'Hospital Requirement',
          hospitalName: req?.hospitalName || 'Hospital',
          rfqNumber: req?.rfqNumber || '',
        };
      }),
    );

    return {
      success: true,
      total: data.length,
      data,
    };
  }
}
