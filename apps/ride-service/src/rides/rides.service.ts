import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ClientKafka } from '@nestjs/microservices';
import { Inject } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { Ride } from './ride.entity';
import {
  KAFKA_TOPICS,
  RequestRideDto,
  RideStatus,
  RideRequestedEvent,
  RideAcceptedEvent,
  RideStartedEvent,
  RideCompletedEvent,
  RideCancelledEvent,
  SendNotificationEvent,
} from '@app/common';

/**
 * RIDES SERVICE — Core ride business logic
 *
 * This service:
 * 1. Creates ride records in PostgreSQL
 * 2. Emits Kafka events for each status change
 * 3. Reacts to events from Driver Service (accepted, started, completed)
 *
 * Fare calculation is simplified here. In production:
 * - Use real distance from Google Maps API or OSRM
 * - Apply surge pricing based on demand
 * - Different rates per vehicle type
 */
@Injectable()
export class RidesService {
  private readonly logger = new Logger(RidesService.name);

  constructor(
    @InjectRepository(Ride)
    private readonly rideRepository: Repository<Ride>,

    // Inject the Kafka client to emit events
    // 'RIDE_SERVICE_KAFKA' matches the name in RidesModule's ClientsModule
    @Inject('RIDE_SERVICE_KAFKA')
    private readonly kafkaClient: ClientKafka,
  ) {}

  /**
   * Create a new ride request
   *
   * Called when a rider submits a ride request via API Gateway.
   * Saves the ride to PostgreSQL, then emits `ride.requested` to Kafka.
   * The Matching Service consumes `ride.requested` and finds a driver.
   */
  async requestRide(riderId: string, dto: RequestRideDto): Promise<Ride> {
    this.logger.log(`Creating ride request for rider: ${riderId}`);

    // --- Estimate fare ---
    // In production: call a mapping service to get actual distance
    // Here we use Haversine formula estimate for demonstration
    const estimatedDistanceKm = this.estimateDistance(
      dto.pickup.latitude, dto.pickup.longitude,
      dto.dropoff.latitude, dto.dropoff.longitude,
    );
    const estimatedFare = this.calculateFare(estimatedDistanceKm, dto.vehicleType);

    // --- Save ride to database ---
    const ride = this.rideRepository.create({
      riderId,
      status: RideStatus.REQUESTED,
      pickupLatitude: dto.pickup.latitude,
      pickupLongitude: dto.pickup.longitude,
      pickupAddress: dto.pickup.address,
      dropoffLatitude: dto.dropoff.latitude,
      dropoffLongitude: dto.dropoff.longitude,
      dropoffAddress: dto.dropoff.address,
      vehicleType: dto.vehicleType,
      paymentMethod: dto.paymentMethod,
      estimatedFare,
    });

    const savedRide = await this.rideRepository.save(ride);

    // --- Emit Kafka event to trigger matching ---
    // This is fire-and-forget (emit, not send) — we don't wait for a response
    // The Matching Service will handle this asynchronously
    const event: RideRequestedEvent = {
      rideId: savedRide.id,
      riderId,
      pickup: {
        latitude: dto.pickup.latitude,
        longitude: dto.pickup.longitude,
        address: dto.pickup.address,
      },
      dropoff: {
        latitude: dto.dropoff.latitude,
        longitude: dto.dropoff.longitude,
        address: dto.dropoff.address,
      },
      vehicleType: dto.vehicleType,
      paymentMethod: dto.paymentMethod,
      estimatedFare,
      requestedAt: new Date().toISOString(),
    };

    this.kafkaClient.emit(KAFKA_TOPICS.RIDE_REQUESTED, event);
    this.logger.log(`Emitted ${KAFKA_TOPICS.RIDE_REQUESTED} for ride: ${savedRide.id}`);

    return savedRide;
  }

  /**
   * Handle ride accepted event from Driver Service
   * Updates ride status and stores the driver assignment
   */
  async handleRideAccepted(event: RideAcceptedEvent): Promise<void> {
    this.logger.log(`Ride accepted: ${event.rideId} by driver: ${event.driverId}`);

    await this.rideRepository.update(event.rideId, {
      status: RideStatus.ACCEPTED,
      driverId: event.driverId,
      acceptedAt: new Date(event.acceptedAt),
    });

    // Notify the rider that their driver is on the way
    const notification: SendNotificationEvent = {
      userId: event.riderId,
      title: 'Driver Found!',
      body: `Your driver is on the way. ETA: ${event.estimatedArrivalMinutes} minutes`,
      type: 'ride_update',
      data: { rideId: event.rideId, status: RideStatus.ACCEPTED },
    };
    this.kafkaClient.emit(KAFKA_TOPICS.NOTIFICATION_SEND, notification);
  }

  /**
   * Handle ride started event — driver picked up rider
   */
  async handleRideStarted(event: RideStartedEvent): Promise<void> {
    this.logger.log(`Ride started: ${event.rideId}`);

    await this.rideRepository.update(event.rideId, {
      status: RideStatus.IN_PROGRESS,
      startedAt: new Date(event.startedAt),
    });

    const notification: SendNotificationEvent = {
      userId: event.riderId,
      title: 'Trip Started',
      body: 'Your trip has started. Enjoy the ride!',
      type: 'trip_started',
      data: { rideId: event.rideId, status: RideStatus.IN_PROGRESS },
    };
    this.kafkaClient.emit(KAFKA_TOPICS.NOTIFICATION_SEND, notification);
  }

  /**
   * Handle ride completed event — trip finished
   * Updates fare, distance, duration in the DB
   */
  async handleRideCompleted(event: RideCompletedEvent): Promise<void> {
    this.logger.log(`Ride completed: ${event.rideId}, fare: $${event.finalFare}`);

    await this.rideRepository.update(event.rideId, {
      status: RideStatus.COMPLETED,
      finalFare: event.finalFare,
      distanceKm: event.distanceKm,
      durationMinutes: event.durationMinutes,
      completedAt: new Date(event.completedAt),
    });

    const notification: SendNotificationEvent = {
      userId: event.riderId,
      title: 'Trip Completed',
      body: `Your trip is complete! Total: $${event.finalFare.toFixed(2)}`,
      type: 'trip_completed',
      data: { rideId: event.rideId, status: RideStatus.COMPLETED },
    };
    this.kafkaClient.emit(KAFKA_TOPICS.NOTIFICATION_SEND, notification);
  }

  /**
   * Cancel a ride — can be done by rider before driver arrives
   */
  async cancelRide(
    rideId: string,
    riderId: string,
    reason?: string,
  ): Promise<Ride> {
    const ride = await this.rideRepository.findOne({ where: { id: rideId } });

    if (!ride) throw new NotFoundException(`Ride ${rideId} not found`);
    if (ride.riderId !== riderId) throw new BadRequestException('Not your ride');

    // Can only cancel if ride hasn't started yet
    if ([RideStatus.IN_PROGRESS, RideStatus.COMPLETED].includes(ride.status)) {
      throw new BadRequestException(`Cannot cancel a ride in ${ride.status} status`);
    }

    await this.rideRepository.update(rideId, {
      status: RideStatus.CANCELLED,
      cancelledBy: 'rider',
      cancellationReason: reason,
      cancelledAt: new Date(),
    });

    // Notify driver (if one was assigned)
    const cancelEvent: RideCancelledEvent = {
      rideId,
      riderId,
      driverId: ride.driverId,
      cancelledBy: 'rider',
      reason,
      cancelledAt: new Date().toISOString(),
    };
    this.kafkaClient.emit(KAFKA_TOPICS.RIDE_CANCELLED, cancelEvent);

    return { ...ride, status: RideStatus.CANCELLED };
  }

  /**
   * Get ride history for a rider
   */
  async getRiderHistory(riderId: string): Promise<Ride[]> {
    return this.rideRepository.find({
      where: { riderId },
      order: { createdAt: 'DESC' },
      take: 20,  // Limit to last 20 rides for performance
    });
  }

  /**
   * Get a single ride by ID
   */
  async getRideById(rideId: string): Promise<Ride> {
    const ride = await this.rideRepository.findOne({ where: { id: rideId } });
    if (!ride) throw new NotFoundException(`Ride ${rideId} not found`);
    return ride;
  }

  // ------------------------------------------------------------------
  // PRIVATE HELPERS
  // ------------------------------------------------------------------

  /**
   * Haversine formula — calculates straight-line distance between 2 GPS points
   * Returns distance in kilometers
   * NOT the road distance — just a rough estimate for fare calculation demo
   */
  private estimateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371; // Earth's radius in km
    const dLat = this.toRad(lat2 - lat1);
    const dLon = this.toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRad(lat1)) * Math.cos(this.toRad(lat2)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  private toRad(degrees: number): number {
    return degrees * (Math.PI / 180);
  }

  /**
   * Simple fare calculation
   * Base fare + per-km rate, multiplied by vehicle type multiplier
   */
  private calculateFare(distanceKm: number, vehicleType: string): number {
    const baseFare = 2.50;
    const ratePerKm: Record<string, number> = {
      economy: 1.20,
      comfort: 1.60,
      xl: 2.00,
      premium: 2.80,
    };
    const rate = ratePerKm[vehicleType] || 1.20;
    return Math.round((baseFare + distanceKm * rate) * 100) / 100;  // Round to 2 decimal places
  }
}
