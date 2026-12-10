import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiExcludeController } from '@nestjs/swagger';
import * as fs from 'fs';
import { diskStorage } from 'multer';
import * as path from 'path';
import { AdminService } from './admin.service';

const mediaStorage = diskStorage({
  destination: (_req, _file, cb) => {
    const dir = path.join(process.cwd(), 'uploads', 'media');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '.jpg');
    cb(null, `media_${Date.now()}${ext}`);
  },
});

@ApiExcludeController()
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  private extractToken(authHeader?: string): string | undefined {
    if (!authHeader) return undefined;
    return authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : authHeader.trim();
  }

  @Post('login')
  login(@Body() body: { email: string; password: string }) {
    return this.adminService.login(body?.email, body?.password);
  }

  @Post('logout')
  logout(@Headers('authorization') authHeader?: string) {
    return this.adminService.logout(this.extractToken(authHeader));
  }

  @Get('me')
  me(@Headers('authorization') authHeader?: string) {
    const session = this.adminService.validateToken(
      this.extractToken(authHeader),
    );
    return { success: true, admin: session };
  }

  @Get('dashboard')
  dashboard(@Headers('authorization') authHeader?: string) {
    this.adminService.validateToken(this.extractToken(authHeader));
    return this.adminService.getDashboard();
  }

  @Get('users')
  listUsers(
    @Headers('authorization') authHeader: string,
    @Query('role') role?: string,
    @Query('status') status?: string,
    @Query('search') search?: string,
  ) {
    this.adminService.validateToken(this.extractToken(authHeader));
    return this.adminService.listUsers({ role, status, search });
  }

  @Post('users')
  createUser(
    @Headers('authorization') authHeader: string,
    @Body() body: any,
  ) {
    this.adminService.validateToken(this.extractToken(authHeader));
    return this.adminService.createUser(body);
  }

  @Put('users/:id')
  updateUser(
    @Headers('authorization') authHeader: string,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    this.adminService.validateToken(this.extractToken(authHeader));
    return this.adminService.updateUser(id, body);
  }

  @Patch('users/:id/approve')
  approveUser(
    @Headers('authorization') authHeader: string,
    @Param('id') id: string,
    @Body() body?: { notes?: string },
  ) {
    const session = this.adminService.validateToken(
      this.extractToken(authHeader),
    );
    return this.adminService.approveUser(id, session.email, body?.notes);
  }

  @Patch('users/:id/reject')
  rejectUser(
    @Headers('authorization') authHeader: string,
    @Param('id') id: string,
    @Body() body?: { notes?: string; reason?: string },
  ) {
    const session = this.adminService.validateToken(
      this.extractToken(authHeader),
    );
    return this.adminService.rejectUser(
      id,
      session.email,
      body?.reason || body?.notes,
    );
  }

  @Delete('users/:id')
  deleteUser(
    @Headers('authorization') authHeader: string,
    @Param('id') id: string,
  ) {
    const session = this.adminService.validateToken(
      this.extractToken(authHeader),
    );
    return this.adminService.deleteUser(id, session.userId);
  }

  @Get('sessions')
  listSessions(@Headers('authorization') authHeader?: string) {
    this.adminService.validateToken(this.extractToken(authHeader));
    return this.adminService.listSessions();
  }

  @Patch('sessions/:id/revoke')
  revokeSession(
    @Headers('authorization') authHeader: string,
    @Param('id') id: string,
  ) {
    this.adminService.validateToken(this.extractToken(authHeader));
    return this.adminService.revokeSession(id);
  }

  @Get('products')
  listProducts(
    @Headers('authorization') authHeader: string,
    @Query('search') search?: string,
  ) {
    this.adminService.validateToken(this.extractToken(authHeader));
    return this.adminService.listProducts(search);
  }

  @Post('products')
  createProduct(
    @Headers('authorization') authHeader: string,
    @Body() body: any,
  ) {
    this.adminService.validateToken(this.extractToken(authHeader));
    return this.adminService.createProduct(body);
  }

  @Patch('products/:id/trending')
  toggleTrending(
    @Headers('authorization') authHeader: string,
    @Param('id') id: string,
  ) {
    this.adminService.validateToken(this.extractToken(authHeader));
    return this.adminService.toggleProductTrending(id);
  }

  @Delete('products/:id')
  deleteProduct(
    @Headers('authorization') authHeader: string,
    @Param('id') id: string,
  ) {
    this.adminService.validateToken(this.extractToken(authHeader));
    return this.adminService.deleteProduct(id);
  }

  @Get('requirements')
  listRequirements(@Headers('authorization') authHeader: string) {
    this.adminService.validateToken(this.extractToken(authHeader));
    return this.adminService.listRequirements();
  }

  @Patch('requirements/:id/close')
  closeRequirement(
    @Headers('authorization') authHeader: string,
    @Param('id') id: string,
  ) {
    this.adminService.validateToken(this.extractToken(authHeader));
    return this.adminService.closeRequirement(id);
  }

  @Get('orders')
  listOrders(@Headers('authorization') authHeader: string) {
    this.adminService.validateToken(this.extractToken(authHeader));
    return this.adminService.listOrders();
  }

  @Get('catalog-content')
  getCatalogContent(@Headers('authorization') authHeader: string) {
    this.adminService.validateToken(this.extractToken(authHeader));
    return this.adminService.getCatalogContent();
  }

  @Patch('banners/:id/toggle')
  toggleBanner(
    @Headers('authorization') authHeader: string,
    @Param('id') id: string,
  ) {
    this.adminService.validateToken(this.extractToken(authHeader));
    return this.adminService.toggleBanner(id);
  }

  @Post('upload-image')
  @UseInterceptors(FileInterceptor('file', { storage: mediaStorage }))
  uploadMedia(
    @Headers('authorization') authHeader: string,
    @UploadedFile() file: any,
  ) {
    this.adminService.validateToken(this.extractToken(authHeader));
    if (!file) {
      throw new BadRequestException('Image file is required.');
    }
    const port = process.env.PORT || 3000;
    return {
      success: true,
      imageUrl: `http://localhost:${port}/uploads/media/${file.filename}`,
      relativePath: `/uploads/media/${file.filename}`,
    };
  }

  @Post('banners')
  createBanner(
    @Headers('authorization') authHeader: string,
    @Body() body: any,
  ) {
    const session = this.adminService.validateToken(
      this.extractToken(authHeader),
    );
    return this.adminService.createBanner(session, body);
  }

  @Delete('banners/:id')
  deleteBanner(
    @Headers('authorization') authHeader: string,
    @Param('id') id: string,
  ) {
    const session = this.adminService.validateToken(
      this.extractToken(authHeader),
    );
    return this.adminService.deleteBanner(session, id);
  }

  @Post('events')
  createEvent(
    @Headers('authorization') authHeader: string,
    @Body() body: any,
  ) {
    const session = this.adminService.validateToken(
      this.extractToken(authHeader),
    );
    return this.adminService.createEvent(session, body);
  }

  @Delete('events/:id')
  deleteEvent(
    @Headers('authorization') authHeader: string,
    @Param('id') id: string,
  ) {
    const session = this.adminService.validateToken(
      this.extractToken(authHeader),
    );
    return this.adminService.deleteEvent(session, id);
  }

  @Get('escrow')
  listEscrow(@Headers('authorization') authHeader: string) {
    this.adminService.validateToken(this.extractToken(authHeader));
    return this.adminService.listEscrow();
  }

  @Post('escrow/:orderId/release')
  releaseEscrow(
    @Headers('authorization') authHeader: string,
    @Param('orderId') orderId: string,
    @Body()
    body?: {
      amount?: number;
      releaseReason?: string;
      bankReferenceNumber?: string;
    },
  ) {
    const session = this.adminService.validateToken(
      this.extractToken(authHeader),
    );
    return this.adminService.releaseEscrow(orderId, session, body || {});
  }

  @Post('escrow/:orderId/refund')
  refundEscrow(
    @Headers('authorization') authHeader: string,
    @Param('orderId') orderId: string,
    @Body() body?: { amount?: number; reason?: string },
  ) {
    const session = this.adminService.validateToken(
      this.extractToken(authHeader),
    );
    return this.adminService.refundEscrow(orderId, session, body || {});
  }

  @Get('audit-logs')
  listAuditLogs(@Headers('authorization') authHeader: string) {
    this.adminService.validateToken(this.extractToken(authHeader));
    return this.adminService.listAuditLogs();
  }

  @Get('categories')
  listCategories(@Headers('authorization') authHeader: string) {
    this.adminService.validateToken(this.extractToken(authHeader));
    return this.adminService.listCategories();
  }

  @Post('categories')
  createCategory(
    @Headers('authorization') authHeader: string,
    @Body() body: any,
  ) {
    const session = this.adminService.validateToken(
      this.extractToken(authHeader),
    );
    return this.adminService.createCategory(session, body);
  }

  @Put('categories/:id')
  updateCategory(
    @Headers('authorization') authHeader: string,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    const session = this.adminService.validateToken(
      this.extractToken(authHeader),
    );
    return this.adminService.updateCategory(session, id, body);
  }

  @Delete('categories/:id')
  deleteCategory(
    @Headers('authorization') authHeader: string,
    @Param('id') id: string,
  ) {
    const session = this.adminService.validateToken(
      this.extractToken(authHeader),
    );
    return this.adminService.deleteCategory(session, id);
  }

  @Get('chats')
  listAllChats(@Headers('authorization') authHeader: string) {
    this.adminService.validateToken(this.extractToken(authHeader));
    return this.adminService.listAllChats();
  }

  @Get('chats/:id/messages')
  getChatMessages(
    @Headers('authorization') authHeader: string,
    @Param('id') id: string,
  ) {
    this.adminService.validateToken(this.extractToken(authHeader));
    return this.adminService.getChatMessages(id);
  }

  @Post('chats/:id/messages')
  sendAdminChatMessage(
    @Headers('authorization') authHeader: string,
    @Param('id') id: string,
    @Body() body: { content: string },
  ) {
    const session = this.adminService.validateToken(
      this.extractToken(authHeader),
    );
    return this.adminService.sendAdminChatMessage(session, id, body?.content);
  }

  @Get('notifications')
  listAllNotifications(@Headers('authorization') authHeader: string) {
    this.adminService.validateToken(this.extractToken(authHeader));
    return this.adminService.listAllNotifications();
  }

  @Patch('notifications/:id/read')
  markNotificationRead(
    @Headers('authorization') authHeader: string,
    @Param('id') id: string,
  ) {
    this.adminService.validateToken(this.extractToken(authHeader));
    return this.adminService.markNotificationRead(id);
  }
}
