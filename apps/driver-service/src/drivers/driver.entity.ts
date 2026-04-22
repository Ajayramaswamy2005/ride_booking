import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { DriverStatus, VehicleType } from '@app/common';

/**
 * DRIVER ENTITY — PostgreSQL table: "drivers"
 *
 * Stores driver profile and vehicle information.
 * Each driver also has a corresponding User record (for auth).
 * The `userId` links them together.
 *
 * Real-time location is NOT stored here — it lives in Redis because:
 * - Location updates come every ~5 seconds per driver
 * - With 10,000 active drivers, that's 10,000 writes/minute to PostgreSQL
 * - Redis handles this effortlessly with O(1) reads/writes
 * - Location data doesn't need persistence (only current location matters)
 */
@Entity('drivers')
export class Driver {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // Link to the users table — same person, different profile
  @Index()
  @Column({ name: 'user_id', unique: true })
  userId: string;

  @Column({
    type: 'enum',
    enum: DriverStatus,
    default: DriverStatus.OFFLINE,
  })
  status: DriverStatus;

  // --- Vehicle Information ---
  @Column({ nullable: true })
  make: string;       // Toyota, Honda, etc.

  @Column({ nullable: true })
  model: string;      // Camry, Civic, etc.

  @Column({ nullable: true })
  year: string;       // 2022

  @Column({ name: 'license_plate', nullable: true })
  licensePlate: string;

  @Column({ nullable: true })
  color: string;

  @Column({
    name: 'vehicle_type',
    type: 'enum',
    enum: VehicleType,
    default: VehicleType.ECONOMY,
    nullable: true,
  })
  vehicleType: VehicleType;

  // --- Driver Ratings ---
  // Average rating from all completed trips (1.0 - 5.0)
  @Column({ name: 'average_rating', type: 'decimal', precision: 3, scale: 2, default: 5.0 })
  averageRating: number;

  @Column({ name: 'total_trips', default: 0 })
  totalTrips: number;

  @Column({ name: 'total_ratings', default: 0 })
  totalRatings: number;

  // Whether the driver account is verified and approved to operate
  @Column({ name: 'is_verified', default: false })
  isVerified: boolean;

  // License document URL (stored in S3/cloud storage)
  @Column({ name: 'license_document_url', nullable: true })
  licenseDocumentUrl: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
