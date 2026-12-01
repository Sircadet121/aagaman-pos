import type { Discount, Order, OrderItem } from '../types';
import { round2 } from './money';

/** What a line actually costs: voided and comped items are $0. */
export const chargedLine = (i: OrderItem) => (i.voided || i.comped ? 0 : round2(i.qty * i.unit_price));

export const subtotalOf = (items: OrderItem[]) => round2(items.reduce((s, i) => s + chargedLine(i), 0));

/** Dollar amount a discount takes off, never more than the subtotal. */
export function discountAmount(subtotal: number, kind: Discount['kind'], value: number): number {
  if (!(value > 0)) return 0;
  const raw = kind === 'percent' ? (subtotal * Math.min(value, 100)) / 100 : value;
  return round2(Math.min(subtotal, raw));
}

/** Recalculate an order's total after voids, comps or a discount. */
export function recalc(order: Order): Order {
  const subtotal = subtotalOf(order.items);
  const d = order.discount;
  const amount = d ? discountAmount(subtotal, d.kind, d.value) : 0;
  return { ...order, discount: d ? { ...d, amount } : d, total: round2(subtotal - amount) };
}

/**
 * Spread one discount across a table's orders (a check can span several kitchen orders).
 * Percent discounts apply to each order; dollar discounts fill from the newest order back.
 */
export function distributeDiscount(orders: Order[], d: Omit<Discount, 'amount'>): Order[] {
  if (d.kind === 'percent') return orders.map((o) => recalc({ ...o, discount: { ...d, amount: 0 } }));
  let left = d.value;
  const newestFirst = [...orders].sort((a, b) => b.order_no - a.order_no);
  const out = new Map<string, Order>();
  for (const o of newestFirst) {
    const sub = subtotalOf(o.items);
    const take = round2(Math.min(sub, Math.max(0, left)));
    left = round2(left - take);
    out.set(o.id, take > 0 ? recalc({ ...o, discount: { ...d, kind: 'amount', value: take, amount: take } }) : o);
  }
  return orders.map((o) => out.get(o.id)!);
}

/** Several orders shown/charged as one check (e.g. everything on Table 5). */
export function combineOrders(list: Order[]): Order | null {
  if (!list.length) return null;
  const sorted = [...list].sort((a, b) => a.order_no - b.order_no);
  const first = sorted[0];
  return {
    ...first,
    items: sorted.flatMap((o) => o.items),
    total: round2(sorted.reduce((s, o) => s + o.total, 0)),
    discount: sorted.some((o) => o.discount?.amount)
      ? { ...(sorted.find((o) => o.discount)!.discount as Discount), amount: round2(sorted.reduce((s, o) => s + (o.discount?.amount ?? 0), 0)) }
      : null,
    payment_status: sorted.every((o) => o.payment_status === 'paid') ? 'paid' : 'unpaid',
    payment_method: sorted.find((o) => o.payment_method)?.payment_method ?? null,
    tip: round2(sorted.reduce((s, o) => s + (o.tip ?? 0), 0)),
    surcharge: round2(sorted.reduce((s, o) => s + (o.surcharge ?? 0), 0)),
    payments: sorted.flatMap((o) => o.payments ?? []),
  };
}
