import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { STATUS_STYLE, tableStatus } from '../lib/floor';
import { useStore } from '../lib/store';
import { C } from '../theme';
import type { Ticket } from '../types';
import { Btn, Sheet } from './ui';

/** Choose takeaway, or which table (and how many guests) the order is for. */
export function TicketPicker({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { layout, orders, seatings, ticket, setTicket, seatTable } = useStore();
  const [table, setTable] = useState<number | null>(null);
  const [guests, setGuests] = useState(2);

  useEffect(() => {
    if (!visible) return;
    setTable(ticket.kind === 'table' ? ticket.tableNo : null);
    setGuests(ticket.kind === 'table' ? ticket.guests : 2);
  }, [visible]);

  function choose(t: Ticket) {
    if (t.kind === 'table') seatTable(t.tableNo, t.guests);
    setTicket(t);
    onClose();
  }

  const sorted = [...layout].sort((a, b) => a.no - b.no);

  return (
    <Sheet visible={visible} onClose={onClose} title="Who is this order for?" width={620}>
      <Btn label="🛍  Takeaway / counter order" kind="secondary" onPress={() => choose({ kind: 'takeaway' })} />

      <Text style={s.label}>Dine-in: pick a table</Text>
      <View style={s.grid}>
        {sorted.map((t) => {
          const st = STATUS_STYLE[tableStatus(orders, t.no, seatings[t.no])];
          const on = table === t.no;
          return (
            <Pressable
              key={t.no}
              onPress={() => {
                setTable(t.no);
                setGuests(seatings[t.no]?.guests ?? Math.min(2, t.seats));
              }}
              style={[s.table, { backgroundColor: on ? C.brand : st.fill, borderColor: on ? C.brand : st.color }]}
            >
              <Text style={[s.tableNo, on && { color: '#fff' }]}>{t.no}</Text>
              <Text style={[s.tableSub, on && { color: '#fff' }]}>{st.label}</Text>
            </Pressable>
          );
        })}
      </View>

      {table !== null && (
        <>
          <Text style={s.label}>Guests (covers) at table {table}</Text>
          <View style={s.guests}>
            <Pressable onPress={() => setGuests((g) => Math.max(1, g - 1))} style={s.gbtn} accessibilityLabel="Fewer guests">
              <Ionicons name="remove" size={26} color={C.brand} />
            </Pressable>
            <Text style={s.gnum}>{guests}</Text>
            <Pressable onPress={() => setGuests((g) => Math.min(30, g + 1))} style={s.gbtn} accessibilityLabel="More guests">
              <Ionicons name="add" size={26} color={C.brand} />
            </Pressable>
          </View>
          <Btn label={`Start order for Table ${table}`} onPress={() => choose({ kind: 'table', tableNo: table, guests })} style={{ marginTop: 14 }} />
        </>
      )}
    </Sheet>
  );
}

const s = StyleSheet.create({
  label: { fontSize: 12, fontWeight: '800', color: C.muted, textTransform: 'uppercase', marginTop: 18, marginBottom: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  table: { width: 84, height: 70, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  tableNo: { fontSize: 22, fontWeight: '800', color: C.text },
  tableSub: { fontSize: 11, color: C.muted, fontWeight: '600' },
  guests: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 4 },
  gbtn: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  gnum: { width: 56, textAlign: 'center', fontSize: 26, fontWeight: '800', color: C.text },
});
