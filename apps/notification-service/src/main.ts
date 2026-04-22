import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { Logger } from '@nestjs/common';
import { AppModule } from './app.module';
import { KAFKA_GROUPS, KAFKA_CLIENT_IDS } from '@app/common';

/**
 * NOTIFICATION SERVICE — Bootstrap
 *
 * Listens for notification events and sends push notifications
 * to mobile devices via FCM (Firebase Cloud Messaging) or APNS (Apple).
 *
 * In this implementation it logs instead of making real FCM calls.
 * To make it real: install firebase-admin, initialize with service account,
 * then call messaging().send() with the user's push token.
 */
async function bootstrap() {
  const logger = new Logger('NotificationService');

  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    AppModule,
    {
      transport: Transport.KAFKA,
      options: {
        client: {
          clientId: KAFKA_CLIENT_IDS.NOTIFICATION_SERVICE,
          brokers: [process.env.KAFKA_BROKER || 'localhost:9092'],
        },
        consumer: {
          groupId: KAFKA_GROUPS.NOTIFICATION_SERVICE,
        },
      },
    },
  );

  await app.listen();
  logger.log('Notification Service is listening on Kafka');
}

bootstrap();
