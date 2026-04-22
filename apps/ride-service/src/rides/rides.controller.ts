import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, EventPattern, Payload } from '@nestjs/microservices';
import { RidesService } from './rides.service';
import {
  RequestRideDto,
  RideAcceptedEvent,
  RideStartedEvent,
  RideCompletedEvent,
  RideCancelledEvent,
  KAFKA_TOPICS,
} from '@app/common';

/**
 * RIDES CONTROLLER — Kafka message handler
 *
 * Two types of Kafka patterns used:
 *
 * @MessagePattern(topic) — Request/Reply
 *   - Used when the caller needs a response (API Gateway waiting for result)
 *   - Returns a value that Kafka sends back to the caller
 *   - Example: "create a ride and give me the ride object back"
 *
 * @EventPattern(topic) — Fire and Forget
 *   - Used for one-way event notifications between services
 *   - No response sent back
 *   - Example: "driver accepted a ride" — ride service just updates the DB
 */
@Controller()
export class RidesController {
  private readonly logger = new Logger(RidesController.name);

  constructor(private readonly ridesService: RidesService) {}

  /**
   * API Gateway → Ride Service: Create a new ride request
   * Returns the created Ride object to API Gateway
   */
  @MessagePattern('ride.create')
  async requestRide(
    @Payload() data: { riderId: string; dto: RequestRideDto },
  ) {
    this.logger.log(`[Kafka] ride.create received for rider: ${data.riderId}`);
    return this.ridesService.requestRide(data.riderId, data.dto);
  }

  /**
   * API Gateway → Ride Service: Cancel a ride
   */
  @MessagePattern('ride.cancel')
  async cancelRide(
    @Payload() data: { rideId: string; riderId: string; reason?: string },
  ) {
    this.logger.log(`[Kafka] ride.cancel received for ride: ${data.rideId}`);
    return this.ridesService.cancelRide(data.rideId, data.riderId, data.reason);
  }

  /**
   * API Gateway → Ride Service: Get ride history for a rider
   */
  @MessagePattern('ride.history')
  async getRideHistory(@Payload() data: { riderId: string }) {
    return this.ridesService.getRiderHistory(data.riderId);
  }

  /**
   * API Gateway → Ride Service: Get a single ride
   */
  @MessagePattern('ride.get')
  async getRide(@Payload() data: { rideId: string }) {
    return this.ridesService.getRideById(data.rideId);
  }

  // ------------------------------------------------------------------
  // EVENT LISTENERS — React to events from Driver Service
  // These use @EventPattern (fire and forget, no response)
  // ------------------------------------------------------------------

  /**
   * Driver accepted the ride — emitted by Driver Service
   * We update the DB and notify the rider
   */
  @EventPattern(KAFKA_TOPICS.RIDE_ACCEPTED)
  async onRideAccepted(@Payload() event: RideAcceptedEvent) {
    this.logger.log(`[Kafka Event] ${KAFKA_TOPICS.RIDE_ACCEPTED}: ${event.rideId}`);
    await this.ridesService.handleRideAccepted(event);
  }

  /**
   * Driver started the trip (picked up rider) — emitted by Driver Service
   */
  @EventPattern(KAFKA_TOPICS.RIDE_STARTED)
  async onRideStarted(@Payload() event: RideStartedEvent) {
    this.logger.log(`[Kafka Event] ${KAFKA_TOPICS.RIDE_STARTED}: ${event.rideId}`);
    await this.ridesService.handleRideStarted(event);
  }

  /**
   * Trip completed — emitted by Driver Service
   */
  @EventPattern(KAFKA_TOPICS.RIDE_COMPLETED)
  async onRideCompleted(@Payload() event: RideCompletedEvent) {
    this.logger.log(`[Kafka Event] ${KAFKA_TOPICS.RIDE_COMPLETED}: ${event.rideId}`);
    await this.ridesService.handleRideCompleted(event);
  }
}
