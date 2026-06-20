import dayjs from 'dayjs'
import { Order, OrderStatus, Driver, DriverStatus, LockStatus, MatchResult } from '../types'

const LOCK_DURATION_MINUTES = 30

export interface MatchingLockService {
  createOrder(data: {
    passengerId: string
    passengerName: string
    passengerPhone: string
    pickupLocation: string
    dropoffLocation: string
    distance: number
    flightNo?: string
    flightId?: string
    scheduledPickupTime: string
    notes?: string
  }): Promise<Order>

  matchOrderWithDriver(orderId: string, driverId: string): Promise<MatchResult>

  releaseDriverLock(orderId: string): Promise<boolean>

  getActiveLocks(): Promise<{ orderId: string; driverId: string; lockedAt: string; expiresAt: string }[]>

  checkLockExpiry(order: Order): boolean
}

export class MatchingLockServiceImpl implements MatchingLockService {
  async createOrder(data: any): Promise<Order> {
    return window.api.order.create(data)
  }

  async matchOrderWithDriver(orderId: string, driverId: string): Promise<MatchResult> {
    return window.api.order.match(orderId, driverId)
  }

  async releaseDriverLock(orderId: string): Promise<boolean> {
    return window.api.order.releaseLock(orderId)
  }

  async getActiveLocks(): Promise<{ orderId: string; driverId: string; lockedAt: string; expiresAt: string }[]> {
    return window.api.matching.getActiveLocks()
  }

  checkLockExpiry(order: Order): boolean {
    if (order.lockStatus !== LockStatus.ACTIVE || !order.lockExpiresAt) {
      return false
    }
    return dayjs(order.lockExpiresAt).isBefore(dayjs())
  }

  calculateLockExpiry(): string {
    return dayjs().add(LOCK_DURATION_MINUTES, 'minute').toISOString()
  }

  getRemainingLockTime(order: Order): number {
    if (!order.lockExpiresAt) return 0
    const remaining = dayjs(order.lockExpiresAt).diff(dayjs(), 'minute')
    return Math.max(0, remaining)
  }

  formatLockTime(expiresAt: string): string {
    return dayjs(expiresAt).format('YYYY-MM-DD HH:mm:ss')
  }

  getLockStatusText(order: Order): string {
    if (order.lockStatus === LockStatus.RELEASED) {
      return '未锁定'
    }
    if (this.checkLockExpiry(order)) {
      return '锁定已过期'
    }
    const remaining = this.getRemainingLockTime(order)
    return `锁定中 (剩余${remaining}分钟)`
  }

  canMatch(order: Order, driver: Driver): { canMatch: boolean; reason?: string } {
    if (order.status !== OrderStatus.PENDING) {
      return { canMatch: false, reason: '订单状态不正确' }
    }

    if (order.lockStatus === LockStatus.ACTIVE && !this.checkLockExpiry(order)) {
      return { canMatch: false, reason: '订单已被锁定' }
    }

    if (driver.status !== DriverStatus.AVAILABLE) {
      return { canMatch: false, reason: '司机状态不可用' }
    }

    return { canMatch: true }
  }
}

export const matchingLockService = new MatchingLockServiceImpl()
