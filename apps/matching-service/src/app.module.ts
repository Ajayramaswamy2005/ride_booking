import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MatchingModule } from './matching/matching.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: '../../.env' }),
    MatchingModule,
  ],
})
export class AppModule {}
