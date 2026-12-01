import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { catStyle } from '../data/categoryStyle';
import { QUICK_NOTES } from '../data/modifiers';
import { lineParts } from '../lib/lineText';
import { gstOf, money, round2 } from '../lib/money';
import { C } from '../theme';
import type { CartLine, Ticket } from '../types';
import { Btn } from './ui';

export const cartTotal = (lines: CartLine[]) => round2(lines.reduce((s, l) => s + l.qty * l.unitPrice, 0));

export function CartPanel({
  categoryOf,
  ticket,
  lines,
  sentTotal,
  onChangeTicket,
  onEdit,
  onQty,
  onNote,
  onClear,
  onSend,
  onCharge,
  busy,
}: {
  categoryOf: (itemId: string) => string;
  ticket: Ticket;
  lines: CartLine[];
  sentTotal: number; // already sent to the kitchen for this table, still unpaid
  onChangeTicket: () => void;
  onEdit: (line: CartLine) => void;
  onQty: (key: string, delta: number) => void;
  onNote: (key: string, note: string) => void;
  onClear: () => void;
  onSend: () => void;
  onCharge: () => void;
  busy?: boolean;
}) {
  const [noteKey, setNoteKey] = useState<string | null>(null); // line whose note is open
  const [noteText, setNoteText] = useState('');
  const openNote = (l: CartLine) => {
    setNoteKey(l.key);
    setNoteText(l.note ?? '');
  };
  const saveNote = () => {
    if (noteKey) onNote(noteKey, noteText.trim());
    setNoteKey(null);
  };
  const total = cartTotal(lines);
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const isTable = ticket.kind === 'table';
  const dueNow = round2(total + (isTable ? sentTotal : 0));

  return (
    <View style={s.wrap}>
      <Pressable onPress={onChangeTicket} style={s.ticket} accessibilityRole="button" accessibilityLabel="Change order type or table">
        <Ionicons name={isTable ? 'restaurant' : 'bag-handle'} size={22} color={C.brand} />
        <View style={{ flex: 1 }}>
          <Text style={s.ticketTitle}>{isTable ? `Table ${ticket.tableNo}` : 'Takeaway / counter'}</Text>
          <Text style={s.ticketSub}>{isTable ? `${ticket.guests} guest${ticket.guests === 1 ? '' : 's'} · dine-in` : 'Tap to choose a table instead'}</Text>
        </View>
        <Text style={s.change}>Change</Text>
      </Pressable>

      {isTable && sentTotal > 0 ? (
        <View style={s.sent}>
          <Ionicons name="checkmark-circle" size={18} color={C.good} />
          <Text style={s.sentText}>Already sent to kitchen: {money(sentTotal)}</Text>
        </View>
      ) : null}

      <View style={s.head}>
        <Text style={s.title}>{isTable && sentTotal > 0 ? 'New items' : 'Order'}</Text>
        {lines.length > 0 && (
          <Pressable onPress={onClear} hitSlop={10}>
            <Text style={{ color: C.danger, fontWeight: '700' }}>Clear</Text>
          </Pressable>
        )}
      </View>

      <FlatList
        data={lines}
        keyExtractor={(l) => l.key}
        style={{ flex: 1 }}
        ListEmptyComponent={
          <View style={s.emptyBox}>
            <Ionicons name="fast-food-outline" size={40} color={C.border} />
            <Text style={s.empty}>Tap a dish to add it.{'\n'}Tap ⓘ for staff info.</Text>
          </View>
        }
        renderItem={({ item: l }) => (
          <View style={s.lineWrap}>
          <View style={s.line}>
            <View style={[s.dot, { backgroundColor: catStyle(categoryOf(l.itemId)).color }]} />
            <Pressable style={{ flex: 1 }} onPress={() => onEdit(l)} accessibilityHint="Edit options">
              <Text style={s.lname}>{l.name}</Text>
              {lineParts({ ...l, note: null }).length ? (
                <Text style={s.lvar}>
                  {lineParts({ ...l, note: null }).map((p, i) => (
                    <Text key={i} style={p.alert ? { color: C.danger, fontWeight: '800' } : undefined}>
                      {i ? ' · ' : ''}
                      {p.text}
                    </Text>
                  ))}
                </Text>
              ) : null}
              <Text style={s.lprice}>{money(l.unitPrice * l.qty)}</Text>
            </Pressable>
            <View style={s.qty}>
              <Pressable onPress={() => onQty(l.key, -1)} style={s.qbtn} accessibilityLabel={`Remove one ${l.name}`}>
                <Text style={s.qbtnText}>−</Text>
              </Pressable>
              <Text style={s.qnum}>{l.qty}</Text>
              <Pressable onPress={() => onQty(l.key, 1)} style={s.qbtn} accessibilityLabel={`Add one ${l.name}`}>
                <Text style={s.qbtnText}>+</Text>
              </Pressable>
            </View>
          </View>
          {noteKey === l.key ? (
            <View style={s.noteEdit}>
              <TextInput
                value={noteText}
                onChangeText={setNoteText}
                placeholder="Note for the kitchen, e.g. no onion, extra crispy"
                placeholderTextColor={C.muted}
                maxLength={140}
                autoFocus
                multiline
                style={s.noteInput}
                accessibilityLabel={`Note for ${l.name}`}
              />
              <View style={s.noteChips}>
                {QUICK_NOTES.map((n) => (
                  <Pressable key={n} onPress={() => setNoteText((t) => (t.includes(n) ? t : t ? `${t}, ${n}` : n))} style={s.noteChip}>
                    <Text style={s.noteChipText}>+ {n}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                <Btn small kind="ghost" label="Cancel" onPress={() => setNoteKey(null)} style={{ flex: 1 }} />
                <Btn small label="Save note" onPress={saveNote} style={{ flex: 2 }} />
              </View>
            </View>
          ) : l.note ? (
            <Pressable onPress={() => openNote(l)} style={s.noteShow} accessibilityLabel={`Edit note for ${l.name}`}>
              <Ionicons name="create-outline" size={15} color="#8A6A12" />
              <Text style={s.noteShowText}>{l.note}</Text>
            </Pressable>
          ) : (
            <Pressable onPress={() => openNote(l)} style={s.noteAdd} hitSlop={6} accessibilityLabel={`Add note for ${l.name}`}>
              <Ionicons name="add" size={15} color={C.muted} />
              <Text style={s.noteAddText}>Note</Text>
            </Pressable>
          )}
          </View>
        )}
      />

      <View style={s.totals}>
        <View style={s.row}>
          <Text style={s.muted}>
            {count} item{count === 1 ? '' : 's'} · incl. GST
          </Text>
          <Text style={s.muted}>{money(gstOf(total))}</Text>
        </View>
        <View style={s.row}>
          <Text style={s.total}>{isTable && sentTotal > 0 ? 'New items' : 'Total'}</Text>
          <Text style={s.total}>{money(total)}</Text>
        </View>
        {isTable ? (
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
            <Btn label="Pay" kind="secondary" onPress={onCharge} disabled={dueNow <= 0 || busy} style={{ flex: 1 }} />
            <Btn label="Send to kitchen" onPress={onSend} disabled={!lines.length} loading={busy} style={{ flex: 2 }} />
          </View>
        ) : (
          <Btn label={`Charge ${money(total)}`} onPress={onCharge} disabled={!lines.length || busy} style={{ marginTop: 10 }} />
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  lineWrap: { borderBottomWidth: 1, borderColor: C.border, paddingBottom: 8 },
  noteAdd: { flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start', marginLeft: 16, paddingVertical: 4, paddingHorizontal: 8, borderRadius: 999, borderWidth: 1, borderColor: C.border, borderStyle: 'dashed' },
  noteAddText: { color: C.muted, fontWeight: '700', fontSize: 12 },
  noteShow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginLeft: 16, marginRight: 4, padding: 8, borderRadius: 8, backgroundColor: '#FFF7DD' },
  noteShowText: { flex: 1, color: '#5E4A0C', fontWeight: '600', fontSize: 13 },
  noteEdit: { marginLeft: 16, marginTop: 4, padding: 10, borderRadius: 10, backgroundColor: C.bg, borderWidth: 1, borderColor: C.border },
  noteInput: { backgroundColor: C.card, borderRadius: 8, borderWidth: 1, borderColor: C.border, padding: 10, minHeight: 48, fontSize: 15, color: C.text, textAlignVertical: 'top' },
  noteChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  noteChip: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 999, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  noteChipText: { fontSize: 12, fontWeight: '600', color: C.text },
  wrap: { flex: 1, backgroundColor: C.card, borderLeftWidth: 1, borderColor: C.border, padding: 16 },
  ticket: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.bg, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: C.border },
  ticketTitle: { fontSize: 18, fontWeight: '800', color: C.text },
  ticketSub: { color: C.muted, fontSize: 13 },
  change: { color: C.brand, fontWeight: '800' },
  sent: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  sentText: { color: C.good, fontWeight: '700' },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, marginBottom: 4 },
  title: { fontSize: 18, fontWeight: '800', color: C.text },
  emptyBox: { alignItems: 'center', marginTop: 40, gap: 8 },
  empty: { color: C.muted, textAlign: 'center', fontSize: 15, lineHeight: 22 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 10, paddingBottom: 6 },
  dot: { width: 8, alignSelf: 'stretch', borderRadius: 4 },
  lname: { fontSize: 15, fontWeight: '700', color: C.text },
  lvar: { fontSize: 13, color: C.muted, marginTop: 2 },
  lprice: { fontSize: 14, color: C.text, fontWeight: '700', marginTop: 2 },
  qty: { flexDirection: 'row', alignItems: 'center' },
  qbtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  qbtnText: { fontSize: 20, fontWeight: '700', color: C.brand },
  qnum: { width: 30, textAlign: 'center', fontSize: 16, fontWeight: '700' },
  totals: { borderTopWidth: 1, borderColor: C.border, paddingTop: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  muted: { color: C.muted },
  total: { fontSize: 22, fontWeight: '800', color: C.text },
});
