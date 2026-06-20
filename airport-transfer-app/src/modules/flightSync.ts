import dayjs from 'dayjs'
import { Flight, FlightStatus, Order, OrderStatus } from '../types'

export interface FlightSyncService {
  createFlight(data: {
    flightNo: string
    airline: string
    origin: string
    destination: string
    scheduledArrivalTime: string
    terminal?: string
    gate?: string
  }): Promise<Flight>

  getFlights(): Promise<Flight[]>

  getFlightByNo(flightNo: string): Promise<Flight | null>

  updateFlightStatus(
    flightNo: string,
    status: FlightStatus,
    actualArrivalTime?: string
  ): Promise<{
    success: boolean
    message: string
    affectedOrders: Order[]
  }>

  syncFlightWithOrders(flightNo: string): Promise<{
    flight: Flight
    affectedOrders: Order[]
  }>

  getFlightOrders(flightNo: string): Promise<Order[]>

  getFlightStatusText(status: FlightStatus): string

  getFlightStatusColor(status: FlightStatus): string
}

export class FlightSyncServiceImpl implements FlightSyncService {
  async createFlight(data: any): Promise<Flight> {
    return window.api.flight.create(data)
  }

  async getFlights(): Promise<Flight[]> {
    return window.api.flight.list()
  }

  async getFlightByNo(flightNo: string): Promise<Flight | null> {
    return window.api.flight.get(flightNo)
  }

  async updateFlightStatus(
    flightNo: string,
    status: FlightStatus,
    actualArrivalTime?: string
  ): Promise<{
    success: boolean
    message: string
    affectedOrders: Order[]
  }> {
    const flight = await this.getFlightByNo(flightNo)
    if (!flight) {
      return { success: false, message: '航班不存在', affectedOrders: [] }
    }

    const success = await window.api.flight.updateStatus(flightNo, status, actualArrivalTime)
    if (!success) {
      return { success: false, message: '更新航班状态失败', affectedOrders: [] }
    }

    const affectedOrders = await this.getFlightOrders(flightNo)
    const updatedFlight = await this.getFlightByNo(flightNo)

    let message = `航班 ${flightNo} 状态已更新为 ${this.getFlightStatusText(status)}`
    if (status === FlightStatus.DELAYED && updatedFlight) {
      const delayMinutes = dayjs(updatedFlight.actualArrivalTime || updatedFlight.scheduledArrivalTime)
        .diff(dayjs(flight.scheduledArrivalTime), 'minute')
      message += `，预计延误 ${delayMinutes} 分钟`
    }

    if (affectedOrders.length > 0) {
      message += `，已联动更新 ${affectedOrders.length} 个关联订单的接机时间`
    }

    return { success: true, message, affectedOrders }
  }

  async syncFlightWithOrders(flightNo: string): Promise<{
    flight: Flight
    affectedOrders: Order[]
  }> {
    const flight = await this.getFlightByNo(flightNo)
    if (!flight) {
      throw new Error('航班不存在')
    }

    const orders = await this.getFlightOrders(flightNo)
    const affectedOrders: Order[] = []

    for (const order of orders) {
      if (order.status === OrderStatus.PENDING || order.status === OrderStatus.MATCHED) {
        const newPickupTime = flight.actualArrivalTime || flight.scheduledArrivalTime
        if (order.scheduledPickupTime !== newPickupTime) {
          await window.api.order.updateStatus(order.id, order.status)
          affectedOrders.push(order)
        }
      }
    }

    return { flight, affectedOrders }
  }

  async getFlightOrders(flightNo: string): Promise<Order[]> {
    const orders = await window.api.order.list()
    return orders.filter(o => o.flightNo === flightNo)
  }

  getFlightStatusText(status: FlightStatus): string {
    const statusMap: Record<FlightStatus, string> = {
      [FlightStatus.SCHEDULED]: '计划中',
      [FlightStatus.DELAYED]: '延误',
      [FlightStatus.BOARDING]: '登机中',
      [FlightStatus.DEPARTED]: '已起飞',
      [FlightStatus.ARRIVED]: '已到达',
      [FlightStatus.CANCELLED]: '已取消'
    }
    return statusMap[status] || status
  }

  getFlightStatusColor(status: FlightStatus): string {
    const colorMap: Record<FlightStatus, string> = {
      [FlightStatus.SCHEDULED]: 'text-blue-600 bg-blue-50',
      [FlightStatus.DELAYED]: 'text-orange-600 bg-orange-50',
      [FlightStatus.BOARDING]: 'text-purple-600 bg-purple-50',
      [FlightStatus.DEPARTED]: 'text-indigo-600 bg-indigo-50',
      [FlightStatus.ARRIVED]: 'text-green-600 bg-green-50',
      [FlightStatus.CANCELLED]: 'text-red-600 bg-red-50'
    }
    return colorMap[status] || 'text-gray-600 bg-gray-50'
  }

  formatArrivalTime(flight: Flight): string {
    const time = flight.actualArrivalTime || flight.scheduledArrivalTime
    return dayjs(time).format('YYYY-MM-DD HH:mm')
  }

  getArrivalStatus(flight: Flight): {
    label: string
    time: string
    isDelayed: boolean
    delayMinutes?: number
  } {
    const scheduledTime = dayjs(flight.scheduledArrivalTime)
    const actualTime = flight.actualArrivalTime ? dayjs(flight.actualArrivalTime) : scheduledTime
    const isDelayed = flight.status === FlightStatus.DELAYED && actualTime.isAfter(scheduledTime)
    const delayMinutes = isDelayed ? actualTime.diff(scheduledTime, 'minute') : undefined

    return {
      label: this.getFlightStatusText(flight.status),
      time: this.formatArrivalTime(flight),
      isDelayed,
      delayMinutes
    }
  }

  async simulateFlightUpdate(flightNo: string): Promise<Flight | null> {
    const flight = await this.getFlightByNo(flightNo)
    if (!flight) return null

    const statusFlow: FlightStatus[] = [
      FlightStatus.SCHEDULED,
      FlightStatus.BOARDING,
      FlightStatus.DEPARTED,
      FlightStatus.ARRIVED
    ]

    const currentIndex = statusFlow.indexOf(flight.status)
    if (currentIndex < statusFlow.length - 1) {
      const nextStatus = statusFlow[currentIndex + 1]
      let actualArrivalTime: string | undefined

      if (Math.random() > 0.7 && nextStatus === FlightStatus.DEPARTED) {
        actualArrivalTime = dayjs(flight.scheduledArrivalTime).add(30 + Math.floor(Math.random() * 60), 'minute').toISOString()
        await this.updateFlightStatus(flightNo, FlightStatus.DELAYED, actualArrivalTime)
      } else {
        if (nextStatus === FlightStatus.ARRIVED) {
          actualArrivalTime = dayjs().toISOString()
        }
        await this.updateFlightStatus(flightNo, nextStatus, actualArrivalTime)
      }
    }

    return this.getFlightByNo(flightNo)
  }

  getPickupTimeSuggestion(flight: Flight): string {
    const arrivalTime = flight.actualArrivalTime || flight.scheduledArrivalTime
    return dayjs(arrivalTime).add(30, 'minute').toISOString()
  }

  validateFlightData(data: { flightNo: string; scheduledArrivalTime: string }): {
    valid: boolean
    message?: string
  } {
    if (!data.flightNo || data.flightNo.trim().length < 3) {
      return { valid: false, message: '航班号格式不正确' }
    }

    try {
      const time = dayjs(data.scheduledArrivalTime)
      if (!time.isValid()) {
        return { valid: false, message: '预计到达时间格式不正确' }
      }
    } catch {
      return { valid: false, message: '预计到达时间格式不正确' }
    }

    return { valid: true }
  }
}

export const flightSyncService = new FlightSyncServiceImpl()
