import {
  IsNumber,
  IsEnum,
  IsOptional,
  IsString,
  Min,
  Max,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { VehicleType } from '../enums';
import { CoordinatesDto } from './ride.dto';

/**
 * Driver updates their current GPS location
 * POST /api/v1/drivers/location
 *
 * Called by the driver's mobile app every ~5 seconds while online.
 * Stored in Redis (not PostgreSQL) because of high update frequency.
 */
export class UpdateLocationDto {
  @ValidateNested()
  @Type(() => CoordinatesDto)
  location: CoordinatesDto;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(360)
  heading?: number;       // Direction driver is facing (degrees)

  @IsOptional()
  @IsNumber()
  @Min(0)
  speedKmh?: number;
}

/**
 * Driver registers their vehicle
 * POST /api/v1/drivers/vehicle
 */
export class RegisterVehicleDto {
  @IsString()
  make: string;         // e.g., "Toyota"

  @IsString()
  model: string;        // e.g., "Camry"

  @IsString()
  year: string;         // e.g., "2022"

  @IsString()
  licensePlate: string; // e.g., "ABC-1234"

  @IsString()
  color: string;        // e.g., "Silver"

  @IsEnum(VehicleType)
  vehicleType: VehicleType;
}

/**
 * Driver responds to a ride request
 * POST /api/v1/drivers/rides/:rideId/respond
 */
export class RespondToRideDto {
  @IsEnum(['accepted', 'rejected'])
  response: 'accepted' | 'rejected';

  @IsOptional()
  @IsString()
  rejectionReason?: string;   // Optional: why they declined
}
