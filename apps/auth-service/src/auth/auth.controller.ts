import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { AuthService } from './auth.service';
import { RegisterDto, LoginDto } from '@app/common';

/**
 * AUTH CONTROLLER — Kafka message handler for auth operations
 *
 * This is NOT a regular HTTP controller (no @Get/@Post decorators).
 * Instead it uses @MessagePattern() which tells Kafka:
 * "When a message arrives on this topic, call this method and return the result"
 *
 * The API Gateway calls these via ClientKafka.send(topic, payload).
 * send() is request/reply — it waits for this controller to return.
 *
 * Topic naming convention: 'auth.register', 'auth.login', etc.
 */
@Controller()
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(private readonly authService: AuthService) {}

  /**
   * Handle user registration requests from API Gateway
   * Topic: 'auth.register'
   *
   * @Payload() extracts the message body from the Kafka message
   */
  @MessagePattern('auth.register')
  async register(@Payload() registerDto: RegisterDto) {
    this.logger.log(`[Kafka] Received auth.register for: ${registerDto.email}`);
    return this.authService.register(registerDto);
  }

  /**
   * Handle login requests from API Gateway
   * Topic: 'auth.login'
   */
  @MessagePattern('auth.login')
  async login(@Payload() loginDto: LoginDto) {
    this.logger.log(`[Kafka] Received auth.login for: ${loginDto.email}`);
    return this.authService.login(loginDto);
  }

  /**
   * Validate a JWT token — called by API Gateway to verify tokens
   * Topic: 'auth.validate-token'
   */
  @MessagePattern('auth.validate-token')
  async validateToken(@Payload() data: { token: string }) {
    this.logger.debug(`[Kafka] Received auth.validate-token`);
    return this.authService.validateToken(data.token);
  }
}
