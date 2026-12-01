import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { catStyle } from '../data/categoryStyle';
import { basePrice } from '../lib/menu';
import { money } from '../lib/money';
import { C } from '../theme';
import type { MenuItem } from '../types';

/** Dish tile: coloured top band shows its category; bubble shows how many are in the order. */
export function ItemCard({
  item,
  width,
  onPress,
  onInfo,
  inCart = 0,
}: {
  item: MenuItem;
  width: number;
  inCart?: number;
  onPress: () => void;
  onInfo: () => void;
}) {
  const cs = catStyle(item.category);
  const hasVariants = !!item.variants?.length;
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onInfo}
      delayLongPress={350}
      style={({ pressed }) => [
        s.card,
        { width },
        inCart > 0 && { borderColor: cs.color, borderWidth: 2, backgroundColor: cs.tint },
        !item.available && { opacity: 0.5 },
        pressed && { transform: [{ scale: 0.97 }], borderColor: cs.color },
      ]}
      accessibilityLabel={`${item.name}, ${money(basePrice(item))}${typeof item.stock === 'number' ? `, ${item.stock} left` : ''}. Long press for staff info.`}
    >
      <View style={[s.band, { backgroundColor: item.available ? cs.color : C.muted }]} />
      {!item.available ? (
        <View style={s.sold}>
          <Text style={s.soldText}>SOLD OUT</Text>
        </View>
      ) : null}
      {inCart > 0 ? (
        <View style={[s.bubble, { backgroundColor: cs.color }]}>
          <Text style={s.bubbleText}>{inCart}</Text>
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text style={[s.name, inCart > 0 && { paddingRight: 26 }]} numberOfLines={2}>
          {item.name}
        </Text>
        <Text style={s.desc} numberOfLines={2}>
          {item.description}
        </Text>
      </View>
      <View style={s.foot}>
        <Text style={[s.price, { color: cs.color }]}>
          {hasVariants ? <Text style={s.from}>from </Text> : null}
          {money(basePrice(item))}
          {item.unit ? <Text style={s.unit}> {item.unit}</Text> : null}
        </Text>
        {typeof item.stock === 'number' && item.available ? (
          <View style={[s.left, item.stock - inCart <= 3 && { backgroundColor: '#FDF0D8', borderColor: '#F0C36A' }]}>
            <Text style={[s.leftText, item.stock - inCart <= 3 && { color: C.warn }]}>{Math.max(0, item.stock - inCart)} left</Text>
          </View>
        ) : null}
        <Pressable onPress={onInfo} hitSlop={10} style={[s.info, { backgroundColor: cs.tint }]} accessibilityLabel={`Staff info for ${item.name}`}>
          <Text style={[s.infoText, { color: cs.color }]}>i</Text>
        </Pressable>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: C.card,
    borderRadius: 14,
    padding: 14,
    paddingTop: 16,
    margin: 6,
    minHeight: 124,
    borderWidth: 1,
    borderColor: C.border,
    overflow: 'visible',
    shadowColor: '#1F2329',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  band: { position: 'absolute', top: 0, left: 14, right: 14, height: 4, borderBottomLeftRadius: 4, borderBottomRightRadius: 4 },
  name: { fontSize: 16, fontWeight: '700', color: C.text },
  desc: { fontSize: 13, color: C.muted, marginTop: 4, lineHeight: 18 },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  price: { fontSize: 16, fontWeight: '800' },
  from: { fontSize: 12, fontWeight: '600', color: C.muted },
  unit: { fontSize: 12, fontWeight: '500', color: C.muted },
  info: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  infoText: { fontWeight: '800', fontStyle: 'italic', fontSize: 15 },
  bubble: { position: 'absolute', top: -8, right: -8, minWidth: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, zIndex: 2, borderWidth: 2, borderColor: '#fff' },
  left: { marginLeft: 'auto', marginRight: 8, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999, backgroundColor: C.bg, borderWidth: 1, borderColor: C.border },
  leftText: { fontSize: 12, fontWeight: '800', color: C.muted },
  sold: { position: 'absolute', top: 10, right: 10, backgroundColor: C.text, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, zIndex: 2 },
  soldText: { color: '#fff', fontWeight: '800', fontSize: 10, letterSpacing: 0.5 },
  bubbleText: { color: '#fff', fontWeight: '800', fontSize: 15 },
});
