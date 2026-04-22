import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, EventPattern, Payload } from '@nestjs/microservices';
import { DriversService } from './drivers.service';
import { RegisterVehicleDto, DriverLocationUpdatedEvent } from '@app/common';

/**
 * DRIVERS CONTROLLER — Kafka message handler
 *
 * Handles both MessagePatterns (request/reply) and EventPatterns (fire-and-forget).
 *
 * Note on driver.respond-ride:
 * The payload needs riderId and pickup from the stored "pending ride" context.
 * In production, you'd store the DriverMatchedEvent in Redis keyed by rideId
 * so the driver service can look it up when the driver responds.
 * Here we expect the API Gateway to include those fields for simplicity.
 */
@Controller()
export class DriversController {
  private readonly logger = new Logger(DriversController.name);

  constructor(private readonly driversService: DriversService) {}

  /**
   * Real-time location update (fire-and-forget, very high frequency)
   * EventPattern — no response needed, just write to Redis
   */
  @EventPattern('driver.location.updated')
  async onLocationUpdated(@Payload() event: DriverLocationUpdatedEvent) {
    await this.driversService.updateLocation(event);
  }

  @MessagePattern('driver.go-online')
  async goOnline(@Payload() data: { driverId: string }) {
    this.logger.log(`[Kafka] driver.go-online: ${data.driverId}`);
    return this.driversService.goOnline(data.driverId);
  }

  @MessagePattern('driver.go-offline')
  async goOffline(@Payload() data: { driverId: string }) {
    this.logger.log(`[Kafka] driver.go-offline: ${data.driverId}`);
    return this.driversService.goOffline(data.driverId);
  }

  @MessagePattern('driver.register-vehicle')
  async registerVehicle(
    @Payload() data: { driverId: string; dto: RegisterVehicleDto },
  ) {
    this.logger.log(`[Kafka] driver.register-vehicle: ${data.driverId}`);
    return this.driversService.registerVehicle(data.driverId, data.dto);
  }

  /**
   * Driver accepts or rejects a matched ride
   * Payload includes riderId and pickup (embedded from the original DriverMatchedEvent)
   */
  @MessagePattern('driver.respond-ride')
  async respondToRide(
    @Payload()
    data: {
      rideId: string;
      driverId: string;
      riderId: string;
      response: 'accepted' | 'rejected';
      pickup: { latitude: number; longitude: number };
      rejectionReason?: string;
    },
  ) {
    this.logger.log(
      `[Kafka] driver.respond-ride: driver=${data.driverId}, ride=${data.rideId}, response=${data.response}`,
    );
    return this.driversService.respondToRide(
      data.rideId,
      data.driverId,
      data.response,
      data.riderId,
      data.pickup,
      data.rejectionReason,
    );
  }

  @MessagePattern('driver.start-ride')
  async startRide(
    @Payload() data: { rideId: string; driverId: string; riderId: string; currentLocation?: { latitude: number; longitude: number } },
  ) {
    this.logger.log(`[Kafka] driver.start-ride: driver=${data.driverId}, ride=${data.rideId}`);
    const location = data.currentLocation || { latitude: 0, longitude: 0 };
    return this.driversService.startRide(
      data.rideId,
      data.driverId,
      data.riderId,
      location,
    );
  }

  @MessagePattern('driver.complete-ride')
  async completeRide(
    @Payload()
    data: {
      rideId: string;
      driverId: string;
      riderId: string;
      distanceKm: number;
      durationMinutes: number;
      currentLocation?: { latitude: number; longitude: number };
      estimatedFare?: number;
    },
  ) {
    this.logger.log(`[Kafka] driver.complete-ride: driver=${data.driverId}, ride=${data.rideId}`);
    return this.driversService.completeRide(
      data.rideId,
      data.driverId,
      data.riderId,
      data.distanceKm,
      data.durationMinutes,
      data.currentLocation || { latitude: 0, longitude: 0 },
      data.estimatedFare || 0,
    );
  }

  @MessagePattern('driver.profile')
  async getProfile(@Payload() data: { driverId: string }) {
    return this.driversService.getProfile(data.driverId);
  }
}
