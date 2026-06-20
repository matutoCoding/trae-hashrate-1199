import { ConflictCheckResult, Order, OrderStatus, LockStatus, Driver, DriverStatus } from '../types'

export interface DuplicateInterceptorService {
  checkMatchingConflict(driverId: string, orderId: string): Promise<ConflictCheckResult>

  validateMatchRequest(order: Order, driver: Driver): Promise<{ valid: boolean; message: string }>

  checkDriverAvailability(driverId: string): Promise<{ available: boolean; activeOrder?: Order }>
}

export class DuplicateInterceptorServiceImpl implements DuplicateInterceptorService {
  async checkMatchingConflict(driverId: string, orderId: string): Promise<ConflictCheckResult> {
    return window.api.matching.checkConflict(driverId, orderId)
  }

  async validateMatchRequest(order: Order, driver: Driver): Promise<{ valid: boolean; message: string }> {
    if (order.status !== OrderStatus.PENDING) {
      return { valid: false, message: '订单状态不正确，只有待匹配订单可以撮合' }
    }

    if (order.lockStatus === LockStatus.ACTIVE) {
      return { valid: false, message: '订单已被锁定，请先释放或等待锁定过期' }
    }

    if (driver.status !== DriverStatus.AVAILABLE) {
      return { valid: false, message: `司机当前状态为${this.getDriverStatusText(driver.status)}，无法接单` }
    }

    const conflictResult = await this.checkMatchingConflict(driver.id, order.id)
    if (conflictResult.hasConflict) {
      return { valid: false, message: conflictResult.message }
    }

    return { valid: true, message: '验证通过，可以撮合' }
  }

  async checkDriverAvailability(driverId: string): Promise<{ available: boolean; activeOrder?: Order }> {
    const drivers = await window.api.driver.list()
    const driver = drivers.find(d => d.id === driverId)

    if (!driver) {
      return { available: false }
    }

    if (driver.status === DriverStatus.AVAILABLE) {
      return { available: true }
    }

    if (driver.currentOrderId) {
      const activeOrder = await window.api.order.get(driver.currentOrderId)
      return { available: false, activeOrder: activeOrder || undefined }
    }

    return { available: false }
  }

  async interceptConcurrentMatch(orderId: string, driverId: string): Promise<{ allowed: boolean; message: string }> {
    const conflictResult = await this.checkMatchingConflict(driverId, orderId)
    if (conflictResult.hasConflict) {
      return { allowed: false, message: `重复派单拦截：${conflictResult.message}` }
    }

    const orders = await window.api.order.list()
    const order = orders.find(o => o.id === orderId)
    if (!order) {
      return { allowed: false, message: '订单不存在' }
    }

    if (order.status !== OrderStatus.PENDING) {
      return { allowed: false, message: '订单状态已变更，无法撮合' }
    }

    return { allowed: true, message: '无重复派单风险' }
  }

  private getDriverStatusText(status: DriverStatus): string {
    const statusMap: Record<DriverStatus, string> = {
      [DriverStatus.AVAILABLE]: '空闲',
      [DriverStatus.LOCKED]: '已锁定',
      [DriverStatus.IN_SERVICE]: '服务中',
      [DriverStatus.OFFLINE]: '离线'
    }
    return statusMap[status] || status
  }

  getConflictTypeMessage(conflictType?: string): string {
    const messages: Record<string, string> = {
      'driver_busy': '司机繁忙冲突',
      'order_matched': '订单已匹配冲突',
      'lock_expired': '锁定已过期'
    }
    return messages[conflictType || ''] || '未知冲突'
  }

  async getDriverActiveOrders(driverId: string): Promise<Order[]> {
    const orders = await window.api.order.list({ driverId })
    return orders.filter(o => 
      o.status === OrderStatus.MATCHED || 
      o.status === OrderStatus.IN_PROGRESS
    )
  }

  async batchCheckDrivers(driverIds: string[], orderId: string): Promise<Map<string, ConflictCheckResult>> {
    const results = new Map<string, ConflictCheckResult>()
    
    for (const driverId of driverIds) {
      const result = await this.checkMatchingConflict(driverId, orderId)
      results.set(driverId, result)
    }

    return results
  }
}

export const duplicateInterceptorService = new DuplicateInterceptorServiceImpl()
