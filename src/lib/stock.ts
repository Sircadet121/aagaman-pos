import type { MenuItem, OrderItem } from '../types';

/** Dishes with a count set (stock is a number) — null/undefined means unlimited. */
export const tracked = (m: MenuItem) => typeof m.stock === 'number';

/** How many more of this dish can still be added, given what's already in the cart. */
export function remaining(m: MenuItem, inCart = 0): number {
  return tracked(m) ? Math.max(0, (m.stock as number) - inCart) : Number.POSITIVE_INFINITY;
}

/**
 * Take sold dishes off the counts (or put them back with sign = -1, e.g. after a void).
 * A dish that reaches 0 is switched to sold out; one that goes back above 0 comes back on.
 */
export function applyStock(menu: MenuItem[], items: Pick<OrderItem, 'item_id' | 'qty' | 'voided'>[], sign: 1 | -1 = 1): { menu: MenuItem[]; soldOut: string[] } {
  const used: Record<string, number> = {};
  for (const i of items) if (!i.voided) used[i.item_id] = (used[i.item_id] ?? 0) + i.qty;
  const soldOut: string[] = [];
  let changed = false;
  const next = menu.map((m) => {
    if (!tracked(m) || !used[m.id]) return m;
    changed = true;
    const stock = Math.max(0, (m.stock as number) - sign * used[m.id]);
    if (stock === 0 && m.available) soldOut.push(m.name);
    return { ...m, stock, available: stock > 0 ? (sign === -1 ? true : m.available) : false };
  });
  return { menu: changed ? next : menu, soldOut };
}
