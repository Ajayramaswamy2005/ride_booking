import { Injectable, Logger, Inject } from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import Redis from 'ioredis';
import {
  KAFKA_TOPICS,
  RideRequestedEvent,
  DriverMatchedEvent,
} from '@app/common';

/**
 * MATCHING SERVICE — Driver matching algorithm
 *
 * Redis data model (set by Driver Service):
 *   driver:location:{driverId}  → JSON { latitude, longitude, ... }   TTL: 30s
 *   driver:status:{driverId}    → 'available' | 'on_trip' | 'offline' TTL: 1h
 *
 * Production-grade matching would use:
 *   - Redis GEOADD + GEORADIUS for O(log N) proximity queries
 *   - Driver rating as a secondary sort key (prefer higher-rated drivers)
 *   - Vehicle type filtering (only match economy requests to economy drivers)
 *   - Surge pricing zones (different fare multipliers per area)
 *
 * This demo scans Redis keys (O(N)) — fine for learning, not for scale.
 * With 10k active drivers, GEORADIUS is 1000x faster than scanning all keys.
 */
@Injectable()
export class MatchingService {
  private readonly logger = new Logger(MatchingService.name);
  private readonly maxRadiusKm = parseFloat(process.env.MAX_MATCHING_RADIUS_KM) || 10;
  private readonly acceptTimeoutMs =
    (parseInt(process.env.DRIVER_ACCEPT_TIMEOUT_SEC) || 30) * 1000;

  constructor(
    @Inject('MATCHING_SERVICE_KAFKA')
    private readonly kafkaClient: ClientKafka,

    @Inject('REDIS_CLIENT')
    private readonly redis: Redis,
  ) {}

  /**
   * Handle a new ride request
   *
   * 1. Find all available drivers in Redis within maxRadiusKm
   * 2. Sort by distance from pickup
   * 3. Offer the ride to drivers one by one until one accepts
   */
  async handleRideRequested(event: RideRequestedEvent): Promise<void> {
    this.logger.log(
      `Finding driver for ride ${event.rideId} at ` +
      `[${event.pickup.latitude}, ${event.pickup.longitude}]`,
    );

    const nearbyDrivers = await this.findNearbyAvailableDrivers(
      event.pickup.latitude,
      event.pickup.longitude,
    );

    if (nearbyDrivers.length === 0) {
      this.logger.warn(`No available drivers found for ride ${event.rideId}`);
      // In production: emit a "no drivers available" event → notify rider
      return;
    }

    this.logger.log(
      `Found ${nearbyDrivers.length} nearby drivers for ride ${event.rideId}`,
    );

    // Offer ride to the closest driver
    await this.offerRideToDriver(event, nearbyDrivers[0].driverId);
  }

  /**
   * Handle driver rejection — try the next closest driver
   */
  async handleRideRejected(data: {
    rideId: string;
    driverId: string;
    riderId: string;
    pickup: { latitude: number; longitude: number };
  }): Promise<void> {
    this.logger.log(
      `Driver ${data.driverId} rejected ride ${data.rideId}. Finding next driver...`,
    );

    // Find drivers again, excluding the one who rejected
    const nearbyDrivers = await this.findNearbyAvailableDrivers(
      data.pickup.latitude,
      data.pickup.longitude,
      [data.driverId], // exclude this driver
    );

    if (nearbyDrivers.length === 0) {
      this.logger.warn(`No more available drivers for ride ${data.rideId}`);
      return;
    }

    await this.offerRideToDriver(
      {
        rideId: data.rideId,
        riderId: data.riderId,
        pickup: { ...data.pickup },
        dropoff: { latitude: 0, longitude: 0 },
        vehicleType: null,
        paymentMethod: null,
        estimatedFare: 0,
        requestedAt: new Date().toISOString(),
      },
      nearbyDrivers[0].driverId,
    );
  }

  // ------------------------------------------------------------------
  // PRIVATE HELPERS
  // ------------------------------------------------------------------

  /**
   * Find available drivers from Redis within the configured radius
   *
   * Production replacement: use Redis GEORADIUS command
   *   await redis.georadius('drivers:geo', lon, lat, radius, 'km', 'ASC', 'WITHDIST')
   *
   * For that, Driver Service would need to:
   *   await redis.geoadd('drivers:geo', longitude, latitude, driverId)
   * on each location update instead of storing individual keys.
   */
  private async findNearbyAvailableDrivers(
    pickupLat: number,
    pickupLon: number,
    excludeDriverIds: string[] = [],
  ): Promise<Array<{ driverId: string; distanceKm: number }>> {
    // Scan for all driver location keys
    const locationKeys = await this.redis.keys('driver:location:*');
    const results: Array<{ driverId: string; distanceKm: number }> = [];

    for (const key of locationKeys) {
      const driverId = key.replace('driver:location:', '');

      if (excludeDriverIds.includes(driverId)) continue;

      // Check driver is still available
      const status = await this.redis.get(`driver:status:${driverId}`);
      if (status !== 'available') continue;

      const locationData = await this.redis.get(key);
      if (!locationData) continue;

      const location = JSON.parse(locationData);
      const distance = this.haversineDistance(
        pickupLat, pickupLon,
        location.latitude, location.longitude,
      );

      if (distance <= this.maxRadiusKm) {
        results.push({ driverId, distanceKm: distance });
      }
    }

    // Sort by distance ascending — closest driver first
    return results.sort((a, b) => a.distanceKm - b.distanceKm);
  }

  /**
   * Emit DRIVER_MATCHED event — this tells the Driver Service to notify the driver
   */
  private async offerRideToDriver(
    event: RideRequestedEvent,
    driverId: string,
  ): Promise<void> {
    const matchedEvent: DriverMatchedEvent = {
      rideId: event.rideId,
      riderId: event.riderId,
      driverId,
      pickup: event.pickup,
      dropoff: event.dropoff,
      estimatedFare: event.estimatedFare,
    };

    this.kafkaClient.emit(KAFKA_TOPICS.DRIVER_MATCHED, matchedEvent);
    this.logger.log(
      `Offered ride ${event.rideId} to driver ${driverId}`,
    );
  }

  /**
   * Haversine formula for great-circle distance between two GPS points
   * Returns distance in kilometers
   */
  private haversineDistance(
    lat1: number, lon1: number,
    lat2: number, lon2: number,
  ): number {
    const R = 6371;
    const toRad = (d: number) => d * Math.PI / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
}
