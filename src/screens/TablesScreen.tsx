import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { Btn } from '../components/ui';
import { ORDER_SITE_URL } from '../lib/config';
import { useStore } from '../lib/store';
import { tableUrl } from '../lib/urls';
import { C } from '../theme';


export function TablesScreen() {
  const { layout } = useStore();
  const [count, setCount] = useState(Math.max(1, ...layout.map((t) => t.no)));
  // Until the ordering website is online, show sample codes that open the restaurant's own website
  const sample = !ORDER_SITE_URL;
  const base = ORDER_SITE_URL || 'https://www.aagamanrestaurant.com.au/';

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <Text style={s.h1}>QR table ordering</Text>
      <Text style={s.p}>
        Each table has its own QR code. Guests scan it with their phone camera, order from the menu, and the order appears on the
        Orders screen tagged with the table number — no app needed.
      </Text>

      {sample ? (
        <View style={s.info}>
          <Text style={s.infoTitle}>Sample codes</Text>
          <Text style={s.p}>
            For now these open Aagaman's website. Once online ordering is switched on, the same screen shows codes that open the order
            page for each table. Use “+ QR Table” on the Orders screen to show how a table order arrives.
          </Text>
        </View>
      ) : null}

      <View style={s.row}>
        <Text style={{ fontWeight: '700', color: C.text }}>Tables: {count}</Text>
        <Btn small kind="secondary" label="−" onPress={() => setCount((c) => Math.max(1, c - 1))} />
        <Btn small kind="secondary" label="+" onPress={() => setCount((c) => Math.min(60, c + 1))} />
      </View>

      <View style={s.grid}>
        <View style={[s.card, { borderColor: C.accent }]}>
          <Text style={s.table}>Takeaway / pickup</Text>
          <QRCode value={tableUrl(base)} size={130} color={C.text} />
          <Text style={s.url} numberOfLines={1}>
            {sample ? 'Sample' : tableUrl(base)}
          </Text>
        </View>
        {Array.from({ length: count }, (_, i) => i + 1).map((n) => (
          <View key={n} style={s.card}>
            <Text style={s.table}>Table {n}</Text>
            <QRCode value={tableUrl(base, n)} size={130} color={C.text} />
            <Text style={s.url} numberOfLines={1}>
              {sample ? 'Sample' : tableUrl(base, n)}
            </Text>
          </View>
        ))}
      </View>
      <Text style={[s.p, { marginTop: 12 }]}>Tip: screenshot this page to print the QR codes, or open the ordering site's /qr-sheet.html.</Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  info: { backgroundColor: C.card, borderRadius: 12, borderWidth: 1, borderColor: C.border, padding: 14, marginTop: 12 },
  infoTitle: { fontWeight: '800', color: C.text, marginBottom: 4 },
  h1: { fontSize: 24, fontWeight: '800', color: C.text },
  p: { fontSize: 15, color: C.muted, lineHeight: 22, marginTop: 6 },
  warn: { backgroundColor: '#FFF4E0', borderRadius: 12, padding: 14, marginTop: 12, borderWidth: 1, borderColor: '#F0C97A' },
  warnTitle: { fontWeight: '800', color: C.warn },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 16 },
  card: { width: 170, backgroundColor: C.card, borderRadius: 14, padding: 14, alignItems: 'center', borderWidth: 1.5, borderColor: C.border },
  table: { fontSize: 16, fontWeight: '800', color: C.text, marginBottom: 10 },
  placeholder: { width: 130, height: 130, backgroundColor: C.bg, borderRadius: 8 },
  url: { fontSize: 10, color: C.muted, marginTop: 8, maxWidth: 140 },
});
