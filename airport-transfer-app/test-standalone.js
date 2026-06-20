const BILLING_CONFIG = {
  baseFare: 30,
  baseDistance: 5,
  perKmRate: 3.5,
  capFare: 200,
  capDistance: 50
}

const LOCK_DURATION_MINUTES = 30

function round(value) {
  return Math.round(value * 100) / 100
}

function formatDate(isoString) {
  const d = new Date(isoString)
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function addMinutes(isoString, minutes) {
  const d = new Date(isoString)
  d.setMinutes(d.getMinutes() + minutes)
  return d.toISOString()
}

function isBefore(isoString1, isoString2) {
  return new Date(isoString1) < new Date(isoString2)
}

function isAfter(isoString1, isoString2) {
  return new Date(isoString1) > new Date(isoString2)
}

function nowISO() {
  return new Date().toISOString()
}

function calculateFare(distance, config = BILLING_CONFIG) {
  const baseFare = config.baseFare
  let distanceFare = 0
  let isCapped = false
  let capApplied = false

  if (distance <= config.baseDistance) {
    distanceFare = 0
  } else if (distance >= config.capDistance) {
    distanceFare = (config.capDistance - config.baseDistance) * config.perKmRate
    isCapped = true
    capApplied = true
  } else {
    distanceFare = (distance - config.baseDistance) * config.perKmRate
  }

  let totalFare = baseFare + distanceFare
  if (totalFare > config.capFare || distance >= config.capDistance) {
    totalFare = config.capFare
    isCapped = true
    capApplied = true
  }

  return {
    baseFare: round(baseFare),
    distanceFare: round(distanceFare),
    totalFare: round(totalFare),
    isCapped,
    capApplied
  }
}

function generateBillingItems(distance, config = BILLING_CONFIG) {
  const items = []
  const fare = calculateFare(distance, config)

  items.push({
    description: '起步价',
    unitPrice: config.baseFare,
    quantity: 1,
    amount: fare.baseFare
  })

  if (fare.distanceFare > 0) {
    const chargeDistance = Math.min(distance, config.capDistance) - config.baseDistance
    items.push({
      description: `里程费 (${config.baseDistance}km-${Math.min(distance, config.capDistance).toFixed(1)}km)`,
      unitPrice: config.perKmRate,
      quantity: round(chargeDistance),
      amount: fare.distanceFare
    })
  }

  if (fare.isCapped) {
    const originalTotal = fare.baseFare + fare.distanceFare
    const discount = originalTotal - config.capFare
    items.push({
      description: '封顶优惠',
      unitPrice: -discount,
      quantity: 1,
      amount: -discount
    })
  }

  return items
}

function simulateMatch(order, driver, activeOrders = []) {
  const result = {
    success: false,
    message: '',
    conflictType: null
  }

  if (order.status !== 'pending') {
    result.message = '订单状态不正确，无法匹配'
    result.conflictType = 'order_matched'
    return result
  }

  if (order.lockStatus === 'active' && order.lockExpiresAt && isAfter(order.lockExpiresAt, nowISO())) {
    result.message = '订单已被锁定'
    result.conflictType = 'order_matched'
    return result
  }

  if (driver.status !== 'available') {
    const activeOrder = activeOrders.find(o => 
      o.driverId === driver.id && 
      ['matched', 'in_progress'].includes(o.status) && 
      o.lockStatus === 'active'
    )
    if (activeOrder) {
      result.message = `司机当前有正在进行的订单: ${activeOrder.orderNo}`
      result.conflictType = 'driver_busy'
      return result
    }
  }

  const conflictOrder = activeOrders.find(o =>
    o.driverId === driver.id &&
    o.id !== order.id &&
    ['matched', 'in_progress'].includes(o.status) &&
    o.lockStatus === 'active' &&
    (!o.lockExpiresAt || isAfter(o.lockExpiresAt, nowISO()))
  )

  if (conflictOrder) {
    result.message = `司机已被订单 ${conflictOrder.orderNo} 锁定`
    result.conflictType = 'driver_busy'
    return result
  }

  const now = nowISO()
  order.driverId = driver.id
  order.driverName = driver.name
  order.status = 'matched'
  order.lockStatus = 'active'
  order.lockedAt = now
  order.lockExpiresAt = addMinutes(now, LOCK_DURATION_MINUTES)
  driver.status = 'locked'
  driver.currentOrderId = order.id

  result.success = true
  result.message = '匹配成功'
  return result
}

function releaseLock(order, driver) {
  if (driver) {
    driver.status = 'available'
    driver.currentOrderId = null
  }
  order.driverId = null
  order.driverName = null
  order.status = 'pending'
  order.lockStatus = 'released'
  order.lockedAt = null
  order.lockExpiresAt = null
  return true
}

function runTests() {
  console.log('='.repeat(60))
  console.log('  机场接送派单系统 - 核心算法测试')
  console.log('='.repeat(60))
  console.log()

  console.log('【计费规则测试】')
  console.log('规则说明:')
  console.log(`  起步价: ¥${BILLING_CONFIG.baseFare} (${BILLING_CONFIG.baseDistance}km以内)`)
  console.log(`  里程费: ¥${BILLING_CONFIG.perKmRate}/km (超出${BILLING_CONFIG.baseDistance}km)`)
  console.log(`  封顶价: ¥${BILLING_CONFIG.capFare} (${BILLING_CONFIG.capDistance}km以上)`)
  console.log()

  const testCases = [
    { distance: 0, desc: '0km (起点即终点)' },
    { distance: 3, desc: '3km (短程)' },
    { distance: 5, desc: '5km (刚好起步里程)' },
    { distance: 10, desc: '10km (常规里程)' },
    { distance: 25, desc: '25km (常规里程)' },
    { distance: 50, desc: '50km (刚好封顶里程)' },
    { distance: 55, desc: '55km (超封顶里程)' },
    { distance: 100, desc: '100km (远程)' }
  ]

  let allPassed = true

  for (const tc of testCases) {
    const fare = calculateFare(tc.distance)
    const items = generateBillingItems(tc.distance)
    const itemTotal = items.reduce((sum, item) => sum + item.amount, 0)
    
    let expectedTotal
    if (tc.distance <= 5) {
      expectedTotal = 30
    } else if (tc.distance >= 50) {
      expectedTotal = 200
    } else {
      expectedTotal = 30 + (tc.distance - 5) * 3.5
      if (expectedTotal > 200) expectedTotal = 200
    }
    expectedTotal = round(expectedTotal)

    const passed = fare.totalFare === expectedTotal && round(itemTotal) === expectedTotal
    if (!passed) allPassed = false

    console.log(`  ${tc.desc.padEnd(25)} => 总价: ¥${fare.totalFare.toString().padEnd(6)} ${fare.isCapped ? '(已封顶)' : ''} ${passed ? '✓' : '✗ FAIL'}`)
    
    if (!passed) {
      console.log(`    期望: ¥${expectedTotal}, 实际: ¥${fare.totalFare}, 明细合计: ¥${round(itemTotal)}`)
    }
  }

  console.log()
  console.log('  计费明细示例 (25km):')
  const items25 = generateBillingItems(25)
  for (const item of items25) {
    console.log(`    ${item.description.padEnd(30)} ¥${item.amount.toFixed(2)}`)
  }
  console.log(`    ${'合计'.padEnd(30)} ¥${round(items25.reduce((s, i) => s + i.amount, 0)).toFixed(2)}`)

  console.log()
  console.log('  计费明细示例 (60km - 已封顶):')
  const items60 = generateBillingItems(60)
  for (const item of items60) {
    console.log(`    ${item.description.padEnd(30)} ¥${item.amount.toFixed(2)}`)
  }
  console.log(`    ${'合计'.padEnd(30)} ¥${round(items60.reduce((s, i) => s + i.amount, 0)).toFixed(2)}`)

  console.log()
  console.log('【撮合锁定测试】')
  console.log()

  const driver1 = { id: 'd1', name: '张师傅', status: 'available', currentOrderId: null }
  const driver2 = { id: 'd2', name: '李师傅', status: 'available', currentOrderId: null }
  const order1 = { id: 'o1', orderNo: 'ORD001', status: 'pending', lockStatus: 'released' }
  const order2 = { id: 'o2', orderNo: 'ORD002', status: 'pending', lockStatus: 'released' }
  const activeOrders = []

  console.log('  测试1: 正常匹配订单1给司机1')
  const r1 = simulateMatch(order1, driver1, activeOrders)
  console.log(`    结果: ${r1.success ? '成功' : '失败'} - ${r1.message}`)
  console.log(`    订单1状态: ${order1.status}, 锁定: ${order1.lockStatus}`)
  console.log(`    司机1状态: ${driver1.status}`)
  if (r1.success) activeOrders.push(order1)
  allPassed = allPassed && r1.success

  console.log()
  console.log('  测试2: 重复拦截 - 尝试将订单2也匹配给司机1')
  const r2 = simulateMatch(order2, driver1, activeOrders)
  console.log(`    结果: ${r2.success ? '成功 (错误!)' : '失败 (正确拦截)'} - ${r2.message}`)
  console.log(`    冲突类型: ${r2.conflictType}`)
  allPassed = allPassed && !r2.success

  console.log()
  console.log('  测试3: 正常匹配订单2给司机2')
  const r3 = simulateMatch(order2, driver2, activeOrders)
  console.log(`    结果: ${r3.success ? '成功' : '失败'} - ${r3.message}`)
  console.log(`    订单2状态: ${order2.status}, 锁定: ${order2.lockStatus}`)
  console.log(`    司机2状态: ${driver2.status}`)
  if (r3.success) activeOrders.push(order2)
  allPassed = allPassed && r3.success

  console.log()
  console.log('  测试4: 锁定释放 - 释放订单1的锁定')
  const released = releaseLock(order1, driver1)
  console.log(`    释放结果: ${released ? '成功' : '失败'}`)
  console.log(`    订单1状态: ${order1.status}, 锁定: ${order1.lockStatus}`)
  console.log(`    司机1状态: ${driver1.status}`)
  allPassed = allPassed && released

  console.log()
  console.log('  测试5: 重新匹配 - 订单1释放后可以重新匹配给司机1')
  const idx = activeOrders.findIndex(o => o.id === order1.id)
  if (idx > -1) activeOrders.splice(idx, 1)
  const r5 = simulateMatch(order1, driver1, activeOrders)
  console.log(`    结果: ${r5.success ? '成功' : '失败'} - ${r5.message}`)
  allPassed = allPassed && r5.success

  console.log()
  console.log('  测试6: 已匹配订单不能重复匹配')
  const r6 = simulateMatch(order1, driver2, activeOrders)
  console.log(`    结果: ${r6.success ? '成功 (错误!)' : '失败 (正确拦截)'} - ${r6.message}`)
  console.log(`    冲突类型: ${r6.conflictType}`)
  allPassed = allPassed && !r6.success

  console.log()
  console.log('  测试7: 锁定过期检查')
  order1.lockExpiresAt = addMinutes(nowISO(), -60)
  console.log(`    订单1锁定到期时间: ${formatDate(order1.lockExpiresAt)}`)
  console.log(`    是否已过期: ${isBefore(order1.lockExpiresAt, nowISO()) ? '是' : '否'}`)

  console.log()
  console.log('【航班联动测试】')
  console.log()
  const flight = { 
    flightNo: 'CA1234', 
    status: 'scheduled',
    scheduledArrivalTime: addMinutes(nowISO(), 120)
  }
  const order3 = { 
    id: 'o3', 
    orderNo: 'ORD003', 
    status: 'pending', 
    flightNo: 'CA1234',
    scheduledPickupTime: flight.scheduledArrivalTime
  }

  console.log(`  航班CA1234原计划到达: ${formatDate(flight.scheduledArrivalTime)}`)
  console.log(`  订单3接机时间: ${formatDate(order3.scheduledPickupTime)}`)
  console.log()
  console.log('  航班延误30分钟...')
  flight.status = 'delayed'
  flight.actualArrivalTime = addMinutes(flight.scheduledArrivalTime, 30)
  if (['delayed', 'arrived'].includes(flight.status) && order3.flightNo === flight.flightNo) {
    order3.scheduledPickupTime = flight.actualArrivalTime
  }
  console.log(`  航班实际到达: ${formatDate(flight.actualArrivalTime)}`)
  console.log(`  订单3接机时间自动更新: ${formatDate(order3.scheduledPickupTime)}`)

  console.log()
  console.log('='.repeat(60))
  console.log(`  测试结果: ${allPassed ? '全部通过 ✓' : '存在失败 ✗'}`)
  console.log('='.repeat(60))

  return allPassed
}

try {
  const success = runTests()
  process.exit(success ? 0 : 1)
} catch (e) {
  console.error('测试运行出错:', e)
  process.exit(1)
}
