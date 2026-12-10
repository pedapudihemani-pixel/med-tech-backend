import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'crypto';
import { Repository } from 'typeorm';
import { Category } from '../dashboard/entities/category.entity';
import { Product } from '../dashboard/entities/product.entity';
import { User, UserRole } from '../users/entities/user.entity';

@Injectable()
export class VendorProductsService {
  constructor(
    @InjectRepository(Product)
    private readonly productsRepo: Repository<Product>,
    @InjectRepository(Category)
    private readonly categoriesRepo: Repository<Category>,
  ) {}

  private formatProduct(p: Product) {
    return {
      ...p,
      price: Number(p.price),
      rating: Number(p.rating),
      certifications: p.certifications ?? [],
      specifications: p.specifications ?? {},
      bulkTiers: p.bulkTiers ?? [],
    };
  }

  async listMyProducts(user: User) {
    const items = await this.productsRepo.find({
      where: { vendorId: user.id },
      order: { createdAt: 'DESC' },
    });
    return {
      success: true,
      total: items.length,
      data: items.map((p) => this.formatProduct(p)),
    };
  }

  async createProduct(user: User, body: any) {
    if (!body.name || !body.price) {
      throw new BadRequestException('name and price are required.');
    }

    const category = body.categoryId
      ? await this.categoriesRepo.findOne({ where: { id: body.categoryId } })
      : null;

    const subcategory = body.subcategory
      ? String(body.subcategory).trim()
      : null;

    if (category && subcategory) {
      const existingSubs = Array.isArray(category.subcategories)
        ? category.subcategories
        : [];
      if (
        !existingSubs.some(
          (s) => s.toLowerCase() === subcategory.toLowerCase(),
        )
      ) {
        category.subcategories = [...existingSubs, subcategory];
        await this.categoriesRepo.save(category);
      }
    }

    const product = this.productsRepo.create({
      id: `prod_${randomBytes(4).toString('hex')}`,
      sku:
        body.sku ||
        `MED-${randomBytes(3).toString('hex').toUpperCase()}`,
      name: String(body.name).trim(),
      brand: body.brand || user.companyName || 'OEM',
      categoryId: body.categoryId || 'cat_diagnostic',
      categoryName: category?.name || body.categoryName || 'Diagnostic Equipment',
      subcategory,
      description: body.description || '',
      price: Number(body.price),
      unit: body.unit || 'Unit',
      stockQuantity: Number(body.stockQuantity ?? 10),
      minOrderQuantity: Number(body.minOrderQuantity ?? 1),
      rating: 4.8,
      reviewCount: 0,
      isSterile: Boolean(body.isSterile),
      vendorId: user.id,
      vendor: user.companyName || user.name,
      location: user.address || 'India',
      isQuoteOnly: Boolean(body.isQuoteOnly),
      isTrending: Boolean(body.isTrending),
      certifications: Array.isArray(body.certifications)
        ? body.certifications
        : user.certifications ?? ['ISO 13485'],
      imageUrl:
        body.imageUrl ||
        'https://images.unsplash.com/photo-1579684385127-1ef15d508118?w=800&auto=format&fit=crop&q=80',
      specifications: body.specifications ?? {},
      bulkTiers: Array.isArray(body.bulkTiers) ? body.bulkTiers : [],
    });

    const saved = await this.productsRepo.save(product);
    return {
      success: true,
      message: 'Product published to marketplace',
      data: this.formatProduct(saved),
    };
  }

  async updateProduct(user: User, id: string, body: any) {
    const product = await this.productsRepo.findOne({ where: { id } });
    if (!product) throw new NotFoundException('Product not found.');
    if (product.vendorId !== user.id && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('You can only edit your own products.');
    }

    if (body.name !== undefined) product.name = String(body.name).trim();
    if (body.brand !== undefined) product.brand = String(body.brand).trim();
    if (body.subcategory !== undefined) {
      product.subcategory = body.subcategory
        ? String(body.subcategory).trim()
        : null;
    }
    if (body.description !== undefined) product.description = body.description;
    if (body.price !== undefined) product.price = Number(body.price);
    if (body.unit !== undefined) product.unit = body.unit;
    if (body.stockQuantity !== undefined)
      product.stockQuantity = Number(body.stockQuantity);
    if (body.minOrderQuantity !== undefined)
      product.minOrderQuantity = Number(body.minOrderQuantity);
    if (body.specifications !== undefined)
      product.specifications = body.specifications;
    if (body.certifications !== undefined)
      product.certifications = body.certifications;
    if (body.bulkTiers !== undefined) product.bulkTiers = body.bulkTiers;
    if (body.imageUrl !== undefined) product.imageUrl = body.imageUrl;
    if (body.isQuoteOnly !== undefined)
      product.isQuoteOnly = Boolean(body.isQuoteOnly);

    const saved = await this.productsRepo.save(product);
    return {
      success: true,
      message: 'Product updated successfully',
      data: this.formatProduct(saved),
    };
  }

  async deleteProduct(user: User, id: string) {
    const product = await this.productsRepo.findOne({ where: { id } });
    if (!product) throw new NotFoundException('Product not found.');
    if (product.vendorId !== user.id && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('You can only delete your own products.');
    }
    await this.productsRepo.remove(product);
    return {
      success: true,
      message: 'Product removed from marketplace',
    };
  }
}
