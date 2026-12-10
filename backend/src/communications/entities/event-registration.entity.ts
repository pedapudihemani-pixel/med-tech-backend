import {
  BaseEntity,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('event_registrations')
export class EventRegistration extends BaseEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ type: 'varchar', length: 64 })
  eventId: string;

  @Index()
  @Column({ type: 'varchar', length: 64 })
  userId: string;

  @Column({ type: 'varchar', length: 150 })
  attendeeName: string;

  @Column({ type: 'varchar', length: 191 })
  attendeeEmail: string;

  @Column({ type: 'varchar', length: 40 })
  passCode: string;

  @CreateDateColumn()
  createdAt: Date;
}
