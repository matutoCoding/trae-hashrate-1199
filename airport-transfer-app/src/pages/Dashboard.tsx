import { useStore } from '../store/useStore'
import { OrderStatus, DriverStatus } from '../types'
import { formatCurrency, formatDateTime, getOrderStatusColor, getLockStatusText } from '../utils/format'
import { matchingLockService } from '../modules/matchingLock'
import { Link } from 'react-router-dom'

export default function Dashboard() {
  const orders = useStore((state) => state.orders)
  const drivers = useStore((state) => state.drivers)
  const bills = useStore((state) => state.bills)
  const activeLocks = useStore((state) => state.activeLocks)

  const pendingOrders = orders.filter((o) => o.status === OrderStatus.PENDING)
  const matchedOrders = orders.filter((o) => o.status === OrderStatus.MATCHED)
  const inProgressOrders = orders.filter((o) => o.status === OrderStatus.IN_PROGRESS)
  const completedOrders = orders.filter((o) => o.status === OrderStatus.COMPLETED)
  const availableDrivers = drivers.filter((d) => d.status === DriverStatus.AVAILABLE)
  const lockedDrivers = drivers.filter((d) => d.status === DriverStatus.LOCKED)

  const totalRevenue = bills.reduce((sum, b) => sum + b.totalAmount, 0)
  const totalCappedSavings = bills.filter((b) => b.isCapped).reduce((sum, b) => sum + (b.subtotal - b.totalAmount), 0)

  const stats = [
    { label: '待匹配订单', value: pendingOrders.length, color: 'bg-yellow-500', icon: '⏳' },
    { label: '已匹配订单', value: matchedOrders.length, color: 'bg-blue-500', icon: '🔗' },
    { label: '进行中订单', value: inProgressOrders.length, color: 'bg-purple-500', icon: '🚗' },
    { label: '今日营收', value: formatCurrency(totalRevenue), color: 'bg-green-500', icon: '💰' }
  ]

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-6">
        {stats.map((stat, index) => (
          <div key={index} className="card p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 mb-1">{stat.label}</p>
                <p className="text-2xl font-bold text-gray-800">{stat.value}</p>
              </div>
              <div className={`w-12 h-12 ${stat.color} rounded-xl flex items-center justify-center text-2xl`}>
                {stat.icon}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-6">
        <div className="card p-6">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <span>👥</span> 司机状态
          </h3>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-gray-600">空闲司机</span>
              <span className="font-semibold text-green-600">{availableDrivers.length} 人</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-600">已锁定司机</span>
              <span className="font-semibold text-yellow-600">{lockedDrivers.length} 人</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-600">服务中司机</span>
              <span className="font-semibold text-blue-600">{drivers.filter(d => d.status === DriverStatus.IN_SERVICE).length} 人</span>
            </div>
            <div className="h-2 bg-gray-100 rounded-full overflow-hidden mt-2">
              <div 
                className="h-full bg-green-500 transition-all"
                style={{ width: `${drivers.length > 0 ? (availableDrivers.length / drivers.length) * 100 : 0}%` }}
              ></div>
            </div>
          </div>
        </div>

        <div className="card p-6">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <span>🔒</span> 活跃锁定
          </h3>
          {activeLocks.length === 0 ? (
            <p className="text-gray-400 text-sm">暂无活跃锁定</p>
          ) : (
            <div className="space-y-2 max-h-48 overflow-auto">
              {activeLocks.slice(0, 5).map((lock) => {
                const order = orders.find(o => o.id === lock.orderId)
                const driver = drivers.find(d => d.id === lock.driverId)
                const remaining = matchingLockService.getRemainingLockTime(order!)
                return (
                  <div key={lock.orderId} className="p-3 bg-red-50 rounded-lg text-sm">
                    <div className="flex justify-between items-center">
                      <span className="font-medium">{order?.orderNo}</span>
                      <span className={`badge ${remaining < 5 ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'}`}>
                        {remaining}分钟
                      </span>
                    </div>
                    <p className="text-gray-600 mt-1">司机: {driver?.name}</p>
                    <p className="text-gray-500 text-xs">到期: {formatDateTime(lock.expiresAt)}</p>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="card p-6">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <span>📊</span> 计费统计
          </h3>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-gray-600">已生成账单</span>
              <span className="font-semibold">{bills.length} 笔</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-600">待支付</span>
              <span className="font-semibold text-yellow-600">
                {bills.filter(b => b.paymentStatus === 'unpaid').length} 笔
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-600">封顶优惠次数</span>
              <span className="font-semibold text-blue-600">
                {bills.filter(b => b.isCapped).length} 次
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-600">累计优惠金额</span>
              <span className="font-semibold text-green-600">-{formatCurrency(totalCappedSavings)}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div className="card">
          <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
            <h3 className="text-lg font-semibold">待处理订单</h3>
            <Link to="/orders" className="text-primary-600 hover:text-primary-700 text-sm font-medium">
              查看全部 →
            </Link>
          </div>
          <div className="divide-y divide-gray-100 max-h-80 overflow-auto">
            {pendingOrders.length === 0 ? (
              <div className="p-8 text-center text-gray-400">
                <p>暂无待处理订单</p>
              </div>
            ) : (
              pendingOrders.slice(0, 5).map((order) => (
                <Link 
                  key={order.id} 
                  to={`/orders/${order.id}`}
                  className="px-6 py-4 hover:bg-gray-50 transition-colors block"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-medium text-gray-800">{order.orderNo}</p>
                      <p className="text-sm text-gray-500 mt-1">
                        {order.pickupLocation} → {order.dropoffLocation}
                      </p>
                      <p className="text-sm text-gray-400 mt-1">
                        {order.passengerName} · {formatDistance(order.distance)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-primary-600">{formatCurrency(order.totalFare)}</p>
                      <p className="text-xs text-gray-400 mt-1">{getLockStatusText(order.lockStatus)}</p>
                    </div>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>

        <div className="card">
          <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
            <h3 className="text-lg font-semibold">最近完成订单</h3>
            <Link to="/orders" className="text-primary-600 hover:text-primary-700 text-sm font-medium">
              查看全部 →
            </Link>
          </div>
          <div className="divide-y divide-gray-100 max-h-80 overflow-auto">
            {completedOrders.length === 0 ? (
              <div className="p-8 text-center text-gray-400">
                <p>暂无已完成订单</p>
              </div>
            ) : (
              completedOrders.slice(0, 5).map((order) => (
                <Link 
                  key={order.id} 
                  to={`/orders/${order.id}`}
                  className="px-6 py-4 hover:bg-gray-50 transition-colors block"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-medium text-gray-800">{order.orderNo}</p>
                      <p className="text-sm text-gray-500 mt-1">
                        {order.driverName} · {order.licensePlate}
                      </p>
                      <p className="text-sm text-gray-400 mt-1">
                        {formatDateTime(order.updatedAt)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-green-600">{formatCurrency(order.totalFare)}</p>
                      {order.isCapped && (
                        <span className="badge bg-blue-100 text-blue-700 mt-1">已封顶</span>
                      )}
                    </div>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function formatDistance(distance: number): string {
  return `${distance.toFixed(1)}km`
}
