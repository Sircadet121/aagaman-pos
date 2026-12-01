import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { chargedLine } from '../lib/checkMath';
import { receiptDocket } from '../lib/dockets';
import { lineParts } from '../lib/lineText';
import { combineOrders, useStore } from '../lib/store';
import { gstOf, money } from '../lib/money';
import { C } from '../theme';
import type { Order } from '../types';
import { ReceiptPreview } from './ReceiptPreview';
import { Btn, Sheet } from './ui';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const AU_MOBILE_RE = /^(\+?61|0)4\d{8}$/;

/** Receipt for one order, or a whole table's orders as a single check. */
export function ReceiptModal({ orders, onClose }: { orders: Order[] | null; onClose: () => void }) {
  const { sendReceipt, live, printToCounter, business, currentStaff } = useStore();
  const [mode, setMode] = useState<'email' | 'sms'>('email');
  const [value, setValue] = useState('');
  const [optIn, setOptIn] = useState(false); // Spam Act: marketing must be opt-in, never pre-ticked
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);

  const check = orders ? combineOrders(orders) : null;
  const ids = orders?.map((o) => o.id).join(',');

  useEffect(() => {
    if (check) {
      setMode('email');
      setValue(check.customer_email ?? '');
      setOptIn(false);
      setMsg(null);
      setSentTo(null);
      setPreview(false);
    }
  }, [ids]);

  if (!orders || !check) return null;

  const clean = mode === 'sms' ? value.replace(/[\s()-]/g, '') : value.trim();
  const valid = mode === 'email' ? EMAIL_RE.test(clean) : AU_MOBILE_RE.test(clean);
  const title = check.table_no ? `Receipt · Table ${check.table_no}` : `Receipt · order #${check.order_no}`;

  async function send() {
    if (!orders) return;
    setBusy(true);
    setMsg(null);
    const r = await sendReceipt(orders, mode === 'email' ? { email: clean, marketingOptIn: optIn } : { phone: clean, marketingOptIn: optIn });
    setBusy(false);
    setMsg(r.ok ? { ok: true, text: live ? `Receipt sent to ${clean} ✓` : `Receipt ready for ${clean} ✓ (demo mode — not actually sent)` } : { ok: false, text: r.error });
    if (r.ok) {
      setSentTo(clean);
      if (!live) setPreview(true);
    }
  }

  return (
    <Sheet
      visible
      onClose={onClose}
      title={title}
      overlay={preview && sentTo ? <ReceiptPreview orders={orders} mode={mode} to={sentTo} onClose={() => setPreview(false)} /> : null}
    >
      <View style={s.summary}>
        {orders.length > 1 ? <Text style={s.muted}>Orders {orders.map((o) => `#${o.order_no}`).join(', ')}</Text> : null}
        {check.items.filter((i) => !i.voided).map((i, idx) => (
          <View key={idx} style={{ marginBottom: 4 }}>
            <View style={s.row}>
              <Text style={s.item}>
                {i.qty} × {i.name}
                {i.comped ? <Text style={{ color: C.good }}> (complimentary)</Text> : null}
              </Text>
              <Text style={s.item}>{money(chargedLine(i))}</Text>
            </View>
            {lineParts(i).length ? <Text style={s.sub}>{lineParts(i).map((p) => p.text).join(' · ')}</Text> : null}
          </View>
        ))}
        {check.discount?.amount ? (
          <View style={[s.row, { marginTop: 4 }]}>
            <Text style={[s.item, { color: C.good }]}>Discount ({check.discount.reason})</Text>
            <Text style={[s.item, { color: C.good }]}>−{money(check.discount.amount)}</Text>
          </View>
        ) : null}
        {check.surcharge ? (
          <View style={s.row}>
            <Text style={s.item}>Card surcharge</Text>
            <Text style={s.item}>{money(check.surcharge)}</Text>
          </View>
        ) : null}
        {check.tip ? (
          <View style={s.row}>
            <Text style={s.item}>Tip</Text>
            <Text style={s.item}>{money(check.tip)}</Text>
          </View>
        ) : null}
        <View style={[s.row, { marginTop: 8 }]}>
          <Text style={s.total}>Total</Text>
          <Text style={s.total}>{money(check.total + (check.tip ?? 0) + (check.surcharge ?? 0))}</Text>
        </View>
        <Text style={s.muted}>
          Includes GST {money(gstOf(check.total + (check.surcharge ?? 0)))}
          {check.payment_method ? ` · ${check.payment_method}` : ''}
        </Text>
      </View>

      <View style={s.tabs}>
        {(['email', 'sms'] as const).map((m) => (
          <Pressable
            key={m}
            onPress={() => {
              setMode(m);
              setValue(m === 'email' ? check.customer_email ?? '' : check.customer_phone ?? '');
              setMsg(null);
              setSentTo(null);
            }}
            style={[s.tab, mode === m && s.tabOn]}
          >
            <Text style={[s.tabText, mode === m && { color: '#fff' }]}>{m === 'email' ? '✉  Email' : '💬  Text (SMS)'}</Text>
          </Pressable>
        ))}
      </View>

      <TextInput
        value={value}
        onChangeText={(t) => {
          setValue(t);
          setMsg(null);
        }}
        placeholder={mode === 'email' ? 'customer@email.com' : '04xx xxx xxx'}
        placeholderTextColor={C.muted}
        keyboardType={mode === 'email' ? 'email-address' : 'phone-pad'}
        autoCapitalize="none"
        autoCorrect={false}
        style={s.input}
        accessibilityLabel={mode === 'email' ? 'Customer email' : 'Customer mobile number'}
      />

      <Pressable onPress={() => setOptIn((v) => !v)} style={s.check} accessibilityRole="checkbox" accessibilityState={{ checked: optIn }}>
        <View style={[s.box, optIn && { backgroundColor: C.brand, borderColor: C.brand }]}>
          {optIn ? <Text style={{ color: '#fff', fontWeight: '800' }}>✓</Text> : null}
        </View>
        <Text style={{ flex: 1, color: C.text }}>Customer agrees to receive offers and news from Aagaman</Text>
      </Pressable>

      {msg ? <Text style={[s.msg, { color: msg.ok ? C.good : C.danger }]}>{msg.text}</Text> : null}
      {sentTo ? (
        <Pressable onPress={() => setPreview(true)}>
          <Text style={{ color: C.brand, fontWeight: '700', textDecorationLine: 'underline', marginTop: 6 }}>See what the customer gets</Text>
        </Pressable>
      ) : null}

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
        <Btn label={msg?.ok ? 'Done' : 'No receipt'} kind="secondary" onPress={onClose} style={{ flex: 1 }} />
        <Btn
          label="🖨 Print"
          kind="secondary"
          onPress={async () => {
            const e = await printToCounter(receiptDocket(orders, business, { server: currentStaff?.name }));
            if (e) setMsg(e.status === 'failed' ? { ok: false, text: `Not printed: ${e.error}` } : { ok: true, text: e.status === 'printed' ? 'Receipt printed ✓' : 'Receipt sent to print preview (no printer connected)' });
          }}
          style={{ flex: 1 }}
        />
        <Btn label={mode === 'email' ? 'Send email' : 'Send text'} onPress={send} disabled={!valid} loading={busy} style={{ flex: 2 }} />
      </View>
    </Sheet>
  );
}

const s = StyleSheet.create({
  summary: { backgroundColor: C.card, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: C.border },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  item: { color: C.text, fontSize: 15 },
  sub: { color: C.muted, fontSize: 13, marginLeft: 22 },
  total: { fontSize: 18, fontWeight: '800', color: C.text },
  muted: { color: C.muted, marginTop: 2 },
  tabs: { flexDirection: 'row', gap: 10, marginTop: 16, marginBottom: 10 },
  tab: { flex: 1, padding: 12, borderRadius: 12, borderWidth: 1.5, borderColor: C.border, backgroundColor: C.card, alignItems: 'center' },
  tabOn: { backgroundColor: C.brand, borderColor: C.brand },
  tabText: { fontWeight: '700', color: C.text, fontSize: 15 },
  input: { backgroundColor: C.card, borderRadius: 12, borderWidth: 1.5, borderColor: C.border, padding: 14, fontSize: 17, color: C.text },
  check: { flexDirection: 'row', alignItems: 'center', marginTop: 12, gap: 10 },
  box: { width: 26, height: 26, borderRadius: 6, borderWidth: 2, borderColor: C.border, alignItems: 'center', justifyContent: 'center' },
  msg: { marginTop: 10, fontWeight: '700' },
});
