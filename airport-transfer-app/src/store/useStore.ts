import { create } from 'zustand'
import { Order, Driver, Passenger, Flight, Bill, OrderStatus, DriverStatus, FlightStatus } from '../types'

interface AppState {
  orders: Order[]
  drivers: Driver[]
  passengers: Passenger[]
  flights: Flight[]
  bills: Bill[]
  activeLocks: { orderId: string; driverId: string; lockedAt: string; expiresAt: string }[]
  loading: boolean
  error: string | null
  selectedOrder: Order | null
  selectedDriver: Driver | null

  setLoading: (loading: boolean) => void
  setError: (error: string | null) => void
  setSelectedOrder: (order: Order | null) => void
  setSelectedDriver: (driver: Driver | null) => void

  loadOrders: (filters?: { status?: OrderStatus }) => Promise<void>
  loadDrivers: (filters?: { status?: DriverStatus }) => Promise<void>
  loadPassengers: () => Promise<void>
  loadFlights: () => Promise<void>
  loadBills: () => Promise<void>
  loadActiveLocks: () => Promise<void>
  loadAllData: () => Promise<void>

  createOrder: (data: any) => Promise<Order>
  matchOrder: (orderId: string, driverId: string) => Promise<{ success: boolean; message: string }>
  releaseLock: (orderId: string) => Promise<boolean>
  updateOrderStatus: (orderId: string, status: OrderStatus) => Promise<boolean>

  createDriver: (data: any) => Promise<Driver>
  updateDriverStatus: (driverId: string, status: DriverStatus) => Promise<boolean>

  createPassenger: (data: any) => Promise<Passenger>

  createFlight: (data: any) => Promise<Flight>
  updateFlightStatus: (flightNo: string, status: FlightStatus, actualArrivalTime?: string) => Promise<void>

  generateBill: (orderId: string) => Promise<Bill>
  calculateBilling: (orderId: string) => Promise<any>

  checkConflict: (driverId: string, orderId: string) => Promise<any>
}

export const useStore = create<AppState>((set, get) => ({
  orders: [],
  drivers: [],
  passengers: [],
  flights: [],
  bills: [],
  activeLocks: [],
  loading: false,
  error: null,
  selectedOrder: null,
  selectedDriver: null,

  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),
  setSelectedOrder: (order) => set({ selectedOrder: order }),
  setSelectedDriver: (driver) => set({ selectedDriver: driver }),

  loadOrders: async (filters) => {
    set({ loading: true })
    try {
      const orders = await window.api.order.list(filters)
      set({ orders, error: null })
    } catch (error: any) {
      set({ error: error.message })
    } finally {
      set({ loading: false })
    }
  },

  loadDrivers: async (filters) => {
    set({ loading: true })
    try {
      const drivers = await window.api.driver.list(filters)
      set({ drivers, error: null })
    } catch (error: any) {
      set({ error: error.message })
    } finally {
      set({ loading: false })
    }
  },

  loadPassengers: async () => {
    set({ loading: true })
    try {
      const passengers = await window.api.passenger.list()
      set({ passengers, error: null })
    } catch (error: any) {
      set({ error: error.message })
    } finally {
      set({ loading: false })
    }
  },

  loadFlights: async () => {
    set({ loading: true })
    try {
      const flights = await window.api.flight.list()
      set({ flights, error: null })
    } catch (error: any) {
      set({ error: error.message })
    } finally {
      set({ loading: false })
    }
  },

  loadBills: async () => {
    set({ loading: true })
    try {
      const bills = await window.api.billing.list()
      set({ bills, error: null })
    } catch (error: any) {
      set({ error: error.message })
    } finally {
      set({ loading: false })
    }
  },

  loadActiveLocks: async () => {
    try {
      const locks = await window.api.matching.getActiveLocks()
      set({ activeLocks: locks })
    } catch (error: any) {
      console.error('Failed to load active locks:', error)
    }
  },

  loadAllData: async () => {
    set({ loading: true })
    try {
      const [orders, drivers, passengers, flights, bills, locks] = await Promise.all([
        window.api.order.list(),
        window.api.driver.list(),
        window.api.passenger.list(),
        window.api.flight.list(),
        window.api.billing.list(),
        window.api.matching.getActiveLocks()
      ])
      set({ orders, drivers, passengers, flights, bills, activeLocks: locks, error: null })
    } catch (error: any) {
      set({ error: error.message })
    } finally {
      set({ loading: false })
    }
  },

  createOrder: async (data) => {
    set({ loading: true })
    try {
      const order = await window.api.order.create(data)
      set((state) => ({ orders: [order, ...state.orders], error: null }))
      return order
    } catch (error: any) {
      set({ error: error.message })
      throw error
    } finally {
      set({ loading: false })
    }
  },

  matchOrder: async (orderId, driverId) => {
    set({ loading: true })
    try {
      const result = await window.api.order.match(orderId, driverId)
      if (result.success && result.order) {
        set((state) => ({
          orders: state.orders.map((o) => (o.id === orderId ? result.order! : o)),
          drivers: state.drivers.map((d) =>
            d.id === driverId ? { ...d, status: DriverStatus.LOCKED, currentOrderId: orderId } : d
          ),
          error: null
        }))
        await get().loadActiveLocks()
      }
      return { success: result.success, message: result.message }
    } catch (error: any) {
      set({ error: error.message })
      return { success: false, message: error.message }
    } finally {
      set({ loading: false })
    }
  },

  releaseLock: async (orderId) => {
    set({ loading: true })
    try {
      const success = await window.api.order.releaseLock(orderId)
      if (success) {
        const order = get().orders.find((o) => o.id === orderId)
        set((state) => ({
          orders: state.orders.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  status: OrderStatus.PENDING,
                  lockStatus: 'released' as const,
                  driverId: undefined,
                  driverName: undefined,
                  driverPhone: undefined,
                  licensePlate: undefined,
                  lockedAt: undefined,
                  lockExpiresAt: undefined
                }
              : o
          ),
          drivers: state.drivers.map((d) =>
            d.currentOrderId === orderId
              ? { ...d, status: DriverStatus.AVAILABLE, currentOrderId: undefined }
              : d
          ),
          error: null
        }))
        await get().loadActiveLocks()
      }
      return success
    } catch (error: any) {
      set({ error: error.message })
      return false
    } finally {
      set({ loading: false })
    }
  },

  updateOrderStatus: async (orderId, status) => {
    set({ loading: true })
    try {
      const success = await window.api.order.updateStatus(orderId, status)
      if (success) {
        set((state) => ({
          orders: state.orders.map((o) => (o.id === orderId ? { ...o, status } : o)),
          error: null
        }))
        if (status === OrderStatus.IN_PROGRESS) {
          const order = get().orders.find((o) => o.id === orderId)
          if (order?.driverId) {
            set((state) => ({
              drivers: state.drivers.map((d) =>
                d.id === order.driverId ? { ...d, status: DriverStatus.IN_SERVICE } : d
              )
            }))
          }
        }
        if (status === OrderStatus.COMPLETED || status === OrderStatus.CANCELLED) {
          const order = get().orders.find((o) => o.id === orderId)
          if (order?.driverId) {
            set((state) => ({
              drivers: state.drivers.map((d) =>
                d.id === order.driverId ? { ...d, status: DriverStatus.AVAILABLE, currentOrderId: undefined } : d
              )
            }))
          }
          await get().releaseLock(orderId)
        }
      }
      return success
    } catch (error: any) {
      set({ error: error.message })
      return false
    } finally {
      set({ loading: false })
    }
  },

  createDriver: async (data) => {
    set({ loading: true })
    try {
      const driver = await window.api.driver.create(data)
      set((state) => ({ drivers: [driver, ...state.drivers], error: null }))
      return driver
    } catch (error: any) {
      set({ error: error.message })
      throw error
    } finally {
      set({ loading: false })
    }
  },

  updateDriverStatus: async (driverId, status) => {
    set({ loading: true })
    try {
      const success = await window.api.driver.updateStatus(driverId, status)
      if (success) {
        set((state) => ({
          drivers: state.drivers.map((d) => (d.id === driverId ? { ...d, status } : d)),
          error: null
        }))
      }
      return success
    } catch (error: any) {
      set({ error: error.message })
      return false
    } finally {
      set({ loading: false })
    }
  },

  createPassenger: async (data) => {
    set({ loading: true })
    try {
      const passenger = await window.api.passenger.create(data)
      set((state) => ({ passengers: [passenger, ...state.passengers], error: null }))
      return passenger
    } catch (error: any) {
      set({ error: error.message })
      throw error
    } finally {
      set({ loading: false })
    }
  },

  createFlight: async (data) => {
    set({ loading: true })
    try {
      const flight = await window.api.flight.create(data)
      set((state) => ({ flights: [flight, ...state.flights], error: null }))
      return flight
    } catch (error: any) {
      set({ error: error.message })
      throw error
    } finally {
      set({ loading: false })
    }
  },

  updateFlightStatus: async (flightNo, status, actualArrivalTime) => {
    set({ loading: true })
    try {
      await window.api.flight.updateStatus(flightNo, status, actualArrivalTime)
      await Promise.all([get().loadFlights(), get().loadOrders()])
      set({ error: null })
    } catch (error: any) {
      set({ error: error.message })
    } finally {
      set({ loading: false })
    }
  },

  generateBill: async (orderId) => {
    set({ loading: true })
    try {
      const bill = await window.api.billing.generate(orderId)
      set((state) => ({ bills: [bill, ...state.bills], error: null }))
      return bill
    } catch (error: any) {
      set({ error: error.message })
      throw error
    } finally {
      set({ loading: false })
    }
  },

  calculateBilling: async (orderId) => {
    try {
      return await window.api.billing.calculate(orderId)
    } catch (error: any) {
      set({ error: error.message })
      throw error
    }
  },

  checkConflict: async (driverId, orderId) => {
    try {
      return await window.api.matching.checkConflict(driverId, orderId)
    } catch (error: any) {
      set({ error: error.message })
      throw error
    }
  }
}))
