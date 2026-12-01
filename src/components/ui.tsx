import React, { useEffect, useRef } from 'react';
import { useStore } from '../lib/store';
import { ApprovalPrompt } from './ApprovalPrompt';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { C } from '../theme';

export function Btn({
  label,
  onPress,
  kind = 'primary',
  disabled,
  loading,
  style,
  small,
}: {
  label: string;
  onPress?: () => void;
  kind?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'good';
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  small?: boolean;
}) {
  const bg = { primary: C.brand, secondary: C.card, ghost: 'transparent', danger: C.danger, good: C.good }[kind];
  const fg = kind === 'secondary' || kind === 'ghost' ? C.brand : '#fff';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        s.btn,
        small && s.btnSmall,
        { backgroundColor: bg, borderColor: kind === 'secondary' ? C.border : bg, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[s.btnText, small && { fontSize: 14 }, { color: fg }]}>{label}</Text>}
    </Pressable>
  );
}

export function Chip({ label, active, onPress, color }: { label: string; active?: boolean; onPress?: () => void; color?: string }) {
  const c = color ?? C.brand;
  return (
    <Pressable
      onPress={onPress}
      style={[s.chip, { borderColor: active ? c : C.border, backgroundColor: active ? c : C.card }]}
    >
      <Text style={{ color: active ? '#fff' : C.text, fontWeight: '600', fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

export function Badge({ label, color }: { label: string; color: string }) {
  return (
    <View style={[s.badge, { backgroundColor: color }]}>
      <Text style={s.badgeText}>{label}</Text>
    </View>
  );
}

export function Sheet({
  visible,
  onClose,
  title,
  children,
  footer,
  overlay,
  width = 520,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode; // stays visible below the scrolling content
  overlay?: React.ReactNode; // drawn on top of the sheet (e.g. a preview) — iOS can't stack modals
  width?: number;
}) {
  const { setSheetOpen } = useStore();
  const id = useRef(`sheet-${Math.random().toString(36).slice(2)}`).current;
  useEffect(() => {
    if (!visible) return;
    setSheetOpen(id, true);
    return () => setSheetOpen(id, false);
  }, [visible, id, setSheetOpen]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} supportedOrientations={['portrait', 'landscape']}>
      <Pressable style={s.backdrop} onPress={onClose}>
        <Pressable style={[s.sheet, { maxWidth: width }]} onPress={() => {}}>
          <View style={s.sheetHead}>
            <Text style={s.sheetTitle}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close">
              <Text style={{ fontSize: 22, color: C.muted }}>✕</Text>
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" style={{ flexShrink: 1 }}>
            {children}
          </ScrollView>
          {footer ? <View style={s.sheetFoot}>{footer}</View> : null}
        </Pressable>
      </Pressable>
      {overlay}
      {/* Manager approval appears inside the top-most sheet (iOS can't stack separate modals) */}
      <ApprovalPrompt hostId={id} />
    </Modal>
  );
}

const s = StyleSheet.create({
  btn: { paddingVertical: 14, paddingHorizontal: 18, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  btnSmall: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10 },
  btnText: { fontWeight: '700', fontSize: 16 },
  chip: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, marginRight: 8 },
  badge: { paddingVertical: 3, paddingHorizontal: 8, borderRadius: 6, alignSelf: 'flex-start' },
  badgeText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  sheet: { width: '100%', maxHeight: '90%', backgroundColor: C.bg, borderRadius: 18, padding: 20 },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sheetFoot: { borderTopWidth: 1, borderColor: C.border, paddingTop: 12, marginTop: 8 },
  sheetTitle: { fontSize: 22, fontWeight: '800', color: C.text, flex: 1, marginRight: 12 },
});
