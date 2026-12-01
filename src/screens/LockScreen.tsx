import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PinPad } from '../components/PinPad';
import { RESTAURANT_FULL_NAME } from '../lib/config';
import { ROLE_LABEL } from '../lib/permissions';
import { useStore } from '../lib/store';
import { C } from '../theme';

/** Square-style "Who's working?" screen: tap your name, enter your 4-digit PIN. */
export function LockScreen() {
  const { staff, signInStaff, live } = useStore();
  const [who, setWho] = useState<string | null>(null);
  const active = staff.filter((m) => m.active);
  const member = active.find((m) => m.id === who);

  return (
    <ScrollView contentContainerStyle={s.wrap}>
      <Text style={s.brand}>{RESTAURANT_FULL_NAME}</Text>
      <Text style={s.title}>{member ? `Hi ${member.name}, enter your PIN` : "Who's working?"}</Text>

      {!member ? (
        <View style={s.grid}>
          {active.map((m) => (
            <Pressable key={m.id} onPress={() => setWho(m.id)} style={({ pressed }) => [s.tile, pressed && { borderColor: C.brand }]}>
              <View style={[s.avatar, { backgroundColor: m.role === 'manager' ? C.brand : C.accent }]}>
                <Text style={s.avatarText}>{m.name.slice(0, 1).toUpperCase()}</Text>
              </View>
              <Text style={s.name}>{m.name}</Text>
              <Text style={s.role}>{ROLE_LABEL[m.role]}</Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <View style={{ alignItems: 'center' }}>
          <PinPad resetKey={member.id} onSubmit={async (pin) => {
            const r = await signInStaff(member.id, pin);
            return r.ok ? null : r.error;
          }} />
          <Pressable onPress={() => setWho(null)} style={s.back}>
            <Ionicons name="chevron-back" size={20} color={C.brand} />
            <Text style={{ color: C.brand, fontWeight: '700' }}>Not {member.name}?</Text>
          </Pressable>
        </View>
      )}

      {!live ? <Text style={s.hint}>Demo PINs — Rupesh (Manager) 1234 · Sita 1111 · Liam 2222</Text> : null}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  wrap: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: C.bg },
  brand: { color: C.brand, fontWeight: '800', fontSize: 16, marginBottom: 6 },
  title: { fontSize: 28, fontWeight: '800', color: C.text, marginBottom: 24, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, justifyContent: 'center', maxWidth: 720 },
  tile: { width: 150, alignItems: 'center', backgroundColor: C.card, borderRadius: 18, padding: 18, borderWidth: 2, borderColor: C.border },
  avatar: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  avatarText: { color: '#fff', fontSize: 28, fontWeight: '800' },
  name: { fontSize: 18, fontWeight: '800', color: C.text },
  role: { color: C.muted, fontWeight: '600', marginTop: 2 },
  back: { flexDirection: 'row', alignItems: 'center', marginTop: 20, padding: 8 },
  hint: { color: C.muted, marginTop: 28, textAlign: 'center' },
});
