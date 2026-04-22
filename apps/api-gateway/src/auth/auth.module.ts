import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { AuthController } from './auth.controller';
import { KAFKA_CLIENT_IDS, KAFKA_GROUPS } from '@app/common';

/**
 * AUTH MODULE (API Gateway side)
 *
 * Registers the Kafka client that forwards requests to auth-service.
 * The injection token 'AUTH_SERVICE_KAFKA' is used in AuthController.
 */
@Module({
  imports: [
    ClientsModule.register([
      {
        name: 'AUTH_SERVICE_KAFKA',
        transport: Transport.KAFKA,
        options: {
          client: {
            clientId: KAFKA_CLIENT_IDS.API_GATEWAY,
            brokers: [process.env.KAFKA_BROKER || 'localhost:9092'],
          },
          consumer: {
            groupId: `${KAFKA_GROUPS.API_GATEWAY}-auth`,
          },
        },
      },
    ]),
  ],
  controllers: [AuthController],
})
export class AuthModule {}
