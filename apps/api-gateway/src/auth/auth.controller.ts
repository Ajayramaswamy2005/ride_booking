import {
  Controller,
  Post,
  Body,
  Inject,
  OnModuleInit,
  Logger,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';
import { RegisterDto, LoginDto, AuthResponseDto } from '@app/common';

/**
 * AUTH CONTROLLER (API Gateway side)
 *
 * These are the PUBLIC HTTP endpoints — no JWT required.
 * They receive HTTP requests from the client and forward to the
 * auth-service via Kafka using the request/reply pattern.
 *
 * ClientKafka.send() returns an Observable.
 * firstValueFrom() converts it to a Promise so we can await it.
 *
 * Kafka request/reply flow:
 *   HTTP POST /auth/register
 *     → ClientKafka.send('auth.register', body)
 *     → Kafka → Auth Service @MessagePattern('auth.register')
 *     → Auth Service returns result
 *     → Kafka → API Gateway receives response
 *     → HTTP response to client
 */
@Controller('auth')
export class AuthController implements OnModuleInit {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    @Inject('AUTH_SERVICE_KAFKA')
    private readonly authClient: ClientKafka,
  ) {}

  /**
   * OnModuleInit — subscribe to Kafka reply topics BEFORE sending any messages
   *
   * For request/reply (send()), Kafka needs a reply topic.
   * subscribeToResponseOf('auth.register') creates 'auth.register.reply' topic
   * that the auth-service writes its response to.
   *
   * MUST call this for every topic you use send() on. Omitting it causes
   * the Observable to never resolve (infinite hang).
   */
  async onModuleInit() {
    this.authClient.subscribeToResponseOf('auth.register');
    this.authClient.subscribeToResponseOf('auth.login');
    await this.authClient.connect();
    this.logger.log('Auth Kafka client connected and subscribed to reply topics');
  }

  /**
   * POST /api/v1/auth/register
   * Register a new user (rider or driver)
   */
  @Post('register')
  async register(@Body() registerDto: RegisterDto): Promise<AuthResponseDto> {
    this.logger.log(`[HTTP] POST /auth/register — ${registerDto.email}`);
    return firstValueFrom(
      this.authClient.send<AuthResponseDto>('auth.register', registerDto),
    );
  }

  /**
   * POST /api/v1/auth/login
   * @HttpCode(200) — NestJS defaults POST to 201, login should return 200
   */
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() loginDto: LoginDto): Promise<AuthResponseDto> {
    this.logger.log(`[HTTP] POST /auth/login — ${loginDto.email}`);
    return firstValueFrom(
      this.authClient.send<AuthResponseDto>('auth.login', loginDto),
    );
  }
}
