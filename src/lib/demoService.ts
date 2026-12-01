import type { MenuItem, Order, OrderItem, OrderSource, Seating } from '../types';
import { buildFakeOrder } from './simulator';

/**
 * A believable Friday-night snapshot for showing the app: tables at every stage
 * (just seated, ordered, bill printed) with food and drinks, plus a few online orders.
 * Demo mode only — never written to the live database.
 */
export function buildDemoService(menu: MenuItem[], startNo: number, now = Date.now()) {
  let no = startNo;
  const ago = (min: number) => new Date(now - min * 60000).toISOString();
  const dish = (name: string, qty = 1, extra: Partial<OrderItem> = {}): OrderItem | null => {
    const m = menu.find((x) => x.name.toLowerCase() === name.toLowerCase()) ?? menu.find((x) => x.name.toLowerCase().includes(name.toLowerCase()));
    if (!m) return null;
    const v = m.variants?.length ? m.variants[0] : null;
    return { item_id: m.id, name: m.name, variant: v?.name ?? null, qty, unit_price: v?.price ?? m.price ?? 0, note: null, seat: null, course: null, spice: null, mods: [], ...extra };
  };
  const table = (tableNo: number, guests: number, min: number, status: Order['status'], items: (OrderItem | null)[]): Order => {
    const list = items.filter(Boolean) as OrderItem[];
    return {
      id: `demo-svc-${tableNo}-${no}`,
      order_no: no++,
      source: 'pos',
      table_no: tableNo,
      guests,
      status,
      items: list,
      total: Math.round(list.reduce((t, i) => t + i.qty * i.unit_price, 0) * 100) / 100,
      payment_status: 'unpaid',
      payment_method: null,
      created_at: ago(min),
    } as Order;
  };

  const orders: Order[] = [
    table(5, 4, 12, 'new', [dish('Mango Lassi', 2), dish('Everest Beer', 2), dish('Jhol Momos', 2), dish('Butter Chicken', 1, { spice: 'Medium', seat: 1 }), dish('Rogan Josh', 1, { seat: 2 }), dish('Garlic Naan', 3), dish('Saffron Rice', 2)]),
    table(8, 4, 31, 'new', [dish('Soft Drink', 3), dish('Chicken Tikka', 1), dish('Goat Curry', 2, { spice: 'Hot', note: 'Extra gravy' }), dish('Butter Naan', 4)]),
    table(7, 6, 22, 'new', [dish('House Wine (glass)', 4), dish('Onion Bhaji', 2), dish('Papadums', 2), dish('Butter Chicken', 2), dish('Palak Paneer', 1), dish('Biryani', 2), dish('Garlic Naan', 4)]),
    table(12, 8, 58, 'completed', [dish('Everest Beer', 6), dish('Classic Momos', 2), dish('Lamb Chops', 2), dish('Butter Chicken', 2), dish('Dal', 2), dish('Garlic Naan', 6), dish('Pista Kulfi', 4)]),
    table(3, 2, 6, 'new', [dish('Chilli Momos', 1), dish('Pani Puri', 1)]),
  ];
  const online = (source: Exclude<OrderSource, 'pos'>, min: number, status: Order['status']): Order => ({ ...buildFakeOrder(source, menu, no++), created_at: ago(min), status });
  orders.push(online('ubereats', 4, 'new'), online('doordash', 14, 'new'), online('website', 9, 'new'));

  const seatings: Record<number, Seating> = {};
  for (const o of orders) if (o.table_no) seatings[o.table_no] = { tableNo: o.table_no, guests: o.guests ?? 2, openedAt: ago((Date.now() - new Date(o.created_at).getTime()) / 60000 + 5) };
  seatings[2] = { tableNo: 2, guests: 2, openedAt: ago(3) }; // just sat down, nothing ordered yet
  return { orders, seatings, nextNo: no };
}
