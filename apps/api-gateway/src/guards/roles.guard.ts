import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY, UserRole } from '@app/common';

/**
 * ROLES GUARD — Enforces role-based access control (RBAC)
 *
 * Works in tandem with the @Roles() decorator and JwtAuthGuard.
 * JwtAuthGuard must run FIRST — it populates request.user.
 * Then RolesGuard checks if request.user.role is in the allowed roles list.
 *
 * Flow:
 *   @Roles(UserRole.DRIVER)          ← sets metadata on the route
 *   @UseGuards(JwtAuthGuard, RolesGuard) ← guards run in order
 *   @Post('location')
 *   updateLocation() { ... }
 *
 * If a rider tries to call this endpoint:
 *   - JwtAuthGuard passes (valid token)
 *   - RolesGuard reads metadata: allowed = ['driver']
 *   - request.user.role = 'rider' → NOT in allowed list → 403 Forbidden
 *
 * Reflector — NestJS utility to read metadata set by decorators at runtime
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    // Read the roles set by @Roles() on this route (or its controller)
    // getAllAndOverride: checks method first, then class — method wins
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // If no @Roles() decorator, the route is open to any authenticated user
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest();

    if (!requiredRoles.includes(user?.role)) {
      throw new ForbiddenException(
        `Access denied. Required role: ${requiredRoles.join(' or ')}`,
      );
    }

    return true;
  }
}
