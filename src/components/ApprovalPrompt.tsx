import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useStore } from '../lib/store';
import { C } from '../theme';
import { PinPad } from './PinPad';

/**
 * Shown when a staff member tries a manager-only action: a manager types their PIN to approve.
 * Rendered as an overlay inside the top-most open sheet (hostId = that sheet), or at the app root ("root").
 */
export function ApprovalPrompt({ hostId }: { hostId: string }) {
  const { pendingApproval, approveWithPin, cancelApproval, currentStaff, sheetStack } = useStore();
  const top = sheetStack.length ? sheetStack[sheetStack.length - 1] : 'root';
  if (!pendingApproval || top !== hostId) return null;

  return (
    <View style={s.backdrop}>
      <View style={s.card}>
        <Text style={s.title}>Manager approval needed</Text>
        <View style={s.box}>
          <Ionicons name="shield-checkmark" size={28} color={C.brand} />
          <Text style={s.text}>
            <Text style={{ fontWeight: '800' }}>{currentStaff?.name}</Text> wants to{' '}
            <Text style={{ fontWeight: '800' }}>{pendingApproval.action}</Text>. A manager can approve by entering their PIN.
          </Text>
        </View>
        <PinPad
          resetKey={pendingApproval.action}
          onSubmit={async (pin) => {
            const r = await approveWithPin(pin);
            return r.ok ? null : r.error;
          }}
        />
        <Pressable onPress={cancelApproval} style={s.cancel} accessibilityRole="button">
          <Text style={s.cancelText}>Cancel</Text>
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', padding: 16, zIndex: 100 },
  card: { width: '100%', maxWidth: 420, backgroundColor: C.bg, borderRadius: 18, padding: 20 },
  title: { fontSize: 22, fontWeight: '800', color: C.text, marginBottom: 12 },
  box: { flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: C.card, borderRadius: 14, padding: 14, marginBottom: 16, borderWidth: 1, borderColor: C.border },
  text: { flex: 1, color: C.text, fontSize: 15, lineHeight: 21 },
  cancel: { marginTop: 16, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: C.card, alignItems: 'center' },
  cancelText: { color: C.brand, fontWeight: '700', fontSize: 16 },
});
