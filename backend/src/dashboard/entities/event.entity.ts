import {
  BaseEntity,
  Column,
  CreateDateColumn,
  Entity,
  PrimaryColumn,
} from 'typeorm';

@Entity('events')
export class MedicalEvent extends BaseEntity {
  @PrimaryColumn({ type: 'varchar', length: 64 })
  id: string;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ type: 'varchar', length: 255 })
  theme: string;

  @Column({ type: 'varchar', length: 24 })
  dateDay: string;

  @Column({ type: 'varchar', length: 16 })
  dateMonth: string;

  @Column({ type: 'varchar', length: 255 })
  location: string;

  @Column({ type: 'varchar', length: 120 })
  timing: string;

  @Column({ type: 'varchar', length: 120 })
  attendees: string;

  @Column({ type: 'varchar', length: 512 })
  imageUrl: string;

  @Column({ type: 'boolean', default: true })
  isFreePass: boolean;

  @Column({ type: 'varchar', length: 512, nullable: true })
  registrationUrl: string | null;

  @CreateDateColumn()
  createdAt: Date;
}
