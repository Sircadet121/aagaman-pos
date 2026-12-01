import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StaffInfoBody } from '../components/StaffInfo';
import { Btn, Chip } from '../components/ui';
import { STAFF_INFO } from '../data/staffInfo';
import { useStore } from '../lib/store';
import { C } from '../theme';

/** "Learn the menu" flashcards for new staff. */
export function LearnScreen() {
  const { menu } = useStore();
  const categories = useMemo(() => Array.from(new Set(menu.map((m) => m.category))), [menu]);
  const [category, setCategory] = useState('');
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const deck = menu.filter((m) => !category || m.category === category);
  const item = deck[Math.min(index, deck.length - 1)];
  const info = item ? STAFF_INFO[item.id] : undefined;

  const go = (d: number) => {
    setFlipped(false);
    setIndex((i) => (i + d + deck.length) % deck.length);
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, alignItems: 'center' }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, alignSelf: 'stretch' }}>
        <Chip label="All dishes" active={!category} onPress={() => { setCategory(''); setIndex(0); setFlipped(false); }} />
        {categories.map((c) => (
          <Chip key={c} label={c} active={category === c} onPress={() => { setCategory(c); setIndex(0); setFlipped(false); }} />
        ))}
      </ScrollView>

      {item ? (
        <>
          <Text style={s.progress}>
            Card {Math.min(index, deck.length - 1) + 1} of {deck.length}
          </Text>
          <Pressable onPress={() => setFlipped((f) => !f)} style={s.card} accessibilityHint="Tap to flip the card">
            {!flipped ? (
              <View style={{ alignItems: 'center', justifyContent: 'center', flex: 1 }}>
                <Text style={s.cat}>{item.category}</Text>
                <Text style={s.name}>{item.name}</Text>
                {info?.pronounce ? <Text style={s.pron}>“{info.pronounce}”</Text> : null}
                <Text style={s.hint}>Can you describe this dish to a guest? Tap to check.</Text>
              </View>
            ) : (
              <View>
                <Text style={[s.name, { textAlign: 'left', fontSize: 22 }]}>{item.name}</Text>
                <StaffInfoBody item={item} />
              </View>
            )}
          </Pressable>
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
            <Btn label="← Previous" kind="secondary" onPress={() => go(-1)} />
            <Btn label={flipped ? 'Hide answer' : 'Show answer'} kind="secondary" onPress={() => setFlipped((f) => !f)} />
            <Btn label="Next →" onPress={() => go(1)} />
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  progress: { color: C.muted, marginTop: 16, marginBottom: 8, fontWeight: '600' },
  card: {
    width: '100%',
    maxWidth: 640,
    minHeight: 380,
    backgroundColor: C.card,
    borderRadius: 20,
    padding: 24,
    borderWidth: 2,
    borderColor: C.accent,
  },
  cat: { color: C.muted, fontWeight: '700', textTransform: 'uppercase', marginBottom: 8 },
  name: { fontSize: 32, fontWeight: '800', color: C.text, textAlign: 'center' },
  pron: { fontSize: 18, color: C.brand, marginTop: 8, fontWeight: '600' },
  hint: { color: C.muted, marginTop: 28, textAlign: 'center' },
});
