// Receipt wording and design — shared by the send-receipt server function and the app's preview,
// so what staff see in the preview is exactly what the customer gets.
// No imports on purpose: this file runs in both Deno (server) and React Native (app).

export type ReceiptLine = { qty: number; name: string; detail?: string; amount: number; comped?: boolean };
export type ReceiptPayment = { method: string; amount: number; tendered?: number | null; change?: number | null };
export type ReceiptData = {
  name: string; // shop name
  address?: string;
  phone?: string;
  abn?: string;
  footer?: string;
  orderNo: string; // "12" or "12, #13"
  tableNo?: number | null;
  when: string; // already formatted for Melbourne time
  lines: ReceiptLine[];
  subtotal: number;
  discount: number;
  surcharge: number;
  tip: number;
  total: number; // what the customer paid in all
  gst: number;
  paidBy?: string | null; // e.g. "Card $25.19 + Cash $25.19"
  payments?: ReceiptPayment[];
};

const money = (n: number) => `$${(Math.round(n * 100) / 100).toFixed(2)}`;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function receiptSubject(d: ReceiptData): string {
  return `Your receipt from ${d.name} · order #${d.orderNo}`;
}

/** Totals rows, in order — used by the email and the in-app preview. */
export function receiptTotals(d: ReceiptData): { label: string; value: string; kind?: 'good' | 'muted' | 'total' }[] {
  const rows: { label: string; value: string; kind?: 'good' | 'muted' | 'total' }[] = [{ label: 'Subtotal', value: money(d.subtotal) }];
  if (d.discount) rows.push({ label: 'Discount', value: `-${money(d.discount)}`, kind: 'good' });
  if (d.surcharge) rows.push({ label: 'Card surcharge', value: money(d.surcharge) });
  if (d.tip) rows.push({ label: 'Tip', value: money(d.tip) });
  rows.push({ label: 'Total', value: money(d.total), kind: 'total' });
  rows.push({ label: 'GST included', value: money(d.gst), kind: 'muted' });
  for (const p of d.payments ?? []) {
    if (!p.change) continue;
    if (p.tendered) rows.push({ label: 'Cash given', value: money(p.tendered), kind: 'muted' });
    rows.push({ label: 'Change', value: money(p.change), kind: 'muted' });
  }
  return rows;
}

/** Email body (HTML). Table layout + inline styles so it looks right in Gmail, Outlook and phone mail apps. */
export function receiptEmailHtml(d: ReceiptData): string {
  const font = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif";
  const lines = d.lines
    .map(
      (l) => `<tr>
        <td style="padding:10px 0;border-bottom:1px solid #EEF0F2;vertical-align:top;width:28px;color:#2B2F36;font-weight:700">${l.qty}</td>
        <td style="padding:10px 0;border-bottom:1px solid #EEF0F2;vertical-align:top;color:#2B2F36">${esc(l.name)}${
          l.comped ? ' <span style="color:#2E7D4F;font-size:12px">complimentary</span>' : ''
        }${l.detail ? `<div style="color:#8A9099;font-size:12px;margin-top:2px">${esc(l.detail)}</div>` : ''}</td>
        <td style="padding:10px 0;border-bottom:1px solid #EEF0F2;vertical-align:top;text-align:right;color:#2B2F36;white-space:nowrap">${money(l.amount)}</td>
      </tr>`,
    )
    .join('');
  const totals = receiptTotals(d)
    .map((r) => {
      const big = r.kind === 'total';
      const color = r.kind === 'good' ? '#2E7D4F' : r.kind === 'muted' ? '#8A9099' : '#2B2F36';
      const pad = big ? '12px 0 6px' : '3px 0';
      const size = big ? '20px' : '14px';
      const weight = big ? '800' : '400';
      return `<tr><td style="padding:${pad};color:${color};font-size:${size};font-weight:${weight}">${r.label}</td><td style="padding:${pad};text-align:right;color:${color};font-size:${size};font-weight:${weight}">${r.value}</td></tr>`;
    })
    .join('');
  const contact = [d.address, d.phone].filter(Boolean).map((x) => `<span style="white-space:nowrap">${esc(x!)}</span>`).join(' · ');
  return `<!DOCTYPE html><html><body style="margin:0;padding:0;background:#F2F3F5">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F2F3F5;padding:24px 12px;font-family:${font}">
<tr><td align="center">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#FFFFFF;border-radius:16px;overflow:hidden">
    <tr><td style="background:#2B2F36;padding:24px 28px;color:#FFFFFF">
      <div style="font-size:22px;font-weight:800">${esc(d.name)}</div>
      ${contact ? `<div style="font-size:13px;color:#C9CDD3;margin-top:4px">${contact}</div>` : ''}
    </td></tr>
    <tr><td style="padding:24px 28px 8px">
      <div style="font-size:13px;color:#8A9099;text-transform:uppercase;letter-spacing:.5px;font-weight:700">Tax invoice${d.abn ? ` · ABN ${esc(d.abn)}` : ''}</div>
      <div style="font-size:32px;font-weight:800;color:#2B2F36;margin-top:6px">${money(d.total)}</div>
      <div style="font-size:14px;color:#5B616B;margin-top:4px">Order #${esc(d.orderNo)}${d.tableNo ? ` · Table ${d.tableNo}` : ''} · ${esc(d.when)}</div>
      ${d.paidBy ? `<div style="font-size:14px;color:#2E7D4F;margin-top:4px;font-weight:600">Paid · ${esc(d.paidBy)}</div>` : ''}
    </td></tr>
    <tr><td style="padding:8px 28px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:15px">${lines}</table>
    </td></tr>
    <tr><td style="padding:4px 28px 20px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">${totals}</table>
    </td></tr>
    <tr><td style="padding:18px 28px 26px;border-top:1px solid #EEF0F2;text-align:center;color:#5B616B;font-size:14px">
      ${esc(d.footer || 'Thank you for dining with us!')}
    </td></tr>
  </table>
  <div style="font-size:11px;color:#A0A5AD;margin-top:14px">You received this because you asked for an emailed receipt.</div>
</td></tr></table></body></html>`;
}

/** Plain-text version (shown by mail apps that don't do HTML, and helps avoid spam filters). */
export function receiptEmailText(d: ReceiptData): string {
  const out = [d.name, `Tax invoice${d.abn ? ` - ABN ${d.abn}` : ''}`, `Order #${d.orderNo}${d.tableNo ? ` - Table ${d.tableNo}` : ''} - ${d.when}`, ''];
  for (const l of d.lines) out.push(`${l.qty} x ${l.name}${l.comped ? ' (complimentary)' : ''}  ${money(l.amount)}${l.detail ? `\n    ${l.detail}` : ''}`);
  out.push('');
  for (const r of receiptTotals(d)) out.push(`${r.label}: ${r.value}`);
  out.push('', d.footer || 'Thank you for dining with us!');
  return out.join('\n');
}

/**
 * Text message. Plain ASCII only and at most 160 characters, so it goes as ONE SMS
 * (a single emoji or "·" would switch to a 70-character format and double the cost).
 */
export function receiptSms(d: ReceiptData): string {
  const shop = d.name.replace(/[^\x20-\x7E]/g, '').trim() || 'Aagaman';
  const where = d.tableNo ? ` Table ${d.tableNo},` : '';
  const full = `${shop}: thanks for dining with us! Order #${d.orderNo},${where} total ${money(d.total)} incl GST ${money(d.gst)}.${d.paidBy ? ` Paid: ${asciiPaid(d.paidBy)}.` : ''}${d.abn ? ` ABN ${d.abn}` : ''}`;
  if (full.length <= 160) return full;
  const short = `${shop}: Order #${d.orderNo},${where} total ${money(d.total)} incl GST ${money(d.gst)}. Thank you!`;
  return short.length <= 160 ? short : short.slice(0, 160);
}

const asciiPaid = (s: string) => s.replace(/[^\x20-\x7E]/g, '').trim();

// ---------- build the receipt from saved orders (same shape in the app and the database) ----------
type RowItem = {
  name: string;
  variant?: string | null;
  qty: number;
  unit_price: number;
  spice?: string | null;
  note?: string | null;
  mods?: { name: string; price: number }[] | null;
  voided?: unknown;
  comped?: unknown;
};
export type ReceiptOrderRow = {
  order_no: number;
  table_no?: number | null;
  created_at: string;
  items: RowItem[];
  total: number | string;
  discount?: { amount?: number | string } | null;
  tip?: number | string | null;
  surcharge?: number | string | null;
  payment_method?: string | null;
  payments?: ReceiptPayment[] | null;
};
export type ReceiptBusiness = { name?: string; address?: string; phone?: string; abn?: string; footer?: string };

const r2 = (n: number) => Math.round(n * 100) / 100;

/** One check (one order, or a whole table's orders) → receipt. Voided dishes are left off. */
export function buildReceipt(rows: ReceiptOrderRow[], biz: ReceiptBusiness): ReceiptData {
  const sorted = [...rows].sort((a, b) => a.order_no - b.order_no);
  const items = sorted.flatMap((r) => r.items ?? []).filter((i) => !i.voided);
  const lines: ReceiptLine[] = items.map((i) => {
    const detail = [
      i.variant,
      i.spice,
      ...(i.mods ?? []).map((m) => (m.price ? `+ ${m.name.replace(/^Add /, '')}` : m.name)),
      i.note ? `"${i.note}"` : null,
    ]
      .filter(Boolean)
      .join(' · ');
    return { qty: i.qty, name: i.name, detail: detail || undefined, amount: i.comped ? 0 : r2(i.qty * Number(i.unit_price)), comped: !!i.comped };
  });
  const food = r2(sorted.reduce((t, r) => t + Number(r.total), 0));
  const discount = r2(sorted.reduce((t, r) => t + Number(r.discount?.amount ?? 0), 0));
  const tip = r2(sorted.reduce((t, r) => t + Number(r.tip ?? 0), 0));
  const surcharge = r2(sorted.reduce((t, r) => t + Number(r.surcharge ?? 0), 0));
  const payments = sorted.flatMap((r) => r.payments ?? []).map((p) => ({ ...p, amount: r2(p.amount + Number((p as { surcharge?: number }).surcharge ?? 0)) }));
  const first = sorted[0];
  return {
    name: biz.name || 'Aagaman',
    address: biz.address,
    phone: biz.phone,
    abn: biz.abn,
    footer: biz.footer,
    orderNo: sorted.map((r) => r.order_no).join(', #'),
    tableNo: first?.table_no ?? null,
    when: first ? new Date(first.created_at).toLocaleString('en-AU', { timeZone: 'Australia/Melbourne', dateStyle: 'medium', timeStyle: 'short' }) : '',
    lines,
    subtotal: r2(food + discount),
    discount,
    surcharge,
    tip,
    total: r2(food + surcharge + tip),
    gst: r2((food + surcharge) / 11), // tips are GST-free
    paidBy: sorted.find((r) => r.payment_method)?.payment_method ?? null,
    payments: payments.filter((p) => p.change),
  };
}
