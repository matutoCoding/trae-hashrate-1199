import dayjs from 'dayjs'
import { OrderStatus, DriverStatus, FlightStatus, LockStatus } from '../types'

export function formatDateTime(date: string | undefined): string {
  if (!date) return '-'
  return dayjs(date).format('YYYY-MM-DD HH:mm:ss')
}

export function formatDate(date: string | undefined): string {
  if (!date) return '-'
  return dayjs(date).format('YYYY-MM-DD')
}

export function formatTime(date: string | undefined): string {
  if (!date) return '-'
  return dayjs(date).format('HH:mm:ss')
}

export function formatCurrency(amount: number): string {
  return `¥${amount.toFixed(2)}`
}

export function formatDistance(distance: number): string {
  return `${distance.toFixed(1)}km`
}

export function getOrderStatusText(status: OrderStatus): string {
  const map: Record<OrderStatus, string> = {
    [OrderStatus.PENDING]: '待匹配',
    [OrderStatus.MATCHED]: '已匹配',
    [OrderStatus.IN_PROGRESS]: '进行中',
    [OrderStatus.COMPLETED]: '已完成',
    [OrderStatus.CANCELLED]: '已取消'
  }
  return map[status] || status
}

export function getOrderStatusColor(status: OrderStatus): string {
  const map: Record<OrderStatus, string> = {
    [OrderStatus.PENDING]: 'text-yellow-700 bg-yellow-50',
    [OrderStatus.MATCHED]: 'text-blue-700 bg-blue-50',
    [OrderStatus.IN_PROGRESS]: 'text-purple-700 bg-purple-50',
    [OrderStatus.COMPLETED]: 'text-green-700 bg-green-50',
    [OrderStatus.CANCELLED]: 'text-gray-500 bg-gray-100'
  }
  return map[status] || 'text-gray-700 bg-gray-50'
}

export function getDriverStatusText(status: DriverStatus): string {
  const map: Record<DriverStatus, string> = {
    [DriverStatus.AVAILABLE]: '空闲',
    [DriverStatus.LOCKED]: '已锁定',
    [DriverStatus.IN_SERVICE]: '服务中',
    [DriverStatus.OFFLINE]: '离线'
  }
  return map[status] || status
}

export function getDriverStatusColor(status: DriverStatus): string {
  const map: Record<DriverStatus, string> = {
    [DriverStatus.AVAILABLE]: 'text-green-700 bg-green-50',
    [DriverStatus.LOCKED]: 'text-yellow-700 bg-yellow-50',
    [DriverStatus.IN_SERVICE]: 'text-blue-700 bg-blue-50',
    [DriverStatus.OFFLINE]: 'text-gray-500 bg-gray-100'
  }
  return map[status] || 'text-gray-700 bg-gray-50'
}

export function getFlightStatusText(status: FlightStatus): string {
  const map: Record<FlightStatus, string> = {
    [FlightStatus.SCHEDULED]: '计划中',
    [FlightStatus.DELAYED]: '延误',
    [FlightStatus.BOARDING]: '登机中',
    [FlightStatus.DEPARTED]: '已起飞',
    [FlightStatus.ARRIVED]: '已到达',
    [FlightStatus.CANCELLED]: '已取消'
  }
  return map[status] || status
}

export function getFlightStatusColor(status: FlightStatus): string {
  const map: Record<FlightStatus, string> = {
    [FlightStatus.SCHEDULED]: 'text-blue-700 bg-blue-50',
    [FlightStatus.DELAYED]: 'text-orange-700 bg-orange-50',
    [FlightStatus.BOARDING]: 'text-purple-700 bg-purple-50',
    [FlightStatus.DEPARTED]: 'text-indigo-700 bg-indigo-50',
    [FlightStatus.ARRIVED]: 'text-green-700 bg-green-50',
    [FlightStatus.CANCELLED]: 'text-red-700 bg-red-50'
  }
  return map[status] || 'text-gray-700 bg-gray-50'
}

export function getLockStatusText(status: LockStatus): string {
  const map: Record<LockStatus, string> = {
    [LockStatus.ACTIVE]: '已锁定',
    [LockStatus.RELEASED]: '未锁定'
  }
  return map[status] || status
}

export function getLockStatusColor(status: LockStatus): string {
  return status === LockStatus.ACTIVE ? 'text-red-700 bg-red-50' : 'text-gray-500 bg-gray-100'
}

export function getPaymentStatusText(status: string): string {
  const map: Record<string, string> = {
    'unpaid': '待支付',
    'paid': '已支付',
    'refunded': '已退款'
  }
  return map[status] || status
}

export function getPaymentStatusColor(status: string): string {
  const map: Record<string, string> = {
    'unpaid': 'text-yellow-700 bg-yellow-50',
    'paid': 'text-green-700 bg-green-50',
    'refunded': 'text-gray-500 bg-gray-100'
  }
  return map[status] || 'text-gray-700 bg-gray-50'
}
