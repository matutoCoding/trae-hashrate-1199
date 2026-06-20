import dayjs from 'dayjs'
import { Bill, BillingItem, Order, OrderStatus } from '../types'
import { billingRulesService } from './billingRules'

export interface BillGeneratorService {
  calculateOrderBilling(orderId: string): Promise<{
    items: BillingItem[]
    total: number
    isCapped: boolean
  }>

  generateBill(orderId: string): Promise<Bill>

  getBills(filters?: { paymentStatus?: string }): Promise<Bill[]>

  exportBillAsText(bill: Bill): string

  formatBillItems(items: BillingItem[]): Array<{
    description: string
    unitPrice: string
    quantity: string
    amount: string
  }>
}

export class BillGeneratorServiceImpl implements BillGeneratorService {
  async calculateOrderBilling(orderId: string) {
    return window.api.billing.calculate(orderId)
  }

  async generateBill(orderId: string): Promise<Bill> {
    const order = await window.api.order.get(orderId)
    if (!order) {
      throw new Error('订单不存在')
    }

    if (order.status !== OrderStatus.COMPLETED) {
      throw new Error('订单未完成，无法生成账单')
    }

    return window.api.billing.generate(orderId)
  }

  async getBills(filters?: { paymentStatus?: string }): Promise<Bill[]> {
    return window.api.billing.list(filters)
  }

  exportBillAsText(bill: Bill): string {
    const lines: string[] = []
    
    lines.push('='.repeat(50))
    lines.push('机场接送服务账单')
    lines.push('='.repeat(50))
    lines.push('')
    lines.push(`账单编号: ${bill.billNo}`)
    lines.push(`订单编号: ${bill.orderNo}`)
    lines.push(`生成时间: ${dayjs(bill.createdAt).format('YYYY-MM-DD HH:mm:ss')}`)
    lines.push('')
    lines.push(`乘客姓名: ${bill.passengerName}`)
    lines.push(`司机姓名: ${bill.driverName}`)
    lines.push(`出发地: ${bill.pickupLocation}`)
    lines.push(`目的地: ${bill.dropoffLocation}`)
    lines.push(`行驶里程: ${bill.distance.toFixed(1)}km`)
    lines.push('')
    lines.push('-'.repeat(50))
    lines.push('费用明细:')
    lines.push('')

    const formattedItems = this.formatBillItems(bill.items)
    formattedItems.forEach(item => {
      lines.push(`${item.description.padEnd(25)} ${item.unitPrice.padStart(8)} × ${item.quantity.padStart(6)} = ${item.amount.padStart(10)}`)
    })

    lines.push('')
    lines.push('-'.repeat(50))
    lines.push(`小计: ¥${bill.subtotal.toFixed(2)}`)
    if (bill.isCapped) {
      lines.push(`封顶优惠: -¥${(bill.subtotal - bill.totalAmount).toFixed(2)}`)
    }
    lines.push(`应付总额: ¥${bill.totalAmount.toFixed(2)}`)
    lines.push('')
    
    if (bill.isCapped) {
      lines.push(`* 本次行程已享受封顶优惠，原价 ¥${bill.subtotal.toFixed(2)}，实付 ¥${bill.totalAmount.toFixed(2)}`)
      lines.push(`* 起步价 ¥${bill.baseFare}，封顶价 ¥${bill.capFare}`)
    }

    lines.push('')
    lines.push(`支付状态: ${this.getPaymentStatusText(bill.paymentStatus)}`)
    if (bill.paidAt) {
      lines.push(`支付时间: ${dayjs(bill.paidAt).format('YYYY-MM-DD HH:mm:ss')}`)
    }
    lines.push('')
    lines.push('='.repeat(50))
    lines.push('感谢您的使用！')
    lines.push('='.repeat(50))

    return lines.join('\n')
  }

  formatBillItems(items: BillingItem[]) {
    return items.map(item => ({
      description: item.description,
      unitPrice: `¥${Math.abs(item.unitPrice).toFixed(2)}`,
      quantity: item.quantity.toString(),
      amount: `¥${item.amount.toFixed(2)}`
    }))
  }

  private getPaymentStatusText(status: string): string {
    const statusMap: Record<string, string> = {
      'unpaid': '待支付',
      'paid': '已支付',
      'refunded': '已退款'
    }
    return statusMap[status] || status
  }

  getBillSummary(bill: Bill): {
    label: string
    value: string
  }[] {
    return [
      { label: '账单编号', value: bill.billNo },
      { label: '订单编号', value: bill.orderNo },
      { label: '乘客', value: bill.passengerName },
      { label: '司机', value: bill.driverName },
      { label: '行程', value: `${bill.pickupLocation} → ${bill.dropoffLocation}` },
      { label: '里程', value: `${bill.distance.toFixed(1)}km` },
      { label: '费用', value: `¥${bill.totalAmount.toFixed(2)}${bill.isCapped ? ' (已封顶)' : ''}` },
      { label: '支付状态', value: this.getPaymentStatusText(bill.paymentStatus) }
    ]
  }

  async getBillingStatistics(): Promise<{
    totalBills: number
    totalAmount: number
    paidAmount: number
    unpaidAmount: number
    cappedCount: number
    cappedSavings: number
  }> {
    const bills = await this.getBills()
    
    let totalAmount = 0
    let paidAmount = 0
    let unpaidAmount = 0
    let cappedCount = 0
    let cappedSavings = 0

    bills.forEach(bill => {
      totalAmount += bill.totalAmount
      if (bill.paymentStatus === 'paid') {
        paidAmount += bill.totalAmount
      } else if (bill.paymentStatus === 'unpaid') {
        unpaidAmount += bill.totalAmount
      }
      if (bill.isCapped) {
        cappedCount++
        cappedSavings += (bill.subtotal - bill.totalAmount)
      }
    })

    return {
      totalBills: bills.length,
      totalAmount: Math.round(totalAmount * 100) / 100,
      paidAmount: Math.round(paidAmount * 100) / 100,
      unpaidAmount: Math.round(unpaidAmount * 100) / 100,
      cappedCount,
      cappedSavings: Math.round(cappedSavings * 100) / 100
    }
  }

  generateBillPreview(order: Order): {
    items: BillingItem[]
    subtotal: number
    total: number
    isCapped: boolean
    savings: number
  } {
    const breakdown = billingRulesService.getFareBreakdown(order.distance)
    return breakdown
  }

  validateBillGeneration(order: Order): {
    canGenerate: boolean
    reason?: string
  } {
    if (order.status !== OrderStatus.COMPLETED) {
      return {
        canGenerate: false,
        reason: '订单未完成，只有已完成的订单才能生成账单'
      }
    }

    if (!order.driverId) {
      return {
        canGenerate: false,
        reason: '订单未分配司机，无法生成账单'
      }
    }

    if (order.distance <= 0) {
      return {
        canGenerate: false,
        reason: '行驶里程无效，无法计算费用'
      }
    }

    return { canGenerate: true }
  }

  formatCurrency(amount: number): string {
    return `¥${amount.toFixed(2)}`
  }
}

export const billGeneratorService = new BillGeneratorServiceImpl()
