import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { STATUS_STYLE, tableStatus } from '../lib/floor';
import { lineParts } from '../lib/lineText';
import { money, round2 } from '../lib/money';
import { useStore } from '../lib/store';
import { transferable } from '../lib/transfer';
import { C } from '../theme';
import { Btn, Sheet } from './ui';

/**
 * Move dishes from one table to another (e.g. a guest changes tables or bills are split),
 * or move the whole table (all orders + guests) to a free table.
 */
export function TransferSheet({
  mode,
  fromTable,
  onClose,
  onDone,
}: {
  mode: 'items' | 'table';
  fromTable: number;
  onClose: () => void;
  onDone: (toTable: number) => void;
}) {
  const { orders, layout, seatings, currentStaff, transferItems, moveTable, showToast } = useStore();
  const [qty, setQty] = useState<Record<string, number>>({});
  const [to, setTo] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const lines = useMemo(() => transferable(orders.filter((o) => o.table_no === fromTable)), [orders, fromTable]);
  const key = (orderId: string, index: number) => `${orderId}:${index}`;
  const picked = lines.filter((l) => (qty[key(l.order.id, l.index)] ?? 0) > 0);
  const pickedCount = picked.reduce((n, l) => n + (qty[key(l.order.id, l.index)] ?? 0), 0);
  const pickedValue = round2(picked.reduce((t, l) => t + (l.item.comped ? 0 : (qty[key(l.order.id, l.index)] ?? 0) * l.item.unit_price), 0));

  const targets = [...layout]
    .filter((t) => t.no !== fromTable)
    .sort((a, b) => a.no - b.no)
    .map((t) => ({ t, status: tableStatus(orders, t.no, seatings[t.no]) }))
    .filter((x) => mode === 'items' || x.status === 'free');

  async function confirm() {
    if (!currentStaff || to === null) return;
    setBusy(true);
    const auth = { by: currentStaff, approvedBy: null };
    if (mode === 'items') {
      await transferItems(
        fromTable,
        to,
        picked.map((l) => ({ orderId: l.order.id, index: l.index, qty: qty[key(l.order.id, l.index)] ?? 0 })),
        auth,
      );
      showToast(`Moved ${pickedCount} item${pickedCount === 1 ? '' : 's'} to table ${to}`);
    } else {
      await moveTable(fromTable, to, auth);
      showToast(`Table ${fromTable} moved to table ${to}`);
    }
    setBusy(false);
    onDone(to);
  }

  const canConfirm = to !== null && (mode === 'table' || pickedCount > 0);

  return (
    <Sheet
      visible
      onClose={onClose}
      title={mode === 'items' ? `Move items from table ${fromTable}` : `Move table ${fromTable}`}
      width={640}
      footer={
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Btn label="Cancel" kind="secondary" onPress={onClose} style={{ flex: 1 }} />
          <Btn
            label={
              to === null
                ? 'Choose a table'
                : mode === 'items'
                  ? pickedCount
                    ? `Move ${pickedCount} item${pickedCount === 1 ? '' : 's'} (${money(pickedValue)}) → table ${to}`
                    : 'Pick items to move'
                  : `Move everything → table ${to}`
            }
            disabled={!canConfirm}
            loading={busy}
            onPress={confirm}
            style={{ flex: 2 }}
          />
        </View>
      }
    >
      {mode === 'items' ? (
        <>
          <Text style={s.label}>1 · Pick dishes to move</Text>
          {lines.length === 0 ? <Text style={s.p}>No unpaid dishes on this table.</Text> : null}
          {lines.map((l) => {
            const k = key(l.order.id, l.index);
            const n = qty[k] ?? 0;
            const parts = lineParts(l.item);
            return (
              <View key={k} style={[s.row, n > 0 && { borderColor: C.brand, backgroundColor: '#F1F2F4' }]}>
                <View style={{ flex: 1 }}>
                  <Text style={s.name}>
                    {l.item.qty}× {l.item.name}
                    {l.item.comped ? <Text style={{ color: C.good }}> COMP</Text> : null}
                  </Text>
                  <Text style={s.sub}>
                    #{l.order.order_no}
                    {parts.length ? ` · ${parts.map((p) => p.text).join(' · ')}` : ''}
                  </Text>
                </View>
                <View style={s.stepper}>
                  <Pressable onPress={() => setQty((q) => ({ ...q, [k]: Math.max(0, n - 1) }))} style={s.stepBtn} accessibilityLabel={`Move one less ${l.item.name}`}>
                    <Ionicons name="remove" size={20} color={C.brand} />
                  </Pressable>
                  <Text style={s.stepNum}>{n}</Text>
                  <Pressable onPress={() => setQty((q) => ({ ...q, [k]: Math.min(l.item.qty, n + 1) }))} style={s.stepBtn} accessibilityLabel={`Move one more ${l.item.name}`}>
                    <Ionicons name="add" size={20} color={C.brand} />
                  </Pressable>
                </View>
                <Btn small kind="ghost" label="All" onPress={() => setQty((q) => ({ ...q, [k]: l.item.qty }))} />
              </View>
            );
          })}
          <Text style={[s.label, { marginTop: 18 }]}>2 · Move them to</Text>
        </>
      ) : (
        <Text style={s.p}>All orders and guests at table {fromTable} move to the table you pick. Only free tables are shown.</Text>
      )}

      <View style={s.grid}>
        {targets.map(({ t, status }) => {
          const st = STATUS_STYLE[status];
          const on = to === t.no;
          return (
            <Pressable
              key={t.no}
              onPress={() => setTo(t.no)}
              style={[s.table, { backgroundColor: st.fill, borderColor: on ? C.brand : 'transparent' }]}
              accessibilityLabel={`Table ${t.no}, ${st.label}`}
            >
              <Text style={[s.tableNo, { color: st.text }]}>{t.no}</Text>
              <Text style={[s.tableSub, { color: st.text }]}>{status === 'free' ? `${t.seats} seats` : st.label}</Text>
              {on ? (
                <View style={s.tick}>
                  <Ionicons name="checkmark" size={14} color="#fff" />
                </View>
              ) : null}
            </Pressable>
          );
        })}
        {targets.length === 0 ? <Text style={s.p}>No free tables right now.</Text> : null}
      </View>
    </Sheet>
  );
}

const s = StyleSheet.create({
  label: { fontSize: 12, fontWeight: '800', color: C.muted, textTransform: 'uppercase', marginBottom: 8 },
  p: { color: C.muted, fontSize: 15, marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 12, borderWidth: 1.5, borderColor: C.border, backgroundColor: C.card, marginBottom: 8 },
  name: { fontWeight: '700', fontSize: 15, color: C.text },
  sub: { color: C.muted, fontSize: 12, marginTop: 2 },
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.bg, borderRadius: 10 },
  stepBtn: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  stepNum: { width: 26, textAlign: 'center', fontWeight: '800', fontSize: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  table: { width: 86, height: 70, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 3 },
  tableNo: { fontSize: 22, fontWeight: '800' },
  tableSub: { fontSize: 11, fontWeight: '700' },
  tick: { position: 'absolute', top: -6, right: -6, width: 22, height: 22, borderRadius: 11, backgroundColor: C.brand, alignItems: 'center', justifyContent: 'center' },
});
