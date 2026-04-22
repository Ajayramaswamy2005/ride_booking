import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { Logger } from '@nestjs/common';
import { AppModule } from './app.module';
import { KAFKA_GROUPS, KAFKA_CLIENT_IDS } from '@app/common';

/**
 * DRIVER SERVICE — Bootstrap
 *
 * Responsibilities:
 *  - Manage driver availability (online/offline status)
 *  - Store real-time driver locations in Redis (high write volume)
 *  - Handle driver's response to ride requests (accept/reject)
 *  - Emit ride lifecycle events (ACCEPTED, STARTED, COMPLETED)
 *
 * Uses Redis for location data (fast, TTL-based eviction).
 * Uses PostgreSQL for driver profile data (persistent, queryable).
 */
async function bootstrap() {
  const logger = new Logger('DriverService');

  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    AppModule,
    {
      transport: Transport.KAFKA,
      options: {
        client: {
          clientId: KAFKA_CLIENT_IDS.DRIVER_SERVICE,
          brokers: [process.env.KAFKA_BROKER || 'localhost:9092'],
        },
        consumer: {
          groupId: KAFKA_GROUPS.DRIVER_SERVICE,
        },
      },
    },
  );

  await app.listen();
  logger.log('Driver Service is listening on Kafka');
}

bootstrap();
