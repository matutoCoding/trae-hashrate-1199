import { BillingConfig, BillingItem } from '../types'

export const DEFAULT_BILLING_CONFIG: BillingConfig = {
  baseFare: 30,
  baseDistance: 5,
  perKmRate: 3.5,
  capFare: 200,
  capDistance: 50
}

export interface BillingRulesService {
  calculateFare(distance: number, config?: BillingConfig): {
    baseFare: number
    distanceFare: number
    totalFare: number
    isCapped: boolean
    capApplied: boolean
  }

  generateBillingItems(distance: number, config?: BillingConfig): BillingItem[]

  checkCapThreshold(distance: number, config?: BillingConfig): {
    exceedsCapDistance: boolean
    exceedsCapFare: boolean
    isCapped: boolean
  }

  getFareBreakdown(distance: number, config?: BillingConfig): {
    items: BillingItem[]
    subtotal: number
    total: number
    isCapped: boolean
    savings: number
  }
}

export class BillingRulesServiceImpl implements BillingRulesService {
  private round(value: number): number {
    return Math.round(value * 100) / 100
  }

  calculateFare(distance: number, config: BillingConfig = DEFAULT_BILLING_CONFIG) {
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
      baseFare: this.round(baseFare),
      distanceFare: this.round(distanceFare),
      totalFare: this.round(totalFare),
      isCapped,
      capApplied
    }
  }

  generateBillingItems(distance: number, config: BillingConfig = DEFAULT_BILLING_CONFIG): BillingItem[] {
    const items: BillingItem[] = []
    const fare = this.calculateFare(distance, config)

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
        quantity: this.round(chargeDistance),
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

  checkCapThreshold(distance: number, config: BillingConfig = DEFAULT_BILLING_CONFIG) {
    const fare = this.calculateFare(distance, config)
    const exceedsCapDistance = distance >= config.capDistance
    const theoreticalTotal = config.baseFare + Math.max(0, distance - config.baseDistance) * config.perKmRate
    const exceedsCapFare = theoreticalTotal > config.capFare

    return {
      exceedsCapDistance,
      exceedsCapFare,
      isCapped: fare.isCapped
    }
  }

  getFareBreakdown(distance: number, config: BillingConfig = DEFAULT_BILLING_CONFIG) {
    const items = this.generateBillingItems(distance, config)
    const fare = this.calculateFare(distance, config)
    const subtotal = fare.baseFare + fare.distanceFare
    const savings = fare.isCapped ? (subtotal - fare.totalFare) : 0

    return {
      items,
      subtotal: this.round(subtotal),
      total: fare.totalFare,
      isCapped: fare.isCapped,
      savings: this.round(savings)
    }
  }

  getDistanceRangeDescription(distance: number, config: BillingConfig = DEFAULT_BILLING_CONFIG): string {
    if (distance <= config.baseDistance) {
      return `短程 (${distance.toFixed(1)}km ≤ ${config.baseDistance}km) - 按起步价计费`
    } else if (distance >= config.capDistance) {
      return `远程 (${distance.toFixed(1)}km ≥ ${config.capDistance}km) - 按封顶价计费`
    } else {
      return `常规 (${config.baseDistance}km < ${distance.toFixed(1)}km < ${config.capDistance}km) - 按里程计费`
    }
  }

  getPricePerKm(distance: number, config: BillingConfig = DEFAULT_BILLING_CONFIG): number {
    const fare = this.calculateFare(distance, config)
    if (distance === 0) return 0
    return this.round(fare.totalFare / distance)
  }

  getEffectiveRate(distance: number, config: BillingConfig = DEFAULT_BILLING_CONFIG): {
    nominalRate: number
    effectiveRate: number
    discount: number
  } {
    const fare = this.calculateFare(distance, config)
    const nominalRate = distance > config.baseDistance ? config.perKmRate : 0
    const effectiveRate = distance > config.baseDistance 
      ? this.round(fare.totalFare / distance)
      : this.round(fare.totalFare / config.baseDistance)
    const discount = nominalRate > 0 ? this.round(((nominalRate - effectiveRate) / nominalRate) * 100) : 0

    return {
      nominalRate: config.perKmRate,
      effectiveRate,
      discount
    }
  }

  estimateFareByDistanceRange(config: BillingConfig = DEFAULT_BILLING_CONFIG): Array<{
    distance: number
    totalFare: number
    isCapped: boolean
  }> {
    const testDistances = [3, 5, 10, 20, 30, 50, 60, 80]
    return testDistances.map(d => {
      const fare = this.calculateFare(d, config)
      return {
        distance: d,
        totalFare: fare.totalFare,
        isCapped: fare.isCapped
      }
    })
  }

  getBillingConfigDescription(config: BillingConfig = DEFAULT_BILLING_CONFIG): string[] {
    return [
      `起步价: ¥${config.baseFare} (包含${config.baseDistance}km)`,
      `里程费: ¥${config.perKmRate}/km (超出${config.baseDistance}km后)`,
      `封顶价: ¥${config.capFare} (${config.capDistance}km以上适用)`
    ]
  }

  updateConfig(newConfig: Partial<BillingConfig>): BillingConfig {
    return {
      ...DEFAULT_BILLING_CONFIG,
      ...newConfig
    }
  }
}

export const billingRulesService = new BillingRulesServiceImpl()
