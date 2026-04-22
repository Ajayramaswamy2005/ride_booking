import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UsersService } from '../../users/users.service';
import { JwtPayload } from '@app/common';

/**
 * JWT STRATEGY — Passport strategy for validating JWT tokens
 *
 * How JWT auth works in this system:
 * 1. User logs in → Auth Service creates JWT with their ID/email/role
 * 2. Client stores the JWT and sends it in: Authorization: Bearer <token>
 * 3. API Gateway's JwtAuthGuard triggers this strategy on protected routes
 * 4. Passport extracts the token from the header
 * 5. This strategy decodes and validates it
 * 6. validate() return value is attached to request.user
 *
 * PassportStrategy(Strategy) — Strategy is from 'passport-jwt'
 * 'jwt' is the strategy name — JwtAuthGuard('jwt') references this
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(private readonly usersService: UsersService) {
    super({
      // Tell Passport WHERE to find the JWT in the request
      // fromAuthHeaderAsBearerToken() looks for: "Authorization: Bearer <token>"
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),

      // If true, Passport rejects expired tokens automatically
      ignoreExpiration: false,

      // Must match the secret used to SIGN the token in AuthService
      secretOrKey: process.env.JWT_SECRET || 'dummy_jwt_secret_change_this_in_production_abc123xyz',
    });
  }

  /**
   * Called after Passport successfully verifies the JWT signature
   * The `payload` is the decoded JWT data (what we put in when signing)
   *
   * This is where you can add extra validation:
   * - Check if user still exists in DB
   * - Check if user account is still active
   * - Check if token is blacklisted (for logout functionality)
   */
  async validate(payload: JwtPayload) {
    // Verify user still exists and is active (important if account was deleted)
    const user = await this.usersService.findById(payload.sub);

    if (!user || !user.isActive) {
      throw new UnauthorizedException('User account not found or deactivated');
    }

    // This object becomes request.user in all protected routes
    return {
      id: payload.sub,
      email: payload.email,
      role: payload.role,
    };
  }
}
