import { Controller, Logger } from '@nestjs/common';
import { EventPattern, Payload } from '@nestjs/microservices';
import { NotificationService } from './notification.service';
import { KAFKA_TOPICS, SendNotificationEvent } from '@app/common';

/**
 * NOTIFICATION CONTROLLER — Kafka event listeners
 *
 * Pure event consumer — no request/reply needed.
 * Notification delivery is always fire-and-forget from the sender's perspective.
 *
 * All business services (ride, driver) emit notification events.
 * This service is the single place that actually delivers them.
 */
@Controller()
export class NotificationController {
  private readonly logger = new Logger(NotificationController.name);

  constructor(private readonly notificationService: NotificationService) {}

  /**
   * Generic notification event — used by all services
   * Emitted by: Ride Service (ride updates), Driver Service (trip updates)
   */
  @EventPattern(KAFKA_TOPICS.NOTIFICATION_SEND)
  async onSendNotification(@Payload() event: SendNotificationEvent) {
    this.logger.debug(
      `[Kafka Event] notification.send for user: ${event.userId}`,
    );
    await this.notificationService.sendPushNotification(event);
  }

  /**
   * Ride status change notification — specific status updates
   * Emitted by: Ride Service on each status transition
   */
  @EventPattern(KAFKA_TOPICS.NOTIFICATION_RIDE_STATUS)
  async onRideStatusNotification(
    @Payload()
    data: {
      userId: string;
      rideId: string;
      status: string;
      message: string;
    },
  ) {
    this.logger.debug(
      `[Kafka Event] notification.ride.status for user: ${data.userId}`,
    );
    await this.notificationService.sendRideStatusNotification(data);
  }
}
