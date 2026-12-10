import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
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
import { VendorProductsService } from './vendor-products.service';

const productImageStorage = diskStorage({
  destination: (_req, _file, cb) => {
    const dir = path.join(process.cwd(), 'uploads', 'products');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '.jpg');
    cb(null, `product_${Date.now()}${ext}`);
  },
});

@ApiTags('Vendor Catalog')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('vendor/products')
export class VendorProductsController {
  constructor(private readonly vendorProductsService: VendorProductsService) {}

  @Get()
  @ApiOperation({ summary: 'List all products in vendor catalog' })
  listMyProducts(@CurrentUser() user: User) {
    return this.vendorProductsService.listMyProducts(user);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Publish a new medical product to marketplace' })
  createProduct(@CurrentUser() user: User, @Body() body: any) {
    return this.vendorProductsService.createProduct(user, body);
  }

  @Post('upload-image')
  @UseInterceptors(FileInterceptor('file', { storage: productImageStorage }))
  @ApiOperation({ summary: 'Upload product photograph or brochure (multipart)' })
  uploadImage(@UploadedFile() file: any) {
    if (!file) {
      throw new BadRequestException('No file uploaded (field name: "file").');
    }
    return {
      success: true,
      message: 'Image uploaded successfully',
      data: {
        imageUrl: `/uploads/products/${file.filename}`,
        filename: file.filename,
        size: file.size,
      },
    };
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update product details, stock, or pricing tiers' })
  updateProduct(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.vendorProductsService.updateProduct(user, id, body);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Unlist / delete product from marketplace' })
  deleteProduct(@CurrentUser() user: User, @Param('id') id: string) {
    return this.vendorProductsService.deleteProduct(user, id);
  }
}
