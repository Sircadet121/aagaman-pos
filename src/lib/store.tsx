import * as Haptics from 'expo-haptics';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import type { Payment, AuditEntry, CartLine, Discount, FloorTable, Landmark, MenuItem, Order, OrderSource, OrderStatus, Permission, Seating, StaffMember, Ticket } from '../types';
import { applyStock } from './stock';
import { type Business, type Docket, type PaperWidth, kitchenDocket } from './dockets';
import { DEFAULT_STATIONS, type Station, routeItems, sendToEpson } from './printers';
import { type TransferPick, splitForTransfer } from './transfer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { distributeDiscount, recalc } from './checkMath';
import { can } from './permissions';
import { LOCKOUT_MS, MAX_ATTEMPTS, checkPin, loadStaff, saveStaff } from './staff';
import { IS_LIVE } from './config';
import { DEFAULT_LAYOUT, DEFAULT_ZONES, loadLayout, loadZones, saveLayout, saveZones } from './floor';
import { LOCAL_MENU } from './menu';
import { round2 } from './money';
import { buildFakeOrder } from './simulator';
import { buildDemoService } from './demoService';
import { supabase } from './supabase';

const MENU_KEY = 'aagaman.menu.v1';
const PRINT_KEY = 'aagaman.printing.v1';

export type PrintLogEntry = {
  id: string;
  at: string;
  station: string;
  title: string;
  status: 'printed' | 'preview' | 'failed';
  error?: string;
  docket: Docket;
  width: PaperWidth;
};

export const DEFAULT_BUSINESS: Business = {
  name: 'Aagaman',
  address: 'Indian Nepalese Restaurant · Melbourne VIC',
  phone: '',
  abn: '',
  footer: 'Thank you for dining with us! Dhanyabad.',
};

type ReceiptRequest = { email?: string; phone?: string; marketingOptIn: boolean };
type Result = { ok: true } | { ok: false; error: string };

/** Who is doing an action, and which manager approved it (if a staff member asked). */
export type Auth = { by: StaffMember; approvedBy: StaffMember | null };

type PendingApproval = { perm: Permission; action: string; resolve: (a: Auth | null) => void };

type Store = {
  live: boolean;
  session: Session | null;
  ready: boolean;
  menu: MenuItem[];
  orders: Order[];
  incoming: Order | null;
  dismissIncoming: () => void;
  toast: string | null;
  showToast: (msg: string) => void;

  // current ticket on the register
  ticket: Ticket;
  setTicket: (t: Ticket) => void;
  cart: CartLine[];
  setCart: React.Dispatch<React.SetStateAction<CartLine[]>>;

  // floor plan
  layout: FloorTable[];
  setLayout: (l: FloorTable[]) => void;
  zones: Landmark[];
  setZones: (z: Landmark[]) => void;
  floorEdit: boolean;
  setFloorEdit: (v: boolean) => void;
  seatings: Record<number, Seating>;
  seatTable: (tableNo: number, guests: number) => void;
  clearTable: (tableNo: number) => void;

  // settings
  askOptions: boolean;
  setAskOptions: (v: boolean) => void;

  // staff & permissions
  staff: StaffMember[];
  setStaffList: (list: StaffMember[]) => void;
  currentStaff: StaffMember | null;
  signInStaff: (id: string, pin: string) => Promise<Result>;
  lockScreen: () => void;
  authorize: (perm: Permission, action: string) => Promise<Auth | null>;
  pendingApproval: PendingApproval | null;
  approveWithPin: (pin: string) => Promise<Result>;
  cancelApproval: () => void;
  sheetStack: string[];
  setSheetOpen: (id: string, open: boolean) => void;
  audit: AuditEntry[];
  logAudit: (e: Omit<AuditEntry, 'id' | 'at'>) => void;
  adjustItem: (order: Order, index: number, kind: 'void' | 'comp' | 'undo', reason: string, auth: Auth) => Promise<Order>;
  voidOrder: (order: Order, reason: string, auth: Auth) => Promise<void>;
  applyDiscount: (orders: Order[], d: Omit<Discount, 'amount' | 'by' | 'approvedBy'>, auth: Auth) => Promise<Order[]>;

  transferItems: (fromTable: number, toTable: number, picks: TransferPick[], auth: Auth) => Promise<void>;
  moveTable: (fromTable: number, toTable: number, auth: Auth) => Promise<void>;

  // printing
  stations: Station[];
  setStations: (s: Station[]) => void;
  business: Business;
  setBusiness: (b: Business) => void;
  printOnlineHere: boolean;
  setPrintOnlineHere: (v: boolean) => void;
  printLog: PrintLogEntry[];
  printDocket: (station: Station, docket: Docket) => Promise<PrintLogEntry>;
  printToCounter: (docket: Docket) => Promise<PrintLogEntry | null>;
  reprint: (entry: PrintLogEntry) => Promise<void>;
  printKitchen: (order: Order, kind: 'new' | 'addon' | 'void' | 'move', items?: Order['items'], note?: string) => Promise<void>;

  // menu manager
  saveMenuItem: (item: MenuItem, auth: Auth) => Promise<Result>;
  removeMenuItem: (id: string, auth: Auth) => Promise<Result>;
  setSoldOut: (id: string, soldOut: boolean) => Promise<void>;
  setStock: (id: string, stock: number | null) => Promise<void>;

  signIn: (email: string, password: string) => Promise<Result>;
  signOut: () => Promise<void>;
  placeOrder: (lines: CartLine[], opts: { paymentMethod: string | null; ticket: Ticket }) => Promise<Order | null>;
  updateStatus: (order: Order, status: OrderStatus) => Promise<void>;
  payOrders: (orders: Order[], method: string) => Promise<Order[]>;
  completePayment: (orders: Order[], p: { payments: Payment[]; tip: number; summary: string; closeTable?: boolean }) => Promise<Order[]>;
  simulate: (source: Exclude<OrderSource, 'pos'>) => Promise<void>;
  loadDemoService: () => void;
  clearDemoData: () => void;
  sendReceipt: (orders: Order[], req: ReceiptRequest) => Promise<Result>;
};

const Ctx = createContext<Store | null>(null);

export const useStore = () => {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside <StoreProvider>');
  return s;
};

function upsert(list: Order[], o: Order): Order[] {
  const i = list.findIndex((x) => x.id === o.id);
  if (i === -1) return [o, ...list];
  const next = list.slice();
  next[i] = o;
  return next;
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!IS_LIVE);
  const [menu, setMenu] = useState<MenuItem[]>(LOCAL_MENU);
  const [orders, setOrders] = useState<Order[]>([]);
  const [incoming, setIncoming] = useState<Order | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [ticket, setTicket] = useState<Ticket>({ kind: 'takeaway' });
  const [cart, setCart] = useState<CartLine[]>([]);
  const [layout, setLayoutState] = useState<FloorTable[]>(DEFAULT_LAYOUT);
  const [seatings, setSeatings] = useState<Record<number, Seating>>({});
  const [zones, setZonesState] = useState<Landmark[]>(DEFAULT_ZONES);
  const [floorEdit, setFloorEdit] = useState(false);
  const [stations, setStationsState] = useState<Station[]>(DEFAULT_STATIONS);
  const [business, setBusinessState] = useState<Business>(DEFAULT_BUSINESS);
  const [printOnlineHere, setPrintOnlineHereState] = useState(true);
  const [printLog, setPrintLog] = useState<PrintLogEntry[]>([]);
  const [askOptions, setAskOptions] = useState(true);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [currentStaff, setCurrentStaff] = useState<StaffMember | null>(null);
  const [pendingApproval, setPendingApproval] = useState<PendingApproval | null>(null);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [sheetStack, setSheetStack] = useState<string[]>([]);
  const setSheetOpen = useCallback((id: string, open: boolean) => {
    setSheetStack((st) => (open ? [...st.filter((x) => x !== id), id] : st.filter((x) => x !== id)));
  }, []);
  const attempts = useRef<Record<string, { count: number; until: number }>>({});
  const nextDemoNo = useRef(1001);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const announce = useCallback((o: Order) => {
    if (o.source === 'pos') return;
    setIncoming(o);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, []);

  useEffect(() => {
    loadLayout().then(setLayoutState);
    loadZones().then(setZonesState);
    AsyncStorage.getItem(PRINT_KEY)
      .then((raw) => {
        const p = raw ? JSON.parse(raw) : null;
        if (Array.isArray(p?.stations) && p.stations.length) {
          // Older versions had Kitchen/Tandoor/Bar; if none of those were connected to a real printer, switch to Food/Drinks
          const oldDefaults = p.stations.some((s: Station) => s.id === 'tandoor') && p.stations.every((s: Station) => s.driver === 'preview');
          if (!oldDefaults) setStationsState(p.stations);
        }
        if (p?.business?.name) setBusinessState({ ...DEFAULT_BUSINESS, ...p.business });
        if (typeof p?.printOnlineHere === 'boolean') setPrintOnlineHereState(p.printOnlineHere);
      })
      .catch(() => {});
    loadStaff().then(setStaff);
    if (!IS_LIVE) {
      // Demo mode: menu edits are kept on this iPad
      AsyncStorage.getItem(MENU_KEY)
        .then((raw) => {
          const saved = raw ? JSON.parse(raw) : null;
          if (Array.isArray(saved) && saved.length && saved.every((m) => m?.id && m?.name && m?.category)) {
            // keep this iPad's edits, but bring in whole categories added in an app update (e.g. Drinks)
            const cats = new Set(saved.map((m: MenuItem) => m.category));
            setMenu([...saved, ...LOCAL_MENU.filter((m) => !cats.has(m.category))]);
          }
        })
        .catch(() => {});
    }
  }, []);

  const setStaffList = useCallback((list: StaffMember[]) => {
    setStaff(list);
    saveStaff(list);
    setCurrentStaff((cur) => (cur ? list.find((m) => m.id === cur.id && m.active) ?? null : cur));
  }, []);

  /** PIN check with a 30-second lockout after 5 wrong tries (per person). */
  const tryPin = useCallback(async (member: StaffMember, pin: string): Promise<Result> => {
    const a = attempts.current[member.id] ?? { count: 0, until: 0 };
    if (Date.now() < a.until) return { ok: false, error: `Too many wrong PINs. Try again in ${Math.ceil((a.until - Date.now()) / 1000)}s.` };
    if (await checkPin(member, pin)) {
      attempts.current[member.id] = { count: 0, until: 0 };
      return { ok: true };
    }
    const count = a.count + 1;
    attempts.current[member.id] = count >= MAX_ATTEMPTS ? { count: 0, until: Date.now() + LOCKOUT_MS } : { count, until: 0 };
    return { ok: false, error: count >= MAX_ATTEMPTS ? 'Too many wrong PINs. Locked for 30 seconds.' : `Wrong PIN (${MAX_ATTEMPTS - count} tries left)` };
  }, []);

  const signInStaff = useCallback(
    async (id: string, pin: string): Promise<Result> => {
      const m = staff.find((x) => x.id === id && x.active);
      if (!m) return { ok: false, error: 'Unknown staff member' };
      const r = await tryPin(m, pin);
      if (r.ok) setCurrentStaff(m);
      return r;
    },
    [staff, tryPin],
  );

  const lockScreen = useCallback(() => {
    setCurrentStaff(null);
    setCart([]);
  }, []);

  const logAudit = useCallback((e: Omit<AuditEntry, 'id' | 'at'>) => {
    const entry: AuditEntry = { ...e, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, at: new Date().toISOString() };
    setAudit((list) => [entry, ...list].slice(0, 500));
    supabase?.from('audit_log').insert({
      action: entry.action, detail: entry.detail, amount: entry.amount ?? null,
      staff_name: entry.by, approved_by: entry.approvedBy ?? null, order_no: entry.orderNo ?? null,
    }).then(() => {}, () => {});
  }, []);

  /** Resolves with who did it (and who approved). Staff without the permission get a manager-PIN prompt. */
  const authorize = useCallback(
    (perm: Permission, action: string): Promise<Auth | null> => {
      if (!currentStaff) return Promise.resolve(null);
      if (can(currentStaff.role, perm)) return Promise.resolve({ by: currentStaff, approvedBy: null });
      return new Promise((resolve) => setPendingApproval({ perm, action, resolve }));
    },
    [currentStaff],
  );

  const approveWithPin = useCallback(
    async (pin: string): Promise<Result> => {
      if (!pendingApproval || !currentStaff) return { ok: false, error: 'Nothing to approve' };
      const managers = staff.filter((m) => m.active && can(m.role, pendingApproval.perm));
      for (const m of managers) {
        if (await checkPin(m, pin)) {
          pendingApproval.resolve({ by: currentStaff, approvedBy: m });
          setPendingApproval(null);
          return { ok: true };
        }
      }
      return { ok: false, error: 'That PIN is not a manager PIN' };
    },
    [pendingApproval, currentStaff, staff],
  );

  const cancelApproval = useCallback(() => {
    pendingApproval?.resolve(null);
    setPendingApproval(null);
  }, [pendingApproval]);

  const setLayout = useCallback((l: FloorTable[]) => {
    setLayoutState(l);
    saveLayout(l);
  }, []);

  const setZones = useCallback((z: Landmark[]) => {
    setZonesState(z);
    saveZones(z);
  }, []);

  const staffRef = useRef<StaffMember | null>(null);
  staffRef.current = currentStaff;
  const ordersRef = useRef<Order[]>([]);
  ordersRef.current = orders;

  // Latest menu for callbacks that shouldn't re-create on every menu change
  const menuRef = useRef(menu);
  menuRef.current = menu;

  /** Live mode: reload the menu (names, prices, sold out, item counts) from the database. */
  const refreshMenu = useCallback(async () => {
    if (!supabase) return;
    const { data: m } = await supabase.from('menu_items').select('*').order('sort');
    if (m?.length) {
      setMenu(
        m.map((r) => ({
          id: r.id,
          category: r.category,
          name: r.name,
          description: r.description,
          price: r.price == null ? undefined : Number(r.price),
          variants: r.variants ?? undefined,
          unit: r.unit ?? undefined,
          tags: r.tags ?? [],
          available: r.available,
          stock: r.stock ?? null,
          docket: r.docket ?? null,
        })),
      );
    }
  }, []);

  /** Take sold dishes off the item counts (sign -1 puts them back, e.g. after a void). */
  const consumeStock = useCallback(
    async (items: { item_id: string; qty: number; voided?: unknown }[], sign: 1 | -1 = 1) => {
      const lines = items.filter((i) => !i.voided).map((i) => ({ item_id: i.item_id, qty: i.qty }));
      if (!lines.length) return;
      if (supabase) {
        await supabase.rpc('use_stock', { p_items: lines, p_sign: sign });
        await refreshMenu();
        return;
      }
      const r = applyStock(menuRef.current, lines, sign);
      if (r.menu === menuRef.current) return;
      menuRef.current = r.menu;
      setMenu(r.menu);
      AsyncStorage.setItem(MENU_KEY, JSON.stringify(r.menu)).catch(() => {});
      if (r.soldOut.length) showToast(`${r.soldOut.join(', ')} now sold out`);
    },
    [refreshMenu, showToast],
  );

  // ---------- printing ----------
  const printSettings = useRef({ stations, business, printOnlineHere });
  printSettings.current = { stations, business, printOnlineHere };
  const savePrinting = (patchObj: Partial<{ stations: Station[]; business: Business; printOnlineHere: boolean }>) => {
    const next = { ...printSettings.current, ...patchObj };
    printSettings.current = next;
    AsyncStorage.setItem(PRINT_KEY, JSON.stringify(next)).catch(() => {});
  };
  const setStations = useCallback((st: Station[]) => {
    setStationsState(st);
    savePrinting({ stations: st });
  }, []);
  const setBusiness = useCallback((b: Business) => {
    setBusinessState(b);
    savePrinting({ business: b });
  }, []);
  const setPrintOnlineHere = useCallback((v: boolean) => {
    setPrintOnlineHereState(v);
    savePrinting({ printOnlineHere: v });
  }, []);

  /** Send one docket to one station's printer (or the preview log), and record it. */
  const printDocket = useCallback(
    async (station: Station, docket: Docket): Promise<PrintLogEntry> => {
      let status: PrintLogEntry['status'] = 'preview';
      let error: string | undefined;
      if (station.driver === 'epson') {
        const r = await sendToEpson(station.ip, docket, station.width, station.copies);
        status = r.ok ? 'printed' : 'failed';
        if (!r.ok) error = r.error;
      }
      const entry: PrintLogEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        at: new Date().toISOString(),
        station: station.name,
        title: docket.title,
        status,
        error,
        docket,
        width: station.width,
      };
      setPrintLog((l) => [entry, ...l].slice(0, 150));
      if (status === 'failed') showToast(`⚠ ${station.name} printer: ${error}`);
      return entry;
    },
    [showToast],
  );

  const printToCounter = useCallback(
    async (docket: Docket) => {
      const st = printSettings.current.stations;
      const counter = st.find((x) => x.enabled && !x.kitchen) ?? st.find((x) => x.enabled);
      return counter ? printDocket(counter, docket) : null;
    },
    [printDocket],
  );

  const reprint = useCallback(
    async (entry: PrintLogEntry) => {
      const st = printSettings.current.stations.find((x) => x.name === entry.station);
      if (st) await printDocket(st, entry.docket);
    },
    [printDocket],
  );

  /** Route an order's dishes to the right kitchen printers (Kitchen, Tandoor, Bar…). */
  const printKitchen = useCallback(
    async (order: Order, kind: 'new' | 'addon' | 'void' | 'move', items?: Order['items'], note?: string) => {
      const list = items ?? order.items;
      const routes = routeItems(list, printSettings.current.stations, menuRef.current);
      for (const r of routes) {
        await printDocket(
          r.station,
          kitchenDocket(order, r.items, { station: r.station.name, kind, server: order.source === 'pos' ? staffRef.current?.name : undefined, note, width: r.station.width }),
        );
      }
      if (routes.length && kind !== 'void') showToast(`Docket → ${routes.map((r) => r.station.name).join(', ')}`);
    },
    [printDocket, showToast],
  );

  // Live mode: auth session
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  // Live mode: load menu + today's orders, then subscribe to new/updated orders
  useEffect(() => {
    if (!supabase || !session) return;
    const sb = supabase;
    let cancelled = false;

    (async () => {
      await refreshMenu();
      const since = new Date();
      since.setHours(0, 0, 0, 0);
      const { data: o } = await sb
        .from('orders')
        .select('*')
        .gte('created_at', since.toISOString())
        .order('created_at', { ascending: false });
      if (!cancelled && o) setOrders(o.map(normalise));
    })();

    const channel = sb
      .channel('orders-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, (payload) => {
        if (payload.eventType === 'DELETE') return;
        const o = normalise(payload.new as Order);
        setOrders((list) => upsert(list, o));
        if (payload.eventType === 'INSERT') {
          announce(o);
          refreshMenu(); // website/QR orders change item counts on the server
          if (o.source !== 'pos' && printSettings.current.printOnlineHere) printKitchen(o, 'new');
        }
      })
      .subscribe();

    return () => {
      cancelled = true;
      sb.removeChannel(channel);
    };
  }, [session, announce, refreshMenu, printKitchen]);

  const signIn = useCallback(async (email: string, password: string): Promise<Result> => {
    if (!supabase) return { ok: true };
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    return error ? { ok: false, error: error.message } : { ok: true };
  }, []);

  const signOut = useCallback(async () => {
    await supabase?.auth.signOut();
  }, []);

  const seatTable = useCallback((tableNo: number, guests: number) => {
    setSeatings((s) => ({ ...s, [tableNo]: { tableNo, guests, openedAt: s[tableNo]?.openedAt ?? new Date().toISOString() } }));
  }, []);

  const clearTable = useCallback((tableNo: number) => {
    setSeatings((s) => {
      const next = { ...s };
      delete next[tableNo];
      return next;
    });
  }, []);

  /** Save a new order (database in live mode, memory in demo mode). */
  const insertOrder = useCallback(async (base: Omit<Order, 'id' | 'order_no' | 'created_at'>): Promise<Order | null> => {
    let saved: Order;
    if (supabase) {
      const { data, error } = await supabase.from('orders').insert(base).select().single();
      if (error || !data) return null;
      saved = normalise(data);
    } else {
      saved = { ...base, id: `demo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, order_no: nextDemoNo.current++, created_at: new Date().toISOString() };
    }
    setOrders((list) => upsert(list, saved));
    return saved;
  }, []);

  const placeOrder = useCallback(
    async (lines: CartLine[], opts: { paymentMethod: string | null; ticket: Ticket }): Promise<Order | null> => {
      const items = lines.map((l) => ({
        item_id: l.itemId,
        name: l.name,
        variant: l.variant ?? null,
        qty: l.qty,
        unit_price: l.unitPrice,
        note: l.note?.trim() || null,
        seat: l.seat ?? null,
        course: l.course ?? null,
        spice: l.spice ?? null,
        mods: l.mods,
      }));
      const total = round2(items.reduce((s, i) => s + i.qty * i.unit_price, 0));
      const t = opts.ticket;
      const base = {
        source: 'pos' as const,
        table_no: t.kind === 'table' ? t.tableNo : null,
        guests: t.kind === 'table' ? t.guests : null,
        status: 'new' as const,
        items,
        total,
        payment_status: opts.paymentMethod ? ('paid' as const) : ('unpaid' as const),
        payment_method: opts.paymentMethod,
      };

      let saved: Order;
      if (supabase) {
        const { data, error } = await supabase.from('orders').insert(base).select().single();
        if (error || !data) return null;
        saved = normalise(data);
      } else {
        saved = { ...base, id: `demo-${Date.now()}`, order_no: nextDemoNo.current++, created_at: new Date().toISOString() };
      }
      const isAddon =
        !!saved.table_no &&
        ordersRef.current.some((o) => o.id !== saved.id && o.table_no === saved.table_no && o.status !== 'cancelled' && (o.payment_status === 'unpaid' || o.status !== 'completed'));
      setOrders((list) => upsert(list, saved));
      consumeStock(items);
      printKitchen(saved, isAddon ? 'addon' : 'new');
      return saved;
    },
    [consumeStock, printKitchen],
  );

  const patch = useCallback(async (order: Order, changes: Partial<Order>) => {
    setOrders((list) => upsert(list, { ...order, ...changes })); // optimistic
    if (supabase) {
      const { error } = await supabase.from('orders').update(changes).eq('id', order.id);
      if (error) setOrders((list) => upsert(list, order)); // roll back
    }
  }, []);

  const updateStatus = useCallback((order: Order, status: OrderStatus) => patch(order, { status }), [patch]);

  const payOrders = useCallback(
    async (list: Order[], method: string): Promise<Order[]> => {
      const unpaid = list.filter((o) => o.payment_status === 'unpaid');
      await Promise.all(unpaid.map((o) => patch(o, { payment_status: 'paid', payment_method: method })));
      return list.map((o) => (o.payment_status === 'unpaid' ? { ...o, payment_status: 'paid' as const, payment_method: method } : o));
    },
    [patch],
  );

  /** Close a check: every order paid; tip, card surcharge and the payment breakdown sit on the first order. */
  const completePayment = useCallback(
    async (list: Order[], p: { payments: Payment[]; tip: number; summary: string; closeTable?: boolean }): Promise<Order[]> => {
      const sorted = [...list].sort((a, b) => a.order_no - b.order_no);
      const surcharge = round2(p.payments.reduce((t, x) => t + x.surcharge, 0));
      const out: Order[] = [];
      for (const [i, o] of sorted.entries()) {
        const changes: Partial<Order> =
          i === 0
            ? { payment_status: 'paid', payment_method: p.summary, tip: round2(p.tip), surcharge, payments: p.payments }
            : { payment_status: 'paid', payment_method: p.summary };
        // Dine-in: paying the bill means the guests are leaving, so the table's orders are finished
        if (p.closeTable && o.table_no && o.status !== 'cancelled') changes.status = 'completed';
        await patch(o, changes);
        out.push({ ...o, ...changes });
      }
      const by = staffRef.current?.name;
      if (by && (p.tip || surcharge)) logAudit({ action: 'Payment', detail: `${p.summary}${p.tip ? ` · tip $${p.tip.toFixed(2)}` : ''}${surcharge ? ` · surcharge $${surcharge.toFixed(2)}` : ''}`, amount: round2(sorted.reduce((t, o) => t + o.total, 0) + p.tip + surcharge), by, orderNo: sorted[0]?.order_no ?? null });
      return out;
    },
    [patch, logAudit],
  );

  const adjustItem = useCallback(
    async (order: Order, index: number, kind: 'void' | 'comp' | 'undo', reason: string, auth: Auth): Promise<Order> => {
      const stamp = { by: auth.by.name, approvedBy: auth.approvedBy?.name ?? null, reason, at: new Date().toISOString() };
      const items = order.items.map((it, i) =>
        i !== index ? it : kind === 'void' ? { ...it, voided: stamp, comped: null } : kind === 'comp' ? { ...it, comped: stamp, voided: null } : { ...it, voided: null, comped: null },
      );
      const next = recalc({ ...order, items });
      await patch(order, { items: next.items, total: next.total, discount: next.discount });
      const it = order.items[index];
      if (kind === 'void' && !it.voided) {
        consumeStock([{ item_id: it.item_id, qty: it.qty }], -1);
        if (order.status === 'new' || order.status === 'preparing') printKitchen(order, 'void', [it], reason ? `Reason: ${reason}` : undefined);
      }
      if (kind === 'undo' && it.voided) consumeStock([{ item_id: it.item_id, qty: it.qty }], 1);
      logAudit({
        action: kind === 'void' ? 'Void item' : kind === 'comp' ? 'Comp item' : 'Undo void/comp',
        detail: `${it.qty}× ${it.name}${reason ? ` — ${reason}` : ''}`,
        amount: round2(it.qty * it.unit_price),
        by: auth.by.name,
        approvedBy: auth.approvedBy?.name ?? null,
        orderNo: order.order_no,
      });
      return next;
    },
    [patch, logAudit, consumeStock, printKitchen],
  );

  const voidOrder = useCallback(
    async (order: Order, reason: string, auth: Auth) => {
      await patch(order, { status: 'cancelled', void_reason: reason });
      consumeStock(order.items, -1);
      if (order.status === 'new' || order.status === 'preparing') printKitchen(order, 'void', order.items.filter((i) => !i.voided), `Reason: ${reason}`);
      logAudit({ action: 'Void order', detail: reason, amount: order.total, by: auth.by.name, approvedBy: auth.approvedBy?.name ?? null, orderNo: order.order_no });
    },
    [patch, logAudit, consumeStock, printKitchen],
  );

  const applyDiscount = useCallback(
    async (list: Order[], d: Omit<Discount, 'amount' | 'by' | 'approvedBy'>, auth: Auth): Promise<Order[]> => {
      const full = { ...d, by: auth.by.name, approvedBy: auth.approvedBy?.name ?? null };
      const updated = distributeDiscount(list, full);
      await Promise.all(updated.map((o, i) => (o === list[i] ? null : patch(list[i], { discount: o.discount, total: o.total }))));
      const taken = round2(updated.reduce((s, o) => s + (o.discount?.amount ?? 0), 0));
      logAudit({
        action: 'Discount',
        detail: `${d.kind === 'percent' ? `${d.value}%` : `$${d.value.toFixed(2)}`} off — ${d.reason}`,
        amount: taken,
        by: auth.by.name,
        approvedBy: auth.approvedBy?.name ?? null,
        orderNo: list[0]?.order_no ?? null,
      });
      return updated;
    },
    [patch, logAudit],
  );

  const transferItems = useCallback(
    async (fromTable: number, toTable: number, picks: TransferPick[], auth: Auth) => {
      const fromOrders = orders.filter((o) => o.table_no === fromTable);
      const { sources, moved } = splitForTransfer(fromOrders, picks);
      for (const src of sources) {
        await patch(
          src.before,
          src.emptied
            ? { items: src.after.items, total: src.after.total, discount: src.after.discount, status: 'cancelled', void_reason: `Moved to table ${toTable}` }
            : { items: src.after.items, total: src.after.total, discount: src.after.discount },
        );
      }
      const guests = seatings[toTable]?.guests ?? seatings[fromTable]?.guests ?? null;
      for (const m of moved) {
        const items = m.items;
        const created = await insertOrder({
          source: 'pos',
          table_no: toTable,
          guests,
          status: m.from.status === 'cancelled' ? 'new' : m.from.status,
          items,
          total: round2(items.reduce((t, i) => t + (i.comped ? 0 : i.qty * i.unit_price), 0)),
          payment_status: 'unpaid',
          payment_method: null,
        });
        if (created && (m.from.status === 'new' || m.from.status === 'preparing' || m.from.status === 'ready'))
          printKitchen(created, 'move', items, `From table ${fromTable} to table ${toTable}`);
      }
      if (!seatings[toTable]) seatTable(toTable, guests ?? 1);
      const count = moved.reduce((n, m) => n + m.items.reduce((k, i) => k + i.qty, 0), 0);
      logAudit({
        action: 'Transfer items',
        detail: `${count} item${count === 1 ? '' : 's'} from table ${fromTable} to table ${toTable}: ${moved.flatMap((m) => m.items.map((i) => `${i.qty}× ${i.name}`)).join(', ')}`,
        by: auth.by.name,
        approvedBy: auth.approvedBy?.name ?? null,
        orderNo: moved[0]?.from.order_no ?? null,
      });
    },
    [orders, patch, insertOrder, seatings, seatTable, logAudit, printKitchen],
  );

  const moveTable = useCallback(
    async (fromTable: number, toTable: number, auth: Auth) => {
      const active = orders.filter(
        (o) => o.table_no === fromTable && o.status !== 'cancelled' && (o.payment_status === 'unpaid' || o.status !== 'completed'),
      );
      await Promise.all(active.map((o) => patch(o, { table_no: toTable })));
      const cooking = active.filter((o) => o.status === 'new' || o.status === 'preparing' || o.status === 'ready');
      if (cooking.length)
        printKitchen({ ...cooking[0], table_no: toTable }, 'move', cooking.flatMap((o) => o.items), `Table ${fromTable} moved to table ${toTable}`);
      setSeatings((st) => {
        const next = { ...st };
        if (st[fromTable]) next[toTable] = { ...st[fromTable], tableNo: toTable };
        delete next[fromTable];
        return next;
      });
      logAudit({ action: 'Move table', detail: `Table ${fromTable} → table ${toTable} (${active.length} order${active.length === 1 ? '' : 's'})`, by: auth.by.name, approvedBy: auth.approvedBy?.name ?? null });
    },
    [orders, patch, logAudit, printKitchen],
  );

  const persistMenu = useCallback((next: MenuItem[]) => {
    setMenu(next);
    if (!supabase) AsyncStorage.setItem(MENU_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const saveMenuItem = useCallback(
    async (item: MenuItem, auth: Auth): Promise<Result> => {
      const exists = menu.some((m) => m.id === item.id);
      let next: MenuItem[];
      if (exists) next = menu.map((m) => (m.id === item.id ? item : m));
      else {
        // add after the last dish of the same category (or at the end for a new category)
        const lastIdx = menu.map((m) => m.category).lastIndexOf(item.category);
        next = lastIdx === -1 ? [...menu, item] : [...menu.slice(0, lastIdx + 1), item, ...menu.slice(lastIdx + 1)];
      }
      if (supabase) {
        const rows = next.map((m, i) => ({
          id: m.id, category: m.category, name: m.name, description: m.description,
          price: m.variants?.length ? null : m.price ?? 0, variants: m.variants?.length ? m.variants : null,
          unit: m.unit ?? null, tags: m.tags, sort: i, available: m.available, stock: m.stock ?? null, docket: m.docket ?? null,
        }));
        const { error } = await supabase.from('menu_items').upsert(rows);
        if (error) return { ok: false, error: error.message };
      }
      persistMenu(next);
      logAudit({ action: exists ? 'Edit dish' : 'Add dish', detail: `${item.name} (${item.category})`, by: auth.by.name, approvedBy: auth.approvedBy?.name ?? null });
      return { ok: true };
    },
    [menu, persistMenu, logAudit],
  );

  const removeMenuItem = useCallback(
    async (id: string, auth: Auth): Promise<Result> => {
      const item = menu.find((m) => m.id === id);
      if (!item) return { ok: false, error: 'Dish not found' };
      if (supabase) {
        const { error } = await supabase.from('menu_items').delete().eq('id', id);
        if (error) return { ok: false, error: error.message };
      }
      persistMenu(menu.filter((m) => m.id !== id));
      logAudit({ action: 'Remove dish', detail: `${item.name} (${item.category})`, by: auth.by.name, approvedBy: auth.approvedBy?.name ?? null });
      return { ok: true };
    },
    [menu, persistMenu, logAudit],
  );

  /** "86" a dish — staff can do this during service. */
  const setSoldOut = useCallback(
    async (id: string, soldOut: boolean) => {
      // switching a counted-out dish back on clears its count (unlimited again)
      persistMenu(menu.map((m) => (m.id === id ? { ...m, available: !soldOut, stock: !soldOut && m.stock === 0 ? null : m.stock } : m)));
      if (supabase) {
        const cleared = !soldOut && menu.find((m) => m.id === id)?.stock === 0;
        await supabase.from('menu_items').update({ available: !soldOut, ...(cleared ? { stock: null } : {}) }).eq('id', id);
      }
      const item = menu.find((m) => m.id === id);
      if (item && currentStaff) logAudit({ action: soldOut ? 'Sold out' : 'Back on menu', detail: item.name, by: currentStaff.name });
    },
    [menu, persistMenu, currentStaff, logAudit],
  );

  /** Set (or clear with null) a dish's item count. Any staff member can do this during service. */
  const setStock = useCallback(
    async (id: string, stock: number | null) => {
      const clean = stock === null ? null : Math.max(0, Math.min(999, Math.floor(stock)));
      persistMenu(menuRef.current.map((m) => (m.id === id ? { ...m, stock: clean, available: clean === null ? m.available : clean > 0 } : m)));
      if (supabase) await supabase.from('menu_items').update({ stock: clean, ...(clean === null ? {} : { available: clean > 0 }) }).eq('id', id);
    },
    [persistMenu],
  );

  const simulate = useCallback(
    async (source: Exclude<OrderSource, 'pos'>) => {
      const fake = buildFakeOrder(source, menu, nextDemoNo.current++);
      if (supabase) {
        const { id: _id, order_no: _no, created_at: _c, ...row } = fake;
        await supabase.from('orders').insert(row); // arrives back through the live subscription
        consumeStock(fake.items);
        return;
      }
      setOrders((list) => [fake, ...list]);
      announce(fake);
      consumeStock(fake.items);
      if (printSettings.current.printOnlineHere) printKitchen(fake, 'new');
    },
    [menu, announce, consumeStock, printKitchen],
  );

  /** Demo mode only: fill the floor with a busy service, or wipe it clean before a showcase. */
  const loadDemoService = useCallback(() => {
    if (supabase) return;
    const d = buildDemoService(menu, nextDemoNo.current);
    nextDemoNo.current = d.nextNo;
    setOrders(d.orders);
    setSeatings(d.seatings);
  }, [menu]);
  const clearDemoData = useCallback(() => {
    if (supabase) return;
    setOrders([]);
    setSeatings({});
  }, []);

  const sendReceipt = useCallback(async (list: Order[], req: ReceiptRequest): Promise<Result> => {
    if (!list.length) return { ok: false, error: 'Nothing to send' };
    if (!supabase) {
      await new Promise((r) => setTimeout(r, 600));
      setOrders((all) =>
        list.reduce(
          (acc, o) =>
            upsert(acc, {
              ...o,
              customer_email: req.email ?? o.customer_email,
              customer_phone: req.phone ?? o.customer_phone,
              marketing_opt_in: req.marketingOptIn,
            }),
          all,
        ),
      );
      return { ok: true };
    }
    const { data, error } = await supabase.functions.invoke('send-receipt', {
      body: { order_ids: list.map((o) => o.id), email: req.email, phone: req.phone, marketing_opt_in: req.marketingOptIn, business: { name: business.name, address: business.address, phone: business.phone, abn: business.abn, footer: business.footer } },
    });
    if (error) {
      let msg = error.message;
      try {
        const ctx = (error as { context?: Response }).context;
        if (ctx) msg = (await ctx.json()).error ?? msg;
      } catch {
        // keep generic message
      }
      return { ok: false, error: msg };
    }
    return data?.ok ? { ok: true } : { ok: false, error: data?.error ?? 'Could not send receipt' };
  }, [business]);

  const value = useMemo<Store>(
    () => ({
      live: IS_LIVE,
      session,
      ready,
      menu,
      orders,
      incoming,
      dismissIncoming: () => setIncoming(null),
      toast,
      showToast,
      ticket,
      setTicket,
      cart,
      setCart,
      layout,
      setLayout,
      zones,
      setZones,
      floorEdit,
      setFloorEdit,
      seatings,
      seatTable,
      clearTable,
      askOptions,
      setAskOptions,
      staff,
      setStaffList,
      currentStaff,
      signInStaff,
      lockScreen,
      authorize,
      pendingApproval,
      approveWithPin,
      cancelApproval,
      sheetStack,
      setSheetOpen,
      audit,
      logAudit,
      adjustItem,
      voidOrder,
      applyDiscount,
      transferItems,
      moveTable,
      stations,
      setStations,
      business,
      setBusiness,
      printOnlineHere,
      setPrintOnlineHere,
      printLog,
      printDocket,
      printToCounter,
      reprint,
      printKitchen,
      saveMenuItem,
      removeMenuItem,
      setSoldOut,
      setStock,
      signIn,
      signOut,
      placeOrder,
      updateStatus,
      payOrders,
      completePayment,
      simulate,
      loadDemoService,
      clearDemoData,
      sendReceipt,
    }),
    [session, ready, menu, orders, incoming, toast, showToast, ticket, cart, layout, setLayout, zones, setZones, floorEdit, seatings, seatTable, clearTable, askOptions, staff, setStaffList, currentStaff, signInStaff, lockScreen, authorize, pendingApproval, approveWithPin, cancelApproval, sheetStack, setSheetOpen, audit, logAudit, adjustItem, voidOrder, applyDiscount, transferItems, moveTable, stations, setStations, business, setBusiness, printOnlineHere, setPrintOnlineHere, printLog, printDocket, printToCounter, reprint, printKitchen, saveMenuItem, removeMenuItem, setSoldOut, setStock, signIn, signOut, placeOrder, updateStatus, payOrders, completePayment, simulate, sendReceipt, loadDemoService, clearDemoData],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Postgres numeric comes back as a string — convert to numbers. */
function normalise(o: Order): Order {
  return {
    ...o,
    total: Number(o.total),
    tip: o.tip == null ? null : Number(o.tip),
    surcharge: o.surcharge == null ? null : Number(o.surcharge),
    items: (o.items ?? []).map((i) => ({ ...i, qty: Number(i.qty), unit_price: Number(i.unit_price) })),
  };
}

export { combineOrders } from './checkMath';
