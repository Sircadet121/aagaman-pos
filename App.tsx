import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ApprovalPrompt } from './src/components/ApprovalPrompt';
import { RESTAURANT_NAME } from './src/lib/config';
import { ROLE_LABEL } from './src/lib/permissions';
import { money } from './src/lib/money';
import { StoreProvider, useStore } from './src/lib/store';
import { FloorPlanScreen } from './src/screens/FloorPlanScreen';
import { LearnScreen } from './src/screens/LearnScreen';
import { LockScreen } from './src/screens/LockScreen';
import { MenuScreen } from './src/screens/MenuScreen';
import { PrintersScreen } from './src/screens/PrintersScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { OrdersScreen } from './src/screens/OrdersScreen';
import { RegisterScreen } from './src/screens/RegisterScreen';
import { StaffScreen } from './src/screens/StaffScreen';
import { TablesScreen } from './src/screens/TablesScreen';
import { C, SOURCE_STYLE } from './src/theme';

type Tab = 'floor' | 'register' | 'orders';
type Extra = 'learn' | 'qr' | 'staff' | 'menu' | 'printers' | null;
type IconName = React.ComponentProps<typeof Ionicons>['name'];

const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'floor', label: 'Floor plan', icon: 'grid' },
  { id: 'register', label: 'Register', icon: 'calculator' },
  { id: 'orders', label: 'Orders', icon: 'receipt' },
];

function Clock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 20000);
    return () => clearInterval(t);
  }, []);
  return <Text style={s.clock}>{now.toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' })}</Text>;
}

function Shell() {
  const { live, session, ready, orders, incoming, dismissIncoming, toast, signOut, ticket, cart, askOptions, setAskOptions, currentStaff, lockScreen, authorize, staff, setFloorEdit, loadDemoService, clearDemoData, showToast } = useStore();
  const [tab, setTab] = useState<Tab>('floor');
  const [extra, setExtra] = useState<Extra>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const { width } = useWindowDimensions();
  const narrow = width < 700;
  const newCount = orders.filter((o) => o.status === 'new' && o.source !== 'pos').length;

  useEffect(() => {
    if (!incoming) return;
    const t = setTimeout(dismissIncoming, 8000);
    return () => clearTimeout(t);
  }, [incoming, dismissIncoming]);

  if (!ready) {
    return (
      <View style={[s.center, { backgroundColor: C.bg }]}>
        <ActivityIndicator color={C.brand} size="large" />
      </View>
    );
  }
  if (live && !session) return <LoginScreen />;
  if (!staff.length) {
    return (
      <View style={[s.center, { backgroundColor: C.bg }]}>
        <ActivityIndicator color={C.brand} size="large" />
      </View>
    );
  }
  if (!currentStaff) {
    return (
      <>
        <LockScreen />
        {toast ? (
          <View style={s.toast} pointerEvents="none">
            <Text style={s.toastText}>{toast}</Text>
          </View>
        ) : null}
      </>
    );
  }

  const go = (t: Tab) => {
    setExtra(null);
    setTab(t);
  };

  const registerBadge = cart.length ? cart.reduce((n, l) => n + l.qty, 0) : 0;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={s.top}>
        <Pressable onPress={() => setMenuOpen(true)} style={s.menuBtn} accessibilityLabel="More options" hitSlop={8}>
          <Ionicons name="menu" size={28} color={C.text} />
        </Pressable>
        {narrow ? null : <Text style={s.brand}>{RESTAURANT_NAME}</Text>}

        <View style={s.tabs}>
          {TABS.map((t) => {
            const on = !extra && tab === t.id;
            const badge = t.id === 'orders' ? newCount : t.id === 'register' ? registerBadge : 0;
            return (
              <Pressable key={t.id} onPress={() => go(t.id)} style={[s.tab, on && s.tabOn]} accessibilityRole="tab" accessibilityState={{ selected: on }}>
                <Ionicons name={t.icon} size={20} color={on ? '#fff' : C.muted} />
                {narrow ? null : <Text style={[s.tabText, on && { color: '#fff' }]}>{t.label}</Text>}
                {badge > 0 ? (
                  <View style={[s.count, t.id === 'register' && { backgroundColor: on ? '#fff' : C.brand }]}>
                    <Text style={[s.countText, t.id === 'register' && { color: on ? C.brand : '#fff' }]}>{badge}</Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>

        {narrow ? null : <Clock />}
        <Pressable onPress={lockScreen} style={s.who} accessibilityLabel={`Signed in as ${currentStaff.name}. Tap to lock or switch user`}>
          <Ionicons name={currentStaff.role === 'manager' ? 'shield-checkmark' : 'person'} size={16} color={C.text} />
          {narrow ? null : <Text style={s.whoText}>{currentStaff.name}</Text>}
          <Ionicons name="lock-closed" size={14} color={C.muted} />
        </Pressable>
        <View style={[s.mode, { backgroundColor: live ? C.good : C.accent }]}>
          <Text style={s.modeText}>{live ? 'LIVE' : 'DEMO'}</Text>
        </View>
      </View>

      {incoming ? (
        <Pressable
          style={[s.banner, { backgroundColor: SOURCE_STYLE[incoming.source].color }]}
          onPress={() => {
            go('orders');
            dismissIncoming();
          }}
        >
          <Ionicons name="notifications" size={20} color="#fff" />
          <Text style={s.bannerText}>
            New {SOURCE_STYLE[incoming.source].label} order #{incoming.order_no}
            {incoming.table_no ? ` · Table ${incoming.table_no}` : ''} · {money(incoming.total)} — tap to view
          </Text>
        </Pressable>
      ) : null}

      {extra ? (
        <View style={s.subHead}>
          <Pressable onPress={() => setExtra(null)} style={s.back} hitSlop={8}>
            <Ionicons name="chevron-back" size={22} color={C.brand} />
            <Text style={s.backText}>Back to {TABS.find((t) => t.id === tab)?.label}</Text>
          </Pressable>
          <Text style={s.subTitle}>
            {extra === 'learn' ? 'Learn the menu' : extra === 'staff' ? 'Staff & permissions' : extra === 'menu' ? 'Menu items' : extra === 'printers' ? 'Printers & dockets' : 'Table QR codes'}
          </Text>
        </View>
      ) : null}

      <View style={{ flex: 1 }}>
        {extra === 'learn' ? (
          <LearnScreen />
        ) : extra === 'staff' ? (
          <StaffScreen />
        ) : extra === 'menu' ? (
          <MenuScreen />
        ) : extra === 'printers' ? (
          <PrintersScreen />
        ) : extra === 'qr' ? (
          <TablesScreen />
        ) : (
          <>
            {tab === 'floor' && <FloorPlanScreen onOpenRegister={() => go('register')} onOpenOrders={() => go('orders')} />}
            {tab === 'register' && <RegisterScreen onDone={() => go('floor')} />}
            {tab === 'orders' && <OrdersScreen />}
          </>
        )}
      </View>

      {toast ? (
        <View style={s.toast} pointerEvents="none">
          <Ionicons name="checkmark-circle" size={20} color="#fff" />
          <Text style={s.toastText}>{toast}</Text>
        </View>
      ) : null}

      <ApprovalPrompt hostId="root" />

      {/* ☰ More menu */}
      <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)} supportedOrientations={['portrait', 'landscape']}>
        <Pressable style={s.drawerBg} onPress={() => setMenuOpen(false)}>
          <Pressable style={s.drawer} onPress={() => {}}>
            <ScrollView contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>
            <Text style={s.drawerBrand}>Aagaman POS</Text>
            <Text style={s.drawerSub}>
              {currentStaff.name} · {ROLE_LABEL[currentStaff.role]} · {ticket.kind === 'table' ? `Table ${ticket.tableNo}` : 'takeaway'}
            </Text>

            <Text style={s.drawerLabel}>Restaurant setup</Text>
            <DrawerItem icon="restaurant" label="Menu items" hint="Add dishes, prices, options, sold out" onPress={() => { setExtra('menu'); setMenuOpen(false); }} />
            <DrawerItem
              icon="grid"
              label="Edit floor layout"
              hint="Tables, numbers, seats, landmarks"
              onPress={async () => {
                setMenuOpen(false); // the manager PIN prompt can't show on top of this menu
                if (await authorize('editFloor', 'edit the floor layout')) {
                  go('floor');
                  setFloorEdit(true);
                }
              }}
            />

            <DrawerItem icon="print" label="Printers & dockets" hint="Kitchen, tandoor, bar & receipt printers" onPress={() => { setExtra('printers'); setMenuOpen(false); }} />

            <Text style={s.drawerLabel}>Staff tools</Text>
            <DrawerItem icon="school" label="Learn the menu" hint="Flashcards for new staff" onPress={() => { setExtra('learn'); setMenuOpen(false); }} />
            <DrawerItem icon="qr-code" label="Table QR codes" hint="Print codes for QR ordering" onPress={() => { setExtra('qr'); setMenuOpen(false); }} />

            <Text style={s.drawerLabel}>Team</Text>
            <DrawerItem icon="people" label="Staff & permissions" hint="Team, roles, PINs, activity log" onPress={() => { setExtra('staff'); setMenuOpen(false); }} />
            <DrawerItem icon="lock-closed" label="Lock / switch user" onPress={() => { setMenuOpen(false); lockScreen(); }} />

            <Text style={s.drawerLabel}>Settings</Text>
            <View style={s.setting}>
              <View style={{ flex: 1 }}>
                <Text style={s.itemLabel}>Ask for options after each dish</Text>
                <Text style={s.itemHint}>Seat, spice, requests, add-ons, notes</Text>
              </View>
              <Switch
                value={askOptions}
                onValueChange={async (v) => {
                  setMenuOpen(false); // the manager PIN prompt can't show on top of this menu
                  if (await authorize('settings', `turn ${v ? 'on' : 'off'} the options screen`)) setAskOptions(v);
                }}
                trackColor={{ true: C.brand }}
              />
            </View>

            {!live ? (
              <>
                <Text style={s.drawerLabel}>Demo</Text>
                <DrawerItem
                  icon="sparkles"
                  label="Fill with a sample service"
                  hint="Busy tables at every stage + online orders"
                  onPress={() => {
                    setMenuOpen(false);
                    loadDemoService();
                    go('floor');
                    showToast('Sample service loaded');
                  }}
                />
                <DrawerItem
                  icon="refresh"
                  label="Clear all orders"
                  hint="Start fresh: empty floor, no orders"
                  onPress={async () => {
                    setMenuOpen(false);
                    if (await authorize('settings', 'clear all demo orders')) {
                      clearDemoData();
                      go('floor');
                      showToast('All clear — fresh floor');
                    }
                  }}
                />
              </>
            ) : null}

            <View style={{ flex: 1, minHeight: 24 }} />
            <Text style={s.drawerSub}>{live ? 'Connected to live database' : 'Demo mode — sample data on this iPad only'}</Text>
            {live ? <DrawerItem icon="log-out" label="Sign out" onPress={() => { setMenuOpen(false); signOut(); }} /> : null}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function DrawerItem({ icon, label, hint, onPress }: { icon: IconName; label: string; hint?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.item, pressed && { backgroundColor: C.bg }]}>
      <Ionicons name={icon} size={24} color={C.brand} />
      <View style={{ flex: 1 }}>
        <Text style={s.itemLabel}>{label}</Text>
        {hint ? <Text style={s.itemHint}>{hint}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={20} color={C.muted} />
    </Pressable>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: C.card }} edges={['top']}>
        <StatusBar style="dark" />
        <View style={{ flex: 1, backgroundColor: C.bg }}>
          <StoreProvider>
            <Shell />
          </StoreProvider>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, paddingHorizontal: 10, paddingVertical: 8, gap: 10, borderBottomWidth: 1, borderColor: C.border },
  menuBtn: { padding: 4 },
  brand: { color: C.brand, fontSize: 20, fontWeight: '800' },
  tabs: { flexDirection: 'row', gap: 6, flex: 1, justifyContent: 'center' },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 9, paddingHorizontal: 16, borderRadius: 999 },
  tabOn: { backgroundColor: C.brand },
  tabText: { color: C.muted, fontWeight: '700', fontSize: 16 },
  count: { backgroundColor: C.accent, borderRadius: 10, minWidth: 20, paddingHorizontal: 5, alignItems: 'center' },
  countText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.bg, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 999 },
  whoText: { color: C.text, fontWeight: '700' },
  clock: { color: C.text, fontWeight: '700', fontSize: 15 },
  mode: { paddingVertical: 5, paddingHorizontal: 9, borderRadius: 8 },
  modeText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  banner: { padding: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  bannerText: { color: '#fff', fontWeight: '800', fontSize: 16, textAlign: 'center', flexShrink: 1 },
  subHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderColor: C.border, backgroundColor: C.card, gap: 16 },
  back: { flexDirection: 'row', alignItems: 'center' },
  backText: { color: C.brand, fontWeight: '700', fontSize: 15 },
  subTitle: { fontSize: 18, fontWeight: '800', color: C.text },
  toast: { position: 'absolute', bottom: 84, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#1C1F23EE', paddingVertical: 12, paddingHorizontal: 18, borderRadius: 999 },
  toastText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  drawerBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', flexDirection: 'row' },
  drawer: { width: 340, maxWidth: '85%', backgroundColor: C.card, paddingTop: 56, paddingHorizontal: 16, paddingBottom: 28 },
  drawerBrand: { fontSize: 22, fontWeight: '800', color: C.brand },
  drawerSub: { color: C.muted, marginTop: 4 },
  drawerLabel: { fontSize: 12, fontWeight: '800', color: C.muted, textTransform: 'uppercase', marginTop: 24, marginBottom: 6 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingHorizontal: 8, borderRadius: 12 },
  itemLabel: { fontSize: 16, fontWeight: '700', color: C.text },
  itemHint: { fontSize: 13, color: C.muted },
  setting: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 8 },
});
