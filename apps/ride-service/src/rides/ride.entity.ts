import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { RideStatus, VehicleType, PaymentMethod } from '@app/common';

/**
 * RIDE ENTITY — PostgreSQL table: "rides"
 *
 * Stores the complete lifecycle of every ride request.
 * Each ride starts as REQUESTED and transitions through states.
 *
 * Note on location storage:
 * Pickup/dropoff are stored as separate lat/lng columns for simplicity.
 * In production you'd use PostgreSQL's PostGIS extension for geospatial
 * queries (finding rides near a location, calculating distances, etc.)
 */
@Entity('rides')
export class Ride {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // Index on riderId — frequently queried: "get all rides for this rider"
  @Index()
  @Column({ name: 'rider_id' })
  riderId: string;

  // Null until a driver is matched
  @Index()
  @Column({ name: 'driver_id', nullable: true })
  driverId: string;

  @Column({
    type: 'enum',
    enum: RideStatus,
    default: RideStatus.REQUESTED,
  })
  status: RideStatus;

  // --- Pickup location ---
  @Column({ name: 'pickup_latitude', type: 'decimal', precision: 10, scale: 7 })
  pickupLatitude: number;

  @Column({ name: 'pickup_longitude', type: 'decimal', precision: 10, scale: 7 })
  pickupLongitude: number;

  @Column({ name: 'pickup_address', nullable: true })
  pickupAddress: string;

  // --- Dropoff location ---
  @Column({ name: 'dropoff_latitude', type: 'decimal', precision: 10, scale: 7 })
  dropoffLatitude: number;

  @Column({ name: 'dropoff_longitude', type: 'decimal', precision: 10, scale: 7 })
  dropoffLongitude: number;

  @Column({ name: 'dropoff_address', nullable: true })
  dropoffAddress: string;

  @Column({
    name: 'vehicle_type',
    type: 'enum',
    enum: VehicleType,
    default: VehicleType.ECONOMY,
  })
  vehicleType: VehicleType;

  @Column({
    name: 'payment_method',
    type: 'enum',
    enum: PaymentMethod,
    default: PaymentMethod.CASH,
  })
  paymentMethod: PaymentMethod;

  // Estimated fare calculated at request time (before trip)
  @Column({ name: 'estimated_fare', type: 'decimal', precision: 10, scale: 2, default: 0 })
  estimatedFare: number;

  // Final fare calculated after trip completes (based on actual distance/time)
  @Column({ name: 'final_fare', type: 'decimal', precision: 10, scale: 2, nullable: true })
  finalFare: number;

  // Actual distance travelled (set when ride completes)
  @Column({ name: 'distance_km', type: 'decimal', precision: 8, scale: 2, nullable: true })
  distanceKm: number;

  // Actual trip duration (set when ride completes)
  @Column({ name: 'duration_minutes', nullable: true })
  durationMinutes: number;

  // Driver's rating for this ride (1-5 stars)
  @Column({ name: 'rider_rating', nullable: true })
  riderRating: number;

  @Column({ name: 'rider_rating_comment', nullable: true })
  riderRatingComment: string;

  // Cancellation info
  @Column({ name: 'cancelled_by', nullable: true })
  cancelledBy: string;

  @Column({ name: 'cancellation_reason', nullable: true })
  cancellationReason: string;

  // Timestamps for each status transition (useful for analytics)
  @Column({ name: 'accepted_at', nullable: true })
  acceptedAt: Date;

  @Column({ name: 'started_at', nullable: true })
  startedAt: Date;

  @Column({ name: 'completed_at', nullable: true })
  completedAt: Date;

  @Column({ name: 'cancelled_at', nullable: true })
  cancelledAt: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
