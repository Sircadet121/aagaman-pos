import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Btn, Chip, Sheet } from '../components/ui';
import { catStyle } from '../data/categoryStyle';
import { basePrice, slugify } from '../lib/menu';
import { money } from '../lib/money';
import { can } from '../lib/permissions';
import { searchMenu } from '../lib/search';
import { stationFor } from '../lib/printers';
import { useStore } from '../lib/store';
import { C } from '../theme';
import type { MenuItem } from '../types';

const TAGS = ['V', 'VG', 'GF', 'D', 'N', 'S', 'SE', 'G', 'I', 'A'];

/** Menu manager: add and edit dishes, mark dishes sold out. Editing needs a manager; sold-out doesn't. */
export function MenuScreen() {
  const { menu, setSoldOut, setStock, authorize, currentStaff, stations } = useStore();
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<MenuItem | 'new' | null>(null);
  const canEdit = can(currentStaff?.role, 'editMenu');

  const groups = useMemo(() => {
    const list = query.trim() ? searchMenu(menu, query) : menu;
    const cats = Array.from(new Set(menu.map((m) => m.category)));
    return cats.map((c) => ({ category: c, items: list.filter((m) => m.category === c) })).filter((g) => g.items.length);
  }, [menu, query]);

  const soldOut = menu.filter((m) => !m.available).length;

  async function open(target: MenuItem | 'new') {
    if (await authorize('editMenu', target === 'new' ? 'add a new dish' : `edit ${target.name}`)) setEditing(target);
  }

  return (
    <View style={{ flex: 1 }}>
      <View style={s.top}>
        <View style={s.search}>
          <Ionicons name="search" size={18} color={C.muted} />
          <TextInput value={query} onChangeText={setQuery} placeholder="Find a dish" placeholderTextColor={C.muted} style={s.searchInput} />
        </View>
        <Text style={s.summary}>
          {menu.length} dishes{soldOut ? ` · ${soldOut} sold out` : ''}
        </Text>
        <Btn label={`+ New dish${canEdit ? '' : '  🔒'}`} onPress={() => open('new')} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, maxWidth: 980, width: '100%', alignSelf: 'center' }}>
        {groups.map((g) => {
          const cs = catStyle(g.category);
          return (
            <View key={g.category} style={{ marginBottom: 14 }}>
              <View style={[s.catHead, { backgroundColor: cs.tint }]}>
                <Text style={{ fontSize: 16 }}>{cs.icon}</Text>
                <Text style={[s.catTitle, { color: cs.color }]}>{g.category}</Text>
                <Text style={s.catCount}>{g.items.length}</Text>
              </View>
              {g.items.map((m) => (
                <View key={m.id} style={[s.row, !m.available && { opacity: 0.6 }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.name}>
                      {m.name}
                      {!m.available ? <Text style={s.soldTag}>  SOLD OUT</Text> : null}
                    </Text>
                    <Text style={s.sub} numberOfLines={1}>
                      {m.variants?.length ? m.variants.map((v) => `${v.name} ${money(v.price)}`).join(' · ') : money(basePrice(m))}
                      {m.unit ? ` ${m.unit}` : ''}
                      {m.tags.length ? `  ·  ${m.tags.join(' ')}` : ''}
                    </Text>
                    <Text style={s.docketTag}>🧾 {stationFor(m, stations)?.name ?? '—'} docket</Text>
                  </View>
                  <View style={s.countBox}>
                    <Text style={s.soldLabel}>Count</Text>
                    {typeof m.stock === 'number' ? (
                      <View style={s.counter}>
                        <Pressable onPress={() => setStock(m.id, (m.stock ?? 0) - 1)} style={s.cBtn} accessibilityLabel={`One less ${m.name}`}>
                          <Ionicons name="remove" size={18} color={C.text} />
                        </Pressable>
                        <TextInput
                          value={String(m.stock)}
                          onChangeText={(v) => setStock(m.id, Number(v.replace(/\D/g, '')) || 0)}
                          keyboardType="number-pad"
                          style={[s.cNum, m.stock <= 3 && { color: C.warn }]}
                          accessibilityLabel={`${m.name} count`}
                        />
                        <Pressable onPress={() => setStock(m.id, (m.stock ?? 0) + 1)} style={s.cBtn} accessibilityLabel={`One more ${m.name}`}>
                          <Ionicons name="add" size={18} color={C.text} />
                        </Pressable>
                        <Pressable onPress={() => setStock(m.id, null)} style={s.cBtn} accessibilityLabel={`Stop counting ${m.name}`}>
                          <Ionicons name="infinite" size={18} color={C.muted} />
                        </Pressable>
                      </View>
                    ) : (
                      <Pressable onPress={() => setStock(m.id, 10)} style={s.setCount} accessibilityLabel={`Set a count for ${m.name}`}>
                        <Ionicons name="infinite" size={16} color={C.muted} />
                        <Text style={s.setCountText}>Set</Text>
                      </Pressable>
                    )}
                  </View>
                  <View style={s.soldOut}>
                    <Text style={s.soldLabel}>Available</Text>
                    <Switch value={m.available} onValueChange={(v) => setSoldOut(m.id, !v)} trackColor={{ true: C.good }} />
                  </View>
                  <Btn small kind="secondary" label="Edit" onPress={() => open(m)} />
                </View>
              ))}
            </View>
          );
        })}
        <Text style={s.note}>
          Count: set how many of a dish are left tonight. It counts down with every order (in-store, QR, online and delivery), shows "N
          left" on the register, and the dish turns sold out by itself at 0. Tap ∞ to stop counting.{'\n'}
          Available: turn off to mark a dish sold out. It greys out on the register and disappears from online & QR ordering.{'\n'}
          Any staff member can change counts and sold out. Adding or editing dishes needs a manager.
        </Text>
      </ScrollView>

      <DishEditor target={editing} onClose={() => setEditing(null)} />
    </View>
  );
}

type VariantDraft = { name: string; price: string };

function DishEditor({ target, onClose }: { target: MenuItem | 'new' | null; onClose: () => void }) {
  const { menu, saveMenuItem, removeMenuItem, currentStaff, showToast, stations } = useStore();
  const profiles = stations.filter((st) => st.enabled && st.kitchen);
  const isNew = target === 'new';
  const item = target && target !== 'new' ? target : null;
  const categories = useMemo(() => Array.from(new Set(menu.map((m) => m.category))), [menu]);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [newCat, setNewCat] = useState('');
  const [desc, setDesc] = useState('');
  const [price, setPrice] = useState('');
  const [unit, setUnit] = useState('');
  const [useOptions, setUseOptions] = useState(false);
  const [variants, setVariants] = useState<VariantDraft[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [docket, setDocket] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [lastKey, setLastKey] = useState<string | null>(null);

  const key = target === 'new' ? 'new' : target?.id ?? null;
  if (key !== lastKey) {
    setLastKey(key);
    setName(item?.name ?? '');
    setCategory(item?.category ?? categories[0] ?? '');
    setNewCat('');
    setDesc(item?.description ?? '');
    setPrice(item?.price != null ? item.price.toFixed(2) : '');
    setUnit(item?.unit ?? '');
    setUseOptions(!!item?.variants?.length);
    setVariants(item?.variants?.map((v) => ({ name: v.name, price: v.price.toFixed(2) })) ?? [{ name: 'Vegetarian', price: '' }, { name: 'Chicken', price: '' }]);
    setTags(item?.tags ?? []);
    setDocket(item?.docket ?? null);
    setError(null);
    setConfirmDelete(false);
  }
  if (!target || !currentStaff) return null;

  const parsePrice = (v: string) => {
    const n = Number(v.replace(/[^0-9.]/g, ''));
    return Number.isFinite(n) && n > 0 && n < 10000 ? Math.round(n * 100) / 100 : null;
  };

  const byCategory = stationFor({ category: newCat.trim() || category } as MenuItem, stations)?.id ?? null;
  const effectiveDocket = docket ?? byCategory;

  async function save() {
    setError(null);
    const n = name.trim();
    const cat = (newCat.trim() || category).trim();
    if (!n) return setError('Enter the dish name');
    if (!cat) return setError('Choose or type a category');
    const id = item?.id ?? slugify(n);
    if (!id) return setError('Name needs some letters or numbers');
    if (!item && menu.some((m) => m.id === id)) return setError('A dish with that name already exists');

    let next: MenuItem;
    if (useOptions) {
      const vs = variants.filter((v) => v.name.trim()).map((v) => ({ name: v.name.trim(), price: parsePrice(v.price) }));
      if (vs.length < 2) return setError('Add at least two options, or switch to a single price');
      if (vs.some((v) => v.price === null)) return setError('Every option needs a price');
      next = { id, name: n, category: cat, description: desc.trim(), variants: vs.map((v) => ({ name: v.name, price: v.price! })), unit: unit.trim() || undefined, tags, docket, available: item?.available ?? true };
    } else {
      const p = parsePrice(price);
      if (p === null) return setError('Enter a price, e.g. 24.90');
      next = { id, name: n, category: cat, description: desc.trim(), price: p, unit: unit.trim() || undefined, tags, docket, available: item?.available ?? true };
    }

    setBusy(true);
    const r = await saveMenuItem(next, { by: currentStaff!, approvedBy: null });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    showToast(isNew ? `Added ${n}` : `Saved ${n}`);
    onClose();
  }

  async function remove() {
    if (!item) return;
    const r = await removeMenuItem(item.id, { by: currentStaff!, approvedBy: null });
    if (!r.ok) return setError(r.error);
    showToast(`Removed ${item.name}`);
    onClose();
  }

  return (
    <Sheet
      visible
      onClose={onClose}
      title={isNew ? 'New dish' : `Edit ${item!.name}`}
      width={620}
      footer={
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {item ? (
            confirmDelete ? (
              <Btn label="Yes, remove" kind="danger" onPress={remove} style={{ flex: 1 }} />
            ) : (
              <Btn label="Remove" kind="ghost" onPress={() => setConfirmDelete(true)} style={{ flex: 1 }} />
            )
          ) : null}
          <Btn label={isNew ? 'Add dish' : 'Save changes'} onPress={save} loading={busy} style={{ flex: 2 }} />
        </View>
      }
    >
      <Text style={s.label}>Dish name</Text>
      <TextInput value={name} onChangeText={setName} placeholder="e.g. Chicken Choila" placeholderTextColor={C.muted} maxLength={60} style={s.input} />
      {item ? <Text style={s.hint}>Renaming keeps the same dish, so past orders still match.</Text> : null}

      <Text style={s.label}>Category</Text>
      <View style={s.wrap}>
        {categories.map((c) => (
          <Chip key={c} label={`${catStyle(c).icon} ${c}`} active={!newCat && category === c} color={catStyle(c).color} onPress={() => { setCategory(c); setNewCat(''); }} />
        ))}
      </View>
      <TextInput value={newCat} onChangeText={setNewCat} placeholder="…or type a new category (e.g. Drinks)" placeholderTextColor={C.muted} maxLength={30} style={[s.input, { marginTop: 8 }]} />

      <Text style={s.label}>Docket profile · which printer this dish goes to</Text>
      <View style={s.wrap}>
        {profiles.map((st) => (
          <Chip key={st.id} label={`🧾 ${st.name}`} active={effectiveDocket === st.id} onPress={() => setDocket(st.id)} />
        ))}
      </View>
      <Text style={s.hint}>
        {docket ? `Always prints on the ${profiles.find((p) => p.id === docket)?.name ?? docket} docket.` : `Following its category: prints on the ${stationFor({ category: newCat.trim() || category } as MenuItem, stations)?.name ?? 'Food'} docket.`}
        {' '}Add or rename profiles in ☰ → Printers & dockets.
      </Text>

      <Text style={s.label}>Description (shown to customers and staff)</Text>
      <TextInput value={desc} onChangeText={setDesc} placeholder="Short description" placeholderTextColor={C.muted} maxLength={160} multiline style={[s.input, { minHeight: 64 }]} />

      <Text style={s.label}>Price</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Btn small kind={!useOptions ? 'primary' : 'secondary'} label="Single price" onPress={() => setUseOptions(false)} style={{ flex: 1 }} />
        <Btn small kind={useOptions ? 'primary' : 'secondary'} label="Options (veg / chicken…)" onPress={() => setUseOptions(true)} style={{ flex: 1 }} />
      </View>
      {!useOptions ? (
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
          <TextInput value={price} onChangeText={setPrice} placeholder="Price incl. GST, e.g. 24.90" placeholderTextColor={C.muted} keyboardType="decimal-pad" style={[s.input, { flex: 1 }]} />
          <TextInput value={unit} onChangeText={setUnit} placeholder="Unit (optional, e.g. per person)" placeholderTextColor={C.muted} style={[s.input, { flex: 1 }]} />
        </View>
      ) : (
        <View style={{ marginTop: 8 }}>
          {variants.map((v, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 8, marginBottom: 8, alignItems: 'center' }}>
              <TextInput value={v.name} onChangeText={(t) => setVariants((vs) => vs.map((x, j) => (j === i ? { ...x, name: t } : x)))} placeholder="Option name" placeholderTextColor={C.muted} style={[s.input, { flex: 2 }]} />
              <TextInput value={v.price} onChangeText={(t) => setVariants((vs) => vs.map((x, j) => (j === i ? { ...x, price: t } : x)))} placeholder="Price" placeholderTextColor={C.muted} keyboardType="decimal-pad" style={[s.input, { flex: 1 }]} />
              <Pressable onPress={() => setVariants((vs) => vs.filter((_, j) => j !== i))} hitSlop={8} accessibilityLabel="Remove option">
                <Ionicons name="close-circle" size={24} color={C.muted} />
              </Pressable>
            </View>
          ))}
          <Btn small kind="secondary" label="+ Add option" onPress={() => setVariants((vs) => [...vs, { name: '', price: '' }])} />
        </View>
      )}

      <Text style={s.label}>Dietary / allergen codes</Text>
      <View style={s.wrap}>
        {TAGS.map((t) => (
          <Chip key={t} label={t} active={tags.includes(t)} onPress={() => setTags((ts) => (ts.includes(t) ? ts.filter((x) => x !== t) : [...ts, t]))} />
        ))}
      </View>
      <Text style={s.hint}>Use the same codes as the printed menu. Confirm allergens with the kitchen.</Text>

      {error ? <Text style={s.error}>{error}</Text> : null}
    </Sheet>
  );
}

const s = StyleSheet.create({
  docketTag: { color: C.muted, fontSize: 12, fontWeight: '600', marginTop: 2 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, maxWidth: 980, width: '100%', alignSelf: 'center' },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.card, borderRadius: 12, borderWidth: 1.5, borderColor: C.border, paddingHorizontal: 12 },
  searchInput: { flex: 1, paddingVertical: 12, fontSize: 16, color: C.text },
  summary: { color: C.muted, fontWeight: '600' },
  catHead: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 10, marginBottom: 6 },
  catTitle: { flex: 1, fontWeight: '800', fontSize: 16 },
  catCount: { color: C.muted, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderRadius: 12, padding: 12, marginBottom: 6, borderWidth: 1, borderColor: C.border },
  name: { fontWeight: '700', fontSize: 16, color: C.text },
  sub: { color: C.muted, fontSize: 13, marginTop: 2 },
  soldTag: { color: C.danger, fontWeight: '800', fontSize: 12 },
  soldOut: { alignItems: 'center' },
  countBox: { alignItems: 'center' },
  counter: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.bg, borderRadius: 10 },
  cBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  cNum: { width: 40, textAlign: 'center', fontWeight: '800', fontSize: 16, color: C.text, paddingVertical: 4 },
  setCount: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, borderWidth: 1, borderColor: C.border },
  setCountText: { color: C.text, fontWeight: '700' },
  soldLabel: { color: C.muted, fontSize: 11, fontWeight: '700', marginBottom: 2 },
  note: { color: C.muted, marginTop: 8, lineHeight: 20 },
  label: { fontSize: 12, fontWeight: '800', color: C.muted, textTransform: 'uppercase', marginTop: 16, marginBottom: 6 },
  hint: { color: C.muted, fontSize: 12, marginTop: 6 },
  input: { backgroundColor: C.card, borderRadius: 12, borderWidth: 1.5, borderColor: C.border, padding: 12, fontSize: 16, color: C.text },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  error: { color: C.danger, fontWeight: '700', marginTop: 12 },
});
