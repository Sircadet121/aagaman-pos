import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { STAFF_INFO } from '../data/staffInfo';
import { money } from '../lib/money';
import { C } from '../theme';
import type { MenuItem } from '../types';
import { Sheet } from './ui';

export function StaffInfoBody({ item }: { item: MenuItem }) {
  const info = STAFF_INFO[item.id];
  return (
    <View>
      {info?.pronounce ? <Text style={s.pron}>Say it: “{info.pronounce}”</Text> : null}

      <Text style={s.label}>What to tell guests</Text>
      <Text style={s.body}>{info?.say ?? item.description}</Text>

      <Text style={s.label}>On the menu</Text>
      <Text style={s.body}>{item.description}</Text>

      {item.variants?.length ? (
        <>
          <Text style={s.label}>Options</Text>
          <Text style={s.body}>{item.variants.map((v) => `${v.name} ${money(v.price)}`).join('  ·  ')}</Text>
        </>
      ) : null}

      <View style={s.warnBox}>
        <Text style={s.warnTitle}>Spice level & allergens</Text>
        <Text style={s.warnBody}>
          Confirm with kitchen. Menu codes: {item.tags.length ? item.tags.join(', ') : 'none listed'}.
        </Text>
      </View>

      {info?.pairs?.length ? (
        <>
          <Text style={s.label}>Pairs well with (upsell)</Text>
          <Text style={s.body}>{info.pairs.join('  ·  ')}</Text>
        </>
      ) : null}

      {info?.note ? (
        <>
          <Text style={s.label}>Note for staff</Text>
          <Text style={[s.body, { fontWeight: '600' }]}>{info.note}</Text>
        </>
      ) : null}
    </View>
  );
}

export function StaffInfoModal({ item, onClose }: { item: MenuItem | null; onClose: () => void }) {
  return (
    <Sheet visible={!!item} onClose={onClose} title={item ? `Staff info · ${item.name}` : ''}>
      {item ? <StaffInfoBody item={item} /> : null}
    </Sheet>
  );
}

const s = StyleSheet.create({
  pron: { fontSize: 16, color: C.brand, fontWeight: '700', marginBottom: 6 },
  label: { fontSize: 12, fontWeight: '800', color: C.muted, textTransform: 'uppercase', marginTop: 14, marginBottom: 4 },
  body: { fontSize: 16, color: C.text, lineHeight: 22 },
  warnBox: { marginTop: 14, backgroundColor: '#FFF4E0', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#F0C97A' },
  warnTitle: { fontWeight: '800', color: C.warn, marginBottom: 2 },
  warnBody: { color: C.text },
});
