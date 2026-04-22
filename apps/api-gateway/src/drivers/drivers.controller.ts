import {
  Controller,
  Post,
  Get,
  Param,
  Body,
  UseGuards,
  Inject,
  OnModuleInit,
  Logger,
} from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';
import {
  UpdateLocationDto,
  RegisterVehicleDto,
  RespondToRideDto,
  CurrentUser,
  Roles,
  UserRole,
  AuthenticatedUser,
} from '@app/common';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { RolesGuard } from '../guards/roles.guard';

/**
 * DRIVERS CONTROLLER (API Gateway side)
 *
 * All endpoints are restricted to DRIVER role via @Roles() + RolesGuard.
 * Riders hitting these endpoints get 403 Forbidden.
 */
@Controller('drivers')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.DRIVER)
export class DriversController implements OnModuleInit {
  private readonly logger = new Logger(DriversController.name);

  constructor(
    @Inject('DRIVER_SERVICE_KAFKA')
    private readonly driverClient: ClientKafka,
  ) {}

  async onModuleInit() {
    this.driverClient.subscribeToResponseOf('driver.go-online');
    this.driverClient.subscribeToResponseOf('driver.go-offline');
    this.driverClient.subscribeToResponseOf('driver.register-vehicle');
    this.driverClient.subscribeToResponseOf('driver.respond-ride');
    this.driverClient.subscribeToResponseOf('driver.start-ride');
    this.driverClient.subscribeToResponseOf('driver.complete-ride');
    this.driverClient.subscribeToResponseOf('driver.profile');
    await this.driverClient.connect();
    this.logger.log('Driver Kafka client connected');
  }

  /**
   * POST /api/v1/drivers/location
   * Driver's mobile app calls this every ~5 seconds to update GPS position.
   * Uses emit() (fire-and-forget) — we don't wait for confirmation.
   * High-frequency updates should NOT block the HTTP response.
   */
  @Post('location')
  async updateLocation(
    @Body() dto: UpdateLocationDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    this.logger.debug(`[HTTP] POST /drivers/location — driver: ${user.id}`);
    this.driverClient.emit('driver.location.updated', {
      driverId: user.id,
      location: dto.location,
      heading: dto.heading,
      speedKmh: dto.speedKmh,
      timestamp: new Date().toISOString(),
    });
    return { success: true };
  }

  /**
   * POST /api/v1/drivers/online
   * Driver goes online — becomes available for ride requests
   */
  @Post('online')
  async goOnline(@CurrentUser() user: AuthenticatedUser) {
    this.logger.log(`[HTTP] POST /drivers/online — driver: ${user.id}`);
    return firstValueFrom(
      this.driverClient.send('driver.go-online', { driverId: user.id }),
    );
  }

  /**
   * POST /api/v1/drivers/offline
   * Driver goes offline — stops receiving ride requests
   */
  @Post('offline')
  async goOffline(@CurrentUser() user: AuthenticatedUser) {
    this.logger.log(`[HTTP] POST /drivers/offline — driver: ${user.id}`);
    return firstValueFrom(
      this.driverClient.send('driver.go-offline', { driverId: user.id }),
    );
  }

  /**
   * POST /api/v1/drivers/vehicle
   * Register or update driver's vehicle details
   */
  @Post('vehicle')
  async registerVehicle(
    @Body() dto: RegisterVehicleDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    this.logger.log(`[HTTP] POST /drivers/vehicle — driver: ${user.id}`);
    return firstValueFrom(
      this.driverClient.send('driver.register-vehicle', {
        driverId: user.id,
        dto,
      }),
    );
  }

  /**
   * POST /api/v1/drivers/rides/:rideId/respond
   * Driver accepts or rejects a ride request from the Matching Service
   */
  @Post('rides/:rideId/respond')
  async respondToRide(
    @Param('rideId') rideId: string,
    @Body() dto: RespondToRideDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    this.logger.log(
      `[HTTP] POST /drivers/rides/${rideId}/respond — driver: ${user.id}, response: ${dto.response}`,
    );
    return firstValueFrom(
      this.driverClient.send('driver.respond-ride', {
        rideId,
        driverId: user.id,
        response: dto.response,
        rejectionReason: dto.rejectionReason,
      }),
    );
  }

  /**
   * POST /api/v1/drivers/rides/:rideId/start
   * Driver confirms they have picked up the rider
   */
  @Post('rides/:rideId/start')
  async startRide(
    @Param('rideId') rideId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    this.logger.log(`[HTTP] POST /drivers/rides/${rideId}/start — driver: ${user.id}`);
    return firstValueFrom(
      this.driverClient.send('driver.start-ride', {
        rideId,
        driverId: user.id,
      }),
    );
  }

  /**
   * POST /api/v1/drivers/rides/:rideId/complete
   * Driver marks the ride as completed at the dropoff point
   */
  @Post('rides/:rideId/complete')
  async completeRide(
    @Param('rideId') rideId: string,
    @Body() body: { distanceKm: number; durationMinutes: number },
    @CurrentUser() user: AuthenticatedUser,
  ) {
    this.logger.log(`[HTTP] POST /drivers/rides/${rideId}/complete — driver: ${user.id}`);
    return firstValueFrom(
      this.driverClient.send('driver.complete-ride', {
        rideId,
        driverId: user.id,
        distanceKm: body.distanceKm,
        durationMinutes: body.durationMinutes,
      }),
    );
  }

  /**
   * GET /api/v1/drivers/profile
   * Get driver's own profile (rating, total trips, vehicle info)
   */
  @Get('profile')
  async getProfile(@CurrentUser() user: AuthenticatedUser) {
    return firstValueFrom(
      this.driverClient.send('driver.profile', { driverId: user.id }),
    );
  }
}
