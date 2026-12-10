import {
  BaseEntity,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
} from 'typeorm';

export interface BulkTier {
  minQuantity: number;
  pricePerUnit: number;
  discountPercent: number;
}

@Entity('products')
export class Product extends BaseEntity {
  @PrimaryColumn({ type: 'varchar', length: 64 })
  id: string;

  @Column({ type: 'varchar', length: 64, unique: true })
  sku: string;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Index()
  @Column({ type: 'varchar', length: 64 })
  categoryId: string;

  @Column({ type: 'varchar', length: 150 })
  categoryName: string;

  @Column({ type: 'varchar', length: 150, nullable: true })
  subcategory: string | null;

  @Column({ type: 'varchar', length: 120 })
  brand: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'decimal', precision: 14, scale: 2 })
  price: number;

  @Column({ type: 'varchar', length: 80, default: 'Unit' })
  unit: string;

  @Column({ type: 'int', default: 1 })
  stockQuantity: number;

  @Column({ type: 'int', default: 1 })
  minOrderQuantity: number;

  @Column({ type: 'decimal', precision: 3, scale: 2, default: 4.8 })
  rating: number;

  @Column({ type: 'int', default: 0 })
  reviewCount: number;

  @Column({ type: 'boolean', default: false })
  isSterile: boolean;

  @Index()
  @Column({ type: 'varchar', length: 64, nullable: true })
  vendorId: string | null;

  @Column({ type: 'varchar', length: 255 })
  vendor: string;

  @Column({ type: 'varchar', length: 180 })
  location: string;

  @Column({ type: 'boolean', default: false })
  isQuoteOnly: boolean;

  @Column({ type: 'boolean', default: false })
  isTrending: boolean;

  @Column({ type: 'json', nullable: true })
  certifications: string[] | null;

  @Column({ type: 'varchar', length: 512 })
  imageUrl: string;

  @Column({ type: 'json', nullable: true })
  specifications: Record<string, string> | null;

  @Column({ type: 'json', nullable: true })
  bulkTiers: BulkTier[] | null;

  @CreateDateColumn()
  createdAt: Date;
}
