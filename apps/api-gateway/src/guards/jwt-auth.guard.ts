import { Injectable, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/**
 * JWT AUTH GUARD — Protects routes by verifying the Bearer token
 *
 * How it works:
 * 1. Extends PassportAuthGuard('jwt') which triggers the JWT strategy
 * 2. JwtStrategy (in auth-service) extracts token from Authorization header
 * 3. Verifies signature and expiry
 * 4. Calls validate() which attaches user to request.user
 * 5. If any step fails → handleRequest throws UnauthorizedException (401)
 *
 * Usage:
 *   @UseGuards(JwtAuthGuard)           — protect a single route
 *   @UseGuards(JwtAuthGuard, RolesGuard) — protect AND restrict by role
 *
 * Note: The API Gateway validates JWTs LOCALLY using the same JWT_SECRET.
 * It does NOT call the auth-service for every request — that would be too slow.
 * Only login/register calls actually go to the auth-service.
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  canActivate(context: ExecutionContext) {
    return super.canActivate(context);
  }

  handleRequest(err: any, user: any) {
    if (err || !user) {
      throw new UnauthorizedException('Invalid or missing authentication token');
    }
    return user;
  }
}
