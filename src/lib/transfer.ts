import type { Order, OrderItem } from '../types';
import { recalc } from './checkMath';

/** One dish line picked to move: which order, which line, how many. */
export type TransferPick = { orderId: string; index: number; qty: number };

/** Dishes that can be moved: unpaid orders, not voided. */
export function transferable(orders: Order[]): { order: Order; index: number; item: OrderItem }[] {
  return orders
    .filter((o) => o.payment_status === 'unpaid' && o.status !== 'cancelled')
    .flatMap((o) => o.items.map((item, index) => ({ order: o, index, item })))
    .filter((x) => !x.item.voided);
}

/**
 * Split picked dishes out of their orders.
 * Returns the updated source orders and, per source order, the dishes that move
 * (a line of 3 with qty 1 picked becomes 2 staying + 1 moving).
 */
export function splitForTransfer(
  orders: Order[],
  picks: TransferPick[],
): { sources: { before: Order; after: Order; emptied: boolean }[]; moved: { from: Order; items: OrderItem[] }[] } {
  const sources: { before: Order; after: Order; emptied: boolean }[] = [];
  const moved: { from: Order; items: OrderItem[] }[] = [];

  for (const o of orders) {
    const mine = picks.filter((p) => p.orderId === o.id && p.qty > 0);
    if (!mine.length) continue;
    const staying: OrderItem[] = [];
    const going: OrderItem[] = [];
    o.items.forEach((it, i) => {
      const p = mine.find((x) => x.index === i);
      const take = p ? Math.min(it.qty, Math.max(0, Math.floor(p.qty))) : 0;
      if (take > 0) going.push({ ...it, qty: take, seat: null }); // seat numbers belong to the old table
      if (it.qty - take > 0) staying.push({ ...it, qty: it.qty - take });
    });
    if (!going.length) continue;
    const emptied = staying.filter((x) => !x.voided).length === 0;
    sources.push({ before: o, after: recalc({ ...o, items: staying }), emptied });
    moved.push({ from: o, items: going });
  }
  return { sources, moved };
}
