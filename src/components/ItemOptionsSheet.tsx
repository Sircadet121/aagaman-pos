import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { COURSES, DIETARY, QUICK_NOTES, SPICE_LEVELS, addOnsFor, defaultCourse, lineKey, showsSpice } from '../data/modifiers';
import { money, round2 } from '../lib/money';
import { C } from '../theme';
import type { CartLine, MenuItem, Modifier, Ticket } from '../types';
import { Btn, Sheet } from './ui';

/** Square-style item screen: options, seat, course, spice, requests, add-ons, notes. */
export function ItemOptionsSheet({
  item,
  ticket,
  editing,
  onSave,
  onRemove,
  onClose,
  maxQty,
}: {
  maxQty?: number; // item count: how many are still available
  item: MenuItem | null;
  ticket: Ticket;
  editing?: CartLine | null; // when re-opening a line from the cart
  onSave: (line: CartLine, replaceKey?: string) => void;
  onRemove?: (key: string) => void;
  onClose: () => void;
}) {
  const [variant, setVariant] = useState<string | undefined>();
  const [qty, setQty] = useState(1);
  const [seat, setSeat] = useState<number | null>(null);
  const [course, setCourse] = useState<string>('Main');
  const [spice, setSpice] = useState<string | undefined>();
  const [mods, setMods] = useState<Modifier[]>([]);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!item) return;
    setVariant(editing?.variant ?? (item.variants?.length === 1 ? item.variants[0].name : undefined));
    setQty(editing?.qty ?? 1);
    setSeat(editing?.seat ?? null);
    setCourse(editing?.course ?? defaultCourse(item));
    setSpice(editing?.spice);
    setMods(editing?.mods ?? []);
    setNote(editing?.note ?? '');
  }, [item?.id, editing?.key]);

  const addOns = useMemo(() => (item ? addOnsFor(item) : []), [item]);
  if (!item) return null;

  const needsVariant = !!item.variants?.length;
  const base = needsVariant ? item.variants!.find((v) => v.name === variant)?.price ?? 0 : item.price ?? 0;
  const unitPrice = round2(base + mods.reduce((s, m) => s + m.price, 0));
  const guests = ticket.kind === 'table' ? ticket.guests : 0;
  const canSave = !needsVariant || !!variant;

  const toggleMod = (m: Modifier) =>
    setMods((list) => (list.some((x) => x.name === m.name) ? list.filter((x) => x.name !== m.name) : [...list, m]));

  function save() {
    if (!item || !canSave) return;
    const parts = { itemId: item.id, variant, seat, course, spice, mods, note: note.trim() || undefined };
    onSave({ key: lineKey(parts), name: item.name, unitPrice, qty, ...parts }, editing?.key);
  }

  return (
    <Sheet
      visible
      onClose={onClose}
      title={item.name}
      width={620}
      footer={
        <View style={s.footer}>
          <View style={s.qty}>
            <Pressable onPress={() => setQty((q) => Math.max(1, q - 1))} style={s.qbtn} accessibilityLabel="Less">
              <Text style={s.qbtnText}>−</Text>
            </Pressable>
            <Text style={s.qnum}>{qty}</Text>
            <Pressable onPress={() => setQty((q) => Math.min(Math.min(50, maxQty ?? 50), q + 1))} style={s.qbtn} accessibilityLabel="More">
              <Text style={s.qbtnText}>+</Text>
            </Pressable>
          </View>
          {editing && onRemove ? <Btn kind="ghost" label="Remove" onPress={() => onRemove(editing.key)} /> : null}
          <Btn
            label={canSave ? `${editing ? 'Update' : 'Add to order'} · ${money(unitPrice * qty)}` : 'Choose an option'}
            onPress={save}
            disabled={!canSave}
            style={{ flex: 1 }}
          />
        </View>
      }
    >
      <Text style={s.desc}>{item.description}</Text>
      {typeof item.stock === 'number' ? (
        <Text style={[s.desc, { color: C.warn, fontWeight: '700', marginTop: 6 }]}>
          {maxQty ?? item.stock} left tonight
        </Text>
      ) : null}

      {needsVariant && (
        <Section title="Choose option" required={!variant}>
          <View style={s.wrap}>
            {item.variants!.map((v) => (
              <Option key={v.name} label={v.name} sub={money(v.price)} on={variant === v.name} onPress={() => setVariant(v.name)} big />
            ))}
          </View>
        </Section>
      )}

      <Section title="Custom note · prints on the kitchen docket">
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Type any note, e.g. sauce on the side, birthday candle"
          placeholderTextColor={C.muted}
          maxLength={140}
          multiline
          style={[s.input, { minHeight: 56, textAlignVertical: 'top' }]}
          accessibilityLabel="Custom note"
        />
        <View style={[s.wrap, { marginTop: 8 }]}>
          {QUICK_NOTES.map((n) => (
            <Option key={n} label={n} on={note.includes(n)} onPress={() => setNote((t) => (t.includes(n) ? t.replace(n, '').replace(/^[,\s]+|[,\s]+$/g, '').replace(/,\s*,/g, ',') : t ? `${t}, ${n}` : n))} />
          ))}
        </View>
      </Section>


      {guests > 0 && (
        <Section title="Seat (which guest)">
          <View style={s.wrap}>
            <Option label="Shared" on={seat === null} onPress={() => setSeat(null)} />
            {Array.from({ length: guests }, (_, i) => i + 1).map((n) => (
              <Option key={n} label={`Seat ${n}`} on={seat === n} onPress={() => setSeat(n)} />
            ))}
          </View>
        </Section>
      )}

      <Section title="Course">
        <View style={s.wrap}>
          {COURSES.map((c) => (
            <Option key={c} label={c} on={course === c} onPress={() => setCourse(c)} />
          ))}
        </View>
      </Section>

      {showsSpice(item) && (
        <Section title="Spice level">
          <View style={s.wrap}>
            <Option label="As usual" on={!spice} onPress={() => setSpice(undefined)} />
            {SPICE_LEVELS.map((l) => (
              <Option key={l} label={l} on={spice === l} onPress={() => setSpice(l)} />
            ))}
          </View>
        </Section>
      )}

      <Section title="Requests & allergies">
        <View style={s.wrap}>
          {DIETARY.map((m) => (
            <Option key={m.name} label={m.name} on={mods.some((x) => x.name === m.name)} onPress={() => toggleMod(m)} alert={m.alert} />
          ))}
        </View>
        {mods.some((m) => m.alert) && (
          <Text style={s.alertText}>⚠ Allergy/dietary flag: this will print in red for the kitchen. Confirm with the chef before promising.</Text>
        )}
      </Section>

      {addOns.length > 0 && (
        <Section title="Add-ons">
          <View style={s.wrap}>
            {addOns.map((m) => (
              <Option key={m.name} label={m.name} sub={`+${money(m.price)}`} on={mods.some((x) => x.name === m.name)} onPress={() => toggleMod(m)} />
            ))}
          </View>
        </Section>
      )}

    </Sheet>
  );
}

function Section({ title, required, children }: { title: string; required?: boolean; children: React.ReactNode }) {
  return (
    <View style={{ marginTop: 16 }}>
      <Text style={s.label}>
        {title}
        {required ? <Text style={{ color: C.danger }}>  · required</Text> : null}
      </Text>
      {children}
    </View>
  );
}

function Option({
  label,
  sub,
  on,
  onPress,
  alert,
  big,
}: {
  label: string;
  sub?: string;
  on: boolean;
  onPress: () => void;
  alert?: boolean;
  big?: boolean;
}) {
  const color = alert ? C.danger : C.brand;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[s.opt, big && { paddingVertical: 14, minWidth: 130 }, on && { backgroundColor: color, borderColor: color }]}
    >
      <Text style={[s.optText, on && { color: '#fff' }, alert && !on && { color: C.danger }]}>{label}</Text>
      {sub ? <Text style={[s.optSub, on && { color: '#fff' }]}>{sub}</Text> : null}
    </Pressable>
  );
}

const s = StyleSheet.create({
  desc: { color: C.muted, fontSize: 15, marginTop: -6 },
  label: { fontSize: 12, fontWeight: '800', color: C.muted, textTransform: 'uppercase', marginBottom: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  opt: { borderWidth: 1.5, borderColor: C.border, backgroundColor: C.card, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 14, alignItems: 'center' },
  optText: { fontWeight: '700', color: C.text, fontSize: 15 },
  optSub: { color: C.muted, fontSize: 13, marginTop: 2, fontWeight: '600' },
  alertText: { color: C.danger, marginTop: 8, fontWeight: '600' },
  input: { backgroundColor: C.card, borderRadius: 12, borderWidth: 1.5, borderColor: C.border, padding: 12, fontSize: 16, color: C.text },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  qty: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 4 },
  qbtn: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  qbtnText: { fontSize: 24, fontWeight: '700', color: C.brand },
  qnum: { width: 36, textAlign: 'center', fontSize: 18, fontWeight: '800' },
});
