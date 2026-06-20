export enum OrderStatus {
  PENDING = 'pending',
  MATCHED = 'matched',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled'
}

export enum DriverStatus {
  AVAILABLE = 'available',
  LOCKED = 'locked',
  IN_SERVICE = 'in_service',
  OFFLINE = 'offline'
}

export enum FlightStatus {
  SCHEDULED = 'scheduled',
  DELAYED = 'delayed',
  BOARDING = 'boarding',
  DEPARTED = 'departed',
  ARRIVED = 'arrived',
  CANCELLED = 'cancelled'
}

export enum LockStatus {
  ACTIVE = 'active',
  RELEASED = 'released'
}

export interface Driver {
  id: string
  name: string
  phone: string
  licensePlate: string
  carModel: string
  status: DriverStatus
  currentOrderId?: string
  createdAt: string
  updatedAt: string
}

export interface Passenger {
  id: string
  name: string
  phone: string
  createdAt: string
}

export interface Flight {
  id: string
  flightNo: string
  airline: string
  origin: string
  destination: string
  scheduledArrivalTime: string
  actualArrivalTime?: string
  status: FlightStatus
  terminal?: string
  gate?: string
  createdAt: string
  updatedAt: string
}

export interface Order {
  id: string
  orderNo: string
  passengerId: string
  passengerName: string
  passengerPhone: string
  driverId?: string
  driverName?: string
  driverPhone?: string
  licensePlate?: string
  pickupLocation: string
  dropoffLocation: string
  distance: number
  flightNo?: string
  flightId?: string
  scheduledPickupTime: string
  actualPickupTime?: string
  actualDropoffTime?: string
  status: OrderStatus
  lockStatus: LockStatus
  lockedAt?: string
  lockExpiresAt?: string
  baseFare: number
  distanceFare: number
  totalFare: number
  notes?: string
  createdAt: string
  updatedAt: string
}

export interface BillingItem {
  description: string
  unitPrice: number
  quantity: number
  amount: number
}

export interface Bill {
  id: string
  billNo: string
  orderId: string
  orderNo: string
  passengerName: string
  driverName: string
  pickupLocation: string
  dropoffLocation: string
  distance: number
  items: BillingItem[]
  subtotal: number
  totalAmount: number
  isCapped: boolean
  baseFare: number
  capFare: number
  paymentStatus: 'unpaid' | 'paid' | 'refunded'
  paidAt?: string
  createdAt: string
}

export interface BillingConfig {
  baseFare: number
  baseDistance: number
  perKmRate: number
  capFare: number
  capDistance: number
}

export interface LockInfo {
  orderId: string
  driverId: string
  lockedAt: string
  expiresAt: string
}

export interface MatchResult {
  success: boolean
  message: string
  order?: Order
  conflictType?: 'driver_busy' | 'order_matched' | 'lock_expired'
}

export interface ConflictCheckResult {
  hasConflict: boolean
  message: string
  activeOrder?: Order
}

declare global {
  interface Window {
    api: {
      order: {
        create: (data: any) => Promise<Order>
        list: (filters?: any) => Promise<Order[]>
        get: (id: string) => Promise<Order | null>
        updateStatus: (id: string, status: OrderStatus) => Promise<boolean>
        match: (orderId: string, driverId: string) => Promise<MatchResult>
        releaseLock: (orderId: string) => Promise<boolean>
      }
      driver: {
        create: (data: any) => Promise<Driver>
        list: (filters?: any) => Promise<Driver[]>
        available: () => Promise<Driver[]>
        updateStatus: (id: string, status: DriverStatus) => Promise<boolean>
      }
      passenger: {
        create: (data: any) => Promise<Passenger>
        list: () => Promise<Passenger[]>
      }
      flight: {
        create: (data: any) => Promise<Flight>
        list: () => Promise<Flight[]>
        get: (flightNo: string) => Promise<Flight | null>
        updateStatus: (flightNo: string, status: FlightStatus, actualArrivalTime?: string) => Promise<boolean>
      }
      billing: {
        calculate: (orderId: string) => Promise<{ items: BillingItem[], total: number, isCapped: boolean }>
        generate: (orderId: string) => Promise<Bill>
        list: (filters?: any) => Promise<Bill[]>
      }
      matching: {
        checkConflict: (driverId: string, orderId: string) => Promise<ConflictCheckResult>
        getActiveLocks: () => Promise<LockInfo[]>
      }
    }
  }
}
