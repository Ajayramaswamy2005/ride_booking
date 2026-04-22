import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { DriversController } from './drivers.controller';
import { KAFKA_CLIENT_IDS, KAFKA_GROUPS } from '@app/common';

@Module({
  imports: [
    ClientsModule.register([
      {
        name: 'DRIVER_SERVICE_KAFKA',
        transport: Transport.KAFKA,
        options: {
          client: {
            clientId: KAFKA_CLIENT_IDS.API_GATEWAY,
            brokers: [process.env.KAFKA_BROKER || 'localhost:9092'],
          },
          consumer: {
            groupId: `${KAFKA_GROUPS.API_GATEWAY}-drivers`,
          },
        },
      },
    ]),
  ],
  controllers: [DriversController],
})
export class DriversModule {}
