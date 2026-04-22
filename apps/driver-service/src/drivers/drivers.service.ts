import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  Inject,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ClientKafka } from '@nestjs/microservices';
import Redis from 'ioredis';
import { Driver } from './driver.entity';
import {
  KAFKA_TOPICS,
  DriverStatus,
  VehicleType,
  RideAcceptedEvent,
  RideStartedEvent,
  RideCompletedEvent,
  DriverLocationUpdatedEvent,
  RegisterVehicleDto,
} from '@app/common';

/**
 * DRIVERS SERVICE — Core driver business logic
 *
 * Redis usage:
 *   Key pattern:  driver:location:{driverId}
 *   Value:        JSON string of { latitude, longitude, heading, speedKmh, timestamp }
 *   TTL:          DRIVER_LOCATION_TTL seconds (default 30)
 *
 *   Why Redis for location?
 *   - A driver updates location every ~5 seconds
 *   - 1,000 active drivers = 12,000 writes/minute
 *   - PostgreSQL handles ~1,000 writes/second max (and queries slow down)
 *   - Redis handles >100,000 ops/second with microsecond latency
 *   - Location data only needs to live as long as the driver is active (TTL)
 *
 *   Key pattern:  driver:status:{driverId}
 *   Value:        'available' | 'on_trip' | 'offline'
 *   TTL:          same as location TTL
 */
@Injectable()
export class DriversService {
  private readonly logger = new Logger(DriversService.name);
  private readonly locationTtl = parseInt(process.env.DRIVER_LOCATION_TTL) || 30;

  constructor(
    @InjectRepository(Driver)
    private readonly driverRepository: Repository<Driver>,

    @Inject('DRIVER_SERVICE_KAFKA')
    private readonly kafkaClient: ClientKafka,

    @Inject('REDIS_CLIENT')
    private readonly redis: Redis,
  ) {}

  /**
   * Update driver's real-time GPS location in Redis
   *
   * Called very frequently (every ~5 seconds per driver).
   * We do NOT touch PostgreSQL here — only Redis.
   * The TTL means a driver automatically goes "offline" if they stop updating.
   */
  async updateLocation(event: DriverLocationUpdatedEvent): Promise<void> {
    const locationKey = `driver:location:${event.driverId}`;
    const locationData = JSON.stringify({
      latitude: event.location.latitude,
      longitude: event.location.longitude,
      heading: event.heading,
      speedKmh: event.speedKmh,
      timestamp: event.timestamp,
    });

    // SET key value EX ttl — atomic write with expiry
    await this.redis.set(locationKey, locationData, 'EX', this.locationTtl);

    this.logger.debug(
      `Location updated for driver ${event.driverId}: ` +
      `${event.location.latitude}, ${event.location.longitude}`,
    );
  }

  /**
   * Driver goes online — becomes discoverable by the Matching Service
   */
  async goOnline(driverId: string): Promise<Driver> {
    const driver = await this.findOrCreateDriver(driverId);

    if (!driver.isVerified) {
      throw new BadRequestException('Driver account is not yet verified');
    }

    await this.driverRepository.update(driver.id, {
      status: DriverStatus.AVAILABLE,
    });

    // Store available status in Redis so Matching Service can query it
    await this.redis.set(
      `driver:status:${driverId}`,
      DriverStatus.AVAILABLE,
      'EX',
      3600, // 1 hour — auto-expire if driver doesn't explicitly go offline
    );

    // Broadcast that this driver is now available
    this.kafkaClient.emit(KAFKA_TOPICS.DRIVER_AVAILABLE, {
      driverId,
      vehicleType: driver.vehicleType,
      timestamp: new Date().toISOString(),
    });

    return { ...driver, status: DriverStatus.AVAILABLE };
  }

  /**
   * Driver goes offline — no longer receives ride requests
   */
  async goOffline(driverId: string): Promise<Driver> {
    const driver = await this.findOrCreateDriver(driverId);

    await this.driverRepository.update(driver.id, {
      status: DriverStatus.OFFLINE,
    });

    // Remove from Redis so Matching Service stops finding this driver
    await this.redis.del(`driver:status:${driverId}`);
    await this.redis.del(`driver:location:${driverId}`);

    this.kafkaClient.emit(KAFKA_TOPICS.DRIVER_UNAVAILABLE, {
      driverId,
      timestamp: new Date().toISOString(),
    });

    return { ...driver, status: DriverStatus.OFFLINE };
  }

  /**
   * Register or update driver's vehicle information
   */
  async registerVehicle(driverId: string, dto: RegisterVehicleDto): Promise<Driver> {
    const driver = await this.findOrCreateDriver(driverId);

    await this.driverRepository.update(driver.id, {
      make: dto.make,
      model: dto.model,
      year: dto.year,
      licensePlate: dto.licensePlate,
      color: dto.color,
      vehicleType: dto.vehicleType as VehicleType,
    });

    return this.driverRepository.findOne({ where: { userId: driverId } });
  }

  /**
   * Driver responds to a matched ride request
   *
   * Accepted → emit RIDE_ACCEPTED → Ride Service updates status
   * Rejected → emit RIDE_REJECTED → Matching Service tries next driver
   */
  async respondToRide(
    rideId: string,
    driverId: string,
    response: 'accepted' | 'rejected',
    riderId: string,
    pickup: { latitude: number; longitude: number },
    rejectionReason?: string,
  ): Promise<{ success: boolean }> {
    if (response === 'accepted') {
      // Update driver status to ON_TRIP in DB and Redis
      await this.driverRepository.update({ userId: driverId }, {
        status: DriverStatus.ON_TRIP,
      });
      await this.redis.set(
        `driver:status:${driverId}`,
        DriverStatus.ON_TRIP,
        'EX',
        3600,
      );

      // Calculate rough ETA (in production: call Google Maps API)
      const driverLocation = await this.getDriverLocation(driverId);
      const etaMinutes = driverLocation
        ? Math.ceil(this.estimateDistance(
            driverLocation.latitude, driverLocation.longitude,
            pickup.latitude, pickup.longitude,
          ) / 0.5) // Assume 30 km/h average speed in city
        : 5;

      const event: RideAcceptedEvent = {
        rideId,
        riderId,
        driverId,
        driverLocation: driverLocation || { latitude: 0, longitude: 0 },
        estimatedArrivalMinutes: etaMinutes,
        acceptedAt: new Date().toISOString(),
      };
      this.kafkaClient.emit(KAFKA_TOPICS.RIDE_ACCEPTED, event);
      this.logger.log(`Driver ${driverId} accepted ride ${rideId}, ETA: ${etaMinutes} min`);
    } else {
      this.kafkaClient.emit(KAFKA_TOPICS.RIDE_REJECTED, {
        rideId,
        driverId,
        reason: rejectionReason,
        rejectedAt: new Date().toISOString(),
      });
      this.logger.log(`Driver ${driverId} rejected ride ${rideId}`);
    }

    return { success: true };
  }

  /**
   * Driver confirms they've picked up the rider — trip starts
   */
  async startRide(
    rideId: string,
    driverId: string,
    riderId: string,
    currentLocation: { latitude: number; longitude: number },
  ): Promise<{ success: boolean }> {
    const event: RideStartedEvent = {
      rideId,
      riderId,
      driverId,
      actualPickupLocation: currentLocation,
      startedAt: new Date().toISOString(),
    };
    this.kafkaClient.emit(KAFKA_TOPICS.RIDE_STARTED, event);
    this.logger.log(`Driver ${driverId} started ride ${rideId}`);
    return { success: true };
  }

  /**
   * Driver marks ride as completed at the dropoff point
   * Triggers fare calculation and payment processing
   */
  async completeRide(
    rideId: string,
    driverId: string,
    riderId: string,
    distanceKm: number,
    durationMinutes: number,
    currentLocation: { latitude: number; longitude: number },
    estimatedFare: number,
  ): Promise<{ success: boolean }> {
    // Final fare = estimated fare adjusted for actual distance
    const finalFare = this.calculateFare(distanceKm, 'economy');

    // Driver goes back to available after completing the trip
    await this.driverRepository.update({ userId: driverId }, {
      status: DriverStatus.AVAILABLE,
      totalTrips: () => 'total_trips + 1',
    });
    await this.redis.set(
      `driver:status:${driverId}`,
      DriverStatus.AVAILABLE,
      'EX',
      3600,
    );

    const event: RideCompletedEvent = {
      rideId,
      riderId,
      driverId,
      actualDropoffLocation: currentLocation,
      finalFare,
      distanceKm,
      durationMinutes,
      completedAt: new Date().toISOString(),
    };
    this.kafkaClient.emit(KAFKA_TOPICS.RIDE_COMPLETED, event);
    this.logger.log(`Driver ${driverId} completed ride ${rideId}. Fare: $${finalFare}`);
    return { success: true };
  }

  /**
   * Get driver profile from PostgreSQL
   */
  async getProfile(driverId: string): Promise<Driver> {
    return this.findOrCreateDriver(driverId);
  }

  /**
   * Get driver's current location from Redis
   * Returns null if location has expired (driver offline)
   */
  async getDriverLocation(
    driverId: string,
  ): Promise<{ latitude: number; longitude: number } | null> {
    const data = await this.redis.get(`driver:location:${driverId}`);
    if (!data) return null;
    return JSON.parse(data);
  }

  // ------------------------------------------------------------------
  // PRIVATE HELPERS
  // ------------------------------------------------------------------

  private async findOrCreateDriver(userId: string): Promise<Driver> {
    let driver = await this.driverRepository.findOne({ where: { userId } });

    if (!driver) {
      // Auto-create driver profile on first action (e.g. first location update)
      driver = this.driverRepository.create({ userId });
      driver = await this.driverRepository.save(driver);
      this.logger.log(`Auto-created driver profile for user: ${userId}`);
    }

    return driver;
  }

  private estimateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  private calculateFare(distanceKm: number, vehicleType: string): number {
    const rates: Record<string, number> = {
      economy: 1.20, comfort: 1.60, xl: 2.00, premium: 2.80,
    };
    return Math.round((2.50 + distanceKm * (rates[vehicleType] || 1.20)) * 100) / 100;
  }
}
