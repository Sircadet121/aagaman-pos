/**
 * Docket layouts for thermal printers.
 * A docket is a list of lines with simple styling (big, bold, inverted, centred). The same lines are
 * drawn on screen (preview) and turned into printer commands (Epson ePOS XML) — so what you see is what prints.
 * 80 mm paper = 48 characters per line, 58 mm = 32.
 */
import type { Order, OrderItem } from '../types';
import { chargedLine, subtotalOf } from './checkMath';
import { gstOf, money, round2 } from './money';

export type DocketLine = {
  text: string;
  align?: 'left' | 'center' | 'right';
  bold?: boolean;
  big?: boolean; // double width + height (header, table number)
  tall?: boolean; // double height only (dish lines in the kitchen)
  invert?: boolean; // white on black (allergies, order type)
  feed?: boolean; // blank line
  rule?: '-' | '=';
};

export type Docket = { title: string; station: string; lines: DocketLine[] };

export type PaperWidth = 80 | 58;
export const colsFor = (w: PaperWidth) => (w === 80 ? 48 : 32);

export type Business = { name: string; address: string; phone: string; abn: string; footer: string; cardSurchargePct?: number };

export const SOURCE_LABEL: Record<Order['source'], string> = {
  pos: 'DINE-IN',
  website: 'ONLINE PICKUP',
  qr: 'QR TABLE',
  ubereats: 'UBER EATS',
  doordash: 'DOORDASH',
};

const COURSE_ORDER = ['Drinks', 'Entrée', 'Main', 'Dessert'];

// ---------- text helpers ----------
export function pad(left: string, right: string, cols: number): string {
  const space = cols - left.length - right.length;
  if (space >= 1) return left + ' '.repeat(space) + right;
  return left.slice(0, Math.max(0, cols - right.length - 1)) + ' ' + right;
}

/** Word-wrap to the paper width (big text uses half the columns). */
export function wrap(text: string, cols: number, indent = ''): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let line = '';
  for (const w of words) {
    const candidate = line ? `${line} ${w}` : w;
    if (candidate.length <= cols) line = candidate;
    else {
      if (line) out.push(line);
      line = (out.length ? indent : '') + w;
      while (line.length > cols) {
        out.push(line.slice(0, cols));
        line = indent + line.slice(cols);
      }
    }
  }
  if (line) out.push(line);
  return out.map((l, i) => (i > 0 && !l.startsWith(indent) ? indent + l : l));
}

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

function header(order: Order, station: string, cols: number, server?: string): DocketLine[] {
  const type =
    order.source === 'pos'
      ? order.table_no
        ? `TABLE ${order.table_no}`
        : 'TAKEAWAY'
      : order.source === 'qr'
        ? `QR · TABLE ${order.table_no ?? '?'}`
        : SOURCE_LABEL[order.source];
  const lines: DocketLine[] = [
    { text: type, align: 'center', big: true, invert: true },
    { text: pad(station.toUpperCase(), `#${order.order_no}`, cols), bold: true },
    { text: pad(when(order.created_at), server ? `Server: ${server}` : '', cols) },
  ];
  const who = [order.guests ? `Guests: ${order.guests}` : '', order.customer_name ? `Name: ${order.customer_name}` : ''].filter(Boolean).join('   ');
  if (who) lines.push({ text: who });
  return lines;
}

function itemBlock(i: OrderItem, cols: number, opts: { strike?: boolean } = {}): DocketLine[] {
  const half = Math.floor(cols / 2);
  const name = `${i.qty} ${i.name.toUpperCase()}`;
  const out: DocketLine[] = wrap(opts.strike ? `VOID ${name}` : name, half, '  ').map((t) => ({ text: t, tall: true, bold: true }));
  const sub = (t: string, extra: Partial<DocketLine> = {}) => wrap(t, cols - 3, '').forEach((x) => out.push({ text: `   ${x}`, ...extra }));
  if (i.variant) sub(`> ${i.variant}`);
  if (i.seat) sub(`> Seat ${i.seat}`);
  if (i.spice) sub(`> ${i.spice}`, { bold: true });
  for (const m of i.mods ?? []) {
    if (m.alert) out.push({ text: ` !! ${m.name.toUpperCase()} !! `, invert: true, bold: true });
    else sub(m.price ? `+ ${m.name.replace(/^Add /, '')}` : `> ${m.name}`);
  }
  if (i.note) sub(`* ${i.note}`, { bold: true });
  if (i.comped && !opts.strike) sub('(comp)');
  return out;
}

/** Kitchen/bar docket. kind: new order, add-on to a table, void, or moved table. */
export function kitchenDocket(
  order: Order,
  items: OrderItem[],
  opts: { station: string; kind?: 'new' | 'addon' | 'void' | 'move'; server?: string; note?: string; width?: PaperWidth },
): Docket {
  const cols = colsFor(opts.width ?? 80);
  const kind = opts.kind ?? 'new';
  const lines: DocketLine[] = [];
  if (kind === 'void') lines.push({ text: '*** VOID ***', align: 'center', big: true });
  if (kind === 'addon') lines.push({ text: '+ ADD-ON +', align: 'center', big: true });
  if (kind === 'move') lines.push({ text: '>> MOVED <<', align: 'center', big: true });
  lines.push(...header(order, opts.station, cols, opts.server));
  if (opts.note) lines.push({ text: opts.note, bold: true });
  lines.push({ text: '', rule: '=' });

  const live = kind === 'void' ? items : items.filter((i) => !i.voided);
  const courses = [...COURSE_ORDER, ...Array.from(new Set(live.map((i) => i.course ?? '').filter((c) => c && !COURSE_ORDER.includes(c))))];
  const groups = courses.map((c) => ({ c, list: live.filter((i) => (i.course ?? 'Main') === c) })).filter((g) => g.list.length);
  groups.forEach((g, gi) => {
    if (groups.length > 1 || kind !== 'void') lines.push({ text: `-- ${g.c.toUpperCase()} --`, align: 'center', bold: true });
    g.list.forEach((i) => lines.push(...itemBlock(i, cols, { strike: kind === 'void' })));
    if (gi < groups.length - 1) lines.push({ text: '', feed: true });
  });

  const count = live.reduce((n, i) => n + i.qty, 0);
  lines.push({ text: '', rule: '-' });
  lines.push({ text: pad(`${count} item${count === 1 ? '' : 's'}`, kind === 'void' ? 'DO NOT MAKE' : '', cols), bold: true });
  const title = `${kind === 'void' ? 'VOID' : kind === 'addon' ? 'Add-on' : kind === 'move' ? 'Moved' : 'Order'} #${order.order_no}`;
  return { title, station: opts.station, lines };
}

function money2(n: number) {
  return money(n);
}

function priceLines(items: OrderItem[], cols: number): DocketLine[] {
  const out: DocketLine[] = [];
  for (const i of items.filter((x) => !x.voided)) {
    const left = `${i.qty} x ${i.name}${i.variant ? ` (${i.variant})` : ''}`;
    const right = i.comped ? 'COMP' : money2(chargedLine(i));
    const wrapped = wrap(left, cols - right.length - 1, '    ');
    wrapped.forEach((t, k) => out.push({ text: k === 0 ? pad(t, right, cols) : t }));
    const extras = [i.spice, ...(i.mods ?? []).filter((m) => m.price).map((m) => `+ ${m.name.replace(/^Add /, '')}`)].filter(Boolean) as string[];
    if (extras.length) wrap(extras.join(', '), cols - 4).forEach((t) => out.push({ text: `    ${t}` }));
  }
  return out;
}

function businessHeader(b: Business, cols: number): DocketLine[] {
  const lines: DocketLine[] = [{ text: b.name, align: 'center', big: true }];
  wrap(b.address, cols).forEach((t) => lines.push({ text: t, align: 'center' }));
  if (b.phone) lines.push({ text: `Ph ${b.phone}`, align: 'center' });
  return lines;
}

/** Table bill (before payment) — not a tax invoice. */
export function billDocket(orders: Order[], b: Business, opts: { width?: PaperWidth; server?: string } = {}): Docket {
  const cols = colsFor(opts.width ?? 80);
  const first = [...orders].sort((a, c) => a.order_no - c.order_no)[0];
  const items = orders.flatMap((o) => o.items);
  const sub = round2(orders.reduce((t, o) => t + subtotalOf(o.items), 0));
  const disc = round2(orders.reduce((t, o) => t + (o.discount?.amount ?? 0), 0));
  const total = round2(sub - disc);
  const lines: DocketLine[] = [
    ...businessHeader(b, cols),
    { text: '', feed: true },
    { text: first?.table_no ? `TABLE ${first.table_no} - BILL` : 'BILL', align: 'center', bold: true, invert: true },
    { text: pad(when(new Date().toISOString()), opts.server ? `Server: ${opts.server}` : '', cols) },
    { text: '', rule: '-' },
    ...priceLines(items, cols),
    { text: '', rule: '-' },
  ];
  if (disc) lines.push({ text: pad('Discount', `-${money2(disc)}`, cols) });
  lines.push({ text: pad('TOTAL', money2(total), Math.floor(cols / 2)), big: true });
  lines.push({ text: pad('Includes GST', money2(gstOf(total)), cols) });
  if (first?.guests) lines.push({ text: pad(`Per person (${first.guests})`, money2(round2(total / first.guests)), cols) });
  lines.push({ text: '', feed: true }, { text: 'This is not a tax invoice', align: 'center' });
  return { title: `Bill · Table ${first?.table_no ?? ''}`, station: 'Counter', lines };
}

/** Customer receipt / tax invoice (after payment). */
export function receiptDocket(orders: Order[], b: Business, opts: { width?: PaperWidth; server?: string } = {}): Docket {
  const cols = colsFor(opts.width ?? 80);
  const sorted = [...orders].sort((a, c) => a.order_no - c.order_no);
  const first = sorted[0];
  const items = sorted.flatMap((o) => o.items);
  const sub = round2(sorted.reduce((t, o) => t + subtotalOf(o.items), 0));
  const disc = round2(sorted.reduce((t, o) => t + (o.discount?.amount ?? 0), 0));
  const total = round2(sub - disc);
  const lines: DocketLine[] = [
    ...businessHeader(b, cols),
    { text: b.abn ? `ABN ${b.abn}` : 'ABN: add in Printers & dockets', align: 'center' },
    { text: '', feed: true },
    { text: 'TAX INVOICE', align: 'center', bold: true },
    { text: pad(`Order #${sorted.map((o) => o.order_no).join(', #')}`, first?.table_no ? `Table ${first.table_no}` : 'Takeaway', cols) },
    { text: pad(when(first?.created_at ?? new Date().toISOString()), opts.server ? `Served by ${opts.server}` : '', cols) },
    { text: '', rule: '-' },
    ...priceLines(items, cols),
    { text: '', rule: '-' },
  ];
  const surcharge = round2(sorted.reduce((t, o) => t + (o.surcharge ?? 0), 0));
  const tip = round2(sorted.reduce((t, o) => t + (o.tip ?? 0), 0));
  if (disc || surcharge || tip) lines.push({ text: pad('Subtotal', money2(sub), cols) });
  if (disc) lines.push({ text: pad(`Discount${first?.discount?.reason ? ` (${first.discount.reason})` : ''}`, `-${money2(disc)}`, cols) });
  if (surcharge) lines.push({ text: pad('Card surcharge', money2(surcharge), cols) });
  if (tip) lines.push({ text: pad('Tip (thank you!)', money2(tip), cols) });
  const paidTotal = round2(total + surcharge + tip);
  lines.push({ text: pad('TOTAL', money2(paidTotal), Math.floor(cols / 2)), big: true });
  lines.push({ text: pad('GST included', money2(gstOf(round2(total + surcharge))), cols) });
  const payments = sorted.flatMap((o) => o.payments ?? []);
  if (payments.length) {
    lines.push({ text: '', rule: '-' });
    for (const p of payments) {
      lines.push({ text: pad(`${p.method}${p.label ? ` (${p.label})` : ''}`, money2(round2(p.amount + p.surcharge)), cols) });
      if (p.method === 'Cash' && p.tendered) lines.push({ text: pad(`  Tendered ${money2(p.tendered)}`, `Change ${money2(p.change ?? 0)}`, cols) });
    }
  } else {
    const method = sorted.find((o) => o.payment_method)?.payment_method;
    if (method) lines.push({ text: pad('Paid by', method, cols) });
  }
  lines.push({ text: '', feed: true });
  wrap(b.footer, cols).forEach((t) => lines.push({ text: t, align: 'center' }));
  return { title: `Receipt #${first?.order_no ?? ''}`, station: 'Counter', lines };
}

/** Plain-text rendering (for previews, logs and tests). Big lines use half the columns. */
export function toText(d: Docket, width: PaperWidth = 80): string[] {
  const cols = colsFor(width);
  return d.lines.map((l) => {
    if (l.rule) return l.rule.repeat(cols);
    if (l.feed) return '';
    const c = l.big ? Math.floor(cols / 2) : cols;
    const t = l.text.slice(0, c);
    if (l.align === 'center') return ' '.repeat(Math.max(0, Math.floor((c - t.length) / 2))) + t;
    if (l.align === 'right') return ' '.repeat(Math.max(0, c - t.length)) + t;
    return t;
  });
}
