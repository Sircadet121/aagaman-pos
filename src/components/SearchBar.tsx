import { Ionicons } from '@expo/vector-icons';
import React, { useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { catStyle } from '../data/categoryStyle';
import { basePrice } from '../lib/menu';
import { money } from '../lib/money';
import { C } from '../theme';
import type { MenuItem } from '../types';

/** Search box that shows recent dishes and recent searches when focused and empty. */
export function SearchBar({
  value,
  onChange,
  onSubmit,
  recent,
  onPickRecent,
  onClearRecent,
  recentItems = [],
  onPickItem,
  onClearRecentItems,
}: {
  value: string;
  onChange: (t: string) => void;
  onSubmit: () => void;
  recent: string[];
  onPickRecent: (t: string) => void;
  onClearRecent: () => void;
  recentItems?: MenuItem[];
  onPickItem?: (item: MenuItem) => void;
  onClearRecentItems?: () => void;
}) {
  const [focused, setFocused] = useState(false);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showRecent = focused && !value && (recent.length > 0 || recentItems.length > 0);

  return (
    <View style={{ zIndex: 10 }}>
      <View style={[s.box, focused && { borderColor: C.brand }]}>
        <Text style={s.icon}>⌕</Text>
        <TextInput
          value={value}
          onChangeText={onChange}
          onSubmitEditing={onSubmit}
          onFocus={() => {
            if (blurTimer.current) clearTimeout(blurTimer.current);
            setFocused(true);
          }}
          // small delay so a tap on a recent search registers before the list closes
          onBlur={() => {
            blurTimer.current = setTimeout(() => setFocused(false), 150);
          }}
          placeholder="Search the menu — e.g. momo, butter chicken, naan"
          placeholderTextColor={C.muted}
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="none"
          style={s.input}
          accessibilityLabel="Search menu"
        />
        {!!value && (
          <Pressable onPress={() => onChange('')} hitSlop={10} accessibilityLabel="Clear search">
            <Text style={s.clear}>✕</Text>
          </Pressable>
        )}
      </View>

      {showRecent && (
        <View style={s.dropdown}>
          {recentItems.length > 0 && onPickItem ? (
            <>
              <View style={s.dropHead}>
                <Text style={s.dropTitle}>Recent dishes</Text>
                {onClearRecentItems ? (
                  <Pressable onPress={onClearRecentItems} hitSlop={8}>
                    <Text style={{ color: C.brand, fontWeight: '600' }}>Clear</Text>
                  </Pressable>
                ) : null}
              </View>
              <View style={s.itemGrid}>
                {recentItems.slice(0, 6).map((m) => {
                  const cs = catStyle(m.category);
                  return (
                    <Pressable
                      key={m.id}
                      onPress={() => onPickItem(m)}
                      style={({ pressed }) => [s.itemChip, { borderColor: cs.tint }, pressed && { backgroundColor: cs.tint }, !m.available && { opacity: 0.45 }]}
                      accessibilityLabel={`Add ${m.name} again`}
                    >
                      <View style={[s.dot, { backgroundColor: cs.color }]} />
                      <View style={{ flex: 1 }}>
                        <Text style={s.itemName} numberOfLines={1}>
                          {m.name}
                        </Text>
                        <Text style={s.itemPrice}>{m.available ? money(basePrice(m)) : 'Sold out'}</Text>
                      </View>
                      <Ionicons name="add-circle" size={22} color={cs.color} />
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : null}

          {recent.length > 0 ? (
            <>
              <View style={[s.dropHead, recentItems.length > 0 && { borderTopWidth: 1, borderColor: C.border, marginTop: 6 }]}>
                <Text style={s.dropTitle}>Recent searches</Text>
                <Pressable onPress={onClearRecent} hitSlop={8}>
                  <Text style={{ color: C.brand, fontWeight: '600' }}>Clear</Text>
                </Pressable>
              </View>
              {recent.slice(0, 5).map((r) => (
                <Pressable key={r} onPress={() => onPickRecent(r)} style={({ pressed }) => [s.row, pressed && { backgroundColor: C.bg }]}>
                  <Text style={s.clock}>↺</Text>
                  <Text style={s.rowText}>{r}</Text>
                </Pressable>
              ))}
            </>
          ) : null}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.card,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: C.border,
    paddingHorizontal: 14,
  },
  icon: { fontSize: 22, color: C.muted, marginRight: 8 },
  input: { flex: 1, fontSize: 17, paddingVertical: 14, color: C.text, ...(Platform.OS === 'web' ? { outlineWidth: 0 } : null) },
  clear: { fontSize: 18, color: C.muted, paddingHorizontal: 4 },
  dropdown: {
    position: 'absolute',
    top: 58,
    left: 0,
    right: 0,
    backgroundColor: C.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    paddingVertical: 6,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  dropHead: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 8 },
  dropTitle: { color: C.muted, fontWeight: '700', fontSize: 13, textTransform: 'uppercase' },
  itemGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 12, paddingBottom: 8 },
  itemChip: { flexDirection: 'row', alignItems: 'center', gap: 8, width: '48%', flexGrow: 1, borderWidth: 1.5, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 10, backgroundColor: C.card },
  dot: { width: 8, height: 28, borderRadius: 4 },
  itemName: { fontWeight: '700', color: C.text, fontSize: 15 },
  itemPrice: { color: C.muted, fontSize: 12, marginTop: 1 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12 },
  clock: { fontSize: 16, color: C.muted, marginRight: 10 },
  rowText: { fontSize: 16, color: C.text },
});
