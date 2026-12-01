import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { C } from '../theme';

/** 4-digit PIN keypad. Calls onSubmit when 4 digits are entered; shows the returned error. */
export function PinPad({ onSubmit, resetKey }: { onSubmit: (pin: string) => Promise<string | null>; resetKey?: string }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setPin('');
    setError(null);
  }, [resetKey]);

  async function press(d: string) {
    if (busy || pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    setError(null);
    if (next.length === 4) {
      setBusy(true);
      const err = await onSubmit(next);
      setBusy(false);
      setPin('');
      if (err) setError(err);
    }
  }

  // Hardware keyboard support (laptop/web demo)
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const h = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') setPin((p) => p.slice(0, -1));
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  return (
    <View style={{ alignItems: 'center' }}>
      <View style={s.dots}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={[s.dot, i < pin.length && s.dotOn, error && { borderColor: C.danger }]} />
        ))}
      </View>
      <View style={{ height: 24, justifyContent: 'center' }}>
        {busy ? <ActivityIndicator color={C.brand} /> : error ? <Text style={s.error}>{error}</Text> : null}
      </View>
      <View style={s.grid}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((k, i) =>
          k === '' ? (
            <View key={i} style={s.key} />
          ) : (
            <Pressable
              key={i}
              onPress={() => (k === '⌫' ? setPin((p) => p.slice(0, -1)) : press(k))}
              style={({ pressed }) => [s.key, s.keyBtn, pressed && { backgroundColor: '#E9EBEF' }]}
              accessibilityLabel={k === '⌫' ? 'Delete' : `Digit ${k}`}
            >
              {k === '⌫' ? <Ionicons name="backspace-outline" size={26} color={C.text} /> : <Text style={s.keyText}>{k}</Text>}
            </Pressable>
          ),
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  dots: { flexDirection: 'row', gap: 16, marginBottom: 8 },
  dot: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: C.brand },
  dotOn: { backgroundColor: C.brand },
  error: { color: C.danger, fontWeight: '700' },
  grid: { width: 276, flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 8 },
  key: { width: 84, height: 64 },
  keyBtn: { borderRadius: 16, backgroundColor: C.card, borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center' },
  keyText: { fontSize: 26, fontWeight: '700', color: C.text },
});
