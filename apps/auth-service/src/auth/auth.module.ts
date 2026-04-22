import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './strategies/jwt.strategy';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [
    // Import UsersModule so we can inject UsersService here
    UsersModule,

    // Passport — authentication middleware framework
    // defaultStrategy: 'jwt' means JwtAuthGuard uses JWT by default
    PassportModule.register({ defaultStrategy: 'jwt' }),

    // JwtModule — provides JwtService for signing and verifying tokens
    JwtModule.register({
      // Must match the secret in JwtStrategy
      secret: process.env.JWT_SECRET || 'dummy_jwt_secret_change_this_in_production_abc123xyz',
      signOptions: {
        expiresIn: process.env.JWT_EXPIRY || '7d',  // Token expires in 7 days
      },
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtStrategy,  // Registers the JWT validation strategy with Passport
  ],
  exports: [JwtStrategy, PassportModule],
})
export class AuthModule {}
