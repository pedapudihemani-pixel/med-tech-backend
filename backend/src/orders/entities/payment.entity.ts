import {
  BaseEntity,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('payments')
export class Payment extends BaseEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ type: 'varchar', length: 64 })
  orderId: string;

  @Index()
  @Column({ type: 'varchar', length: 64 })
  buyerId: string;

  @Column({ type: 'varchar', length: 80 })
  milestone: string;

  @Column({ type: 'decimal', precision: 14, scale: 2 })
  amount: number;

  @Column({ type: 'varchar', length: 64 })
  method: string;

  @Column({ type: 'varchar', length: 40, default: 'completed' })
  status: string;

  @Column({ type: 'varchar', length: 120, nullable: true })
  transactionRef: string | null;

  @CreateDateColumn()
  createdAt: Date;
}
