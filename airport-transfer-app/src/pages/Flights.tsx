import { useState } from 'react'
import { useStore } from '../store/useStore'
import { FlightStatus } from '../types'
import { formatDateTime, getFlightStatusText, getFlightStatusColor } from '../utils/format'
import { flightSyncService } from '../modules/flightSync'
import dayjs from 'dayjs'

export default function Flights() {
  const flights = useStore((state) => state.flights)
  const orders = useStore((state) => state.orders)
  const createFlight = useStore((state) => state.createFlight)
  const updateFlightStatus = useStore((state) => state.updateFlightStatus)
  const loading = useStore((state) => state.loading)
  const setError = useStore((state) => state.setError)

  const [showAddModal, setShowAddModal] = useState(false)
  const [newFlight, setNewFlight] = useState({
    flightNo: '',
    airline: '',
    origin: '',
    destination: '',
    scheduledArrivalTime: dayjs().add(2, 'hour').format('YYYY-MM-DDTHH:mm'),
    terminal: '',
    gate: ''
  })

  const handleAddFlight = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    try {
      const validation = flightSyncService.validateFlightData({
        flightNo: newFlight.flightNo,
        scheduledArrivalTime: newFlight.scheduledArrivalTime
      })
      if (!validation.valid) {
        throw new Error(validation.message)
      }
      await createFlight({
        ...newFlight,
        scheduledArrivalTime: dayjs(newFlight.scheduledArrivalTime).toISOString()
      })
      setShowAddModal(false)
      setNewFlight({
        flightNo: '',
        airline: '',
        origin: '',
        destination: '',
        scheduledArrivalTime: dayjs().add(2, 'hour').format('YYYY-MM-DDTHH:mm'),
        terminal: '',
        gate: ''
      })
    } catch (error: any) {
      setError(error.message)
    }
  }

  const handleStatusUpdate = async (flightNo: string, status: FlightStatus) => {
    let actualArrivalTime: string | undefined
    if (status === FlightStatus.ARRIVED) {
      actualArrivalTime = dayjs().toISOString()
    }
    if (status === FlightStatus.DELAYED) {
      actualArrivalTime = dayjs().add(1, 'hour').toISOString()
    }
    await updateFlightStatus(flightNo, status, actualArrivalTime)
  }

  const simulateFlightUpdate = async (flightNo: string) => {
    try {
      const result = await flightSyncService.simulateFlightUpdate(flightNo)
      if (result) {
        await updateFlightStatus(result.flightNo, result.status, result.actualArrivalTime)
      }
    } catch (error: any) {
      setError(error.message)
    }
  }

  const getFlightOrders = (flightNo: string) => {
    return orders.filter(o => o.flightNo === flightNo)
  }

  const statusFlow = [
    { status: FlightStatus.SCHEDULED, label: '计划中' },
    { status: FlightStatus.BOARDING, label: '登机中' },
    { status: FlightStatus.DEPARTED, label: '已起飞' },
    { status: FlightStatus.DELAYED, label: '延误' },
    { status: FlightStatus.ARRIVED, label: '已到达' },
    { status: FlightStatus.CANCELLED, label: '取消' }
  ]

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div className="text-sm text-gray-500">
          共 {flights.length} 个航班
        </div>
        <button onClick={() => setShowAddModal(true)} className="btn-primary">
          ✈️ 添加航班
        </button>
      </div>

      <div className="card overflow-hidden">
        <table className="w-full">
          <thead>
            <tr>
              <th className="table-header">航班号</th>
              <th className="table-header">航空公司</th>
              <th className="table-header">航线</th>
              <th className="table-header">预计到达</th>
              <th className="table-header">实际到达</th>
              <th className="table-header">航站楼/登机口</th>
              <th className="table-header">状态</th>
              <th className="table-header">关联订单</th>
              <th className="table-header">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {flights.map((flight) => {
              const flightOrders = getFlightOrders(flight.flightNo)
              const arrivalStatus = flightSyncService.getArrivalStatus(flight)
              return (
                <tr key={flight.id} className="hover:bg-gray-50">
                  <td className="table-cell">
                    <span className="font-semibold text-primary-600">{flight.flightNo}</span>
                  </td>
                  <td className="table-cell">{flight.airline}</td>
                  <td className="table-cell">
                    <div className="flex items-center gap-2">
                      <span>{flight.origin}</span>
                      <span className="text-gray-400">→</span>
                      <span>{flight.destination}</span>
                    </div>
                  </td>
                  <td className="table-cell">
                    {formatDateTime(flight.scheduledArrivalTime)}
                  </td>
                  <td className="table-cell">
                    {flight.actualArrivalTime ? (
                      <div>
                        <p>{formatDateTime(flight.actualArrivalTime)}</p>
                        {arrivalStatus.isDelayed && (
                          <p className="text-xs text-orange-600">
                            延误 {arrivalStatus.delayMinutes} 分钟
                          </p>
                        )}
                      </div>
                    ) : (
                      <span className="text-gray-400">-</span>
                    )}
                  </td>
                  <td className="table-cell">
                    {flight.terminal || flight.gate ? (
                      <span>
                        {flight.terminal && `T${flight.terminal.replace('T', '')}`}
                        {flight.terminal && flight.gate && ' / '}
                        {flight.gate}
                      </span>
                    ) : (
                      <span className="text-gray-400">-</span>
                    )}
                  </td>
                  <td className="table-cell">
                    <span className={`badge ${getFlightStatusColor(flight.status)}`}>
                      {getFlightStatusText(flight.status)}
                    </span>
                  </td>
                  <td className="table-cell">
                    <span className="text-sm text-gray-600">
                      {flightOrders.length} 单
                    </span>
                  </td>
                  <td className="table-cell">
                    <div className="flex items-center gap-2">
                      <select
                        value={flight.status}
                        onChange={(e) => handleStatusUpdate(flight.flightNo, e.target.value as FlightStatus)}
                        className="input text-sm py-1 w-auto"
                      >
                        {statusFlow.map((s) => (
                          <option key={s.status} value={s.status}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                      <button
                        onClick={() => simulateFlightUpdate(flight.flightNo)}
                        className="text-xs px-2 py-1 bg-primary-50 text-primary-600 rounded hover:bg-primary-100"
                        disabled={flight.status === FlightStatus.ARRIVED || flight.status === FlightStatus.CANCELLED}
                      >
                        模拟推进
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="card p-6 bg-blue-50 border-blue-200">
        <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <span>🔄</span> 航班动态联动说明
        </h3>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div className="flex items-start gap-2">
            <span className="text-blue-500">📌</span>
            <p>当航班状态更新为"延误"时，系统会自动调整该航班所有关联订单的接机时间</p>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-blue-500">📌</span>
            <p>当航班状态更新为"已到达"时，系统会同步更新关联订单的接机时间为实际到达时间</p>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-blue-500">📌</span>
            <p>只有待匹配和已匹配状态的订单会受到航班动态的影响</p>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-blue-500">📌</span>
            <p>点击"模拟推进"按钮可以自动推进航班状态，用于测试联动效果</p>
          </div>
        </div>
      </div>

      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-lg mx-4">
            <h3 className="text-lg font-semibold mb-4">添加航班</h3>
            <form onSubmit={handleAddFlight} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">航班号</label>
                  <input
                    type="text"
                    value={newFlight.flightNo}
                    onChange={(e) => setNewFlight(prev => ({ ...prev, flightNo: e.target.value.toUpperCase() }))}
                    placeholder="例如：CA1234"
                    className="input"
                    required
                  />
                </div>
                <div>
                  <label className="label">航空公司</label>
                  <input
                    type="text"
                    value={newFlight.airline}
                    onChange={(e) => setNewFlight(prev => ({ ...prev, airline: e.target.value }))}
                    placeholder="例如：中国国航"
                    className="input"
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">出发地</label>
                  <input
                    type="text"
                    value={newFlight.origin}
                    onChange={(e) => setNewFlight(prev => ({ ...prev, origin: e.target.value }))}
                    placeholder="例如：上海浦东"
                    className="input"
                    required
                  />
                </div>
                <div>
                  <label className="label">目的地</label>
                  <input
                    type="text"
                    value={newFlight.destination}
                    onChange={(e) => setNewFlight(prev => ({ ...prev, destination: e.target.value }))}
                    placeholder="例如：北京首都"
                    className="input"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="label">预计到达时间</label>
                <input
                  type="datetime-local"
                  value={newFlight.scheduledArrivalTime}
                  onChange={(e) => setNewFlight(prev => ({ ...prev, scheduledArrivalTime: e.target.value }))}
                  className="input"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">航站楼（可选）</label>
                  <input
                    type="text"
                    value={newFlight.terminal}
                    onChange={(e) => setNewFlight(prev => ({ ...prev, terminal: e.target.value }))}
                    placeholder="例如：T3"
                    className="input"
                  />
                </div>
                <div>
                  <label className="label">登机口（可选）</label>
                  <input
                    type="text"
                    value={newFlight.gate}
                    onChange={(e) => setNewFlight(prev => ({ ...prev, gate: e.target.value }))}
                    placeholder="例如：A12"
                    className="input"
                  />
                </div>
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
