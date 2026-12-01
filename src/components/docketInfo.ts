import { routeItems } from '../lib/printers';
import { useStore } from '../lib/store';
import type { Order } from '../types';

/** Which docket printers an order's dishes go to, e.g. "Food + Drinks". */
export function useDocketNames(order: Order): string {
  const { stations, menu } = useStore();
  const items = order.items.filter((i) => !i.voided);
  return routeItems(items, stations, menu)
    .map((r) => r.station.name)
    .join(' + ');
}
