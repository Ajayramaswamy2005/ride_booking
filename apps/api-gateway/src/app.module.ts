import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Injectable } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { RidesModule } from './rides/rides.module';
import { DriversModule } from './drivers/drivers.module';
import { JwtPayload } from '@app/common';

/**
 * API Gateway's LOCAL JWT Strategy
 *
 * The API Gateway validates JWTs itself without calling auth-service.
 * Both services share the same JWT_SECRET — that's all they need to agree on.
 *
 * This is the standard microservice JWT pattern:
 *   - Auth service SIGNS tokens (knows the secret + issues tokens)
 *   - Every other service VERIFIES tokens (knows the secret, reads them)
 *   - No round-trip to auth-service per request = much faster
 *
 * This strategy is registered here (not in auth-service) because
 * the API Gateway is the one guarding HTTP routes.
 */
@Injectable()
class GatewayJwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET || 'dummy_jwt_secret_change_this_in_production_abc123xyz',
    });
  }

  validate(payload: JwtPayload) {
    // Return value is attached to request.user
    // Keep it light — no DB query here (that's why we embed user info in the token)
    return {
      id: payload.sub,
      email: payload.email,
      role: payload.role,
    };
  }
}

/**
 * API GATEWAY ROOT MODULE
 *
 * Imports:
 * - ConfigModule  — loads .env globally
 * - PassportModule — enables passport authentication middleware
 * - JwtModule     — registers JwtService (used by GatewayJwtStrategy)
 * - Feature modules — each group of HTTP routes
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '../../.env',
    }),

    PassportModule.register({ defaultStrategy: 'jwt' }),

    JwtModule.register({
      secret: process.env.JWT_SECRET || 'dummy_jwt_secret_change_this_in_production_abc123xyz',
      signOptions: { expiresIn: process.env.JWT_EXPIRY || '7d' },
    }),

    AuthModule,
    RidesModule,
    DriversModule,
  ],
  providers: [GatewayJwtStrategy],
})
export class AppModule {}
