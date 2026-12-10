import {
  BaseEntity,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';

export interface OrderMilestone {
  step: string;
  label: string;
  completed: boolean;
  timestamp: string | null;
}

@Entity('orders')
export class PurchaseOrder extends BaseEntity {
  @PrimaryColumn({ type: 'varchar', length: 64 })
  id: string;

  @Column({ type: 'varchar', length: 40, unique: true })
  orderNumber: string;

  @Index()
  @Column({ type: 'varchar', length: 64 })
  buyerId: string;

  @Index()
  @Column({ type: 'varchar', length: 64 })
  vendorId: string;

  @Column({ type: 'varchar', length: 64, nullable: true })
  requirementId: string | null;

  @Column({ type: 'varchar', length: 64, nullable: true })
  quotationId: string | null;

  @Column({ type: 'varchar', length: 64, nullable: true })
  productId: string | null;

  @Column({ type: 'varchar', length: 255 })
  hospitalName: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  vendorName: string | null;

  @Column({ type: 'varchar', length: 255 })
  productName: string;

  @Column({ type: 'int', default: 1 })
  quantity: number;

  @Column({ type: 'varchar', length: 64 })
  status: string;

  @Column({ type: 'varchar', length: 255 })
  statusDisplay: string;

  @Column({ type: 'decimal', precision: 14, scale: 2 })
  totalAmount: number;

  @Column({ type: 'boolean', default: true })
  isActionable: boolean;

  @Column({ type: 'varchar', length: 120, nullable: true })
  courierName: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  trackingNumber: string | null;

  @Column({ type: 'datetime', nullable: true })
  dispatchDate: Date | null;

  @Column({ type: 'datetime', nullable: true })
  estimatedDelivery: Date | null;

  @Column({ type: 'varchar', length: 512, nullable: true })
  invoiceUrl: string | null;

  @Column({ type: 'varchar', length: 10, nullable: true })
  deliveryOtp: string | null;

  @Column({ type: 'json', nullable: true })
  milestones: OrderMilestone[] | null;

  @CreateDateColumn()
  orderDate: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
