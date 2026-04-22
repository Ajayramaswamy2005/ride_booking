import { Controller, Logger } from '@nestjs/common';
import { EventPattern, Payload } from '@nestjs/microservices';
import { MatchingService } from './matching.service';
import { KAFKA_TOPICS, RideRequestedEvent } from '@app/common';

/**
 * MATCHING CONTROLLER — Kafka event listeners
 *
 * All patterns use @EventPattern (fire-and-forget).
 * The Matching Service only reacts to events — it never sends replies.
 *
 * Events consumed:
 *  - ride.requested   → find a driver for this ride
 *  - ride.rejected    → driver declined, try the next one
 */
@Controller()
export class MatchingController {
  private readonly logger = new Logger(MatchingController.name);

  constructor(private readonly matchingService: MatchingService) {}

  /**
   * A new ride was requested — start finding a driver
   * Emitted by: Ride Service after saving the ride to PostgreSQL
   */
  @EventPattern(KAFKA_TOPICS.RIDE_REQUESTED)
  async onRideRequested(@Payload() event: RideRequestedEvent) {
    this.logger.log(
      `[Kafka Event] ride.requested: ride=${event.rideId}, rider=${event.riderId}`,
    );
    await this.matchingService.handleRideRequested(event);
  }

  /**
   * A driver rejected the ride offer — find the next closest driver
   * Emitted by: Driver Service when driver taps "Decline"
   */
  @EventPattern(KAFKA_TOPICS.RIDE_REJECTED)
  async onRideRejected(
    @Payload()
    data: {
      rideId: string;
      driverId: string;
      riderId: string;
      pickup: { latitude: number; longitude: number };
    },
  ) {
    this.logger.log(
      `[Kafka Event] ride.rejected: ride=${data.rideId}, driver=${data.driverId}`,
    );
    await this.matchingService.handleRideRejected(data);
  }
}
