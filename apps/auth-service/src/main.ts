import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { Logger } from '@nestjs/common';
import { AppModule } from './app.module';
import { KAFKA_GROUPS, KAFKA_CLIENT_IDS } from '@app/common';

/**
 * AUTH SERVICE — Bootstrap
 *
 * This service runs as a KAFKA MICROSERVICE (not an HTTP server).
 * It listens on Kafka topics and responds to messages from the API Gateway.
 *
 * Communication pattern:
 *   API Gateway → Kafka → Auth Service → Kafka → API Gateway
 *
 * The API Gateway uses ClientKafka.send() (request/reply pattern)
 * The Auth Service uses @MessagePattern() to handle requests
 */
async function bootstrap() {
  const logger = new Logger('AuthService');

  // Create a microservice that listens on Kafka
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    AppModule,
    {
      transport: Transport.KAFKA,
      options: {
        client: {
          clientId: KAFKA_CLIENT_IDS.AUTH_SERVICE,
          brokers: [process.env.KAFKA_BROKER || 'localhost:9092'],
          // SSL config for cloud Kafka providers (Upstash/Confluent)
          // Uncomment when using cloud Kafka:
          // ssl: process.env.KAFKA_SSL === 'true',
          // sasl: {
          //   mechanism: 'plain',
          //   username: process.env.KAFKA_USERNAME,
          //   password: process.env.KAFKA_PASSWORD,
          // },
        },
        consumer: {
          // Consumer group ensures horizontal scaling works correctly
          // All instances of auth-service share this group — Kafka load-balances
          groupId: KAFKA_GROUPS.AUTH_SERVICE,
        },
      },
    },
  );

  await app.listen();
  logger.log('Auth Service is listening on Kafka');
  logger.log(`Kafka broker: ${process.env.KAFKA_BROKER || 'localhost:9092'}`);
}

bootstrap();
