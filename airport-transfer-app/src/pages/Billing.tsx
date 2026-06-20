import { useState, useEffect } from 'react'
import { useStore } from '../store/useStore'
import { formatCurrency, formatDateTime, formatDistance, getPaymentStatusText, getPaymentStatusColor } from '../utils/format'
import { billGeneratorService } from '../modules/billGenerator'
import { billingRulesService } from '../modules/billingRules'
import { DEFAULT_BILLING_CONFIG } from '../modules/billingRules'

export default function Billing() {
  const bills = useStore((state) => state.bills)
  const orders = useStore((state) => state.orders)
  const loading = useStore((state) => state.loading)
  const setError = useStore((state) => state.setError)

  const [stats, setStats] = useState<any>(null)
  const [selectedBill, setSelectedBill] = useState<any>(null)
  const [filter, setFilter] = useState<string>('all')

  useEffect(() => {
    loadStats()
  }, [bills])

  const loadStats = async () => {
    try {
      const data = await billGeneratorService.getBillingStatistics()
      setStats(data)
    } catch (error: any) {
      setError(error.message)
    }
  }

  const exportBill = (bill: any) => {
    const text = billGeneratorService.exportBillAsText(bill)
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${bill.billNo}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  const filteredBills = bills.filter((bill) => {
    if (filter === 'all') return true
    return bill.paymentStatus === filter
  })

  const fareEstimates = billingRulesService.estimateFareByDistanceRange()

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-6">
        <div className="card p-6">
          <p className="text-sm text-gray-500 mb-1">总账单数</p>
          <p className="text-2xl font-bold text-gray-800">{stats?.totalBills || 0}</p>
        </div>
        <div className="card p-6">
          <p className="text-sm text-gray-500 mb-1">总营收</p>
          <p className="text-2xl font-bold text-green-600">{formatCurrency(stats?.totalAmount || 0)}</p>
        </div>
        <div className="card p-6">
          <p className="text-sm text-gray-500 mb-1">待支付</p>
          <p className="text-2xl font-bold text-yellow-600">{formatCurrency(stats?.unpaidAmount || 0)}</p>
        </div>
        <div className="card p-6">
          <p className="text-sm text-gray-500 mb-1">封顶优惠累计</p>
          <p className="text-2xl font-bold text-blue-600">-{formatCurrency(stats?.cappedSavings || 0)}</p>
          <p className="text-xs text-gray-400 mt-1">{stats?.cappedCount || 0} 次封顶</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2 space-y-6">
          <div className="card">
            <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
              <h3 className="text-lg font-semibold">账单列表</h3>
              <div className="flex gap-1">
                {[
                  { value: 'all', label: '全部' },
                  { value: 'unpaid', label: '待支付' },
                  { value: 'paid', label: '已支付' }
                ].map((f) => (
                  <button
                    key={f.value}
                    onClick={() => setFilter(f.value)}
                    className={`px-3 py-1 rounded-lg text-sm font-medium ${
                      filter === f.value
                        ? 'bg-primary-600 text-white'
                        : 'text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="divide-y divide-gray-100 max-h-96 overflow-auto">
              {filteredBills.length === 0 ? (
                <div className="p-8 text-center text-gray-400">
                  暂无账单数据
                </div>
              ) : (
                filteredBills.map((bill) => (
                  <div
                    key={bill.id}
                    className="px-6 py-4 hover:bg-gray-50 cursor-pointer transition-colors"
                    onClick={() => setSelectedBill(bill)}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="flex items-center gap-3">
                          <p className="font-semibold">{bill.billNo}</p>
                          <span className={`badge ${getPaymentStatusColor(bill.paymentStatus)}`}>
                            {getPaymentStatusText(bill.paymentStatus)}
                          </span>
                          {bill.isCapped && (
                            <span className="badge bg-blue-100 text-blue-700">已封顶</span>
                          )}
                        </div>
                        <p className="text-sm text-gray-500 mt-1">
                          {bill.passengerName} → {bill.driverName}
                        </p>
                        <p className="text-sm text-gray-400 mt-1">
                          {bill.pickupLocation} → {bill.dropoffLocation}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xl font-bold text-primary-600">
                          {formatCurrency(bill.totalAmount)}
                        </p>
                        <p className="text-xs text-gray-400 mt-1">
                          {formatDateTime(bill.createdAt)}
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="card p-6">
            <h3 className="text-lg font-semibold mb-4">计费规则</h3>
            <div className="space-y-3">
              {billingRulesService.getBillingConfigDescription().map((desc, index) => (
                <div key={index} className="flex justify-between items-center py-2 border-b border-gray-100 last:border-0">
                  <span className="text-gray-600 text-sm">{desc.split(':')[0]}</span>
                  <span className="font-medium">{desc.split(':')[1]}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card p-6">
            <h3 className="text-lg font-semibold mb-4">里程计价示例</h3>
            <div className="space-y-2">
              {fareEstimates.map((item, index) => (
                <div key={index} className="flex justify-between items-center text-sm">
                  <span className="text-gray-600">{item.distance}km</span>
                  <div className="flex items-center gap-2">
                    <span className={`font-medium ${item.isCapped ? 'text-blue-600' : 'text-gray-800'}`}>
                      {formatCurrency(item.totalFare)}
                    </span>
                    {item.isCapped && (
                      <span className="text-xs bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded">
                        封顶
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 pt-4 border-t border-gray-100">
              <div className="h-2 bg-gray-100 rounded-full overflow-hidden relative">
                <div 
                  className="h-full bg-green-500 absolute left-0"
                  style={{ width: `${(DEFAULT_BILLING_CONFIG.baseDistance / 100) * 100}%` }}
                ></div>
                <div 
                  className="h-full bg-primary-500 absolute"
                  style={{ 
                    left: `${(DEFAULT_BILLING_CONFIG.baseDistance / 100) * 100}%`,
                    width: `${((DEFAULT_BILLING_CONFIG.capDistance - DEFAULT_BILLING_CONFIG.baseDistance) / 100) * 100}%`
                  }}
                ></div>
                <div 
                  className="h-full bg-blue-500 absolute right-0"
                  style={{ width: `${((100 - DEFAULT_BILLING_CONFIG.capDistance) / 100) * 100}%` }}
                ></div>
              </div>
              <div className="flex justify-between text-xs text-gray-400 mt-1">
                <span>0km</span>
                <span>{DEFAULT_BILLING_CONFIG.baseDistance}km</span>
                <span>{DEFAULT_BILLING_CONFIG.capDistance}km</span>
                <span>100km</span>
              </div>
              <div className="flex justify-between text-xs mt-1">
                <span className="text-green-600">起步价</span>
                <span className="text-primary-600">里程价</span>
                <span className="text-blue-600">封顶价</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {selectedBill && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-2xl mx-4 max-h-[90vh] overflow-auto">
            <div className="flex justify-between items-start mb-6">
              <h3 className="text-lg font-semibold">账单详情</h3>
              <button
                onClick={() => setSelectedBill(null)}
                className="text-gray-400 hover:text-gray-600 text-2xl"
              >
                ×
              </button>
            </div>

            <div className="bg-gray-50 rounded-lg p-6 mb-6">
              <div className="flex justify-between items-start mb-6">
                <div>
                  <p className="text-sm text-gray-500">账单编号</p>
                  <p className="font-semibold text-lg">{selectedBill.billNo}</p>
                  <p className="text-sm text-gray-400 mt-1">
                    关联订单：{selectedBill.orderNo}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-4xl font-bold text-primary-600">
                    {formatCurrency(selectedBill.totalAmount)}
                  </p>
                  <span className={`badge mt-2 ${getPaymentStatusColor(selectedBill.paymentStatus)}`}>
                    {getPaymentStatusText(selectedBill.paymentStatus)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-6">
                <div>
                  <p className="text-xs text-gray-500">乘客</p>
                  <p className="font-medium">{selectedBill.passengerName}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">司机</p>
                  <p className="font-medium">{selectedBill.driverName}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">出发地</p>
                  <p className="font-medium">{selectedBill.pickupLocation}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">目的地</p>
                  <p className="font-medium">{selectedBill.dropoffLocation}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">行驶里程</p>
                  <p className="font-medium">{formatDistance(selectedBill.distance)}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">生成时间</p>
                  <p className="font-medium">{formatDateTime(selectedBill.createdAt)}</p>
                </div>
              </div>

              {selectedBill.isCapped && (
                <div className="bg-blue-50 rounded-lg p-4 mb-6">
                  <p className="text-sm text-blue-700">
                    🎉 本次行程已享受封顶优惠
                  </p>
                  <p className="text-sm text-blue-600 mt-1">
                    原价 {formatCurrency(selectedBill.subtotal)}，实付 {formatCurrency(selectedBill.totalAmount)}，
                    节省 {formatCurrency(selectedBill.subtotal - selectedBill.totalAmount)}
                  </p>
                </div>
              )}

              <div className="border-t border-gray-200 pt-4">
                <table className="w-full">
                  <thead>
                    <tr className="text-sm text-gray-500">
                      <th className="text-left pb-2">费用项目</th>
                      <th className="text-right pb-2">单价</th>
                      <th className="text-right pb-2">数量</th>
                      <th className="text-right pb-2">金额</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedBill.items.map((item: any, index: number) => (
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
                  <tfoot>
                    <tr className="border-t-2 border-gray-200">
                      <td colSpan={3} className="py-3 font-semibold text-right">
                        合计：
                      </td>
                      <td className="py-3 font-bold text-primary-600 text-right">
                        {formatCurrency(selectedBill.totalAmount)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <button
                onClick={() => setSelectedBill(null)}
                className="btn-secondary"
              >
                关闭
              </button>
              <button
                onClick={() => exportBill(selectedBill)}
                className="btn-primary"
              >
                📥 导出账单
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
