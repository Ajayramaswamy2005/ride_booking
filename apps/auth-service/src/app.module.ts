import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { User } from './users/user.entity';

/**
 * AUTH SERVICE ROOT MODULE
 *
 * Module import order matters:
 * 1. ConfigModule — loads .env first so other modules can read env vars
 * 2. TypeOrmModule — database connection (uses env vars)
 * 3. Feature modules (AuthModule, UsersModule)
 */
@Module({
  imports: [
    // ConfigModule makes process.env variables available throughout the app
    // isGlobal: true means you don't need to import ConfigModule in every module
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '../../.env',  // Path to root .env file
    }),

    // TypeORM PostgreSQL connection
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT) || 5432,
      username: process.env.DB_USERNAME || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres123',
      database: process.env.DB_NAME || 'ride_booking',
      entities: [User],  // Register all entities this service uses

      // synchronize: true — TypeORM auto-creates/updates tables to match entities
      // WARNING: Set to false in production and use TypeORM migrations instead!
      // Migrations give you version control over DB schema changes
      synchronize: process.env.DB_SYNCHRONIZE === 'true' || true,

      logging: process.env.DB_LOGGING === 'true',
    }),

    AuthModule,
    UsersModule,
  ],
})
export class AppModule {}
