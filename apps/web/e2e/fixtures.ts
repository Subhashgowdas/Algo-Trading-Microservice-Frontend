import type { BookOrder } from '../src/features/order-book/model';
import type { GttView, OrderView, PlanView } from '../src/features/paper-trading/model';

/** order-service answers for the screens paper cannot produce (GTTs, an order the broker did not answer). */

const AT = '2026-12-23T04:30:00Z';

export function plan(over: Partial<PlanView> = {}): PlanView {
  return {
    id: 901,
    brokerCode: 'ZERODHA',
    instrument: 'NSE:MOCKCO',
    side: 'LONG',
    entryType: 'LIMIT',
    entryPrice: 1500,
    stopPrice: 1450,
    targetPrice: 1600,
    quantity: 5,
    riskAmount: 250,
    status: 'PENDING_ENTRY',
    entryFillPrice: null,
    entryFilledAt: null,
    exitPrice: null,
    exitReason: null,
    closedAt: null,
    realizedPnl: null,
    createdAt: AT,
    checks: [],
    orders: [],
    statusMessage: null,
    exitRequested: false,
    product: 'CNC',
    entryVariety: 'REGULAR',
    entryValidity: 'DAY',
    entryValidityMinutes: null,
    icebergLegs: null,
    gtts: [],
    convertTo: null,
    ...over,
  };
}

export function gtt(over: Partial<GttView> = {}): GttView {
  return {
    id: 71,
    planId: 901,
    brokerCode: 'ZERODHA',
    instrument: 'NSE:MOCKCO',
    role: 'ENTRY',
    side: 'BUY',
    quantity: 5,
    product: 'CNC',
    triggerPrice: 1500,
    limitPrice: 1500,
    targetTrigger: null,
    targetLimit: null,
    lastPrice: 1540,
    state: 'ACTIVE',
    brokerGttId: '123456',
    brokerStatus: 'active',
    message: null,
    firedLeg: null,
    deleteRequested: false,
    createdAt: AT,
    updatedAt: AT,
    ...over,
  };
}

export function entryOrder(over: Partial<OrderView> = {}): OrderView {
  return {
    id: 5001,
    role: 'ENTRY',
    side: 'BUY',
    type: 'LIMIT',
    quantity: 5,
    limitPrice: 1500,
    triggerPrice: null,
    status: 'UNKNOWN',
    fillPrice: null,
    filledAt: null,
    tag: 'ATMOCK0001',
    brokerOrderId: null,
    statusMessage: null,
    cancelRequested: false,
    modifyCount: 0,
    changePending: false,
    ...over,
  };
}

export function bookOrder(over: Partial<BookOrder> = {}): BookOrder {
  return {
    id: 5001,
    planId: 901,
    brokerCode: 'ZERODHA',
    instrument: 'NSE:MOCKCO',
    role: 'ENTRY',
    side: 'BUY',
    type: 'LIMIT',
    quantity: 5,
    filledQuantity: 0,
    limitPrice: 1500,
    triggerPrice: null,
    averagePrice: null,
    status: 'UNKNOWN',
    brokerStatus: null,
    statusMessage: null,
    tag: 'ATMOCK0001',
    brokerOrderId: null,
    variety: 'REGULAR',
    product: 'CNC',
    validity: 'DAY',
    validityMinutes: null,
    viaGtt: false,
    cancelRequested: false,
    changePending: false,
    modifyCount: 0,
    createdAt: AT,
    sentAt: AT,
    filledAt: null,
    updatedAt: AT,
    planStatus: 'PENDING_ENTRY',
    planSide: 'LONG',
    planExitRequested: false,
    ...over,
  };
}
