import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { Logger } from '@nestjs/common';
import { AppModule } from './app.module';
import { KAFKA_GROUPS, KAFKA_CLIENT_IDS } from '@app/common';

async function bootstrap() {
  const logger = new Logger('RideService');

  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    AppModule,
    {
      transport: Transport.KAFKA,
      options: {
        client: {
          clientId: KAFKA_CLIENT_IDS.RIDE_SERVICE,
          brokers: [process.env.KAFKA_BROKER || 'localhost:9092'],
        },
        consumer: {
          groupId: KAFKA_GROUPS.RIDE_SERVICE,
        },
      },
    },
  );

  await app.listen();
  logger.log('Ride Service is listening on Kafka');
}

bootstrap();
