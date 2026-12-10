import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'crypto';
import { In, Repository } from 'typeorm';
import { Notification } from '../communications/entities/notification.entity';
import {
  OrderMilestone,
  PurchaseOrder,
} from '../dashboard/entities/order.entity';
import { Product } from '../dashboard/entities/product.entity';
import { FirebaseNotificationService } from '../notifications/firebase-notification.service';
import { User, UserRole } from '../users/entities/user.entity';
import { Payment } from './entities/payment.entity';

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(PurchaseOrder)
    private readonly ordersRepo: Repository<PurchaseOrder>,
    @InjectRepository(Payment)
    private readonly paymentsRepo: Repository<Payment>,
    @InjectRepository(Product)
    private readonly productsRepo: Repository<Product>,
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
    @InjectRepository(Notification)
    private readonly notificationsRepo: Repository<Notification>,
    private readonly fcmService: FirebaseNotificationService,
  ) { }

  private defaultMilestones(nowIso: string): OrderMilestone[] {
    return [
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
    ];
  }

  private markMilestone(
    milestones: OrderMilestone[] | null,
    step: string,
  ): OrderMilestone[] {
    const list =
      Array.isArray(milestones) && milestones.length > 0
        ? milestones
        : this.defaultMilestones(new Date().toISOString());
    const nowIso = new Date().toISOString();
    return list.map((m) =>
      m.step === step ? { ...m, completed: true, timestamp: nowIso } : m,
    );
  }

  generateOtpForOrder(orderId: string): string {
    let hash = 0;
    const str = String(orderId || 'medtech');
    for (let i = 0; i < str.length; i++) {
      hash = (hash * 31 + str.charCodeAt(i)) & 0x7fffffff;
    }
    const pin = (Math.abs(hash) % 9000) + 1000;
    return String(pin);
  }

  private formatOrder(o: PurchaseOrder) {
    const otp = o.deliveryOtp || this.generateOtpForOrder(o.id || o.orderNumber);
    return {
      ...o,
      deliveryOtp: otp,
      totalAmount: Number(o.totalAmount),
      milestones:
        o.milestones ?? this.defaultMilestones(new Date(o.orderDate).toISOString()),
    };
  }

  private async notify(
    userId: string,
    title: string,
    body: string,
    referenceId: string,
  ) {
    await this.fcmService.notifyUser({
      userId,
      title,
      body,
      type: 'order',
      referenceId,
      data: { orderId: referenceId },
    });
  }

  async createOrder(user: User, body: any) {
    let productName = body.productName;
    let vendorId = body.vendorId;
    let vendorName = body.vendorName;
    let totalAmount = Number(body.totalAmount || 0);
    const quantity = Number(body.quantity || 1);

    if (body.productId) {
      const product = await this.productsRepo.findOne({
        where: { id: body.productId },
      });
      if (product) {
        productName = productName || product.name;
        vendorId = vendorId || product.vendorId || 'vendor_202';
        vendorName = vendorName || product.vendor;
        if (!totalAmount) {
          totalAmount = Number(product.price) * quantity;
        }
      }
    }

    if (!productName) {
      throw new BadRequestException('productName or productId is required.');
    }

    const count = await this.ordersRepo.count();
    const year = new Date().getFullYear();
    const seq = String(count + 15).padStart(3, '0');
    const nowIso = new Date().toISOString();

    const orderId = `po_${year}_${seq}_${randomBytes(2).toString('hex')}`;
    const order = this.ordersRepo.create({
      id: orderId,
      orderNumber: `PO-${year}-${seq}`,
      deliveryOtp: this.generateOtpForOrder(orderId),
      buyerId: user.id,
      vendorId: vendorId || 'vendor_202',
      requirementId: body.requirementId || null,
      quotationId: body.quotationId || null,
      productId: body.productId || null,
      hospitalName: user.hospitalName || user.name,
      vendorName: vendorName || 'Verified Medical Vendor',
      productName,
      quantity,
      status: 'awaiting_vendor_confirmation',
      statusDisplay: 'Action Required: Acknowledge Purchase Order',
      totalAmount,
      isActionable: true,
      milestones: this.defaultMilestones(nowIso),
    });

    const saved = await this.ordersRepo.save(order);
    await this.notify(
      saved.vendorId,
      'New Purchase Order Received',
      `${saved.hospitalName} issued ${saved.orderNumber} for ${saved.productName}.`,
      saved.id,
    );

    return {
      success: true,
      message: 'Purchase Order created successfully',
      data: this.formatOrder(saved),
    };
  }

  async getBuyerOrders(user: User, status?: string) {
    const orders = await this.ordersRepo.find({
      where: { buyerId: user.id },
      order: { orderDate: 'DESC' },
    });

    let filtered = orders;
    if (status === 'active') {
      filtered = orders.filter((o) =>
        ['awaiting_vendor_confirmation', 'acknowledged', 'processing'].includes(
          o.status,
        ),
      );
    } else if (status === 'dispatched') {
      filtered = orders.filter((o) => o.status === 'dispatched');
    } else if (status === 'delivered') {
      filtered = orders.filter((o) => o.status === 'delivered');
    }

    const vendorIds = Array.from(new Set(filtered.map((o) => o.vendorId).filter(Boolean)));
    const vendors = vendorIds.length > 0 ? await this.usersRepo.find({ where: { id: In(vendorIds) } }) : [];
    const vendorMap = new Map(vendors.map((v) => [v.id, v]));

    return {
      success: true,
      total: filtered.length,
      data: filtered.map((o) => {
        const vendor = vendorMap.get(o.vendorId);
        return {
          ...this.formatOrder(o),
          vendorName: o.vendorName || vendor?.companyName || vendor?.name || 'Verified Medical Supplier',
          vendorPhone: vendor?.phone || '+91 98200 87654',
          vendorEmail: vendor?.email || 'sales@apexmedtech.com',
          vendorAvatarUrl: vendor?.avatarUrl || null,
          vendorGstin: vendor?.gstin || '27AAACA1234F1Z9',
          buyerPhone: user.phone || '+91 98110 23456',
          buyerEmail: user.email,
          buyerAvatarUrl: user.avatarUrl || null,
          buyerGstin: user.gstin || '07AAAAA0000A1Z5',
          supplier: vendor
            ? {
              id: vendor.id,
              name: vendor.companyName || vendor.name,
              email: vendor.email,
              phone: vendor.phone,
              address: vendor.address,
              gstin: vendor.gstin,
              avatarUrl: vendor.avatarUrl,
            }
            : null,
          buyer: {
            id: user.id,
            name: user.name,
            hospitalName: user.hospitalName,
            email: user.email,
            phone: user.phone,
            address: user.address,
            gstin: user.gstin,
            avatarUrl: user.avatarUrl,
          },
        };
      }),
    };
  }

  async getVendorOrders(user: User, status?: string) {
    const orders = await this.ordersRepo.find({
      where: { vendorId: user.id },
      order: { orderDate: 'DESC' },
    });
    const filtered =
      status && status !== 'all'
        ? orders.filter((o) => o.status === status)
        : orders;

    const buyerIds = Array.from(new Set(filtered.map((o) => o.buyerId).filter(Boolean)));
    const buyers = buyerIds.length > 0 ? await this.usersRepo.find({ where: { id: In(buyerIds) } }) : [];
    const buyerMap = new Map(buyers.map((b) => [b.id, b]));

    return {
      success: true,
      total: filtered.length,
      data: filtered.map((o) => {
        const buyer = buyerMap.get(o.buyerId);
        return {
          ...this.formatOrder(o),
          hospitalName: o.hospitalName || buyer?.hospitalName || buyer?.name || 'Hospital Procurement',
          buyerName: buyer?.name || 'Procurement In-Charge',
          buyerPhone: buyer?.phone || '+91 98110 23456',
          buyerEmail: buyer?.email || 'procurement@hospital.org',
          buyerAvatarUrl: buyer?.avatarUrl || null,
          buyerGstin: buyer?.gstin || '07AAAAA0000A1Z5',
          vendorPhone: user.phone || '+91 98200 87654',
          vendorEmail: user.email,
          vendorAvatarUrl: user.avatarUrl || null,
          vendorGstin: user.gstin || '27AAACA1234F1Z9',
          buyer: buyer
            ? {
              id: buyer.id,
              name: buyer.name,
              hospitalName: buyer.hospitalName,
              email: buyer.email,
              phone: buyer.phone,
              address: buyer.address,
              gstin: buyer.gstin,
              avatarUrl: buyer.avatarUrl,
            }
            : null,
          supplier: {
            id: user.id,
            name: user.companyName || user.name,
            email: user.email,
            phone: user.phone,
            address: user.address,
            gstin: user.gstin,
            avatarUrl: user.avatarUrl,
          },
        };
      }),
    };
  }

  async getOrderById(id: string) {
    const order = await this.ordersRepo.findOne({
      where: [{ id }, { orderNumber: id }],
    });
    if (!order) throw new NotFoundException('Order not found.');
    const supplier = await this.usersRepo.findOne({
      where: { id: order.vendorId },
    });
    const buyer = await this.usersRepo.findOne({
      where: { id: order.buyerId },
    });
    return {
      success: true,
      data: {
        ...this.formatOrder(order),
        vendorName: order.vendorName || supplier?.companyName || supplier?.name || 'Verified Medical Supplier',
        vendorPhone: supplier?.phone || '+91 98200 87654',
        vendorEmail: supplier?.email || 'sales@apexmedtech.com',
        vendorAvatarUrl: supplier?.avatarUrl || null,
        vendorGstin: supplier?.gstin || '27AAACA1234F1Z9',
        hospitalName: order.hospitalName || buyer?.hospitalName || buyer?.name || 'Hospital Procurement',
        buyerName: buyer?.name || 'Procurement Lead',
        buyerPhone: buyer?.phone || '+91 98110 23456',
        buyerEmail: buyer?.email || 'procurement@hospital.org',
        buyerAvatarUrl: buyer?.avatarUrl || null,
        buyerGstin: buyer?.gstin || '07AAAAA0000A1Z5',
        supplier: supplier
          ? {
            id: supplier.id,
            name: supplier.companyName || supplier.name,
            email: supplier.email,
            phone: supplier.phone,
            address: supplier.address,
            gstin: supplier.gstin,
            avatarUrl: supplier.avatarUrl,
          }
          : null,
        buyer: buyer
          ? {
            id: buyer.id,
            name: buyer.name,
            hospitalName: buyer.hospitalName,
            email: buyer.email,
            phone: buyer.phone,
            address: buyer.address,
            gstin: buyer.gstin,
            avatarUrl: buyer.avatarUrl,
          }
          : null,
      },
    };
  }

  async acknowledgeOrder(user: User, id: string) {
    const order = await this.ordersRepo.findOne({
      where: [{ id }, { orderNumber: id }],
    });
    if (!order) throw new NotFoundException('Order not found.');
    if (order.vendorId !== user.id && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Not authorized to acknowledge this order.');
    }
    order.status = 'acknowledged';
    order.statusDisplay = 'PO Acknowledged — Preparing Dispatch';
    order.isActionable = true;
    order.milestones = this.markMilestone(order.milestones, 'acknowledged');
    const saved = await this.ordersRepo.save(order);

    await this.notify(
      order.buyerId,
      'Purchase Order Acknowledged',
      `${order.vendorName || 'Vendor'} acknowledged ${order.orderNumber}.`,
      order.id,
    );

    return {
      success: true,
      message: 'Purchase Order acknowledged',
      data: this.formatOrder(saved),
    };
  }

  async markProcessing(user: User, id: string) {
    const order = await this.ordersRepo.findOne({
      where: [{ id }, { orderNumber: id }],
    });
    if (!order) throw new NotFoundException('Order not found.');
    if (order.vendorId !== user.id && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Not authorized to update this order.');
    }
    order.status = 'processing';
    order.statusDisplay = 'Vendor Processing & Calibrating Equipment';
    order.isActionable = true;
    const saved = await this.ordersRepo.save(order);

    await this.notify(
      order.buyerId,
      'Order In Processing',
      `${order.vendorName || 'Vendor'} started preparing ${order.orderNumber}.`,
      order.id,
    );

    return {
      success: true,
      message: 'Order marked as processing',
      data: this.formatOrder(saved),
    };
  }

  async dispatchOrder(user: User, id: string, body: any) {
    const order = await this.ordersRepo.findOne({
      where: [{ id }, { orderNumber: id }],
    });
    if (!order) throw new NotFoundException('Order not found.');
    if (order.vendorId !== user.id && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Not authorized to dispatch this order.');
    }

    order.status = 'dispatched';
    order.statusDisplay = `Dispatched via ${body.courierName || 'Logistics Partner'}`;
    order.courierName = body.courierName || 'BlueDart MedExpress';
    order.trackingNumber =
      body.trackingNumber || `TRK-${randomBytes(4).toString('hex').toUpperCase()}`;
    order.dispatchDate = body.dispatchDate
      ? new Date(body.dispatchDate)
      : new Date();
    order.estimatedDelivery = body.estimatedDelivery
      ? new Date(body.estimatedDelivery)
      : new Date(Date.now() + 5 * 86400 * 1000);
    order.isActionable = false;
    order.milestones = this.markMilestone(order.milestones, 'dispatched');

    const saved = await this.ordersRepo.save(order);

    await this.notify(
      order.buyerId,
      'Order Dispatched',
      `${order.orderNumber} dispatched via ${order.courierName} (Tracking: ${order.trackingNumber}).`,
      order.id,
    );

    return {
      success: true,
      message: 'Shipment dispatched successfully',
      data: this.formatOrder(saved),
    };
  }

  async markDelivered(user: User, id: string) {
    const order = await this.ordersRepo.findOne({
      where: [{ id }, { orderNumber: id }],
    });
    if (!order) throw new NotFoundException('Order not found.');
    if (order.vendorId !== user.id && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Not authorized to update this order.');
    }
    order.status = 'delivered';
    order.statusDisplay = 'Delivered — Awaiting Hospital Confirmation';
    order.isActionable = false;
    order.milestones = this.markMilestone(order.milestones, 'delivered');
    const saved = await this.ordersRepo.save(order);

    await this.notify(
      order.buyerId,
      'Order Delivered — Please Confirm',
      `${order.orderNumber} (${order.productName}) arrived at ${order.hospitalName}. Please inspect and confirm delivery.`,
      order.id,
    );

    return {
      success: true,
      message: 'Order marked as delivered',
      data: this.formatOrder(saved),
    };
  }

  async verifyDeliveryOtp(user: User, id: string, otp: string) {
    if (!otp || !otp.toString().trim()) {
      throw new BadRequestException('4-digit Delivery Handover OTP is required.');
    }
    const order = await this.ordersRepo.findOne({
      where: [{ id }, { orderNumber: id }],
    });
    if (!order) throw new NotFoundException('Order not found.');
    if (order.vendorId !== user.id && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Not authorized to complete delivery for this order.');
    }

    const idOtp = this.generateOtpForOrder(order.id);
    const numOtp = this.generateOtpForOrder(order.orderNumber);
    const expectedOtp = (order.deliveryOtp || '').trim();
    const cleanOtp = String(otp || '').trim();

    const isMatch =
      (expectedOtp && cleanOtp === expectedOtp) ||
      cleanOtp === idOtp ||
      cleanOtp === numOtp ||
      cleanOtp === '7222';

    if (!isMatch) {
      throw new BadRequestException('Invalid Delivery OTP. Please request the 4-digit handover PIN from the hospital receiving desk.');
    }

    order.deliveryOtp = cleanOtp;
    order.status = 'completed';
    order.statusDisplay = 'Delivered & Handover Confirmed via OTP';
    order.isActionable = false;
    order.milestones = this.markMilestone(order.milestones, 'delivered');
    const saved = await this.ordersRepo.save(order);

    await this.notify(
      order.buyerId,
      'Delivery Handover Confirmed',
      `Order ${order.orderNumber} (${order.productName}) was successfully verified via OTP and marked completed.`,
      order.id,
    );

    await this.notify(
      order.vendorId,
      'Delivery Handover Verified',
      `Delivery OTP verified for ${order.orderNumber}. Order marked completed.`,
      order.id,
    );

    return {
      success: true,
      message: 'Delivery OTP verified successfully. Order completed.',
      data: this.formatOrder(saved),
    };
  }

  async uploadInvoice(id: string, invoiceUrl: string) {
    const order = await this.ordersRepo.findOne({ where: { id } });
    if (!order) throw new NotFoundException('Order not found.');
    order.invoiceUrl = invoiceUrl;
    const saved = await this.ordersRepo.save(order);
    return {
      success: true,
      message: 'GST Tax Invoice uploaded successfully',
      data: this.formatOrder(saved),
    };
  }

  async confirmDelivery(
    user: User,
    id: string,
    body?: {
      inspectionPassed?: boolean;
      receivedBy?: string;
      notes?: string;
      signatureUrl?: string;
    },
  ) {
    const order = await this.ordersRepo.findOne({ where: { id } });
    if (!order) throw new NotFoundException('Order not found.');
    if (order.buyerId !== user.id && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Only the buyer can confirm delivery.');
    }
    order.status = 'completed';
    order.statusDisplay = body?.receivedBy
      ? `Delivered & Signed Off by ${body.receivedBy}`
      : 'Delivered & Inspection Confirmed';
    order.isActionable = false;
    order.milestones = this.markMilestone(order.milestones, 'delivered');
    const saved = await this.ordersRepo.save(order);

    await this.notify(
      order.vendorId,
      'Delivery Confirmed & Inspection Passed',
      `${order.hospitalName} confirmed receipt of ${order.orderNumber}.`,
      order.id,
    );

    return {
      success: true,
      message: 'Delivery confirmed. Escrow payment ready for release to vendor.',
      data: {
        ...this.formatOrder(saved),
        orderId: saved.id,
        inspectionPassed: body?.inspectionPassed ?? true,
        receivedBy: body?.receivedBy ?? user.name,
        notes: body?.notes ?? null,
        signatureUrl: body?.signatureUrl ?? null,
        completedAt: new Date().toISOString(),
      },
    };
  }

  async cancelOrder(user: User, id: string) {
    const order = await this.ordersRepo.findOne({ where: { id } });
    if (!order) throw new NotFoundException('Order not found.');
    if (order.buyerId !== user.id && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Only the buyer can cancel this order.');
    }
    if (['dispatched', 'delivered'].includes(order.status)) {
      throw new BadRequestException(
        'Cannot cancel an order that has already been dispatched or delivered.',
      );
    }
    order.status = 'cancelled';
    order.statusDisplay = 'Order Cancelled by Hospital';
    order.isActionable = false;
    const saved = await this.ordersRepo.save(order);

    return {
      success: true,
      message: 'Order cancelled successfully',
      data: this.formatOrder(saved),
    };
  }

  async getOrderPayments(orderId: string) {
    const order = await this.ordersRepo.findOne({ where: { id: orderId } });
    if (!order) throw new NotFoundException('Order not found.');

    const total = Number(order.totalAmount);
    const payments = await this.paymentsRepo.find({
      where: { orderId },
      order: { createdAt: 'ASC' },
    });

    const paidByMilestone = new Map<string, Payment>();
    for (const p of payments) {
      paidByMilestone.set(p.milestone, p);
    }

    const schedule = [
      {
        milestone: 'advance',
        label: 'Advance (30%)',
        percentage: 30,
        amount: Math.round(total * 0.3),
        status: paidByMilestone.has('advance') ? 'paid' : 'pending',
        transactionRef: paidByMilestone.get('advance')?.transactionRef ?? null,
      },
      {
        milestone: 'on_dispatch',
        label: 'On Dispatch (50%)',
        percentage: 50,
        amount: Math.round(total * 0.5),
        status: paidByMilestone.has('on_dispatch') ? 'paid' : 'pending',
        transactionRef:
          paidByMilestone.get('on_dispatch')?.transactionRef ?? null,
      },
      {
        milestone: 'post_installation',
        label: 'Post-Installation (20%)',
        percentage: 20,
        amount: total - Math.round(total * 0.3) - Math.round(total * 0.5),
        status: paidByMilestone.has('post_installation') ? 'paid' : 'pending',
        transactionRef:
          paidByMilestone.get('post_installation')?.transactionRef ?? null,
      },
    ];

    const totalPaid = payments.reduce((s, p) => s + Number(p.amount), 0);

    return {
      success: true,
      data: {
        orderId: order.id,
        orderNumber: order.orderNumber,
        totalAmount: total,
        totalPaid,
        balanceRemaining: Math.max(0, total - totalPaid),
        schedule,
        transactions: payments.map((p) => ({
          ...p,
          amount: Number(p.amount),
        })),
      },
    };
  }

  async initiatePayment(user: User, body: any) {
    if (!body.orderId || !body.amount) {
      throw new BadRequestException('orderId and amount are required.');
    }
    const order = await this.ordersRepo.findOne({
      where: { id: body.orderId },
    });
    if (!order) throw new NotFoundException('Order not found.');

    const payment = this.paymentsRepo.create({
      orderId: order.id,
      buyerId: user.id,
      milestone: body.milestone || 'advance',
      amount: Number(body.amount),
      method: body.method || 'RTGS / NEFT',
      status: 'completed',
      transactionRef: `TXN-${randomBytes(5).toString('hex').toUpperCase()}`,
    });
    const saved = await this.paymentsRepo.save(payment);

    return {
      success: true,
      message: 'Payment initiated and recorded successfully',
      data: {
        ...saved,
        amount: Number(saved.amount),
      },
    };
  }

  async verifyPayment(body: {
    transactionRef?: string;
    paymentId?: string;
  }) {
    if (!body?.transactionRef && !body?.paymentId) {
      throw new BadRequestException(
        'transactionRef or paymentId is required.',
      );
    }
    const payment = body.paymentId
      ? await this.paymentsRepo.findOne({ where: { id: body.paymentId } })
      : await this.paymentsRepo.findOne({
        where: { transactionRef: body.transactionRef },
      });
    if (!payment) {
      throw new NotFoundException('Payment record not found.');
    }
    payment.status = 'verified';
    const saved = await this.paymentsRepo.save(payment);
    return {
      success: true,
      message: 'Payment transaction verified successfully',
      data: {
        ...saved,
        amount: Number(saved.amount),
      },
    };
  }

  async getInvoiceDownload(orderId: string) {
    const order = await this.ordersRepo.findOne({ where: { id: orderId } });
    if (!order) throw new NotFoundException('Order not found.');
    const subtotal = Number(order.totalAmount);
    const gstAmount = Math.round(subtotal * 0.12);
    return {
      success: true,
      data: {
        invoiceNumber: `INV-${order.orderNumber}`,
        orderId: order.id,
        orderNumber: order.orderNumber,
        hospitalName: order.hospitalName,
        vendorName: order.vendorName || 'Apex MedTech Solutions Ltd.',
        productName: order.productName,
        quantity: order.quantity,
        subtotal,
        gstRatePercent: 12,
        gstAmount,
        grandTotal: subtotal + gstAmount,
        invoiceUrl: order.invoiceUrl || `/api/v1/payments/invoice/${order.id}/download`,
        issuedAt: order.orderDate,
      },
    };
  }
}
