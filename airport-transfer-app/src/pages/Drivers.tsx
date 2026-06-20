import { useState } from 'react'
import { useStore } from '../store/useStore'
import { DriverStatus } from '../types'
import { formatDateTime, getDriverStatusText, getDriverStatusColor } from '../utils/format'

export default function Drivers() {
  const drivers = useStore((state) => state.drivers)
  const orders = useStore((state) => state.orders)
  const createDriver = useStore((state) => state.createDriver)
  const updateDriverStatus = useStore((state) => state.updateDriverStatus)
  const loading = useStore((state) => state.loading)
  const setError = useStore((state) => state.setError)

  const [showAddModal, setShowAddModal] = useState(false)
  const [newDriver, setNewDriver] = useState({
    name: '',
    phone: '',
    licensePlate: '',
    carModel: ''
  })

  const handleAddDriver = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    try {
      await createDriver(newDriver)
      setShowAddModal(false)
      setNewDriver({ name: '', phone: '', licensePlate: '', carModel: '' })
    } catch (error: any) {
      setError(error.message)
    }
  }

  const getDriverOrders = (driverId: string) => {
    return orders.filter(o => o.driverId === driverId)
  }

  const stats = [
    { label: '总司机数', value: drivers.length, color: 'bg-blue-500' },
    { label: '空闲', value: drivers.filter(d => d.status === DriverStatus.AVAILABLE).length, color: 'bg-green-500' },
    { label: '已锁定', value: drivers.filter(d => d.status === DriverStatus.LOCKED).length, color: 'bg-yellow-500' },
    { label: '服务中', value: drivers.filter(d => d.status === DriverStatus.IN_SERVICE).length, color: 'bg-purple-500' }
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
              <div className={`w-10 h-10 ${stat.color} rounded-full flex items-center justify-center text-white font-bold`}>
                {stat.value}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="flex justify-between items-center">
        <div className="text-sm text-gray-500">
          共 {drivers.length} 位司机
        </div>
        <button onClick={() => setShowAddModal(true)} className="btn-primary">
          ➕ 添加司机
        </button>
      </div>

      <div className="grid grid-cols-2 gap-6">
        {drivers.map((driver) => {
          const driverOrders = getDriverOrders(driver.id)
          const activeOrder = driverOrders.find(o => 
            o.status === 'matched' || o.status === 'in_progress'
          )
          return (
            <div key={driver.id} className="card p-6">
              <div className="flex justify-between items-start mb-4">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-full bg-primary-100 flex items-center justify-center text-2xl">
                    🚗
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold">{driver.name}</h3>
                    <p className="text-sm text-gray-500">{driver.phone}</p>
                  </div>
                </div>
                <span className={`badge ${getDriverStatusColor(driver.status)}`}>
                  {getDriverStatusText(driver.status)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <p className="text-xs text-gray-500">车牌号</p>
                  <p className="font-medium">{driver.licensePlate}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">车型</p>
                  <p className="font-medium">{driver.carModel}</p>
                </div>
              </div>

              {activeOrder && (
                <div className="p-3 bg-blue-50 rounded-lg mb-4">
                  <p className="text-sm text-blue-700 font-medium">当前订单</p>
                  <p className="text-sm text-blue-600 mt-1">{activeOrder.orderNo}</p>
                  <p className="text-xs text-blue-500">
                    {activeOrder.pickupLocation} → {activeOrder.dropoffLocation}
                  </p>
                </div>
              )}

              <div className="flex justify-between items-center pt-4 border-t border-gray-100">
                <p className="text-xs text-gray-400">
                  加入时间：{formatDateTime(driver.createdAt)}
                </p>
                <div className="flex gap-2">
                  {driver.status === DriverStatus.OFFLINE && (
                    <button
                      onClick={() => updateDriverStatus(driver.id, DriverStatus.AVAILABLE)}
                      className="btn-secondary text-sm py-1"
                    >
                      上线
                    </button>
                  )}
                  {driver.status === DriverStatus.AVAILABLE && (
                    <button
                      onClick={() => updateDriverStatus(driver.id, DriverStatus.OFFLINE)}
                      className="btn-secondary text-sm py-1"
                    >
                      下线
                    </button>
                  )}
                </div>
              </div>

              {driverOrders.length > 0 && (
                <div className="mt-4 pt-4 border-t border-gray-100">
                  <p className="text-xs text-gray-500 mb-2">近期订单</p>
                  <div className="space-y-1 max-h-24 overflow-auto">
                    {driverOrders.slice(0, 3).map((order) => (
                      <div key={order.id} className="text-xs flex justify-between">
                        <span className="text-gray-600">{order.orderNo}</span>
                        <span className="text-gray-400">
                          {order.totalFare > 0 ? `¥${order.totalFare.toFixed(2)}` : '-'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-semibold mb-4">添加司机</h3>
            <form onSubmit={handleAddDriver} className="space-y-4">
              <div>
                <label className="label">司机姓名</label>
                <input
                  type="text"
                  value={newDriver.name}
                  onChange={(e) => setNewDriver(prev => ({ ...prev, name: e.target.value }))}
                  className="input"
                  required
                />
              </div>
              <div>
                <label className="label">联系电话</label>
                <input
                  type="tel"
                  value={newDriver.phone}
                  onChange={(e) => setNewDriver(prev => ({ ...prev, phone: e.target.value }))}
                  className="input"
                  required
                />
              </div>
              <div>
                <label className="label">车牌号</label>
                <input
                  type="text"
                  value={newDriver.licensePlate}
                  onChange={(e) => setNewDriver(prev => ({ ...prev, licensePlate: e.target.value }))}
                  className="input"
                  required
                />
              </div>
              <div>
                <label className="label">车型</label>
                <input
                  type="text"
                  value={newDriver.carModel}
                  onChange={(e) => setNewDriver(prev => ({ ...prev, carModel: e.target.value }))}
                  className="input"
                  required
                />
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="btn-secondary"
                >
                  取消
                </button>
                <button type="submit" className="btn-primary" disabled={loading}>
                  {loading ? '添加中...' : '添加'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
