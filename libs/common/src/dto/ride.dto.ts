import {
  IsString,
  IsNumber,
  IsEnum,
  IsOptional,
  ValidateNested,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';
import { VehicleType, PaymentMethod } from '../enums';

/**
 * Nested DTO for location coordinates
 * Used inside RequestRideDto for pickup and dropoff
 */
export class CoordinatesDto {
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude: number;

  @IsOptional()
  @IsString()
  address?: string;
}

/**
 * Request body for creating a new ride
 * POST /api/v1/rides/request
 *
 * The rider provides pickup/dropoff locations and vehicle preference.
 * The system calculates estimated fare and finds a driver.
 */
export class RequestRideDto {
  @ValidateNested()
  @Type(() => CoordinatesDto)
  pickup: CoordinatesDto;

  @ValidateNested()
  @Type(() => CoordinatesDto)
  dropoff: CoordinatesDto;

  @IsEnum(VehicleType)
  vehicleType: VehicleType;

  @IsEnum(PaymentMethod)
  paymentMethod: PaymentMethod;
}

/**
 * Request body for cancelling a ride
 * POST /api/v1/rides/:rideId/cancel
 */
export class CancelRideDto {
  @IsOptional()
  @IsString()
  reason?: string;   // Optional cancellation reason (shown to driver)
}

/**
 * Request body for rating a completed ride
 * POST /api/v1/rides/:rideId/rate
 */
export class RateRideDto {
  @IsNumber()
  @Min(1)
  @Max(5)
  rating: number;

  @IsOptional()
  @IsString()
  comment?: string;
}
