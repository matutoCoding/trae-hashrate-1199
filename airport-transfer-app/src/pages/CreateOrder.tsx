import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useStore } from '../store/useStore'
import { billingRulesService } from '../modules/billingRules'
import { flightSyncService } from '../modules/flightSync'
import dayjs from 'dayjs'
import { formatCurrency } from '../utils/format'

export default function CreateOrder() {
  const navigate = useNavigate()
  const passengers = useStore((state) => state.passengers)
  const flights = useStore((state) => state.flights)
  const createOrder = useStore((state) => state.createOrder)
  const loading = useStore((state) => state.loading)
  const setError = useStore((state) => state.setError)

  const [formData, setFormData] = useState({
    passengerId: '',
    passengerName: '',
    passengerPhone: '',
    pickupLocation: '',
    dropoffLocation: '',
    distance: '',
    flightNo: '',
    scheduledPickupTime: dayjs().add(1, 'hour').format('YYYY-MM-DDTHH:mm'),
    notes: ''
  })

  const [farePreview, setFarePreview] = useState<{
    items: any[]
    subtotal: number
    total: number
    isCapped: boolean
    savings: number
  } | null>(null)

  const [selectedFlight, setSelectedFlight] = useState<any>(null)

  useEffect(() => {
    if (formData.distance && parseFloat(formData.distance) > 0) {
      const preview = billingRulesService.getFareBreakdown(parseFloat(formData.distance))
      setFarePreview(preview)
    } else {
      setFarePreview(null)
    }
  }, [formData.distance])

  useEffect(() => {
    if (formData.flightNo) {
      const flight = flights.find(f => f.flightNo === formData.flightNo)
      setSelectedFlight(flight)
      if (flight) {
        const suggestedTime = flightSyncService.getPickupTimeSuggestion(flight)
        setFormData(prev => ({
          ...prev,
          scheduledPickupTime: dayjs(suggestedTime).format('YYYY-MM-DDTHH:mm')
        }))
      }
    } else {
      setSelectedFlight(null)
    }
  }, [formData.flightNo, flights])

  const handlePassengerChange = (passengerId: string) => {
    const passenger = passengers.find(p => p.id === passengerId)
    if (passenger) {
      setFormData(prev => ({
        ...prev,
        passengerId,
        passengerName: passenger.name,
        passengerPhone: passenger.phone
      }))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    try {
      if (!formData.passengerId || !formData.pickupLocation || !formData.dropoffLocation || !formData.distance) {
        throw new Error('请填写完整的订单信息')
      }

      const distance = parseFloat(formData.distance)
      if (distance <= 0) {
        throw new Error('行驶里程必须大于0')
      }

      const orderData = {
        ...formData,
        distance,
        flightId: selectedFlight?.id
      }

      const order = await createOrder(orderData)
      navigate(`/orders/${order.id}`)
    } catch (error: any) {
      setError(error.message)
    }
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center gap-4 mb-6">
        <Link to="/orders" className="text-gray-500 hover:text-gray-700">
          ← 返回订单列表
        </Link>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="card p-6">
          <h3 className="text-lg font-semibold mb-4">乘客信息</h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">选择乘客</label>
              <select
                value={formData.passengerId}
                onChange={(e) => handlePassengerChange(e.target.value)}
                className="input"
                required
              >
                <option value="">请选择乘客</option>
                {passengers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.phone})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">乘客姓名</label>
              <input
                type="text"
                value={formData.passengerName}
                onChange={(e) => setFormData(prev => ({ ...prev, passengerName: e.target.value }))}
                className="input"
                required
              />
            </div>
            <div>
              <label className="label">联系电话</label>
              <input
                type="tel"
                value={formData.passengerPhone}
                onChange={(e) => setFormData(prev => ({ ...prev, passengerPhone: e.target.value }))}
                className="input"
                required
              />
            </div>
          </div>
        </div>

        <div className="card p-6">
          <h3 className="text-lg font-semibold mb-4">行程信息</h3>
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="label">出发地（机场）</label>
              <input
                type="text"
                value={formData.pickupLocation}
                onChange={(e) => setFormData(prev => ({ ...prev, pickupLocation: e.target.value }))}
                placeholder="例如：北京首都国际机场T3航站楼"
                className="input"
                required
              />
            </div>
            <div className="col-span-2">
              <label className="label">目的地</label>
              <input
                type="text"
                value={formData.dropoffLocation}
                onChange={(e) => setFormData(prev => ({ ...prev, dropoffLocation: e.target.value }))}
                placeholder="例如：北京市朝阳区望京SOHO"
                className="input"
                required
              />
            </div>
            <div>
              <label className="label">行驶里程 (km)</label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={formData.distance}
                onChange={(e) => setFormData(prev => ({ ...prev, distance: e.target.value }))}
                placeholder="请输入预估里程"
                className="input"
                required
              />
            </div>
            <div>
              <label className="label">预约接机时间</label>
              <input
                type="datetime-local"
                value={formData.scheduledPickupTime}
                onChange={(e) => setFormData(prev => ({ ...prev, scheduledPickupTime: e.target.value }))}
                className="input"
                required
              />
            </div>
            <div>
              <label className="label">关联航班号（可选）</label>
              <select
                value={formData.flightNo}
                onChange={(e) => setFormData(prev => ({ ...prev, flightNo: e.target.value }))}
                className="input"
              >
                <option value="">不关联航班</option>
                {flights.map((f) => (
                  <option key={f.id} value={f.flightNo}>
                    {f.flightNo} - {f.airline} ({dayjs(f.scheduledArrivalTime).format('HH:mm')})
                  </option>
                ))}
              </select>
            </div>
            {selectedFlight && (
              <div className="col-span-2 p-4 bg-blue-50 rounded-lg">
                <p className="text-sm text-blue-700">
                  <span className="font-medium">✈️ {selectedFlight.flightNo}</span>
                  <span className="mx-2">{selectedFlight.airline}</span>
                  <span>{selectedFlight.origin} → {selectedFlight.destination}</span>
                </p>
                <p className="text-sm text-blue-600 mt-1">
                  预计到达：{dayjs(selectedFlight.scheduledArrivalTime).format('YYYY-MM-DD HH:mm')}
                  {selectedFlight.terminal && ` · ${selectedFlight.terminal}`}
                  {selectedFlight.gate && ` · ${selectedFlight.gate}`}
                </p>
                <p className="text-xs text-blue-500 mt-1">
                  已根据航班到达时间自动设置接机时间
                </p>
              </div>
            )}
            <div className="col-span-2">
              <label className="label">备注（可选）</label>
              <textarea
                value={formData.notes}
                onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                placeholder="例如：需要大号行李箱、有老人同行等"
                rows={3}
                className="input resize-none"
              />
            </div>
          </div>
        </div>

        {farePreview && (
          <div className="card p-6">
            <h3 className="text-lg font-semibold mb-4">费用预估</h3>
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="mb-4">
                <p className="text-sm text-gray-500 mb-1">
                  {billingRulesService.getDistanceRangeDescription(parseFloat(formData.distance))}
                </p>
              </div>
              <div className="space-y-2">
                {farePreview.items.map((item, index) => (
                  <div key={index} className="flex justify-between text-sm">
                    <span className="text-gray-600">{item.description}</span>
                    <span className={item.amount < 0 ? 'text-green-600' : 'text-gray-800'}>
                      {item.amount < 0 ? '-' : ''}{formatCurrency(Math.abs(item.amount))}
                    </span>
                  </div>
                ))}
                <div className="border-t border-gray-200 pt-2 mt-2 flex justify-between font-semibold">
                  <span>预估总价</span>
                  <span className={farePreview.isCapped ? 'text-blue-600' : 'text-primary-600'}>
                    {formatCurrency(farePreview.total)}
                    {farePreview.isCapped && <span className="ml-2 text-sm">（已封顶）</span>}
                  </span>
                </div>
                {farePreview.isCapped && (
                  <p className="text-sm text-green-600 mt-2">
                    🎉 本次行程已享受封顶优惠，节省 {formatCurrency(farePreview.savings)}
                  </p>
                )}
              </div>
            </div>
            <div className="mt-4 text-xs text-gray-400">
              <p>计费规则：起步价 ¥30（含5km），超出后 ¥3.5/km，封顶价 ¥200（50km以上）</p>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-4">
          <Link to="/orders" className="btn-secondary">取消</Link>
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? '创建中...' : '创建订单'}
          </button>
        </div>
      </form>
    </div>
  )
}
