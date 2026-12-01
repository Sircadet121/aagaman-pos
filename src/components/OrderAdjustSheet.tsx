import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { chargedLine, subtotalOf } from '../lib/checkMath';
import { lineParts } from '../lib/lineText';
import { money } from '../lib/money';
import { can } from '../lib/permissions';
import { useStore } from '../lib/store';
import { C } from '../theme';
import type { Order } from '../types';
import { Btn, Chip, Sheet } from './ui';

const VOID_REASONS = ['Entered by mistake', 'Customer changed mind', 'Out of stock', 'Kitchen error'];
const COMP_REASONS = ['Long wait', 'Quality issue', 'Regular / VIP', 'Staff meal', 'Birthday'];

type Mode = { kind: 'void' | 'comp'; index: number } | { kind: 'voidOrder' } | null;

/** Void or comp dishes that were already sent, or void a whole order. Manager-only (staff get a PIN prompt). */
export function OrderAdjustSheet({ orderId, onClose }: { orderId: string | null; onClose: () => void }) {
  const { orders, currentStaff, authorize, adjustItem, voidOrder, showToast } = useStore();
  const order = orders.find((o) => o.id === orderId) ?? null;
  const [mode, setMode] = useState<Mode>(null);
  const [reason, setReason] = useState('');

  useEffect(() => {
    setMode(null);
    setReason('');
  }, [orderId]);

  if (!order) return null;
  const isManager = can(currentStaff?.role, 'void');

  async function confirm() {
    if (!order || !mode || !reason.trim()) return;
    if (mode.kind === 'voidOrder') {
      const auth = await authorize('cancelOrder', `void order #${order.order_no}`);
      if (!auth) return;
      await voidOrder(order, reason.trim(), auth);
      showToast(`Order #${order.order_no} voided`);
      onClose();
      return;
    }
    const it = order.items[mode.index];
    const auth = await authorize(mode.kind, `${mode.kind} ${it.qty}× ${it.name}`);
    if (!auth) return;
    await adjustItem(order, mode.index, mode.kind, reason.trim(), auth);
    showToast(`${mode.kind === 'void' ? 'Voided' : 'Comped'} ${it.name}${auth.approvedBy ? ` · approved by ${auth.approvedBy.name}` : ''}`);
    setMode(null);
    setReason('');
  }

  async function undo(index: number) {
    if (!order) return;
    const it = order.items[index];
    const auth = await authorize(it.voided ? 'void' : 'comp', `undo the ${it.voided ? 'void' : 'comp'} on ${it.name}`);
    if (!auth) return;
    await adjustItem(order, index, 'undo', '', auth);
  }

  const reasons = mode?.kind === 'comp' ? COMP_REASONS : VOID_REASONS;

  return (
    <Sheet
      visible
      onClose={onClose}
      title={`Adjust order #${order.order_no}${order.table_no ? ` · Table ${order.table_no}` : ''}`}
      width={600}
      footer={
        mode ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Btn label="Back" kind="secondary" onPress={() => setMode(null)} style={{ flex: 1 }} />
            <Btn
              label={mode.kind === 'comp' ? 'Comp item' : mode.kind === 'void' ? 'Void item' : 'Void whole order'}
              kind="danger"
              disabled={!reason.trim()}
              onPress={confirm}
              style={{ flex: 2 }}
            />
          </View>
        ) : (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Btn label="Done" kind="secondary" onPress={onClose} style={{ flex: 1 }} />
            <Btn label="Void whole order" kind="ghost" onPress={() => { setMode({ kind: 'voidOrder' }); setReason(''); }} style={{ flex: 1 }} />
          </View>
        )
      }
    >
      {!isManager ? <Text style={s.note}>🔒 Voids and comps need a manager. You'll be asked for a manager PIN.</Text> : null}

      {!mode ? (
        <>
          {order.items.map((it, idx) => {
            const adj = it.voided ?? it.comped;
            return (
              <View key={idx} style={s.row}>
                <View style={{ flex: 1 }}>
                  <Text style={[s.name, it.voided && s.struck]}>
                    {it.qty}× {it.name}
                  </Text>
                  {lineParts(it).length ? <Text style={s.sub}>{lineParts(it).map((p) => p.text).join(' · ')}</Text> : null}
                  {adj ? (
                    <Text style={[s.sub, { color: it.voided ? C.danger : C.good, fontWeight: '700' }]}>
                      {it.voided ? 'VOID' : 'COMP'} — {adj.reason} · {adj.by}
                      {adj.approvedBy ? ` (approved by ${adj.approvedBy})` : ''}
                    </Text>
                  ) : null}
                </View>
                <Text style={[s.price, adj && { color: C.muted }]}>{money(chargedLine(it))}</Text>
                {adj ? (
                  <Btn small kind="secondary" label="Undo" onPress={() => undo(idx)} />
                ) : (
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <Btn small kind="secondary" label="Comp" onPress={() => { setMode({ kind: 'comp', index: idx }); setReason(''); }} />
                    <Btn small kind="danger" label="Void" onPress={() => { setMode({ kind: 'void', index: idx }); setReason(''); }} />
                  </View>
                )}
              </View>
            );
          })}
          <View style={s.totalRow}>
            <Text style={s.total}>Order total</Text>
            <Text style={s.total}>{money(subtotalOf(order.items))}</Text>
          </View>
        </>
      ) : (
        <View>
          <Text style={s.q}>
            {mode.kind === 'voidOrder'
              ? `Why is order #${order.order_no} being voided?`
              : `Why ${mode.kind === 'void' ? 'void' : 'comp'} ${order.items[mode.index].qty}× ${order.items[mode.index].name}?`}
          </Text>
          <View style={s.chips}>
            {(mode.kind === 'voidOrder' ? VOID_REASONS : reasons).map((r) => (
              <Chip key={r} label={r} active={reason === r} onPress={() => setReason(r)} />
            ))}
          </View>
          <TextInput value={reason} onChangeText={setReason} placeholder="Or type a reason" placeholderTextColor={C.muted} maxLength={100} style={s.input} />
          <Text style={s.note}>This is recorded in the activity log with your name{isManager ? '' : ' and the approving manager'}.</Text>
        </View>
      )}
    </Sheet>
  );
}

/** Small trigger used on order cards and table checks. */
export function AdjustLink({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={8}>
      <Text style={{ color: C.brand, fontWeight: '700' }}>Void / comp</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  note: { color: C.muted, marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderColor: C.border },
  name: { fontSize: 16, fontWeight: '700', color: C.text },
  struck: { textDecorationLine: 'line-through', color: C.muted },
  sub: { color: C.muted, fontSize: 13, marginTop: 2 },
  price: { fontWeight: '800', color: C.text, minWidth: 64, textAlign: 'right' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  total: { fontSize: 18, fontWeight: '800', color: C.text },
  q: { fontSize: 17, fontWeight: '700', color: C.text, marginBottom: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  input: { backgroundColor: C.card, borderRadius: 12, borderWidth: 1.5, borderColor: C.border, padding: 12, fontSize: 16, color: C.text, marginBottom: 10 },
});
