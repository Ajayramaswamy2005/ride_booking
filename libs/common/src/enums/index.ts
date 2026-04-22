/**
 * SHARED ENUMS — Used across all microservices
 * Centralising enums prevents inconsistency between services
 */

/**
 * User roles in the system
 * RIDER  — can request rides
 * DRIVER — can accept rides, update location
 * ADMIN  — full access (future use)
 */
export enum UserRole {
  RIDER = 'rider',
  DRIVER = 'driver',
  ADMIN = 'admin',
}

/**
 * Ride status lifecycle:
 *
 *   REQUESTED ──► ACCEPTED ──► DRIVER_ARRIVING ──► IN_PROGRESS ──► COMPLETED
 *       │              │
 *       └──────────────┴──► CANCELLED
 */
export enum RideStatus {
  REQUESTED = 'requested',           // Rider placed request, finding driver
  ACCEPTED = 'accepted',             // A driver accepted, heading to pickup
  DRIVER_ARRIVING = 'driver_arriving', // Driver is close to pickup point
  IN_PROGRESS = 'in_progress',       // Rider is in car, trip underway
  COMPLETED = 'completed',           // Trip finished successfully
  CANCELLED = 'cancelled',           // Cancelled before trip started
}

/**
 * Driver availability status:
 * OFFLINE    — driver app is closed or driver is not working
 * AVAILABLE  — driver is online and can receive ride requests
 * ON_TRIP    — driver has an active ride, can't accept new requests
 */
export enum DriverStatus {
  OFFLINE = 'offline',
  AVAILABLE = 'available',
  ON_TRIP = 'on_trip',
}

/**
 * Vehicle type — affects fare calculation and ride matching
 */
export enum VehicleType {
  ECONOMY = 'economy',       // Standard sedan
  COMFORT = 'comfort',       // Newer/nicer sedan
  XL = 'xl',                 // SUV / minivan (more seats)
  PREMIUM = 'premium',       // Luxury vehicle
}

/**
 * Payment method used for a ride
 */
export enum PaymentMethod {
  CASH = 'cash',
  CARD = 'card',
  WALLET = 'wallet',
}
