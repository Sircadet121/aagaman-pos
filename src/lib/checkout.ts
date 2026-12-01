/**
 * Checkout maths: tips, card surcharge, split bills and split payments.
 * All amounts in dollars, rounded to cents. Prices already include GST.
 */
import type { Order, OrderItem, Payment } from '../types';
import { chargedLine } from './checkMath';
import { round2 } from './money';

export type TipChoice = { kind: 'none' } | { kind: 'percent'; value: number } | { kind: 'amount'; value: number };

export function tipAmount(base: number, t: TipChoice): number {
  if (t.kind === 'none' || !(t.value > 0)) return 0;
  return round2(t.kind === 'percent' ? (base * Math.min(t.value, 100)) / 100 : Math.min(t.value, 10000));
}

export const surchargeFor = (amount: number, pct: number) => (pct > 0 ? round2((amount * Math.min(pct, 10)) / 100) : 0);

/** What's left to pay towards food + tip after the payments so far. */
export function remainingDue(totalWithTip: number, payments: Pick<Payment, 'amount'>[]): number {
  return Math.max(0, round2(totalWithTip - payments.reduce((t, p) => t + p.amount, 0)));
}

/** Next equal share: remaining split over the parts not yet paid (last part takes the leftover cents). */
export function equalShare(remaining: number, partsLeft: number): number {
  if (partsLeft <= 1) return round2(remaining);
  return round2(Math.floor((remaining / partsLeft) * 100) / 100);
}

/** Cash: suggested notes to hand over (exact, next $5/$10/$20/$50/$100). */
export function cashSuggestions(due: number): number[] {
  const out = [round2(due)];
  for (const step of [5, 10, 20, 50, 100]) {
    const v = Math.ceil(due / step) * step;
    if (v > due + 0.001 && !out.includes(v)) out.push(v);
  }
  return out.slice(0, 5);
}

/** Amount per seat (dishes without a seat are "Shared"). Voided/comped dishes are $0. */
export function seatTotals(items: OrderItem[]): { seat: number | null; amount: number }[] {
  const m = new Map<number | null, number>();
  for (const i of items) {
    if (i.voided) continue;
    const k = i.seat ?? null;
    m.set(k, round2((m.get(k) ?? 0) + chargedLine(i)));
  }
  return [...m.entries()]
    .sort((a, b) => (a[0] ?? 999) - (b[0] ?? 999))
    .map(([seat, amount]) => ({ seat, amount }));
}

/** Share of a discount for part of a bill (keeps split-by-seat/item fair when a discount was given). */
export const proportional = (part: number, subtotal: number, discount: number) =>
  subtotal > 0 ? round2(part - (discount * part) / subtotal) : part;

/** "Card $40.00 + Cash $20.00" */
export function methodSummary(payments: Payment[]): string {
  const by = new Map<string, number>();
  for (const p of payments) by.set(p.method, round2((by.get(p.method) ?? 0) + p.amount + p.surcharge));
  if (by.size === 1) return [...by.keys()][0];
  return [...by.entries()].map(([k, v]) => `${k} $${v.toFixed(2)}`).join(' + ');
}

/** Totals for a check made of several orders (tip/surcharge sit on the first order). */
export function checkTotals(orders: Order[]) {
  const food = round2(orders.reduce((t, o) => t + o.total, 0));
  const tip = round2(orders.reduce((t, o) => t + (o.tip ?? 0), 0));
  const surcharge = round2(orders.reduce((t, o) => t + (o.surcharge ?? 0), 0));
  return { food, tip, surcharge, charged: round2(food + tip + surcharge) };
}
