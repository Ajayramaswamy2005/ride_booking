import { Injectable, Logger } from '@nestjs/common';
import { SendNotificationEvent } from '@app/common';

/**
 * NOTIFICATION SERVICE — Push notification delivery
 *
 * Current implementation: logs to console (simulation).
 *
 * To integrate real FCM (Firebase Cloud Messaging):
 *   1. npm install firebase-admin
 *   2. Initialize: admin.initializeApp({ credential: admin.credential.cert(serviceAccount) })
 *   3. Replace the logger calls below with:
 *        await admin.messaging().send({
 *          token: userPushToken,        // stored in users.push_token column
 *          notification: { title, body },
 *          data: event.data,
 *        })
 *
 * Key design decision — why a dedicated notification service?
 * - Decouples notification logic from business logic
 * - Can swap FCM for another provider (OneSignal, AWS SNS) without touching other services
 * - Can add delivery tracking, retry logic, and user preferences here
 * - Handles both iOS (APNS) and Android (FCM) in one place
 */
@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  async sendPushNotification(event: SendNotificationEvent): Promise<void> {
    this.logger.log(
      `[PUSH] To user ${event.userId} | Type: ${event.type} | ` +
      `Title: "${event.title}" | Body: "${event.body}"`,
    );

    if (event.data) {
      this.logger.debug(`[PUSH] Data payload: ${JSON.stringify(event.data)}`);
    }

    // TODO: Implement real FCM/APNS delivery here
    // Example:
    // const pushToken = await this.getUserPushToken(event.userId);
    // if (pushToken) {
    //   await admin.messaging().send({
    //     token: pushToken,
    //     notification: { title: event.title, body: event.body },
    //     data: event.data,
    //     android: { priority: 'high' },
    //     apns: { payload: { aps: { sound: 'default' } } },
    //   });
    // }
  }

  async sendRideStatusNotification(data: {
    userId: string;
    rideId: string;
    status: string;
    message: string;
  }): Promise<void> {
    this.logger.log(
      `[PUSH] Ride status update to user ${data.userId}: ` +
      `ride=${data.rideId}, status=${data.status}`,
    );
  }
}
