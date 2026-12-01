// Supabase Edge Function: send-receipt
// Sends an order receipt by email (Resend) or SMS (Twilio).
// Deploy: supabase functions deploy send-receipt
// Secrets: supabase secrets set RESEND_API_KEY=... RECEIPT_FROM="Aagaman <onboarding@resend.dev>"
//          TWILIO_ACCOUNT_SID=... TWILIO_AUTH_TOKEN=... TWILIO_FROM=+61...   (or TWILIO_FROM=Aagaman sender ID)
//          RESTAURANT_NAME="Aagaman Indian Nepalese Restaurant" RESTAURANT_ABN="00 000 000 000"
import { createClient } from 'npm:@supabase/supabase-js@2';
import { type ReceiptBusiness, buildReceipt, receiptEmailHtml, receiptEmailText, receiptSms, receiptSubject } from '../_shared/receiptTemplate.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

/** 0412 345 678 → +61412345678 */
function toE164AU(raw: string): string | null {
  const d = raw.replace(/[^\d+]/g, '');
  if (/^\+61[2-478]\d{8}$/.test(d)) return d;
  if (/^0[2-478]\d{8}$/.test(d)) return '+61' + d.slice(1);
  if (/^61[2-478]\d{8}$/.test(d)) return '+' + d;
  return null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);

  // Only signed-in staff may send receipts (the public anon key is rejected).
  const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData?.user) return json({ error: 'Staff sign-in required' }, 401);

  let body: { order_id?: string; order_ids?: string[]; email?: string; phone?: string; marketing_opt_in?: boolean; business?: ReceiptBusiness };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid JSON' }, 400);
  }
  // One order, or a whole table's orders as one check
  const ids = (body.order_ids ?? (body.order_id ? [body.order_id] : [])).filter((x) => typeof x === 'string').slice(0, 20);
  if (!ids.length || (!body.email && !body.phone)) return json({ error: 'order_ids and email or phone required' }, 400);

  const { data: rows, error } = await admin.from('orders').select('*').in('id', ids).order('order_no');
  if (error || !rows?.length) return json({ error: 'Order not found' }, 404);
  // Shop details come from the app's Printers & dockets settings (staff-only call); env values are the fallback.
  const clip = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : undefined);
  const biz: ReceiptBusiness = {
    name: clip(body.business?.name, 80) || Deno.env.get('RESTAURANT_NAME') || 'Aagaman Indian Nepalese Restaurant',
    address: clip(body.business?.address, 120),
    phone: clip(body.business?.phone, 30),
    abn: clip(body.business?.abn, 20) || Deno.env.get('RESTAURANT_ABN') || '',
    footer: clip(body.business?.footer, 160),
  };
  const receipt = buildReceipt(rows, biz);

  if (body.email) {
    const email = body.email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return json({ error: 'Invalid email' }, 400);
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${Deno.env.get('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: Deno.env.get('RECEIPT_FROM') ?? 'Aagaman <onboarding@resend.dev>',
        to: [email],
        subject: receiptSubject(receipt),
        html: receiptEmailHtml(receipt),
        text: receiptEmailText(receipt),
      }),
    });
    if (!res.ok) return json({ error: 'Email service error', detail: await res.text() }, 502);
    await admin.from('orders').update({ customer_email: email, marketing_opt_in: !!body.marketing_opt_in }).in('id', ids);
    return json({ ok: true, channel: 'email' });
  }

  // SMS: plain text, max 160 characters, so it's billed as one message.
  const to = toE164AU(body.phone!);
  if (!to) return json({ error: 'Enter an Australian mobile number' }, 400);
  const sms = receiptSms(receipt);
  const sid = Deno.env.get('TWILIO_ACCOUNT_SID')!;
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + btoa(`${sid}:${Deno.env.get('TWILIO_AUTH_TOKEN')}`),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ To: to, From: Deno.env.get('TWILIO_FROM')!, Body: sms }),
  });
  if (!res.ok) return json({ error: 'SMS service error', detail: await res.text() }, 502);
  await admin.from('orders').update({ customer_phone: to, marketing_opt_in: !!body.marketing_opt_in }).in('id', ids);
  return json({ ok: true, channel: 'sms' });
});
