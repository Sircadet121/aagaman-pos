import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { buildReceipt, receiptSms, receiptSubject, receiptTotals } from '../../supabase/functions/_shared/receiptTemplate';
import { useStore } from '../lib/store';
import { C } from '../theme';
import type { Order } from '../types';

/**
 * Shows exactly what the customer receives — the email (drawn the same way as the real email)
 * or the text message. Uses the same template as the server, so the preview never drifts.
 */
export function ReceiptPreview({ orders, mode, to, onClose }: { orders: Order[] | null; mode: 'email' | 'sms'; to: string; onClose: () => void }) {
  const { business, live } = useStore();
  if (!orders?.length) return null;
  const d = buildReceipt(orders as never, business);
  const sms = receiptSms(d);

  return (
    // An overlay (not a Modal): it is drawn inside the checkout / receipt screen, because iOS can't stack modals
    <View style={[StyleSheet.absoluteFill, { zIndex: 50 }]}>
      <Pressable style={s.backdrop} onPress={onClose}>
        <Pressable onPress={() => {}} style={s.phoneWrap}>
        <View style={s.phone}>
          <View style={s.bar}>
            <Text style={s.barTitle}>{mode === 'email' ? 'What the customer gets · Email' : 'What the customer gets · Text'}</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close preview">
              <Ionicons name="close" size={24} color={C.text} />
            </Pressable>
          </View>
          {!live ? <Text style={s.demo}>Demo mode — this is a preview; nothing was actually sent.</Text> : null}

          {mode === 'email' ? (
            <ScrollView style={{ flex: 1, backgroundColor: '#F2F3F5' }} contentContainerStyle={{ padding: 14 }}>
              <View style={s.mailHead}>
                <Text style={s.mailMeta}>
                  <Text style={{ fontWeight: '700' }}>From </Text>
                  {d.name}
                </Text>
                <Text style={s.mailMeta}>
                  <Text style={{ fontWeight: '700' }}>To </Text>
                  {to}
                </Text>
                <Text style={s.mailSubject}>{receiptSubject(d)}</Text>
              </View>
              <View style={s.card}>
                <View style={s.hero}>
                  <Text style={s.heroName}>{d.name}</Text>
                  {[d.address, d.phone].filter(Boolean).length ? <Text style={s.heroSub}>{[d.address, d.phone].filter(Boolean).join(' · ')}</Text> : null}
                </View>
                <View style={{ padding: 20 }}>
                  <Text style={s.kicker}>TAX INVOICE{d.abn ? ` · ABN ${d.abn}` : ''}</Text>
                  <Text style={s.total}>${d.total.toFixed(2)}</Text>
                  <Text style={s.meta}>
                    Order #{d.orderNo}
                    {d.tableNo ? ` · Table ${d.tableNo}` : ''} · {d.when}
                  </Text>
                  {d.paidBy ? <Text style={s.paid}>Paid · {d.paidBy}</Text> : null}
                  <View style={{ marginTop: 12 }}>
                    {d.lines.map((l, i) => (
                      <View key={i} style={s.line}>
                        <Text style={s.qty}>{l.qty}</Text>
                        <View style={{ flex: 1 }}>
                          <Text style={s.lname}>
                            {l.name}
                            {l.comped ? <Text style={{ color: C.good, fontSize: 12 }}> complimentary</Text> : null}
                          </Text>
                          {l.detail ? <Text style={s.ldetail}>{l.detail}</Text> : null}
                        </View>
                        <Text style={s.lname}>${l.amount.toFixed(2)}</Text>
                      </View>
                    ))}
                  </View>
                  <View style={{ marginTop: 8 }}>
                    {receiptTotals(d).map((r, i) => (
                      <View key={i} style={[s.trow, r.kind === 'total' && { marginTop: 8 }]}>
                        <Text style={[s.tlabel, r.kind === 'total' && s.tbig, r.kind === 'good' && { color: C.good }, r.kind === 'muted' && { color: C.muted }]}>{r.label}</Text>
                        <Text style={[s.tlabel, r.kind === 'total' && s.tbig, r.kind === 'good' && { color: C.good }, r.kind === 'muted' && { color: C.muted }]}>{r.value}</Text>
                      </View>
                    ))}
                  </View>
                </View>
                <Text style={s.footer}>{d.footer || 'Thank you for dining with us!'}</Text>
              </View>
            </ScrollView>
          ) : (
            <View style={{ flex: 1, backgroundColor: '#fff', padding: 16 }}>
              <Text style={s.smsFrom}>{to}</Text>
              <View style={s.bubble}>
                <Text style={s.bubbleText}>{sms}</Text>
              </View>
              <Text style={s.smsCount}>{sms.length} / 160 characters · 1 message</Text>
            </View>
          )}
        </View>
        </Pressable>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(20,22,26,0.55)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  phoneWrap: { width: '100%', maxWidth: 440, height: '90%', maxHeight: 820 },
  phone: { flex: 1, backgroundColor: '#fff', borderRadius: 24, overflow: 'hidden' },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1, borderColor: C.border },
  barTitle: { fontWeight: '800', fontSize: 15, color: C.text },
  demo: { backgroundColor: '#FFF8EC', color: C.warn, fontWeight: '600', fontSize: 12, paddingHorizontal: 16, paddingVertical: 8 },
  mailHead: { paddingHorizontal: 4, paddingBottom: 12 },
  mailMeta: { color: '#5B616B', fontSize: 13, marginBottom: 2 },
  mailSubject: { fontWeight: '800', fontSize: 16, color: C.text, marginTop: 6 },
  card: { backgroundColor: '#fff', borderRadius: 16, overflow: 'hidden' },
  hero: { backgroundColor: '#2B2F36', padding: 20 },
  heroName: { color: '#fff', fontSize: 20, fontWeight: '800' },
  heroSub: { color: '#C9CDD3', fontSize: 12, marginTop: 4 },
  kicker: { color: C.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  total: { fontSize: 30, fontWeight: '800', color: C.text, marginTop: 4 },
  meta: { color: '#5B616B', fontSize: 13, marginTop: 2 },
  paid: { color: C.good, fontWeight: '600', fontSize: 13, marginTop: 2 },
  line: { flexDirection: 'row', gap: 8, paddingVertical: 8, borderBottomWidth: 1, borderColor: '#EEF0F2' },
  qty: { width: 20, fontWeight: '700', color: C.text },
  lname: { color: C.text, fontSize: 14 },
  ldetail: { color: C.muted, fontSize: 12, marginTop: 2 },
  trow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2 },
  tlabel: { color: C.text, fontSize: 13 },
  tbig: { fontSize: 18, fontWeight: '800' },
  footer: { textAlign: 'center', color: '#5B616B', padding: 16, borderTopWidth: 1, borderColor: '#EEF0F2' },
  smsFrom: { textAlign: 'center', color: C.muted, fontWeight: '600', marginBottom: 16 },
  bubble: { alignSelf: 'flex-start', maxWidth: '85%', backgroundColor: '#E9E9EB', borderRadius: 18, paddingVertical: 10, paddingHorizontal: 14 },
  bubbleText: { fontSize: 16, color: '#111', lineHeight: 21 },
  smsCount: { color: C.muted, fontSize: 12, marginTop: 10 },
});
