import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Btn } from '../components/ui';
import { RESTAURANT_FULL_NAME } from '../lib/config';
import { useStore } from '../lib/store';
import { C } from '../theme';

export function LoginScreen() {
  const { signIn } = useStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function go() {
    setBusy(true);
    setError(null);
    const r = await signIn(email, password);
    setBusy(false);
    if (!r.ok) setError(r.error);
  }

  return (
    <View style={s.wrap}>
      <View style={s.card}>
        <Text style={s.brand}>{RESTAURANT_FULL_NAME}</Text>
        <Text style={s.sub}>Staff sign-in</Text>
        <TextInput style={s.input} placeholder="Staff email" placeholderTextColor={C.muted} autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
        <TextInput style={s.input} placeholder="Password" placeholderTextColor={C.muted} secureTextEntry value={password} onChangeText={setPassword} onSubmitEditing={go} />
        {error ? <Text style={{ color: C.danger, marginTop: 8 }}>{error}</Text> : null}
        <Btn label="Sign in" onPress={go} loading={busy} disabled={!email || !password} style={{ marginTop: 14 }} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: C.bg },
  card: { width: '100%', maxWidth: 420, backgroundColor: C.card, borderRadius: 18, padding: 24, borderWidth: 1, borderColor: C.border },
  brand: { fontSize: 22, fontWeight: '800', color: C.brand },
  sub: { color: C.muted, marginBottom: 16, marginTop: 4 },
  input: { backgroundColor: C.bg, borderRadius: 12, borderWidth: 1.5, borderColor: C.border, padding: 14, fontSize: 17, marginTop: 10, color: C.text },
});
