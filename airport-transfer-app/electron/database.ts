import Database from 'better-sqlite3'
import path from 'path'
import { app } from 'electron'
import { v4 as uuidv4 } from 'uuid'
import dayjs from 'dayjs'
import {
  Order, OrderStatus, Driver, DriverStatus, Passenger, Flight, FlightStatus,
  Bill, BillingItem, BillingConfig, MatchResult, ConflictCheckResult,
  LockStatus, LockInfo
} from '../src/types'

let db: Database.Database | null = null

const BILLING_CONFIG: BillingConfig = {
  baseFare: 30,
  baseDistance: 5,
  perKmRate: 3.5,
  capFare: 200,
  capDistance: 50
}

const LOCK_DURATION_MINUTES = 30

export function initDatabase() {
  const dbPath = path.join(app.getPath('userData'), 'airport-transfer.db')
  db = new Database(dbPath)
  db.pragma('journal_mode = WAL')
  createTables()
  seedInitialData()
}

export function getDatabase() {
  if (!db) {
    throw new Error('Database not initialized')
  }
  return {
    createOrder,
    getOrders,
    getOrderById,
    updateOrderStatus,
    matchOrderWithDriver,
    releaseDriverLock,
    createDriver,
    getDrivers,
    getAvailableDrivers,
    updateDriverStatus,
    createPassenger,
    getPassengers,
    createFlight,
    getFlights,
    getFlightByNo,
    updateFlightStatus,
    calculateBilling,
    generateBill,
    getBills,
    checkMatchingConflict,
    getActiveLocks
  }
}

function createTables() {
  db!.exec(`
    CREATE TABLE IF NOT EXISTS drivers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT NOT NULL UNIQUE,
      license_plate TEXT NOT NULL UNIQUE,
      car_model TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'available',
      current_order_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS passengers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS flights (
      id TEXT PRIMARY KEY,
      flight_no TEXT NOT NULL UNIQUE,
      airline TEXT NOT NULL,
      origin TEXT NOT NULL,
      destination TEXT NOT NULL,
      scheduled_arrival_time TEXT NOT NULL,
      actual_arrival_time TEXT,
      status TEXT NOT NULL DEFAULT 'scheduled',
      terminal TEXT,
      gate TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      order_no TEXT NOT NULL UNIQUE,
      passenger_id TEXT NOT NULL,
      passenger_name TEXT NOT NULL,
      passenger_phone TEXT NOT NULL,
      driver_id TEXT,
      driver_name TEXT,
      driver_phone TEXT,
      license_plate TEXT,
      pickup_location TEXT NOT NULL,
      dropoff_location TEXT NOT NULL,
      distance REAL NOT NULL,
      flight_no TEXT,
      flight_id TEXT,
      scheduled_pickup_time TEXT NOT NULL,
      actual_pickup_time TEXT,
      actual_dropoff_time TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      lock_status TEXT NOT NULL DEFAULT 'released',
      locked_at TEXT,
      lock_expires_at TEXT,
      base_fare REAL NOT NULL DEFAULT 0,
      distance_fare REAL NOT NULL DEFAULT 0,
      total_fare REAL NOT NULL DEFAULT 0,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (passenger_id) REFERENCES passengers(id),
      FOREIGN KEY (driver_id) REFERENCES drivers(id),
      FOREIGN KEY (flight_id) REFERENCES flights(id)
    );

    CREATE TABLE IF NOT EXISTS bills (
      id TEXT PRIMARY KEY,
      bill_no TEXT NOT NULL UNIQUE,
      order_id TEXT NOT NULL UNIQUE,
      order_no TEXT NOT NULL,
      passenger_name TEXT NOT NULL,
      driver_name TEXT NOT NULL,
      pickup_location TEXT NOT NULL,
      dropoff_location TEXT NOT NULL,
      distance REAL NOT NULL,
      items TEXT NOT NULL,
      subtotal REAL NOT NULL,
      total_amount REAL NOT NULL,
      is_capped INTEGER NOT NULL DEFAULT 0,
      base_fare REAL NOT NULL,
      cap_fare REAL NOT NULL,
      payment_status TEXT NOT NULL DEFAULT 'unpaid',
      paid_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id)
    );

    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
    CREATE INDEX IF NOT EXISTS idx_orders_driver ON orders(driver_id);
    CREATE INDEX IF NOT EXISTS idx_orders_lock_status ON orders(lock_status);
    CREATE INDEX IF NOT EXISTS idx_drivers_status ON drivers(status);
    CREATE INDEX IF NOT EXISTS idx_flights_flight_no ON flights(flight_no);
  `)
}

function seedInitialData() {
  const driverCount = db!.prepare('SELECT COUNT(*) as count FROM drivers').get() as { count: number }
  if (driverCount.count === 0) {
    const drivers = [
      { name: '张师傅', phone: '13800138001', licensePlate: '京A12345', carModel: '帕萨特' },
      { name: '李师傅', phone: '13800138002', licensePlate: '京A12346', carModel: '迈腾' },
      { name: '王师傅', phone: '13800138003', licensePlate: '京A12347', carModel: '凯美瑞' },
      { name: '刘师傅', phone: '13800138004', licensePlate: '京A12348', carModel: '天籁' },
      { name: '陈师傅', phone: '13800138005', licensePlate: '京A12349', carModel: '雅阁' }
    ]

    const insertDriver = db!.prepare(`
      INSERT INTO drivers (id, name, phone, license_plate, car_model, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, 'available', ?, ?)
    `)

    const now = dayjs().toISOString()
    for (const d of drivers) {
      insertDriver.run(uuidv4(), d.name, d.phone, d.licensePlate, d.carModel, now, now)
    }

    const passengers = [
      { name: '赵明', phone: '13900139001' },
      { name: '孙丽', phone: '13900139002' },
      { name: '周杰', phone: '13900139003' }
    ]

    const insertPassenger = db!.prepare(`
      INSERT INTO passengers (id, name, phone, created_at)
      VALUES (?, ?, ?, ?)
    `)

    for (const p of passengers) {
      insertPassenger.run(uuidv4(), p.name, p.phone, now)
    }

    const flights = [
      { flightNo: 'CA1234', airline: '中国国航', origin: '上海浦东', destination: '北京首都', scheduledArrivalTime: dayjs().add(2, 'hour').toISOString(), terminal: 'T3', gate: 'A12' },
      { flightNo: 'MU5678', airline: '东方航空', origin: '广州白云', destination: '北京大兴', scheduledArrivalTime: dayjs().add(4, 'hour').toISOString(), terminal: 'T2', gate: 'B08' },
      { flightNo: 'CZ9012', airline: '南方航空', origin: '深圳宝安', destination: '北京首都', scheduledArrivalTime: dayjs().add(6, 'hour').toISOString(), terminal: 'T1', gate: 'C15' }
    ]

    const insertFlight = db!.prepare(`
      INSERT INTO flights (id, flight_no, airline, origin, destination, scheduled_arrival_time, status, terminal, gate, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 'scheduled', ?, ?, ?, ?)
    `)

    for (const f of flights) {
      insertFlight.run(uuidv4(), f.flightNo, f.airline, f.origin, f.destination, f.scheduledArrivalTime, f.terminal, f.gate, now, now)
    }
  }
}

function generateOrderNo(): string {
  const date = dayjs().format('YYYYMMDD')
  const count = db!.prepare('SELECT COUNT(*) as count FROM orders WHERE DATE(created_at) = ?').get(dayjs().format('YYYY-MM-DD')) as { count: number }
  return `ORD${date}${String(count.count + 1).padStart(4, '0')}`
}

function generateBillNo(): string {
  const date = dayjs().format('YYYYMMDD')
  const count = db!.prepare('SELECT COUNT(*) as count FROM bills WHERE DATE(created_at) = ?').get(dayjs().format('YYYY-MM-DD')) as { count: number }
  return `BILL${date}${String(count.count + 1).padStart(4, '0')}`
}

function calculateFare(distance: number): { baseFare: number; distanceFare: number; totalFare: number; isCapped: boolean } {
  let baseFare = BILLING_CONFIG.baseFare
  let distanceFare = 0
  let isCapped = false

  if (distance <= BILLING_CONFIG.baseDistance) {
    distanceFare = 0
  } else if (distance >= BILLING_CONFIG.capDistance) {
    distanceFare = (BILLING_CONFIG.capDistance - BILLING_CONFIG.baseDistance) * BILLING_CONFIG.perKmRate
    isCapped = true
  } else {
    distanceFare = (distance - BILLING_CONFIG.baseDistance) * BILLING_CONFIG.perKmRate
  }

  let totalFare = baseFare + distanceFare
  if (totalFare > BILLING_CONFIG.capFare || distance >= BILLING_CONFIG.capDistance) {
    totalFare = BILLING_CONFIG.capFare
    isCapped = true
  }

  return {
    baseFare: Math.round(baseFare * 100) / 100,
    distanceFare: Math.round(distanceFare * 100) / 100,
    totalFare: Math.round(totalFare * 100) / 100,
    isCapped
  }
}

function createOrder(data: {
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
}): Order {
  const id = uuidv4()
  const orderNo = generateOrderNo()
  const now = dayjs().toISOString()
  const fare = calculateFare(data.distance)

  const stmt = db!.prepare(`
    INSERT INTO orders (
      id, order_no, passenger_id, passenger_name, passenger_phone,
      pickup_location, dropoff_location, distance, flight_no, flight_id,
      scheduled_pickup_time, status, lock_status, base_fare, distance_fare,
      total_fare, notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)

  stmt.run(
    id, orderNo, data.passengerId, data.passengerName, data.passengerPhone,
    data.pickupLocation, data.dropoffLocation, data.distance, data.flightNo, data.flightId,
    data.scheduledPickupTime, OrderStatus.PENDING, LockStatus.RELEASED,
    fare.baseFare, fare.distanceFare, fare.totalFare, data.notes, now, now
  )

  return getOrderById(id)!
}

function getOrders(filters?: { status?: OrderStatus; passengerId?: string; driverId?: string }): Order[] {
  let sql = 'SELECT * FROM orders WHERE 1=1'
  const params: any[] = []

  if (filters?.status) {
    sql += ' AND status = ?'
    params.push(filters.status)
  }
  if (filters?.passengerId) {
    sql += ' AND passenger_id = ?'
    params.push(filters.passengerId)
  }
  if (filters?.driverId) {
    sql += ' AND driver_id = ?'
    params.push(filters.driverId)
  }

  sql += ' ORDER BY created_at DESC'

  return db!.prepare(sql).all(...params).map(rowToOrder)
}

function getOrderById(id: string): Order | null {
  const row = db!.prepare('SELECT * FROM orders WHERE id = ?').get(id)
  return row ? rowToOrder(row) : null
}

function updateOrderStatus(id: string, status: OrderStatus): boolean {
  const now = dayjs().toISOString()
  const result = db!.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?').run(status, now, id)
  return result.changes > 0
}

function matchOrderWithDriver(orderId: string, driverId: string): MatchResult {
  const transaction = db!.transaction(() => {
    const order = getOrderById(orderId)
    if (!order) {
      return { success: false, message: '订单不存在' }
    }

    if (order.status !== OrderStatus.PENDING) {
      return { success: false, message: '订单状态不正确，无法匹配', conflictType: 'order_matched' as const }
    }

    if (order.lockStatus === LockStatus.ACTIVE && order.lockExpiresAt && dayjs(order.lockExpiresAt).isAfter(dayjs())) {
      return { success: false, message: '订单已被锁定', conflictType: 'order_matched' as const }
    }

    const driverRow = db!.prepare('SELECT * FROM drivers WHERE id = ?').get(driverId)
    if (!driverRow) {
      return { success: false, message: '司机不存在' }
    }

    const driver = rowToDriver(driverRow)
    if (driver.status !== DriverStatus.AVAILABLE) {
      const activeOrder = db!.prepare(`
        SELECT * FROM orders 
        WHERE driver_id = ? AND status IN (?, ?) AND lock_status = ?
      `).get(driverId, OrderStatus.MATCHED, OrderStatus.IN_PROGRESS, LockStatus.ACTIVE)

      if (activeOrder) {
        return { 
          success: false, 
          message: '司机当前有正在进行的订单', 
          conflictType: 'driver_busy' as const,
          order: rowToOrder(activeOrder)
        }
      }
    }

    const conflictCheck = checkMatchingConflict(driverId, orderId)
    if (conflictCheck.hasConflict) {
      return { success: false, message: conflictCheck.message, conflictType: 'driver_busy' as const, order: conflictCheck.activeOrder }
    }

    const now = dayjs()
    const lockedAt = now.toISOString()
    const lockExpiresAt = now.add(LOCK_DURATION_MINUTES, 'minute').toISOString()

    db!.prepare(`
      UPDATE orders 
      SET driver_id = ?, driver_name = ?, driver_phone = ?, license_plate = ?,
          status = ?, lock_status = ?, locked_at = ?, lock_expires_at = ?, updated_at = ?
      WHERE id = ?
    `).run(
      driver.id, driver.name, driver.phone, driver.licensePlate,
      OrderStatus.MATCHED, LockStatus.ACTIVE, lockedAt, lockExpiresAt, now.toISOString(), orderId
    )

    db!.prepare(`
      UPDATE drivers 
      SET status = ?, current_order_id = ?, updated_at = ?
      WHERE id = ?
    `).run(DriverStatus.LOCKED, orderId, now.toISOString(), driverId)

    const updatedOrder = getOrderById(orderId)!
    return { success: true, message: '匹配成功', order: updatedOrder }
  })

  return transaction()
}

function releaseDriverLock(orderId: string): boolean {
  const transaction = db!.transaction(() => {
    const order = getOrderById(orderId)
    if (!order) return false

    if (order.driverId) {
      db!.prepare(`
        UPDATE drivers 
        SET status = ?, current_order_id = NULL, updated_at = ?
        WHERE id = ?
      `).run(DriverStatus.AVAILABLE, dayjs().toISOString(), order.driverId)
    }

    const result = db!.prepare(`
      UPDATE orders 
      SET driver_id = NULL, driver_name = NULL, driver_phone = NULL, license_plate = NULL,
          status = ?, lock_status = ?, locked_at = NULL, lock_expires_at = NULL, updated_at = ?
      WHERE id = ?
    `).run(OrderStatus.PENDING, LockStatus.RELEASED, dayjs().toISOString(), orderId)

    return result.changes > 0
  })

  return transaction()
}

function checkMatchingConflict(driverId: string, orderId: string): ConflictCheckResult {
  const activeOrderRow = db!.prepare(`
    SELECT * FROM orders 
    WHERE driver_id = ? 
      AND id != ?
      AND status IN (?, ?)
      AND lock_status = ?
      AND (lock_expires_at IS NULL OR lock_expires_at > ?)
  `).get(driverId, orderId, OrderStatus.MATCHED, OrderStatus.IN_PROGRESS, LockStatus.ACTIVE, dayjs().toISOString())

  if (activeOrderRow) {
    const activeOrder = rowToOrder(activeOrderRow)
    return {
      hasConflict: true,
      message: `司机已被订单 ${activeOrder.orderNo} 锁定，锁定到期时间: ${dayjs(activeOrder.lockExpiresAt).format('YYYY-MM-DD HH:mm')}`,
      activeOrder
    }
  }

  return { hasConflict: false, message: '无冲突' }
}

function getActiveLocks(): LockInfo[] {
  const rows = db!.prepare(`
    SELECT id as order_id, driver_id, locked_at, lock_expires_at
    FROM orders 
    WHERE lock_status = ? AND lock_expires_at > ?
    ORDER BY locked_at DESC
  `).all(LockStatus.ACTIVE, dayjs().toISOString())

  return rows.map((row: any) => ({
    orderId: row.order_id,
    driverId: row.driver_id,
    lockedAt: row.locked_at,
    expiresAt: row.lock_expires_at
  }))
}

function createDriver(data: { name: string; phone: string; licensePlate: string; carModel: string }): Driver {
  const id = uuidv4()
  const now = dayjs().toISOString()

  db!.prepare(`
    INSERT INTO drivers (id, name, phone, license_plate, car_model, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 'available', ?, ?)
  `).run(id, data.name, data.phone, data.licensePlate, data.carModel, now, now)

  const row = db!.prepare('SELECT * FROM drivers WHERE id = ?').get(id)
  return rowToDriver(row)
}

function getDrivers(filters?: { status?: DriverStatus }): Driver[] {
  let sql = 'SELECT * FROM drivers WHERE 1=1'
  const params: any[] = []

  if (filters?.status) {
    sql += ' AND status = ?'
    params.push(filters.status)
  }

  sql += ' ORDER BY created_at DESC'

  return db!.prepare(sql).all(...params).map(rowToDriver)
}

function getAvailableDrivers(): Driver[] {
  return db!.prepare(`
    SELECT * FROM drivers 
    WHERE status = 'available' 
    ORDER BY created_at ASC
  `).all().map(rowToDriver)
}

function updateDriverStatus(id: string, status: DriverStatus): boolean {
  const now = dayjs().toISOString()
  const result = db!.prepare('UPDATE drivers SET status = ?, updated_at = ? WHERE id = ?').run(status, now, id)
  return result.changes > 0
}

function createPassenger(data: { name: string; phone: string }): Passenger {
  const id = uuidv4()
  const now = dayjs().toISOString()

  db!.prepare(`
    INSERT INTO passengers (id, name, phone, created_at)
    VALUES (?, ?, ?, ?)
  `).run(id, data.name, data.phone, now)

  const row = db!.prepare('SELECT * FROM passengers WHERE id = ?').get(id)
  return rowToPassenger(row)
}

function getPassengers(): Passenger[] {
  return db!.prepare('SELECT * FROM passengers ORDER BY created_at DESC').all().map(rowToPassenger)
}

function createFlight(data: {
  flightNo: string
  airline: string
  origin: string
  destination: string
  scheduledArrivalTime: string
  terminal?: string
  gate?: string
}): Flight {
  const id = uuidv4()
  const now = dayjs().toISOString()

  db!.prepare(`
    INSERT INTO flights (id, flight_no, airline, origin, destination, scheduled_arrival_time, status, terminal, gate, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, 'scheduled', ?, ?, ?, ?)
  `).run(id, data.flightNo, data.airline, data.origin, data.destination, data.scheduledArrivalTime, data.terminal, data.gate, now, now)

  return getFlightByNo(data.flightNo)!
}

function getFlights(): Flight[] {
  return db!.prepare('SELECT * FROM flights ORDER BY scheduled_arrival_time DESC').all().map(rowToFlight)
}

function getFlightByNo(flightNo: string): Flight | null {
  const row = db!.prepare('SELECT * FROM flights WHERE flight_no = ?').get(flightNo)
  return row ? rowToFlight(row) : null
}

function updateFlightStatus(flightNo: string, status: FlightStatus, actualArrivalTime?: string): boolean {
  const now = dayjs().toISOString()
  let sql = 'UPDATE flights SET status = ?, updated_at = ?'
  const params: any[] = [status, now]

  if (actualArrivalTime) {
    sql += ', actual_arrival_time = ?'
    params.push(actualArrivalTime)
  }

  sql += ' WHERE flight_no = ?'
  params.push(flightNo)

  const result = db!.prepare(sql).run(...params)
  
  if (result.changes > 0 && (status === FlightStatus.DELAYED || status === FlightStatus.ARRIVED)) {
    const flight = getFlightByNo(flightNo)
    if (flight) {
      const newPickupTime = flight.actualArrivalTime || flight.scheduledArrivalTime
      db!.prepare(`
        UPDATE orders 
        SET scheduled_pickup_time = ?, updated_at = ?
        WHERE flight_no = ? AND status IN (?, ?)
      `).run(newPickupTime, now, flightNo, OrderStatus.PENDING, OrderStatus.MATCHED)
    }
  }

  return result.changes > 0
}

function calculateBilling(orderId: string): { items: BillingItem[]; total: number; isCapped: boolean } {
  const order = getOrderById(orderId)
  if (!order) {
    throw new Error('订单不存在')
  }

  const items: BillingItem[] = []
  const fare = calculateFare(order.distance)

  items.push({
    description: '起步价',
    unitPrice: BILLING_CONFIG.baseFare,
    quantity: 1,
    amount: fare.baseFare
  })

  if (fare.distanceFare > 0) {
    const chargeDistance = Math.min(order.distance, BILLING_CONFIG.capDistance) - BILLING_CONFIG.baseDistance
    items.push({
      description: `里程费 (${BILLING_CONFIG.baseDistance}km-${Math.min(order.distance, BILLING_CONFIG.capDistance).toFixed(1)}km)`,
      unitPrice: BILLING_CONFIG.perKmRate,
      quantity: Math.round(chargeDistance * 100) / 100,
      amount: fare.distanceFare
    })
  }

  if (fare.isCapped) {
    items.push({
      description: '封顶优惠',
      unitPrice: -(fare.baseFare + fare.distanceFare - BILLING_CONFIG.capFare),
      quantity: 1,
      amount: -(fare.baseFare + fare.distanceFare - BILLING_CONFIG.capFare)
    })
  }

  const total = items.reduce((sum, item) => sum + item.amount, 0)

  return {
    items,
    total: Math.round(total * 100) / 100,
    isCapped: fare.isCapped
  }
}

function generateBill(orderId: string): Bill {
  const order = getOrderById(orderId)
  if (!order) {
    throw new Error('订单不存在')
  }

  if (order.status !== OrderStatus.COMPLETED) {
    throw new Error('订单未完成，无法生成账单')
  }

  const existingBill = db!.prepare('SELECT * FROM bills WHERE order_id = ?').get(orderId)
  if (existingBill) {
    return rowToBill(existingBill)
  }

  const billing = calculateBilling(orderId)
  const id = uuidv4()
  const billNo = generateBillNo()
  const now = dayjs().toISOString()

  db!.prepare(`
    INSERT INTO bills (
      id, bill_no, order_id, order_no, passenger_name, driver_name,
      pickup_location, dropoff_location, distance, items, subtotal,
      total_amount, is_capped, base_fare, cap_fare, payment_status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'unpaid', ?)
  `).run(
    id, billNo, order.id, order.orderNo, order.passengerName, order.driverName || '',
    order.pickupLocation, order.dropoffLocation, order.distance,
    JSON.stringify(billing.items), order.baseFare + order.distanceFare,
    billing.total, billing.isCapped ? 1 : 0, BILLING_CONFIG.baseFare, BILLING_CONFIG.capFare, now
  )

  const row = db!.prepare('SELECT * FROM bills WHERE id = ?').get(id)
  return rowToBill(row)
}

function getBills(filters?: { paymentStatus?: string }): Bill[] {
  let sql = 'SELECT * FROM bills WHERE 1=1'
  const params: any[] = []

  if (filters?.paymentStatus) {
    sql += ' AND payment_status = ?'
    params.push(filters.paymentStatus)
  }

  sql += ' ORDER BY created_at DESC'

  return db!.prepare(sql).all(...params).map(rowToBill)
}

function rowToOrder(row: any): Order {
  return {
    id: row.id,
    orderNo: row.order_no,
    passengerId: row.passenger_id,
    passengerName: row.passenger_name,
    passengerPhone: row.passenger_phone,
    driverId: row.driver_id,
    driverName: row.driver_name,
    driverPhone: row.driver_phone,
    licensePlate: row.license_plate,
    pickupLocation: row.pickup_location,
    dropoffLocation: row.dropoff_location,
    distance: row.distance,
    flightNo: row.flight_no,
    flightId: row.flight_id,
    scheduledPickupTime: row.scheduled_pickup_time,
    actualPickupTime: row.actual_pickup_time,
    actualDropoffTime: row.actual_dropoff_time,
    status: row.status as OrderStatus,
    lockStatus: row.lock_status as LockStatus,
    lockedAt: row.locked_at,
    lockExpiresAt: row.lock_expires_at,
    baseFare: row.base_fare,
    distanceFare: row.distance_fare,
    totalFare: row.total_fare,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

function rowToDriver(row: any): Driver {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    licensePlate: row.license_plate,
    carModel: row.car_model,
    status: row.status as DriverStatus,
    currentOrderId: row.current_order_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

function rowToPassenger(row: any): Passenger {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    createdAt: row.created_at
  }
}

function rowToFlight(row: any): Flight {
  return {
    id: row.id,
    flightNo: row.flight_no,
    airline: row.airline,
    origin: row.origin,
    destination: row.destination,
    scheduledArrivalTime: row.scheduled_arrival_time,
    actualArrivalTime: row.actual_arrival_time,
    status: row.status as FlightStatus,
    terminal: row.terminal,
    gate: row.gate,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

function rowToBill(row: any): Bill {
  return {
    id: row.id,
    billNo: row.bill_no,
    orderId: row.order_id,
    orderNo: row.order_no,
    passengerName: row.passenger_name,
    driverName: row.driver_name,
    pickupLocation: row.pickup_location,
    dropoffLocation: row.dropoff_location,
    distance: row.distance,
    items: JSON.parse(row.items),
    subtotal: row.subtotal,
    totalAmount: row.total_amount,
    isCapped: row.is_capped === 1,
    baseFare: row.base_fare,
    capFare: row.cap_fare,
    paymentStatus: row.payment_status as 'unpaid' | 'paid' | 'refunded',
    paidAt: row.paid_at,
    createdAt: row.created_at
  }
}
