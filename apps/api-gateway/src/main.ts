import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { AppModule } from './app.module';

/**
 * API GATEWAY — Bootstrap
 *
 * This is the ONLY service that accepts HTTP traffic from the outside world.
 * All other services (auth, ride, driver, matching, notification) are internal
 * Kafka microservices — they have no HTTP endpoints at all.
 *
 * Architecture:
 *   Client (browser/mobile) → HTTP → API Gateway → Kafka → Microservices
 *
 * The gateway's job is to:
 *  1. Validate the request (ValidationPipe)
 *  2. Authenticate via JWT (JwtAuthGuard)
 *  3. Forward to the correct microservice via Kafka
 *  4. Wait for the response and return it to the client
 */
async function bootstrap() {
  const logger = new Logger('ApiGateway');
  const app = await NestFactory.create(AppModule);

  // Global API prefix — all routes become /api/v1/...
  app.setGlobalPrefix('api/v1');

  // CORS — allow the frontend origin defined in .env
  app.enableCors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:4200',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  /**
   * ValidationPipe — global request validation
   *
   * whitelist: true      — strips properties not in the DTO (unknown fields ignored)
   * forbidNonWhitelisted — throws 400 if unknown fields are sent (strict mode)
   * transform: true      — automatically converts plain JSON to DTO class instances
   *                        (needed for @Type(), nested DTOs, and numeric query params)
   */
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const port = process.env.PORT || 3000;
  await app.listen(port);
  logger.log(`API Gateway is running on http://localhost:${port}/api/v1`);
}

bootstrap();
