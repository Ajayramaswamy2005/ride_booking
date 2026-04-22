import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { DriversController } from './drivers.controller';
import { DriversService } from './drivers.service';
import { Driver } from './driver.entity';
import { KAFKA_CLIENT_IDS, KAFKA_GROUPS } from '@app/common';
import Redis from 'ioredis';

/**
 * DRIVERS MODULE
 *
 * Registers:
 * 1. TypeORM repository for Driver entity (PostgreSQL)
 * 2. Kafka client for emitting events (RIDE_ACCEPTED, RIDE_STARTED, etc.)
 * 3. Redis client via custom provider for location storage
 *
 * Custom provider pattern for Redis:
 * NestJS doesn't have a built-in Redis module, so we use useFactory
 * to create the ioredis client and make it injectable.
 *
 * useFactory — a provider pattern where a factory function creates the value.
 * The returned value is what gets injected when 'REDIS_CLIENT' is requested.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([Driver]),

    ClientsModule.register([
      {
        name: 'DRIVER_SERVICE_KAFKA',
        transport: Transport.KAFKA,
        options: {
          client: {
            clientId: KAFKA_CLIENT_IDS.DRIVER_SERVICE,
            brokers: [process.env.KAFKA_BROKER || 'localhost:9092'],
          },
          consumer: {
            groupId: `${KAFKA_GROUPS.DRIVER_SERVICE}-producer`,
          },
        },
      },
    ]),
  ],
  controllers: [DriversController],
  providers: [
    DriversService,

    // Custom Redis provider — inject ioredis client anywhere with @Inject('REDIS_CLIENT')
    {
      provide: 'REDIS_CLIENT',
      useFactory: () => {
        const redis = new Redis({
          host: process.env.REDIS_HOST || 'localhost',
          port: parseInt(process.env.REDIS_PORT) || 6379,
          password: process.env.REDIS_PASSWORD || undefined,
          // Retry strategy: exponential backoff, max 30 second wait
          retryStrategy: (times) => Math.min(times * 100, 30000),
        });
        redis.on('connect', () => console.log('Redis connected'));
        redis.on('error', (err) => console.error('Redis error:', err.message));
        return redis;
      },
    },
  ],
})
export class DriversModule {}
