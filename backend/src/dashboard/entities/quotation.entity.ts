import {
  BaseEntity,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
} from 'typeorm';

@Entity('quotations')
export class Quotation extends BaseEntity {
  @PrimaryColumn({ type: 'varchar', length: 64 })
  id: string;

  @Index()
  @Column({ type: 'varchar', length: 64 })
  requirementId: string;

  @Index()
  @Column({ type: 'varchar', length: 64 })
  vendorId: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  vendorName: string | null;

  @Column({ type: 'int', default: 1 })
  quantity: number;

  @Column({ type: 'decimal', precision: 14, scale: 2 })
  unitPrice: number;

  @Column({ type: 'decimal', precision: 14, scale: 2 })
  totalPrice: number;

  @Column({ type: 'int', default: 7 })
  deliveryDays: number;

  @Column({ type: 'int', default: 12 })
  warrantyMonths: number;

  @Column({
    type: 'varchar',
    length: 180,
    default: '30% Advance, 70% On Delivery',
  })
  paymentTerms: string;

  @Column({ type: 'text', nullable: true })
  additionalNotes: string | null;

  @Column({ type: 'varchar', length: 40, default: 'pending' })
  status: string;

  @CreateDateColumn()
  createdAt: Date;
}
