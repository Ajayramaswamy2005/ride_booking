import { UserRole } from '../enums';

/**
 * JWT Payload — what gets encoded inside the JWT token
 * This is what you get after calling jwt.verify()
 * Keep it minimal — JWT is sent with every request, don't bloat it
 */
export interface JwtPayload {
  sub: string;        // Subject — the user's UUID (standard JWT field)
  email: string;      // User's email address
  role: UserRole;     // rider | driver | admin
  iat?: number;       // Issued At — timestamp (auto-set by JWT library)
  exp?: number;       // Expiry — timestamp (auto-set by JWT library)
}

/**
 * Authenticated user — attached to request object after JWT guard runs
 * Access in controllers via @CurrentUser() decorator
 */
export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
}
