import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { Logger } from '@nestjs/common';
import { AppModule } from './app.module';
import { KAFKA_GROUPS, KAFKA_CLIENT_IDS } from '@app/common';

/**
 * MATCHING SERVICE — Bootstrap
 *
 * The "brain" of the ride-hailing system.
 * Listens for new ride requests and finds the best available driver.
 *
 * Algorithm (simplified, production uses geospatial indexing):
 *  1. Receive ride.requested event with pickup coordinates
 *  2. Query Redis for all available drivers near that location
 *  3. Sort by distance (closest first)
 *  4. Send ride offer to the closest driver (via driver.matched event)
 *  5. Start a timeout — if driver doesn't accept in 30s, try next driver
 *  6. Repeat until a driver accepts or no drivers remain
 *
 * In production, use Redis Geo commands (GEOADD, GEORADIUS) for
 * efficient proximity queries. This demo uses a simpler approach.
 */
async function bootstrap() {
  const logger = new Logger('MatchingService');

  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    AppModule,
    {
      transport: Transport.KAFKA,
      options: {
        client: {
          clientId: KAFKA_CLIENT_IDS.MATCHING_SERVICE,
          brokers: [process.env.KAFKA_BROKER || 'localhost:9092'],
        },
        consumer: {
          groupId: KAFKA_GROUPS.MATCHING_SERVICE,
        },
      },
    },
  );

  await app.listen();
  logger.log('Matching Service is listening on Kafka');
}

bootstrap();
