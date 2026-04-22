import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { UserRole } from '@app/common';

/**
 * USER ENTITY — PostgreSQL table: "users"
 *
 * Stores both riders and drivers. The `role` column differentiates them.
 * TypeORM maps this class to a DB table and manages the schema.
 *
 * @Entity()         — marks class as a DB table
 * @PrimaryGeneratedColumn('uuid') — auto-generates UUID as primary key
 * @Column()         — maps property to DB column
 * @Index()          — creates a DB index (faster lookups on that column)
 * @CreateDateColumn — auto-set to current timestamp on INSERT
 * @UpdateDateColumn — auto-updated to current timestamp on UPDATE
 */
@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'first_name' })
  firstName: string;

  @Column({ name: 'last_name' })
  lastName: string;

  // Index on email for fast lookups during login
  @Index()
  @Column({ unique: true })
  email: string;

  // Password is stored as bcrypt hash, NEVER plain text
  // select: false means this column is excluded from SELECT queries by default
  // You must explicitly request it: userRepository.findOne({ select: ['password'] })
  @Column({ select: false })
  password: string;

  @Column({
    type: 'enum',
    enum: UserRole,
    default: UserRole.RIDER,
  })
  role: UserRole;

  @Column({ nullable: true })
  phone: string;

  // Push notification token — used by Notification Service to send alerts
  // Updated by the mobile app when it gets a new FCM/APNS token
  @Column({ name: 'push_token', nullable: true })
  pushToken: string;

  // Whether the user has verified their email address
  @Column({ name: 'is_email_verified', default: false })
  isEmailVerified: boolean;

  // Soft delete — set to true instead of deleting the row
  // Lets us keep history and comply with data regulations
  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
