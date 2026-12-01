/**
 * Printer stations and connectivity.
 *
 * Each docket profile (Food, Drinks, … plus the Counter for bills) prints the dishes assigned to it.
 * Drivers:
 *   - 'preview' : no hardware — dockets appear in the app's print log (demo / testing)
 *   - 'epson'   : Epson ePOS network printer on the restaurant Wi-Fi/LAN, sent as ePOS-Print XML over HTTP
 *                 (TM-m30II/III, TM-T88VI/VII, TM-T82III …). No extra app modules needed.
 */
import type { MenuItem, OrderItem } from '../types';
import type { Docket, DocketLine, PaperWidth } from './dockets';

export type PrinterDriver = 'preview' | 'epson';

export type Station = {
  id: string;
  name: string;
  categories: string[]; // empty = everything not claimed by another station
  driver: PrinterDriver;
  ip: string;
  width: PaperWidth;
  copies: number;
  kitchen: boolean; // gets kitchen dockets (false = counter/receipt printer only)
  enabled: boolean;
};

// Docket profiles. Every dish goes to one profile: its own setting (Menu items → Docket) wins,
// otherwise its category decides, otherwise the catch-all (Food).
export const DEFAULT_STATIONS: Station[] = [
  { id: 'food', name: 'Food', categories: [], driver: 'preview', ip: '', width: 80, copies: 1, kitchen: true, enabled: true },
  { id: 'drinks', name: 'Drinks', categories: ['Drinks'], driver: 'preview', ip: '', width: 80, copies: 1, kitchen: true, enabled: true },
  { id: 'counter', name: 'Counter', categories: [], driver: 'preview', ip: '', width: 80, copies: 1, kitchen: false, enabled: true },
];

/** The docket profile a dish prints on. */
export function stationFor(item: MenuItem | undefined, stations: Station[]): Station | undefined {
  const kitchens = stations.filter((s) => s.enabled && s.kitchen);
  const catchAll = kitchens.find((s) => s.categories.length === 0) ?? kitchens[0];
  if (item?.docket) {
    const own = kitchens.find((s) => s.id === item.docket);
    if (own) return own;
  }
  return kitchens.find((s) => s.categories.includes(item?.category ?? '')) ?? catchAll;
}

/** Split an order's dishes across docket profiles (Food, Drinks, …). */
export function routeItems(items: OrderItem[], stations: Station[], menu: MenuItem[]): { station: Station; items: OrderItem[] }[] {
  const kitchens = stations.filter((s) => s.enabled && s.kitchen);
  const out = new Map<string, OrderItem[]>();
  for (const it of items) {
    const st = stationFor(menu.find((m) => m.id === it.item_id), stations);
    if (!st) continue;
    out.set(st.id, [...(out.get(st.id) ?? []), it]);
  }
  return kitchens.filter((s) => out.has(s.id)).map((s) => ({ station: s, items: out.get(s.id)! }));
}

export const isValidIp = (ip: string) =>
  /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/.test(ip.trim());

/** Printers use a basic character set: drop accents (Entrée → Entree) and anything non-printable, then escape for XML. */
export const printable = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7E]/g, '');
const esc = (s: string) =>
  printable(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!);

/** Docket → Epson ePOS-Print XML (text with size/bold/reverse/alignment, then cut). */
export function toEposXml(d: Docket, width: PaperWidth = 80): string {
  const cols = width === 80 ? 48 : 32;
  const parts: string[] = ['<epos-print xmlns="http://www.epson-pos.com/schemas/2011/03/epos-print">'];
  let align = '';
  const line = (l: DocketLine) => {
    const a = l.align ?? 'left';
    if (a !== align) {
      parts.push(`<text align="${a}"/>`);
      align = a;
    }
    if (l.rule) return parts.push(`<text>${l.rule.repeat(cols)}&#10;</text>`);
    if (l.feed) return parts.push('<feed line="1"/>');
    const w = l.big ? 2 : 1;
    const h = l.big || l.tall ? 2 : 1;
    parts.push(
      `<text width="${w}" height="${h}" em="${l.bold ? 'true' : 'false'}" reverse="${l.invert ? 'true' : 'false'}">${esc(l.text)}&#10;</text>`,
    );
  };
  d.lines.forEach(line);
  parts.push('<text width="1" height="1" em="false" reverse="false"/>', '<feed line="3"/>', '<cut type="feed"/>', '</epos-print>');
  return parts.join('');
}

/** SOAP envelope expected by the printer's ePOS-Print service. */
export function eposEnvelope(xml: string): string {
  return `<?xml version="1.0" encoding="utf-8"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body>${xml}</s:Body></s:Envelope>`;
}

export type PrintResult = { ok: true } | { ok: false; error: string };

/** Send to an Epson ePOS printer at http://IP/cgi-bin/epos/service.cgi (must be on the same network). */
export async function sendToEpson(ip: string, d: Docket, width: PaperWidth, copies = 1): Promise<PrintResult> {
  if (!isValidIp(ip)) return { ok: false, error: 'Printer IP address looks wrong' };
  const url = `http://${ip.trim()}/cgi-bin/epos/service.cgi?devid=local_printer&timeout=10000`;
  for (let c = 0; c < Math.max(1, copies); c++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12000);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/xml; charset=utf-8', SOAPAction: '""', 'If-Modified-Since': 'Thu, 01 Jan 1970 00:00:00 GMT' },
        body: eposEnvelope(toEposXml(d, width)),
        signal: ctrl.signal,
      });
      const body = await res.text();
      if (!res.ok || !/success="true"/.test(body)) {
        const code = body.match(/code="([^"]*)"/)?.[1];
        return { ok: false, error: code ? describeEpsonError(code) : `Printer replied ${res.status}` };
      }
    } catch (e) {
      return { ok: false, error: (e as Error).name === 'AbortError' ? 'Printer did not answer (is it on and on the same Wi-Fi?)' : 'Could not reach the printer' };
    } finally {
      clearTimeout(timer);
    }
  }
  return { ok: true };
}

export function describeEpsonError(code: string): string {
  const map: Record<string, string> = {
    EPTR_REC_EMPTY: 'Out of paper',
    EPTR_COVER_OPEN: 'Printer cover is open',
    EPTR_AUTOMATICAL: 'Printer error — check paper / cutter',
    EPTR_MECHANICAL: 'Printer mechanical error',
    EPTR_CUTTER: 'Paper cutter error',
    EPTR_UNRECOVERABLE: 'Printer needs restarting',
    EX_TIMEOUT: 'Printer timed out',
    DeviceNotFound: 'Printer device ID not found (should be local_printer)',
    SchemaError: 'Printer rejected the docket format',
  };
  return map[code] ?? `Printer error ${code}`;
}
