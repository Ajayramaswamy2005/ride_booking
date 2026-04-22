import { SetMetadata } from '@nestjs/common';
import { UserRole } from '../enums';

/**
 * Roles metadata key — used by RolesGuard to read allowed roles
 */
export const ROLES_KEY = 'roles';

/**
 * @Roles() — Custom decorator to restrict endpoint access by user role
 *
 * Works together with RolesGuard (which reads this metadata and compares
 * against the authenticated user's role from the JWT).
 *
 * Usage:
 *   @Roles(UserRole.DRIVER)
 *   @UseGuards(JwtAuthGuard, RolesGuard)
 *   @Post('location')
 *   updateLocation(@Body() dto: UpdateLocationDto) { ... }
 *
 * Only drivers can call that endpoint. Riders get 403 Forbidden.
 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
