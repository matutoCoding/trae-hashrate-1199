import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store/useStore'
import { OrderStatus } from '../types'
import { formatCurrency, formatDateTime, formatDistance, getOrderStatusText, getOrderStatusColor, getLockStatusText } from '../utils/format'
import { matchingLockService } from '../modules/matchingLock'

const statusFilters = [
  { value: 'all', label: '全部' },
  { value: OrderStatus.PENDING, label: '待匹配' },
  { value: OrderStatus.MATCHED, label: '已匹配' },
  { value: OrderStatus.IN_PROGRESS, label: '进行中' },
  { value: OrderStatus.COMPLETED, label: '已完成' },
  { value: OrderStatus.CANCELLED, label: '已取消' }
]

export default function Orders() {
  const orders = useStore((state) => state.orders)
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [searchText, setSearchText] = useState('')

  const filteredOrders = orders.filter((order) => {
    const matchStatus = statusFilter === 'all' || order.status === statusFilter
    const matchSearch = !searchText || 
      order.orderNo.toLowerCase().includes(searchText.toLowerCase()) ||
      order.passengerName.includes(searchText) ||
      order.driverName?.includes(searchText)
    return matchStatus && matchSearch
  })

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-4">
          <div className="relative">
            <input
              type="text"
              placeholder="搜索订单号、乘客、司机..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="input w-80 pl-10"
            />
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">🔍</span>
          </div>
          <div className="flex gap-1">
            {statusFilters.map((filter) => (
              <button
                key={filter.value}
                onClick={() => setStatusFilter(filter.value)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  statusFilter === filter.value
                    ? 'bg-primary-600 text-white'
                    : 'bg-white text-gray-600 hover:bg-gray-50 border border-gray-200'
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>
        <Link to="/orders/new" className="btn-primary flex items-center gap-2">
          <span>➕</span> 新建订单
        </Link>
      </div>

      <div className="card overflow-hidden">
        <table className="w-full">
          <thead>
            <tr>
              <th className="table-header">订单编号</th>
              <th className="table-header">乘客信息</th>
              <th className="table-header">司机信息</th>
              <th className="table-header">行程信息</th>
              <th className="table-header">费用</th>
              <th className="table-header">订单状态</th>
              <th className="table-header">锁定状态</th>
              <th className="table-header">创建时间</th>
              <th className="table-header">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {filteredOrders.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-12 text-center text-gray-400">
                  暂无订单数据
                </td>
              </tr>
            ) : (
              filteredOrders.map((order) => (
                <tr key={order.id} className="hover:bg-gray-50">
                  <td className="table-cell font-medium">{order.orderNo}</td>
                  <td className="table-cell">
                    <p className="font-medium">{order.passengerName}</p>
                    <p className="text-sm text-gray-500">{order.passengerPhone}</p>
                  </td>
                  <td className="table-cell">
                    {order.driverName ? (
                      <>
                        <p className="font-medium">{order.driverName}</p>
                        <p className="text-sm text-gray-500">{order.licensePlate}</p>
                      </>
                    ) : (
                      <span className="text-gray-400">-</span>
                    )}
                  </td>
                  <td className="table-cell">
                    <p className="max-w-xs truncate" title={`${order.pickupLocation} → ${order.dropoffLocation}`}>
                      {order.pickupLocation} → {order.dropoffLocation}
                    </p>
                    <p className="text-sm text-gray-500">{formatDistance(order.distance)}</p>
                    {order.flightNo && (
                      <p className="text-sm text-primary-600">✈️ {order.flightNo}</p>
                    )}
                  </td>
                  <td className="table-cell">
                    <p className="font-semibold text-primary-600">{formatCurrency(order.totalFare)}</p>
                    {order.totalFare > order.baseFare && (
                      <p className="text-xs text-gray-400">
                        起步{formatCurrency(order.baseFare)} + 里程{formatCurrency(order.distanceFare)}
                      </p>
                    )}
                  </td>
                  <td className="table-cell">
                    <span className={`badge ${getOrderStatusColor(order.status)}`}>
                      {getOrderStatusText(order.status)}
                    </span>
                  </td>
                  <td className="table-cell">
                    {order.lockStatus === 'active' ? (
                      <div>
                        <span className="badge bg-red-100 text-red-700">
                          {getLockStatusText(order.lockStatus)}
                        </span>
                        <p className="text-xs text-gray-400 mt-1">
                          剩余 {matchingLockService.getRemainingLockTime(order)} 分钟
                        </p>
                      </div>
                    ) : (
                      <span className="badge bg-gray-100 text-gray-500">
                        {getLockStatusText(order.lockStatus)}
                      </span>
                    )}
                  </td>
                  <td className="table-cell text-gray-500 text-sm">
                    {formatDateTime(order.createdAt)}
                  </td>
                  <td className="table-cell">
                    <Link
                      to={`/orders/${order.id}`}
                      className="text-primary-600 hover:text-primary-700 text-sm font-medium"
                    >
                      查看详情
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex justify-between items-center text-sm text-gray-500">
        <p>共 {filteredOrders.length} 条订单记录</p>
      </div>
    </div>
  )
}
