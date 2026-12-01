import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { lineParts } from '../lib/lineText';
import { money } from '../lib/money';
import { C, SOURCE_STYLE } from '../theme';
import type { Order, OrderStatus } from '../types';
import { useDocketNames } from './docketInfo';
import { Badge, Btn } from './ui';

export function minutesAgo(iso: string, now = Date.now()): string {
  const m = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
  return m === 0 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.floor(m / 60)} h ago`;
}

export function OrderCard({
  order,
  onAdvance,
  onReceipt,
  onPay,
  onCancel,
  onAdjust,
  onReprint,
}: {
  order: Order;
  onAdvance: (to: OrderStatus) => void;
  onReceipt: () => void;
  onPay: () => void;
  onCancel: () => void;
  onAdjust: () => void;
  onReprint: () => void;
}) {
  const src = SOURCE_STYLE[order.source];
  // Docket system: sending an order prints its dockets — there is no "accept" or "ready" step.
  // Dine-in tickets close when the table pays; takeaway/pickup/delivery tickets close with "Done".
  const canFinish = !order.table_no && order.status !== 'completed' && order.status !== 'cancelled';
  const docketTo = useDocketNames(order);

  return (
    <View style={[s.card, order.source !== 'pos' && order.status === 'new' && { borderColor: src.color, borderWidth: 2 }]}>
      <View style={s.head}>
        <Badge label={src.label} color={src.color} />
        {order.table_no ? <Badge label={`Table ${order.table_no}`} color={C.brandDark} /> : null}
        <Text style={s.no}>#{order.order_no}</Text>
      </View>
      <Text style={s.meta}>
        {order.customer_name ? `${order.customer_name} · ` : ''}
        {minutesAgo(order.created_at)}
        {docketTo ? ` · 🧾 ${docketTo}` : ''}
      </Text>

      {order.guests ? <Text style={s.meta}>{order.guests} guests</Text> : null}
      {order.items.map((i, idx) => {
        const parts = lineParts(i, { showCourse: true });
        return (
          <View key={idx} style={{ marginBottom: 4 }}>
            <Text style={[s.item, i.voided && { textDecorationLine: 'line-through', color: C.muted }]}>
              <Text style={{ fontWeight: '800' }}>{i.qty}×</Text> {i.name}
              {i.voided ? <Text style={s.alert}>  VOID</Text> : i.comped ? <Text style={{ color: C.good, fontWeight: '800' }}>  COMP</Text> : null}
            </Text>
            {parts.length ? (
              <Text style={s.opts}>
                {parts.map((p, n) => (
                  <Text key={n} style={p.alert ? s.alert : undefined}>
                    {n ? ' · ' : ''}
                    {p.text}
                  </Text>
                ))}
              </Text>
            ) : null}
          </View>
        );
      })}

      {order.discount?.amount ? (
        <Text style={{ color: C.good, fontWeight: '700', marginTop: 4 }}>
          Discount −{money(order.discount.amount)} ({order.discount.reason})
        </Text>
      ) : null}
      <View style={s.foot}>
        <Text style={s.total}>{money(order.total)}</Text>
        <Text style={{ color: order.payment_status === 'paid' ? C.good : C.warn, fontWeight: '700' }}>
          {order.payment_status === 'paid' ? `Paid${order.payment_method ? ` · ${order.payment_method}` : ''}` : 'Unpaid'}
        </Text>
      </View>

      <View style={s.actions}>
        {canFinish ? <Btn small label="Done ✓" onPress={() => onAdvance('completed')} style={{ flex: 1 }} /> : null}
        {order.payment_status === 'unpaid' ? <Btn small kind="good" label="Take payment" onPress={onPay} /> : null}
        {order.payment_status === 'paid' ? <Btn small kind="secondary" label="Receipt" onPress={onReceipt} /> : null}
        {order.source !== 'pos' && order.status === 'new' ? <Btn small kind="ghost" label="Reject" onPress={onCancel} /> : null}
        <Btn small kind="ghost" label="Void / comp" onPress={onAdjust} />
        <Btn small kind="ghost" label="🧾 Reprint docket" onPress={onReprint} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 14, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: C.border },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  no: { marginLeft: 'auto', fontSize: 18, fontWeight: '800', color: C.text },
  meta: { color: C.muted, marginTop: 6, marginBottom: 8 },
  item: { fontSize: 15, color: C.text },
  opts: { fontSize: 13, color: C.muted, marginLeft: 22 },
  alert: { color: C.danger, fontWeight: '800' },
  foot: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, alignItems: 'center' },
  total: { fontSize: 17, fontWeight: '800', color: C.text },
  actions: { flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' },
});
