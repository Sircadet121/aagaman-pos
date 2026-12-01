import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { CartPanel, cartTotal } from '../components/CartPanel';
import { ItemCard } from '../components/ItemCard';
import { ItemOptionsSheet } from '../components/ItemOptionsSheet';
import { CheckoutModal } from '../components/CheckoutModal';
import { SearchBar } from '../components/SearchBar';
import { StaffInfoModal } from '../components/StaffInfo';
import { TicketPicker } from '../components/TicketPicker';
import { Btn } from '../components/ui';
import { catStyle } from '../data/categoryStyle';
import { defaultCourse, lineKey } from '../data/modifiers';
import { activeTableOrders } from '../lib/floor';
import { money, round2 } from '../lib/money';
import { loadRecent, loadRecentItems, pushRecent, saveRecent, saveRecentItems } from '../lib/recentSearches';
import { searchMenu } from '../lib/search';
import { remaining } from '../lib/stock';
import { useStore } from '../lib/store';
import { C } from '../theme';
import type { CartLine, MenuItem, Order } from '../types';

export function RegisterScreen({ onDone }: { onDone: () => void }) {
  const { menu, orders, cart, setCart, ticket, setTicket, placeOrder, payOrders, applyDiscount, clearTable, seatTable, askOptions, showToast } = useStore();
  const { width } = useWindowDimensions();
  const wide = width >= 900;

  const categories = useMemo(() => Array.from(new Set(menu.map((m) => m.category))), [menu]);
  const [activeCat, setActiveCat] = useState<string>('');
  const menuScroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const sectionY = useRef<Record<string, number>>({});
  const [query, setQuery] = useState('');
  const [recent, setRecent] = useState<string[]>([]);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [optionsFor, setOptionsFor] = useState<MenuItem | null>(null);
  const [editing, setEditing] = useState<CartLine | null>(null);
  const [infoFor, setInfoFor] = useState<MenuItem | null>(null);
  const [paying, setPaying] = useState(false);
  const [picking, setPicking] = useState(false);
  const [receiptFor, setReceiptFor] = useState<Order[] | null>(null);
  const [cartOpen, setCartOpen] = useState(false); // narrow screens only
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadRecent().then(setRecent);
    loadRecentItems().then(setRecentIds);
  }, []);

  useEffect(() => {
    if (!activeCat && categories.length) setActiveCat(categories[0]);
  }, [categories, activeCat]);

  const remember = (term: string) => {
    if (!term.trim()) return;
    setRecent((r) => {
      const next = pushRecent(r, term);
      saveRecent(next);
      return next;
    });
  };

  // What this table already has in the kitchen and hasn't paid for
  const tableUnpaid = useMemo(
    () => (ticket.kind === 'table' ? activeTableOrders(orders, ticket.tableNo).filter((o) => o.payment_status === 'unpaid') : []),
    [orders, ticket],
  );
  const sentTotal = round2(tableUnpaid.reduce((s, o) => s + o.total, 0));

  const qtyById = useMemo(() => {
    const m: Record<string, number> = {};
    for (const l of cart) m[l.itemId] = (m[l.itemId] ?? 0) + l.qty;
    return m;
  }, [cart]);

  const results = useMemo(() => searchMenu(menu, query), [menu, query]);
  const byCategory = useMemo(
    () => categories.map((c) => ({ category: c, items: menu.filter((m) => m.category === c) })).filter((g) => g.items.length),
    [categories, menu],
  );

  // Menu area = 62% of the screen minus the category rail on iPad; full width on phones
  const RAIL_W = RAIL_W_STYLE;
  const areaWidth = wide ? (width - RAIL_W) * 0.62 - 24 : width - 24;
  const cols = Math.max(2, Math.floor(areaWidth / 180));
  const cardW = areaWidth / cols - 12;

  function jumpTo(cat: string) {
    setActiveCat(cat);
    if (query) setQuery('');
    const y = sectionY.current[cat];
    if (y !== undefined) menuScroll.current?.scrollTo({ y, animated: true });
  }

  function onMenuScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const y = e.nativeEvent.contentOffset.y + 40;
    let current = byCategory[0]?.category ?? '';
    for (const g of byCategory) if ((sectionY.current[g.category] ?? Infinity) <= y) current = g.category;
    if (current !== activeCat) setActiveCat(current);
  }

  function upsertLine(line: CartLine, replaceKey?: string) {
    setCart((c) => {
      let next = replaceKey ? c.filter((l) => l.key !== replaceKey) : c.slice();
      const found = next.find((l) => l.key === line.key);
      if (found && !replaceKey) next = next.map((l) => (l.key === line.key ? { ...l, qty: l.qty + line.qty } : l));
      else if (found) next = next.map((l) => (l.key === line.key ? { ...line, qty: l.qty + line.qty } : l));
      else next.push(line);
      return next;
    });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }

  /** Remember dishes as they're added, for "Recent dishes" in the search dropdown. */
  function rememberItem(id: string) {
    setRecentIds((r) => {
      const next = pushRecent(r, id);
      saveRecentItems(next);
      return next;
    });
  }

  const recentItems = useMemo(() => recentIds.map((id) => menu.find((m) => m.id === id)).filter((m): m is MenuItem => !!m), [recentIds, menu]);

  function onTap(item: MenuItem) {
    if (!item.available) {
      showToast(`${item.name} is sold out`);
      return;
    }
    if (remaining(item, qtyById[item.id] ?? 0) <= 0) {
      showToast(`No more ${item.name} left`);
      return;
    }
    if (query.trim()) remember(query);
    rememberItem(item.id);
    if (askOptions || item.variants?.length) {
      setEditing(null);
      setOptionsFor(item);
      return;
    }
    // Quick add (options screen turned off in ☰ More)
    const parts = { itemId: item.id, course: defaultCourse(item), mods: [] };
    upsertLine({ key: lineKey(parts), name: item.name, unitPrice: item.price ?? 0, qty: 1, ...parts });
  }

  function changeQty(key: string, delta: number) {
    const line = cart.find((l) => l.key === key);
    const item = line && menu.find((m) => m.id === line.itemId);
    if (delta > 0 && item && remaining(item, qtyById[item.id] ?? 0) <= 0) {
      showToast(`No more ${item.name} left`);
      return;
    }
    setCart((c) => c.map((l) => (l.key === key ? { ...l, qty: l.qty + delta } : l)).filter((l) => l.qty > 0));
  }

  async function sendToKitchen() {
    if (ticket.kind !== 'table' || !cart.length) return;
    setBusy(true);
    setError(null);
    seatTable(ticket.tableNo, ticket.guests);
    const o = await placeOrder(cart, { paymentMethod: null, ticket });
    setBusy(false);
    if (!o) return setError('Could not send the order — check the internet connection and try again.');
    setCart([]);
    setCartOpen(false);
    showToast(`Sent to kitchen · Table ${ticket.tableNo} · order #${o.order_no}`);
    setTicket({ kind: 'takeaway' }); // so the next order doesn't land on this table by accident
    onDone();
  }

  function onCheckoutDone(paid: Order[]) {
    setError(null);
    setPaying(false);
    setCartOpen(false);
    setCart([]);
    if (ticket.kind === 'table') {
      clearTable(ticket.tableNo);
      showToast(`Table ${ticket.tableNo} paid`);
      setTicket({ kind: 'takeaway' });
      onDone();
    } else if (paid.length) showToast(`Order #${paid[paid.length - 1].order_no} paid`);
  }

  const payTotal = round2(cartTotal(cart) + sentTotal);

  const cartPanel = (
    <CartPanel
      categoryOf={(id) => menu.find((m) => m.id === id)?.category ?? ''}
      ticket={ticket}
      lines={cart}
      sentTotal={sentTotal}
      busy={busy}
      onChangeTicket={() => setPicking(true)}
      onEdit={(l) => {
        const item = menu.find((m) => m.id === l.itemId);
        if (item) {
          setEditing(l);
          setOptionsFor(item);
        }
      }}
      onQty={changeQty}
      onNote={(key, note) => setCart((c) => c.map((l) => (l.key === key ? { ...l, note: note || undefined } : l)))}
      onClear={() => setCart([])}
      onSend={sendToKitchen}
      onCharge={() => setPaying(true)}
    />
  );

  const rail = (
    <ScrollView style={s.rail} contentContainerStyle={{ padding: 10, gap: 6 }}>
      {byCategory.map((g) => {
        const cs = catStyle(g.category);
        const on = activeCat === g.category && !query.trim();
        return (
          <Pressable
            key={g.category}
            onPress={() => jumpTo(g.category)}
            style={({ pressed }) => [s.railItem, { backgroundColor: on ? cs.color : pressed ? cs.tint : 'transparent' }]}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
          >
            <View style={[s.railIcon, { backgroundColor: on ? 'rgba(255,255,255,0.22)' : cs.tint }]}>
              <Text style={{ fontSize: 18 }}>{cs.icon}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.railName, on && { color: '#fff' }]} numberOfLines={2}>
                {g.category}
              </Text>
              <Text style={[s.railCount, on && { color: 'rgba(255,255,255,0.85)' }]}>{g.items.length} dishes</Text>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );

  const chips = (
    <View style={s.cats}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingRight: 12, alignItems: 'center', gap: 8 }}>
        {byCategory.map((g) => {
          const cs = catStyle(g.category);
          const on = activeCat === g.category;
          return (
            <Pressable key={g.category} onPress={() => jumpTo(g.category)} style={[s.chip, { backgroundColor: on ? cs.color : cs.tint }]}>
              <Text style={{ fontSize: 14 }}>{cs.icon}</Text>
              <Text style={[s.chipText, { color: on ? '#fff' : cs.color }]}>{g.category}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );

  return (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      {wide && rail}
      <View style={{ flex: wide ? 0.62 : 1, padding: 12, paddingBottom: 0 }}>
        <SearchBar
          value={query}
          onChange={setQuery}
          onSubmit={() => remember(query)}
          recent={recent}
          onPickRecent={setQuery}
          onClearRecent={() => {
            setRecent([]);
            saveRecent([]);
          }}
          recentItems={recentItems}
          onPickItem={onTap}
          onClearRecentItems={() => {
            setRecentIds([]);
            saveRecentItems([]);
          }}
        />
        {!wide && !query.trim() ? chips : null}
        {error ? <Text style={s.error}>{error}</Text> : null}

        {query.trim() ? (
          <>
            <Text style={s.resultCount}>
              {results.length ? `${results.length} result${results.length === 1 ? '' : 's'} for “${query.trim()}”` : `No dishes match “${query.trim()}”`}
            </Text>
            <FlatList
              key={cols}
              data={results}
              numColumns={cols}
              keyExtractor={(m) => m.id}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: wide ? 24 : 96 }}
              renderItem={({ item }) => (
                <ItemCard item={item} width={cardW} inCart={qtyById[item.id] ?? 0} onPress={() => onTap(item)} onInfo={() => setInfoFor(item)} />
              )}
            />
          </>
        ) : (
          <ScrollView
            ref={menuScroll}
            onScroll={onMenuScroll}
            scrollEventThrottle={64}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: wide ? 24 : 96 }}
            style={{ marginTop: 6 }}
          >
            {byCategory.map((g) => {
              const cs = catStyle(g.category);
              return (
                <View key={g.category} onLayout={(e) => (sectionY.current[g.category] = e.nativeEvent.layout.y)}>
                  <View style={[s.sectionHead, { backgroundColor: cs.tint }]}>
                    <Text style={{ fontSize: 18 }}>{cs.icon}</Text>
                    <Text style={[s.sectionTitle, { color: cs.color }]}>{g.category}</Text>
                    <Text style={s.sectionCount}>{g.items.length}</Text>
                  </View>
                  <View style={s.grid}>
                    {g.items.map((item) => (
                      <ItemCard key={item.id} item={item} width={cardW} inCart={qtyById[item.id] ?? 0} onPress={() => onTap(item)} onInfo={() => setInfoFor(item)} />
                    ))}
                  </View>
                </View>
              );
            })}
          </ScrollView>
        )}
      </View>

      {wide ? (
        <View style={{ flex: 0.38 }}>{cartPanel}</View>
      ) : (
        <>
          {cart.length > 0 && (
            <Pressable style={s.cartFab} onPress={() => setCartOpen(true)}>
              <Text style={s.cartFabText}>
                View order ({cart.reduce((n, l) => n + l.qty, 0)}) · {money(cartTotal(cart))}
              </Text>
            </Pressable>
          )}
          <Modal visible={cartOpen} animationType="slide" onRequestClose={() => setCartOpen(false)}>
            <View style={{ flex: 1, paddingTop: 48, backgroundColor: C.card }}>
              <Btn label="← Back to menu" kind="ghost" onPress={() => setCartOpen(false)} style={{ alignSelf: 'flex-start' }} />
              {cartPanel}
            </View>
          </Modal>
        </>
      )}

      <ItemOptionsSheet
        maxQty={optionsFor ? remaining(optionsFor, (qtyById[optionsFor.id] ?? 0) - (editing?.qty ?? 0)) : undefined}
        item={optionsFor}
        ticket={ticket}
        editing={editing}
        onClose={() => {
          setOptionsFor(null);
          setEditing(null);
        }}
        onSave={(line, replaceKey) => {
          upsertLine(line, replaceKey);
          setOptionsFor(null);
          setEditing(null);
        }}
        onRemove={(key) => {
          setCart((c) => c.filter((l) => l.key !== key));
          setOptionsFor(null);
          setEditing(null);
        }}
      />
      <StaffInfoModal item={infoFor} onClose={() => setInfoFor(null)} />
      <TicketPicker visible={picking} onClose={() => setPicking(false)} />
      <CheckoutModal
        visible={paying}
        title={ticket.kind === 'table' ? `Table ${ticket.tableNo}` : 'Takeaway'}
        orders={ticket.kind === 'table' ? tableUnpaid : []}
        pendingLines={cart}
        ticket={ticket}
        onCancel={() => setPaying(false)}
        onDone={onCheckoutDone}
      />
    </View>
  );
}

const RAIL_W_STYLE = 176;

const s = StyleSheet.create({
  cats: { height: 48, marginTop: 10, marginBottom: 2 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999 },
  chipText: { fontWeight: '700', fontSize: 14 },
  rail: { width: RAIL_W_STYLE, flexGrow: 0, backgroundColor: C.card, borderRightWidth: 1, borderColor: C.border },
  railItem: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 12 },
  railIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  railName: { fontWeight: '700', fontSize: 14, color: C.text },
  railCount: { fontSize: 12, color: C.muted, marginTop: 1 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12, marginTop: 10, marginBottom: 4, marginHorizontal: 6 },
  sectionTitle: { fontSize: 17, fontWeight: '800', flex: 1 },
  sectionCount: { color: C.muted, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  resultCount: { marginTop: 12, marginBottom: 6, color: C.muted, fontWeight: '600' },
  error: { color: C.danger, fontWeight: '700', marginVertical: 6 },
  cartFab: { position: 'absolute', left: 16, right: 16, bottom: 20, backgroundColor: C.brand, borderRadius: 16, padding: 18, alignItems: 'center' },
  cartFabText: { color: '#fff', fontWeight: '800', fontSize: 17 },
});
