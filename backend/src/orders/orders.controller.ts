import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import * as fs from 'fs';
import { diskStorage } from 'multer';
import * as path from 'path';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { User } from '../users/entities/user.entity';
import { OrdersService } from './orders.service';

const invoiceStorage = diskStorage({
  destination: (_req, _file, cb) => {
    const dir = path.join(process.cwd(), 'uploads', 'invoices');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '.pdf');
    cb(null, `invoice_${Date.now()}${ext}`);
  },
});

@ApiTags('Orders & Payments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post('orders')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create Purchase Order (from quote or direct checkout)' })
  createOrder(@CurrentUser() user: User, @Body() body: any) {
    return this.ordersService.createOrder(user, body);
  }

  @Get('orders')
  @ApiOperation({ summary: 'List Hospital Buyer purchase orders' })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['all', 'active', 'dispatched', 'delivered'],
  })
  getBuyerOrders(@CurrentUser() user: User, @Query('status') status?: string) {
    return this.ordersService.getBuyerOrders(user, status);
  }

  @Get('vendor/orders')
  @ApiOperation({ summary: 'List Medical Vendor incoming sales orders' })
  @ApiQuery({ name: 'status', required: false })
  getVendorOrders(
    @CurrentUser() user: User,
    @Query('status') status?: string,
  ) {
    return this.ordersService.getVendorOrders(user, status);
  }

  @Get('orders/:id')
  @ApiOperation({ summary: 'Get Purchase Order details, milestones & tracking' })
  getOrderById(@Param('id') id: string) {
    return this.ordersService.getOrderById(id);
  }

  @Patch('orders/:id/acknowledge')
  @ApiOperation({ summary: 'Vendor acknowledges Purchase Order' })
  acknowledgeOrder(@CurrentUser() user: User, @Param('id') id: string) {
    return this.ordersService.acknowledgeOrder(user, id);
  }

  @Patch('orders/:id/processing')
  @ApiOperation({ summary: 'Vendor marks Purchase Order as processing' })
  markProcessing(@CurrentUser() user: User, @Param('id') id: string) {
    return this.ordersService.markProcessing(user, id);
  }

  @Patch('orders/:id/dispatch')
  @ApiOperation({ summary: 'Vendor dispatches shipment with tracking details' })
  dispatchOrder(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.ordersService.dispatchOrder(user, id, body);
  }

  @Patch('orders/:id/mark-delivered')
  @ApiOperation({ summary: 'Vendor marks shipment as delivered at hospital' })
  markDelivered(@CurrentUser() user: User, @Param('id') id: string) {
    return this.ordersService.markDelivered(user, id);
  }

  @Patch('orders/:id/verify-delivery-otp')
  @ApiOperation({ summary: 'Vendor verifies delivery handover OTP from hospital and completes order' })
  verifyDeliveryOtp(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() body: { otp: string },
  ) {
    return this.ordersService.verifyDeliveryOtp(user, id, body?.otp);
  }

  @Post('orders/:id/upload-invoice')
  @UseInterceptors(FileInterceptor('file', { storage: invoiceStorage }))
  @ApiOperation({ summary: 'Vendor uploads GST Tax Invoice PDF' })
  uploadInvoice(
    @Param('id') id: string,
    @UploadedFile() file?: any,
    @Body() body?: { invoiceUrl?: string },
  ) {
    const url = file
      ? `/uploads/invoices/${file.filename}`
      : body?.invoiceUrl || `/uploads/invoices/invoice_${id}.pdf`;
    return this.ordersService.uploadInvoice(id, url);
  }

  @Patch('orders/:id/confirm-delivery')
  @ApiOperation({ summary: 'Hospital Buyer confirms delivery & inspection sign-off' })
  confirmDelivery(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() body?: any,
  ) {
    return this.ordersService.confirmDelivery(user, id, body);
  }

  @Patch('orders/:id/cancel')
  @ApiOperation({ summary: 'Hospital Buyer cancels order before dispatch' })
  cancelOrder(@CurrentUser() user: User, @Param('id') id: string) {
    return this.ordersService.cancelOrder(user, id);
  }

  @Get('payments/order/:orderId')
  @ApiOperation({ summary: 'Get payment milestone schedule for an order' })
  getOrderPayments(@Param('orderId') orderId: string) {
    return this.ordersService.getOrderPayments(orderId);
  }

  @Post('payments/initiate')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Initiate payment (Escrow / RTGS / NEFT / Net Banking)' })
  initiatePayment(@CurrentUser() user: User, @Body() body: any) {
    return this.ordersService.initiatePayment(user, body);
  }

  @Post('payments/verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify payment transaction reference / webhook' })
  verifyPayment(
    @Body() body: { transactionRef?: string; paymentId?: string },
  ) {
    return this.ordersService.verifyPayment(body);
  }

  @Get('payments/invoice/:orderId/download')
  @ApiOperation({ summary: 'Download official GST Tax Invoice data' })
  downloadInvoice(@Param('orderId') orderId: string) {
    return this.ordersService.getInvoiceDownload(orderId);
  }
}
