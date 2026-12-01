import type { MenuItem, Order, OrderItem, OrderSource } from '../types';
import { round2 } from './money';

const NAMES = ['Priya S.', 'Liam K.', 'Aarav T.', 'Chloe M.', 'Sita G.', 'Noah W.', 'Mia R.', 'Bikash P.', 'Olivia H.', 'Jack D.'];

function pick<T>(arr: T[], rand: () => number): T {
  return arr[Math.floor(rand() * arr.length)];
}

/** Builds a realistic fake order for the demo (Uber Eats, DoorDash, QR table or website). */
export function fakeOrderItems(menu: MenuItem[], rand: () => number = Math.random): OrderItem[] {
  const mains = menu.filter((m) => ['The Classics', 'Aagaman Signatures', 'Vegetarian / Vegan'].includes(m.category));
  const extras = menu.filter((m) => ['Naan & Roti', 'Rice & Biryani', 'From the Streets'].includes(m.category));
  const pool = [pick(mains, rand), pick(mains, rand), pick(extras, rand), ...(rand() > 0.5 ? [pick(extras, rand)] : [])];

  const lines: OrderItem[] = [];
  for (const m of pool) {
    if (!m) continue;
    const v = m.variants?.length ? pick(m.variants, rand) : undefined;
    const unit = v ? v.price : m.price ?? 0;
    const existing = lines.find((l) => l.item_id === m.id && l.variant === (v?.name ?? null));
    if (existing) existing.qty += 1;
    else lines.push({ item_id: m.id, name: m.name, variant: v?.name ?? null, qty: 1, unit_price: unit });
  }
  return lines;
}

export function buildFakeOrder(
  source: Exclude<OrderSource, 'pos'>,
  menu: MenuItem[],
  orderNo: number,
  rand: () => number = Math.random,
): Order {
  const items = fakeOrderItems(menu, rand);
  return {
    id: `demo-${orderNo}-${Date.now()}`,
    order_no: orderNo,
    source,
    table_no: source === 'qr' ? 1 + Math.floor(rand() * 12) : null,
    customer_name: source === 'qr' ? null : pick(NAMES, rand),
    status: 'new',
    items,
    total: round2(items.reduce((s, i) => s + i.qty * i.unit_price, 0)),
    // Delivery apps pay the restaurant through the platform; QR/website pay at the counter in this demo.
    payment_status: source === 'ubereats' || source === 'doordash' ? 'paid' : 'unpaid',
    payment_method: source === 'ubereats' ? 'Uber Eats' : source === 'doordash' ? 'DoorDash' : null,
    created_at: new Date().toISOString(),
  };
}
