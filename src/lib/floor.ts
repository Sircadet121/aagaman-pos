import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FloorTable, Landmark, Order, Seating, TableShape, TableStatus } from '../types';

export const FLOOR_W = 1000;
export const FLOOR_H = 640;

/** Size of each table shape on the floor canvas. */
export const SHAPE_SIZE: Record<TableShape, { w: number; h: number }> = {
  round: { w: 86, h: 86 },
  square: { w: 96, h: 96 },
  rect: { w: 196, h: 96 },
};

/** Subtle landmarks drawn behind the tables. Editable in "Edit floor". */
export const DEFAULT_ZONES: Landmark[] = [
  { id: 'z-kitchen', label: 'Kitchen', x: 830, y: 40, w: 140, h: 150, solid: true },
  { id: 'z-counter', label: 'Counter', x: 830, y: 240, w: 140, h: 110, solid: true },
  { id: 'z-entrance', label: 'Entrance', x: 830, y: 540, w: 140, h: 70 },
];

export const LANDMARK_PRESETS = ['Kitchen', 'Bar', 'Counter', 'Entrance', 'Toilets', 'Outdoor', 'Window', 'Pass'];

/** Keep a dragged landmark inside the floor, on the 10-point grid. */
export function snapBox(w: number, h: number, x: number, y: number): { x: number; y: number } {
  const snap = (v: number) => Math.round(v / 10) * 10;
  return { x: Math.min(FLOOR_W - w, Math.max(0, snap(x))), y: Math.min(FLOOR_H - h, Math.max(0, snap(y))) };
}

// Placeholder layout: swap for Aagaman's real floor plan in "Edit floor plan".
export const DEFAULT_LAYOUT: FloorTable[] = [
  { no: 1, seats: 2, shape: 'round', x: 50, y: 60 },
  { no: 2, seats: 2, shape: 'round', x: 50, y: 190 },
  { no: 3, seats: 2, shape: 'round', x: 50, y: 320 },
  { no: 4, seats: 2, shape: 'round', x: 50, y: 450 },
  { no: 5, seats: 4, shape: 'square', x: 220, y: 50 },
  { no: 6, seats: 4, shape: 'square', x: 350, y: 50 },
  { no: 7, seats: 6, shape: 'rect', x: 480, y: 50 },
  { no: 8, seats: 4, shape: 'square', x: 220, y: 250 },
  { no: 9, seats: 4, shape: 'square', x: 350, y: 250 },
  { no: 10, seats: 4, shape: 'square', x: 480, y: 250 },
  { no: 11, seats: 4, shape: 'square', x: 610, y: 250 },
  { no: 12, seats: 8, shape: 'rect', x: 350, y: 450 },
];

/** Solid, bright tile colours (white text on everything except available). */
export const STATUS_STYLE: Record<TableStatus, { label: string; color: string; fill: string; text: string }> = {
  free: { label: 'Available', color: '#C9CDD4', fill: '#E9EBEF', text: '#4B5563' },
  seated: { label: 'Seated', color: '#2F80ED', fill: '#2F80ED', text: '#FFFFFF' },
  ordered: { label: 'Ordered', color: '#3D4451', fill: '#3D4451', text: '#FFFFFF' },
  late: { label: 'Waiting 25m+', color: '#E5484D', fill: '#E5484D', text: '#FFFFFF' },
  ready: { label: 'Food ready', color: '#22A45D', fill: '#22A45D', text: '#FFFFFF' },
  bill: { label: 'Check', color: '#F5A623', fill: '#F5A623', text: '#FFFFFF' },
};

/** A kitchen order older than this turns the table red. */
export const LATE_AFTER_MIN = 25;

/** "0:20" style timer (hours:minutes), like the elapsed time on a docket. */
export function elapsed(iso: string, now = Date.now()): string {
  const mins = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
  return `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, '0')}`;
}

/** Orders that still belong to a table's current visit. */
export function activeTableOrders(orders: Order[], tableNo: number): Order[] {
  return orders.filter(
    (o) =>
      o.table_no === tableNo &&
      o.status !== 'cancelled' &&
      (o.payment_status === 'unpaid' || o.status !== 'completed'),
  );
}

export function tableStatus(orders: Order[], tableNo: number, seating?: Seating, now = Date.now()): TableStatus {
  const active = activeTableOrders(orders, tableNo);
  if (!active.length) return seating ? 'seated' : 'free';
  // Docket system: once dockets are sent the table is "Ordered" until the bill is printed ("Check") or paid.
  void now;
  if (active.some((o) => o.status !== 'completed')) return 'ordered';
  return 'bill'; // bill printed, waiting for payment
}

/** Keep a dragged table inside the floor and on a 10-point grid. */
export function snapPosition(t: FloorTable, x: number, y: number): { x: number; y: number } {
  const { w, h } = SHAPE_SIZE[t.shape];
  const snap = (v: number) => Math.round(v / 10) * 10;
  return {
    x: Math.min(FLOOR_W - w, Math.max(0, snap(x))),
    y: Math.min(FLOOR_H - h, Math.max(0, snap(y))),
  };
}

export function nextTableNo(layout: FloorTable[]): number {
  return layout.reduce((m, t) => Math.max(m, t.no), 0) + 1;
}

const KEY = 'aagaman.floorLayout.v2'; // v2: new tidy default layout

export async function loadLayout(): Promise<FloorTable[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed) && parsed.every((t) => typeof t?.no === 'number' && SHAPE_SIZE[t?.shape as TableShape])) {
      return parsed;
    }
  } catch {
    // fall through to default
  }
  return DEFAULT_LAYOUT;
}

const ZONES_KEY = 'aagaman.floorZones.v1';

export async function loadZones(): Promise<Landmark[]> {
  try {
    const raw = await AsyncStorage.getItem(ZONES_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed) && parsed.every((z) => typeof z?.label === 'string' && typeof z?.x === 'number')) return parsed;
  } catch {
    // fall through
  }
  return DEFAULT_ZONES;
}

export async function saveZones(zones: Landmark[]): Promise<void> {
  try {
    await AsyncStorage.setItem(ZONES_KEY, JSON.stringify(zones));
  } catch {
    // won't persist
  }
}

export async function saveLayout(layout: FloorTable[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(layout));
  } catch {
    // layout just won't persist
  }
}
