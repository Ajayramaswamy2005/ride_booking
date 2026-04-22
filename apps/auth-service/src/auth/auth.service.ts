import {
  Injectable,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../users/users.service';
import { RegisterDto, LoginDto, AuthResponseDto, JwtPayload } from '@app/common';

/**
 * AUTH SERVICE — Core authentication business logic
 *
 * Responsibilities:
 *  - Register new users
 *  - Validate credentials and issue JWT tokens
 *  - Token refresh (not implemented here — add as exercise)
 */
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  /**
   * Register a new user
   *
   * Returns a JWT so the user is immediately logged in after registering
   * (common UX pattern — no separate login step after signup)
   */
  async register(registerDto: RegisterDto): Promise<AuthResponseDto> {
    this.logger.log(`Registering new user: ${registerDto.email}`);

    // UsersService handles password hashing and duplicate check
    const user = await this.usersService.create(registerDto);

    // Issue JWT token immediately
    const token = this.issueToken(user.id, user.email, user.role);

    return {
      accessToken: token,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
      },
    };
  }

  /**
   * Login with email and password
   *
   * Steps:
   * 1. Find user by email (includes password field explicitly)
   * 2. Compare provided password with stored bcrypt hash
   * 3. Issue JWT if valid, throw 401 if not
   *
   * Security note: We return the SAME error message whether the email
   * doesn't exist OR the password is wrong. This prevents "email enumeration"
   * attacks where attackers probe which emails are registered.
   */
  async login(loginDto: LoginDto): Promise<AuthResponseDto> {
    this.logger.log(`Login attempt for: ${loginDto.email}`);

    // findByEmail explicitly selects password (excluded by default)
    const user = await this.usersService.findByEmail(loginDto.email);

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // bcrypt.compare() hashes the input and compares with stored hash
    // Never compare passwords as plain strings!
    const isPasswordValid = await bcrypt.compare(loginDto.password, user.password);

    if (!isPasswordValid) {
      this.logger.warn(`Failed login attempt for: ${loginDto.email}`);
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('Account has been deactivated');
    }

    const token = this.issueToken(user.id, user.email, user.role);

    this.logger.log(`Successful login for: ${user.email} (${user.role})`);

    return {
      accessToken: token,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
      },
    };
  }

  /**
   * Validate a JWT token and return user info
   * Called by the API Gateway to verify tokens on protected routes
   */
  async validateToken(token: string): Promise<JwtPayload | null> {
    try {
      return this.jwtService.verify<JwtPayload>(token);
    } catch {
      return null;
    }
  }

  /**
   * Create and sign a JWT token
   *
   * The payload is what gets encoded inside the token.
   * Keep it small — it's sent with every HTTP request.
   *
   * `sub` is the JWT standard field for "subject" (the user it belongs to)
   */
  private issueToken(userId: string, email: string, role: string): string {
    const payload: JwtPayload = {
      sub: userId,
      email,
      role: role as any,
    };

    // jwtService.sign() creates the JWT string
    // Expiry is set in AuthModule's JwtModule.register() options
    return this.jwtService.sign(payload);
  }
}
