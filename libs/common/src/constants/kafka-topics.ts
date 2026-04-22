/**
 * KAFKA TOPICS — Central registry of all Kafka topic names
 *
 * Naming convention: <domain>.<action>
 * Each topic corresponds to a domain event in the system.
 *
 * How Kafka topics work here:
 *  - Producer: emits a message to a topic (fire and forget OR request/reply)
 *  - Consumer: subscribes to a topic and processes messages
 *  - Consumer Group: ensures each message is processed by exactly ONE instance
 *    within a group (important for horizontal scaling)
 */
export const KAFKA_TOPICS = {
  // ----------------------------------------------------------
  // RIDE LIFECYCLE EVENTS
  // Flow: requested → accepted → started → completed
  //       OR: requested → cancelled
  // ----------------------------------------------------------

  /** Rider requests a new ride — triggers matching algorithm */
  RIDE_REQUESTED: 'ride.requested',

  /** Driver accepts a pending ride request */
  RIDE_ACCEPTED: 'ride.accepted',

  /** Driver rejected/ignored a ride request — try next driver */
  RIDE_REJECTED: 'ride.rejected',

  /** Driver has picked up the rider — trip is now in progress */
  RIDE_STARTED: 'ride.started',

  /** Trip is finished — triggers fare calculation and payment */
  RIDE_COMPLETED: 'ride.completed',

  /** Ride was cancelled (by rider or driver) */
  RIDE_CANCELLED: 'ride.cancelled',

  // ----------------------------------------------------------
  // DRIVER EVENTS
  // ----------------------------------------------------------

  /** Driver's GPS location updated — stored in Redis with TTL */
  DRIVER_LOCATION_UPDATED: 'driver.location.updated',

  /** Driver went online and is available to accept rides */
  DRIVER_AVAILABLE: 'driver.available',

  /** Driver went offline (end of shift or app closed) */
  DRIVER_UNAVAILABLE: 'driver.unavailable',

  /** Matching service found a driver — sent to that specific driver */
  DRIVER_MATCHED: 'driver.matched',

  // ----------------------------------------------------------
  // NOTIFICATION EVENTS
  // ----------------------------------------------------------

  /** Generic notification to send to a user (rider or driver) */
  NOTIFICATION_SEND: 'notification.send',

  /** Ride status changed — notify relevant parties */
  NOTIFICATION_RIDE_STATUS: 'notification.ride.status',
} as const;

/**
 * KAFKA CONSUMER GROUPS — Each service has its own consumer group
 *
 * Why consumer groups matter:
 *  - If you run 3 instances of ride-service, they all share the same group ID
 *  - Kafka distributes topic partitions among group members
 *  - Each message is processed ONCE across the group (load balancing)
 *  - Different services have different groups so they each get ALL messages
 */
export const KAFKA_GROUPS = {
  RIDE_SERVICE: 'ride-service-consumer-group',
  DRIVER_SERVICE: 'driver-service-consumer-group',
  MATCHING_SERVICE: 'matching-service-consumer-group',
  NOTIFICATION_SERVICE: 'notification-service-consumer-group',
  AUTH_SERVICE: 'auth-service-consumer-group',
  API_GATEWAY: 'api-gateway-consumer-group',
} as const;

/**
 * KAFKA CLIENT IDs — Used to identify producers in Kafka logs
 * Helpful for debugging which service sent which message
 */
export const KAFKA_CLIENT_IDS = {
  API_GATEWAY: 'api-gateway',
  AUTH_SERVICE: 'auth-service',
  RIDE_SERVICE: 'ride-service',
  DRIVER_SERVICE: 'driver-service',
  MATCHING_SERVICE: 'matching-service',
  NOTIFICATION_SERVICE: 'notification-service',
} as const;
