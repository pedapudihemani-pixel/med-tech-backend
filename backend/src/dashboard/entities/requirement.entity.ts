import {
  BaseEntity,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
} from 'typeorm';

export enum RequirementStatus {
  OPEN = 'open',
  QUOTED = 'quoted',
  FINALIZED = 'finalized',
  CLOSED = 'closed',
}

@Entity('requirements')
export class Requirement extends BaseEntity {
  @PrimaryColumn({ type: 'varchar', length: 64 })
  id: string;

  @Column({ type: 'varchar', length: 32 })
  rfqNumber: string;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Index()
  @Column({ type: 'varchar', length: 64 })
  buyerId: string;

  @Column({ type: 'varchar', length: 150 })
  buyerName: string;

  @Column({ type: 'varchar', length: 255 })
  hospitalName: string;

  @Column({ type: 'varchar', length: 180 })
  location: string;

  @Column({ type: 'boolean', default: true })
  isNabhVerified: boolean;

  @Index()
  @Column({ type: 'varchar', length: 64 })
  categoryId: string;

  @Column({ type: 'int', default: 1 })
  quantity: number;

  @Column({ type: 'varchar', length: 40, default: 'Units' })
  unit: string;

  @Column({ type: 'decimal', precision: 14, scale: 2 })
  targetBudget: number;

  @Column({ type: 'datetime' })
  deliveryTargetDate: Date;

  @Column({ type: 'text' })
  specifications: string;

  @Column({ type: 'varchar', length: 512, nullable: true })
  attachmentUrl: string | null;

  @Column({ type: 'boolean', default: false })
  isUrgent: boolean;

  @Index()
  @Column({
    type: 'enum',
    enum: RequirementStatus,
    default: RequirementStatus.OPEN,
  })
  status: RequirementStatus;

  @CreateDateColumn()
  createdAt: Date;
}
