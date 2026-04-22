import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { RidesController } from './rides.controller';
import { RidesService } from './rides.service';
import { Ride } from './ride.entity';
import { KAFKA_CLIENT_IDS, KAFKA_GROUPS } from '@app/common';

@Module({
  imports: [
    TypeOrmModule.forFeature([Ride]),

    // Register Kafka client so RidesService can EMIT events to other services
    // 'RIDE_SERVICE_KAFKA' is the injection token used in @Inject('RIDE_SERVICE_KAFKA')
    ClientsModule.register([
      {
        name: 'RIDE_SERVICE_KAFKA',
        transport: Transport.KAFKA,
        options: {
          client: {
            clientId: KAFKA_CLIENT_IDS.RIDE_SERVICE,
            brokers: [process.env.KAFKA_BROKER || 'localhost:9092'],
          },
          consumer: {
            groupId: `${KAFKA_GROUPS.RIDE_SERVICE}-producer`,  // Different group for the producer client
          },
        },
      },
    ]),
  ],
  controllers: [RidesController],
  providers: [RidesService],
})
export class RidesModule {}
