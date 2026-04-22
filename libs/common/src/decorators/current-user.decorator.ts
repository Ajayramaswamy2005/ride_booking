import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AuthenticatedUser } from '../interfaces/user.interface';

/**
 * @CurrentUser() — Custom parameter decorator
 *
 * After JWT guard validates the token, it attaches the decoded payload
 * to the request object as `request.user`.
 *
 * This decorator extracts that user cleanly in controller methods.
 *
 * Usage:
 *   @Get('profile')
 *   @UseGuards(JwtAuthGuard)
 *   getProfile(@CurrentUser() user: AuthenticatedUser) {
 *     return user;
 *   }
 *
 * Instead of the verbose:
 *   getProfile(@Req() req: Request) {
 *     return req.user;
 *   }
 */
export const CurrentUser = createParamDecorator(
  (data: keyof AuthenticatedUser | undefined, ctx: ExecutionContext) => {
    // Get the HTTP request from the execution context
    const request = ctx.switchToHttp().getRequest();
    const user: AuthenticatedUser = request.user;

    // If a specific field is requested (e.g. @CurrentUser('id')), return just that
    // Otherwise return the full user object
    return data ? user?.[data] : user;
  },
);
