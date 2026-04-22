/**
 * @app/common — Shared library barrel export
 *
 * All shared code is exported from here so other services can import
 * cleanly using: import { ... } from '@app/common'
 */

// Kafka configuration
export * from './constants/kafka-topics';

// TypeScript enums shared across services
export * from './enums';

// DTOs (Data Transfer Objects) for request validation
export * from './dto/auth.dto';
export * from './dto/ride.dto';
export * from './dto/driver.dto';

// TypeScript interfaces (event shapes, etc.)
export * from './interfaces/user.interface';
export * from './interfaces/ride.interface';

// Custom decorators
export * from './decorators/current-user.decorator';
export * from './decorators/roles.decorator';
