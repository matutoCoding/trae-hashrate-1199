import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useStore } from '../store/useStore'
import { OrderStatus, DriverStatus, LockStatus } from '../types'
import { formatCurrency, formatDateTime, formatDistance, getOrderStatusText, getOrderStatusColor, getDriverStatusText, getDriverStatusColor } from '../utils/format'
import { matchingLockService } from '../modules/matchingLock'
import { duplicateInterceptorService } from '../modules/duplicateInterceptor'
import { billGeneratorService } from '../modules/billGenerator'
import { billingRulesService } from '../modules/billingRules'

export default function OrderDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const orders = useStore((state) => state.orders)
  const drivers = useStore((state) => state.drivers)
  const flights = useStore((state) => state.flights)
  const bills = useStore((state) => state.bills)
  const matchOrder = useStore((state) => state.matchOrder)
  const releaseLock = useStore((state) => state.releaseLock)
  const updateOrderStatus = useStore((state) => state.updateOrderStatus)
  const generateBill = useStore((state) => state.generateBill)
  const loading = useStore((state) => state.loading)
  const setError = useStore((state) => state.setError)

  const order = orders.find((o) => o.id === id)
  const [selectedDriver, setSelectedDriver] = useState('')
  const [conflictCheck, setConflictCheck] = useState<any>(null)
  const [showMatchModal, setShowMatchModal] = useState(false)
  const [farePreview, setFarePreview] = useState<any>(null)
  const [generatedBill, setGeneratedBill] = useState<any>(null)

  const driver = order?.driverId ? drivers.find((d) => d.id === order.driverId) : null
  const flight = order?.flightNo ? flights.find((f) => f.flightNo === order.flightNo) : null
  const bill = order ? bills.find((b) => b.orderId === order.id) : null

  useEffect(() => {
    if (order) {
      const preview = billingRulesService.getFareBreakdown(order.distance)
      setFarePreview(preview)
    }
  }, [order])

  useEffect(() => {
    if (selectedDriver && order) {
      checkConflict(selectedDriver, order.id)
    } else {
      setConflictCheck(null)
    }
  }, [selectedDriver, order])

  const checkConflict = async (driverId: string, orderId: string) => {
    try {
      const result = await duplicateInterceptorService.checkMatchingConflict(driverId, orderId)
      setConflictCheck(result)
    } catch (error: any) {
      setError(error.message)
    }
  }

  const handleMatch = async () => {
    if (!selectedDriver || !order) return

    try {
      if (conflictCheck?.hasConflict) {
        throw new Error(conflictCheck.message)
      }

      const result = await matchOrder(order.id, selectedDriver)
      if (result.success) {
        setShowMatchModal(false)
        setSelectedDriver('')
      } else {
        throw new Error(result.message)
      }
    } catch (error: any) {
      setError(error.message)
    }
  }

  const handleReleaseLock = async () => {
    if (!order) return
    if (confirm('确定要释放锁定吗？释放后司机可接其他订单。')) {
      await releaseLock(order.id)
    }
  }

  const handleStatusChange = async (status: OrderStatus) => {
    if (!order) return
    const action = status === OrderStatus.IN_PROGRESS ? '开始服务' : 
                   status === OrderStatus.COMPLETED ? '完成订单' : 
                   status === OrderStatus.CANCELLED ? '取消订单' : '更新状态'
    if (confirm(`确定要${action}吗？`)) {
      await updateOrderStatus(order.id, status)
    }
  }

  const handleGenerateBill = async () => {
    if (!order) return
    try {
      const validation = billGeneratorService.validateBillGeneration(order)
      if (!validation.canGenerate) {
        throw new Error(validation.reason)
      }
      const newBill = await generateBill(order.id)
      setGeneratedBill(newBill)
    } catch (error: any) {
      setError(error.message)
    }
  }

  if (!order) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500 mb-4">订单不存在</p>
        <Link to="/orders" className="btn-primary">返回订单列表</Link>
      </div>
    )
  }

  const availableDrivers = drivers.filter((d) => d.status === DriverStatus.AVAILABLE)
  const remainingLockTime = matchingLockService.getRemainingLockTime(order)

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <div className="flex items-center gap-3">
            <Link to="/orders" className="text-gray-500 hover:text-gray-700">← 返回</Link>
            <h1 className="text-2xl font-bold">{order.orderNo}</h1>
            <span className={`badge ${getOrderStatusColor(order.status)}`}>
              {getOrderStatusText(order.status)}
            </span>
            {order.lockStatus === LockStatus.ACTIVE && (
              <span className={`badge ${remainingLockTime < 5 ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'}`}>
                🔒 锁定中（剩余{remainingLockTime}分钟）
              </span>
            )}
          </div>
          <p className="text-gray-500 mt-1">创建时间：{formatDateTime(order.createdAt)}</p>
        </div>
        <div className="flex gap-3">
          {order.status === OrderStatus.PENDING && (
            <button onClick={() => setShowMatchModal(true)} className="btn-primary">
              🔗 匹配司机
            </button>
          )}
          {order.lockStatus === LockStatus.ACTIVE && (
            <button onClick={handleReleaseLock} className="btn-warning">
              🔓 释放锁定
            </button>
          )}
          {order.status === OrderStatus.MATCHED && (
            <button onClick={() => handleStatusChange(OrderStatus.IN_PROGRESS)} className="btn-success">
              🚗 开始服务
            </button>
          )}
          {order.status === OrderStatus.IN_PROGRESS && (
            <button onClick={() => handleStatusChange(OrderStatus.COMPLETED)} className="btn-success">
              ✅ 完成订单
            </button>
          )}
          {order.status === OrderStatus.PENDING && (
            <button onClick={() => handleStatusChange(OrderStatus.CANCELLED)} className="btn-danger">
              ❌ 取消订单
            </button>
          )}
          {order.status === OrderStatus.COMPLETED && !bill && (
            <button onClick={handleGenerateBill} className="btn-primary">
              📄 生成账单
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-6">
        <div className="card p-6">
          <h3 className="text-lg font-semibold mb-4">乘客信息</h3>
          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-gray-500">姓名</span>
              <span className="font-medium">{order.passengerName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">电话</span>
              <span className="font-medium">{order.passengerPhone}</span>
            </div>
          </div>
        </div>

        <div className="card p-6">
          <h3 className="text-lg font-semibold mb-4">司机信息</h3>
          {driver ? (
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-gray-500">姓名</span>
                <span className="font-medium">{driver.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">电话</span>
                <span className="font-medium">{driver.phone}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">车牌号</span>
                <span className="font-medium">{driver.licensePlate}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">车型</span>
                <span className="font-medium">{driver.carModel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">状态</span>
                <span className={`badge ${getDriverStatusColor(driver.status)}`}>
                  {getDriverStatusText(driver.status)}
                </span>
              </div>
            </div>
          ) : (
            <p className="text-gray-400">暂未分配司机</p>
          )}
        </div>

        <div className="card p-6">
          <h3 className="text-lg font-semibold mb-4">费用信息</h3>
          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-gray-500">行驶里程</span>
              <span className="font-medium">{formatDistance(order.distance)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">起步价</span>
              <span className="font-medium">{formatCurrency(order.baseFare)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">里程费</span>
              <span className="font-medium">{formatCurrency(order.distanceFare)}</span>
            </div>
            {farePreview?.isCapped && (
              <div className="flex justify-between text-green-600">
                <span>封顶优惠</span>
                <span className="font-medium">-{formatCurrency(farePreview.savings)}</span>
              </div>
            )}
            <div className="border-t border-gray-200 pt-3 flex justify-between">
              <span className="font-semibold">总计</span>
              <span className={`font-bold text-lg ${farePreview?.isCapped ? 'text-blue-600' : 'text-primary-600'}`}>
                {formatCurrency(order.totalFare)}
                {farePreview?.isCapped && <span className="text-xs ml-1">（已封顶）</span>}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="card p-6">
        <h3 className="text-lg font-semibold mb-4">行程详情</h3>
        <div className="grid grid-cols-2 gap-6">
          <div>
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-green-500 text-white flex items-center justify-center text-sm flex-shrink-0">
                起
              </div>
              <div>
                <p className="font-medium">{order.pickupLocation}</p>
                <p className="text-sm text-gray-500 mt-1">
                  预约时间：{formatDateTime(order.scheduledPickupTime)}
                </p>
              </div>
            </div>
            <div className="ml-4 my-2 w-0.5 h-8 bg-gray-200"></div>
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-red-500 text-white flex items-center justify-center text-sm flex-shrink-0">
                终
              </div>
              <div>
                <p className="font-medium">{order.dropoffLocation}</p>
              </div>
            </div>
          </div>
          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-gray-500">预估里程</span>
              <span className="font-medium">{formatDistance(order.distance)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">计费类型</span>
              <span className="font-medium">
                {billingRulesService.getDistanceRangeDescription(order.distance)}
              </span>
            </div>
            {order.notes && (
              <div>
                <span className="text-gray-500">备注</span>
                <p className="mt-1 p-3 bg-gray-50 rounded-lg text-sm">{order.notes}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {flight && (
        <div className="card p-6 bg-blue-50 border-blue-200">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <span>✈️</span> 关联航班信息
          </h3>
          <div className="grid grid-cols-4 gap-6">
            <div>
              <p className="text-sm text-gray-500">航班号</p>
              <p className="font-semibold text-lg">{flight.flightNo}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">航空公司</p>
              <p className="font-medium">{flight.airline}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">航线</p>
              <p className="font-medium">{flight.origin} → {flight.destination}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">预计到达</p>
              <p className="font-medium">{formatDateTime(flight.scheduledArrivalTime)}</p>
            </div>
            {flight.terminal && (
              <div>
                <p className="text-sm text-gray-500">航站楼</p>
                <p className="font-medium">{flight.terminal}</p>
              </div>
            )}
            {flight.gate && (
              <div>
                <p className="text-sm text-gray-500">登机口</p>
                <p className="font-medium">{flight.gate}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {bill && (
        <div className="card p-6">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <span>📄</span> 账单信息
          </h3>
          <div className="bg-gray-50 rounded-lg p-6">
            <div className="flex justify-between items-start mb-6">
              <div>
                <p className="text-sm text-gray-500">账单编号</p>
                <p className="font-semibold">{bill.billNo}</p>
              </div>
              <div className="text-right">
                <p className="text-3xl font-bold text-primary-600">{formatCurrency(bill.totalAmount)}</p>
                {bill.isCapped && (
                  <p className="text-sm text-green-600 mt-1">已享受封顶优惠</p>
                )}
              </div>
            </div>
            <div className="border-t border-gray-200 pt-4">
              <table className="w-full">
                <thead>
                  <tr className="text-sm text-gray-500">
                    <th className="text-left pb-2">项目</th>
                    <th className="text-right pb-2">单价</th>
                    <th className="text-right pb-2">数量</th>
                    <th className="text-right pb-2">金额</th>
                  </tr>
                </thead>
                <tbody>
                  {bill.items.map((item: any, index: number) => (
                    <tr key={index} className="border-t border-gray-100">
                      <td className="py-3">{item.description}</td>
                      <td className="py-3 text-right">{formatCurrency(Math.abs(item.unitPrice))}</td>
                      <td className="py-3 text-right">{item.quantity}</td>
                      <td className={`py-3 text-right font-medium ${item.amount < 0 ? 'text-green-600' : ''}`}>
                        {formatCurrency(item.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {showMatchModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-lg mx-4">
            <h3 className="text-lg font-semibold mb-4">匹配司机</h3>
            <div className="space-y-4">
              <div>
                <label className="label">选择司机</label>
                <select
                  value={selectedDriver}
                  onChange={(e) => setSelectedDriver(e.target.value)}
                  className="input"
                >
                  <option value="">请选择司机</option>
                  {availableDrivers.length === 0 ? (
                    <option value="" disabled>暂无空闲司机</option>
                  ) : (
                    availableDrivers.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} - {d.carModel} ({d.licensePlate})
                      </option>
                    ))
                  )}
                </select>
              </div>

              {conflictCheck && (
                <div className={`p-4 rounded-lg ${conflictCheck.hasConflict ? 'bg-red-50' : 'bg-green-50'}`}>
                  <p className={`text-sm ${conflictCheck.hasConflict ? 'text-red-700' : 'text-green-700'}`}>
                    {conflictCheck.hasConflict ? '⚠️ ' : '✅ '}{conflictCheck.message}
                  </p>
                  {conflictCheck.activeOrder && (
                    <p className="text-sm text-gray-600 mt-1">
                      关联订单：{conflictCheck.activeOrder.orderNo}
                    </p>
                  )}
                </div>
              )}

              {selectedDriver && !conflictCheck?.hasConflict && (
                <div className="p-4 bg-blue-50 rounded-lg">
                  <p className="text-sm text-blue-700">
                    🔒 匹配后司机将被锁定30分钟，期间无法被分配其他订单
                  </p>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => {
                  setShowMatchModal(false)
                  setSelectedDriver('')
                }}
                className="btn-secondary"
              >
                取消
              </button>
              <button
                onClick={handleMatch}
                className="btn-primary"
                disabled={!selectedDriver || conflictCheck?.hasConflict || loading}
              >
                {loading ? '匹配中...' : '确认匹配'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
