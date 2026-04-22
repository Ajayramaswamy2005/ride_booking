import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { MatchingController } from './matching.controller';
import { MatchingService } from './matching.service';
import { KAFKA_CLIENT_IDS, KAFKA_GROUPS } from '@app/common';
import Redis from 'ioredis';

@Module({
  imports: [
    ClientsModule.register([
      {
        name: 'MATCHING_SERVICE_KAFKA',
        transport: Transport.KAFKA,
        options: {
          client: {
            clientId: KAFKA_CLIENT_IDS.MATCHING_SERVICE,
            brokers: [process.env.KAFKA_BROKER || 'localhost:9092'],
          },
          consumer: {
            groupId: `${KAFKA_GROUPS.MATCHING_SERVICE}-producer`,
          },
        },
      },
    ]),
  ],
  controllers: [MatchingController],
  providers: [
    MatchingService,
    {
      provide: 'REDIS_CLIENT',
      useFactory: () =>
        new Redis({
          host: process.env.REDIS_HOST || 'localhost',
          port: parseInt(process.env.REDIS_PORT) || 6379,
          password: process.env.REDIS_PASSWORD || undefined,
          retryStrategy: (times) => Math.min(times * 100, 30000),
        }),
    },
  ],
})
export class MatchingModule {}
