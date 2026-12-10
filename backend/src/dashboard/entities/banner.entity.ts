import {
  BaseEntity,
  Column,
  CreateDateColumn,
  Entity,
  PrimaryColumn,
} from 'typeorm';

@Entity('banners')
export class Banner extends BaseEntity {
  @PrimaryColumn({ type: 'varchar', length: 64 })
  id: string;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ type: 'varchar', length: 255 })
  subtitle: string;

  @Column({ type: 'varchar', length: 80 })
  buttonText: string;

  @Column({ type: 'varchar', length: 80 })
  targetTab: string;

  @Column({ type: 'varchar', length: 512 })
  imageUrl: string;

  @Column({ type: 'json' })
  gradientColors: string[];

  @Column({ type: 'varchar', length: 24, default: '#F59E0B' })
  buttonColor: string;

  @Column({ type: 'varchar', length: 24, default: '#0F172A' })
  buttonTextColor: string;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  @Column({ type: 'int', default: 0 })
  sortOrder: number;

  @CreateDateColumn()
  createdAt: Date;
}
