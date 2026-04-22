import { RideStatus, VehicleType, PaymentMethod } from '../enums';

/**
 * GPS coordinates used throughout the system
 */
export interface Coordinates {
  latitude: number;
  longitude: number;
}

/**
 * Represents a location with coordinates and human-readable address
 */
export interface Location extends Coordinates {
  address?: string;   // "123 Main St, New York, NY 10001"
}

/**
 * Ride request event payload — emitted to Kafka when rider requests a ride
 * The Matching Service consumes this to find a nearby driver
 */
export interface RideRequestedEvent {
  rideId: string;
  riderId: string;
  pickup: Location;
  dropoff: Location;
  vehicleType: VehicleType;
  paymentMethod: PaymentMethod;
  estimatedFare: number;
  requestedAt: string;   // ISO timestamp
}

/**
 * Driver matched event — emitted by Matching Service when a driver is found
 * The Driver Service sends the ride request to that specific driver
 */
export interface DriverMatchedEvent {
  rideId: string;
  riderId: string;
  driverId: string;
  pickup: Location;
  dropoff: Location;
  estimatedFare: number;
}

/**
 * Ride accepted event — emitted by Driver Service when driver accepts
 */
export interface RideAcceptedEvent {
  rideId: string;
  riderId: string;
  driverId: string;
  driverLocation: Coordinates;
  estimatedArrivalMinutes: number;
  acceptedAt: string;
}

/**
 * Ride started event — emitted when driver picks up rider
 */
export interface RideStartedEvent {
  rideId: string;
  riderId: string;
  driverId: string;
  actualPickupLocation: Coordinates;
  startedAt: string;
}

/**
 * Ride completed event — emitted when trip ends
 */
export interface RideCompletedEvent {
  rideId: string;
  riderId: string;
  driverId: string;
  actualDropoffLocation: Coordinates;
  finalFare: number;
  distanceKm: number;
  durationMinutes: number;
  completedAt: string;
}

/**
 * Ride cancelled event
 */
export interface RideCancelledEvent {
  rideId: string;
  riderId: string;
  driverId?: string;    // undefined if cancelled before driver was assigned
  cancelledBy: 'rider' | 'driver' | 'system';
  reason?: string;
  cancelledAt: string;
}

/**
 * Driver location update event — emitted frequently (every ~5 seconds)
 * Stored in Redis with TTL, not in PostgreSQL (high write volume)
 */
export interface DriverLocationUpdatedEvent {
  driverId: string;
  location: Coordinates;
  heading?: number;       // Direction in degrees (0-360), useful for map display
  speedKmh?: number;      // Current speed
  timestamp: string;
}

/**
 * Notification payload sent to Notification Service
 */
export interface SendNotificationEvent {
  userId: string;
  title: string;
  body: string;
  data?: Record<string, string>;   // Extra data for deep linking in mobile app
  type: 'ride_update' | 'driver_arrived' | 'trip_started' | 'trip_completed' | 'general';
}
