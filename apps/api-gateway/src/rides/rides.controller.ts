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
  RequestRideDto,
  CancelRideDto,
  RateRideDto,
  CurrentUser,
  Roles,
  UserRole,
  AuthenticatedUser,
} from '@app/common';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { RolesGuard } from '../guards/roles.guard';

/**
 * RIDES CONTROLLER (API Gateway side)
 *
 * All endpoints require authentication (JwtAuthGuard on the class).
 * Some are further restricted to specific roles (RolesGuard on methods).
 *
 * @UseGuards(JwtAuthGuard) on the class means EVERY method in this
 * controller requires a valid JWT. You can override per-method if needed.
 *
 * @CurrentUser() extracts the authenticated user from request.user
 * (set by JwtStrategy.validate() during token verification).
 */
@Controller('rides')
@UseGuards(JwtAuthGuard)
export class RidesController implements OnModuleInit {
  private readonly logger = new Logger(RidesController.name);

  constructor(
    @Inject('RIDE_SERVICE_KAFKA')
    private readonly rideClient: ClientKafka,
  ) {}

  async onModuleInit() {
    // Subscribe to reply topics for request/reply patterns
    this.rideClient.subscribeToResponseOf('ride.create');
    this.rideClient.subscribeToResponseOf('ride.cancel');
    this.rideClient.subscribeToResponseOf('ride.history');
    this.rideClient.subscribeToResponseOf('ride.get');
    await this.rideClient.connect();
    this.logger.log('Ride Kafka client connected');
  }

  /**
   * POST /api/v1/rides/request
   * Only riders can request rides (not drivers)
   *
   * @CurrentUser() extracts the full user object from request.user
   * We pass the riderId along with the DTO to the ride-service
   */
  @Post('request')
  @UseGuards(RolesGuard)
  @Roles(UserRole.RIDER)
  async requestRide(
    @Body() dto: RequestRideDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    this.logger.log(`[HTTP] POST /rides/request — rider: ${user.id}`);
    return firstValueFrom(
      this.rideClient.send('ride.create', { riderId: user.id, dto }),
    );
  }

  /**
   * POST /api/v1/rides/:rideId/cancel
   */
  @Post(':rideId/cancel')
  async cancelRide(
    @Param('rideId') rideId: string,
    @Body() dto: CancelRideDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    this.logger.log(`[HTTP] POST /rides/${rideId}/cancel — user: ${user.id}`);
    return firstValueFrom(
      this.rideClient.send('ride.cancel', {
        rideId,
        riderId: user.id,
        reason: dto.reason,
      }),
    );
  }

  /**
   * GET /api/v1/rides/history
   * Returns the last 20 rides for the authenticated rider
   */
  @Get('history')
  async getRideHistory(@CurrentUser() user: AuthenticatedUser) {
    this.logger.log(`[HTTP] GET /rides/history — user: ${user.id}`);
    return firstValueFrom(
      this.rideClient.send('ride.history', { riderId: user.id }),
    );
  }

  /**
   * GET /api/v1/rides/:rideId
   */
  @Get(':rideId')
  async getRide(
    @Param('rideId') rideId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    this.logger.log(`[HTTP] GET /rides/${rideId} — user: ${user.id}`);
    return firstValueFrom(
      this.rideClient.send('ride.get', { rideId }),
    );
  }
}
