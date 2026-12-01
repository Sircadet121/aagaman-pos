import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { minutesAgo } from '../components/OrderCard';
import { OrderAdjustSheet } from '../components/OrderAdjustSheet';
import { CheckoutModal } from '../components/CheckoutModal';
import { TransferSheet } from '../components/TransferSheet';
import { Btn, Chip, Sheet } from '../components/ui';
import { DEFAULT_LAYOUT, DEFAULT_ZONES, FLOOR_H, FLOOR_W, LANDMARK_PRESETS, SHAPE_SIZE, STATUS_STYLE, activeTableOrders, elapsed, nextTableNo, snapBox, snapPosition, tableStatus } from '../lib/floor';
import { billDocket } from '../lib/dockets';
import { lineParts } from '../lib/lineText';
import { money, round2 } from '../lib/money';
import { useStore } from '../lib/store';
import { C, SOURCE_STYLE } from '../theme';
import type { FloorTable, Landmark, Order, TableShape, TableStatus } from '../types';

export function FloorPlanScreen({ onOpenRegister, onOpenOrders }: { onOpenRegister: () => void; onOpenOrders: () => void }) {
  const { layout, setLayout, zones, setZones, floorEdit: editMode, setFloorEdit: setEditMode, orders, seatings, seatTable, clearTable, setTicket, setCart, payOrders, applyDiscount, updateStatus, showToast, authorize, logAudit, currentStaff, lockScreen, printToCounter, business } = useStore();
  const { width, height } = useWindowDimensions();
  const wide = width >= 900;
  const narrow = width < 700;
  const [selected, setSelected] = useState<number | null>(null);
  const [zoneSel, setZoneSel] = useState<string | null>(null);
  const [transfer, setTransfer] = useState<'items' | 'table' | null>(null);
  const [guests, setGuests] = useState(2);
  const [paying, setPaying] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [adjustId, setAdjustId] = useState<string | null>(null);
  const [, tick] = useState(0);

  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30000);
    return () => clearInterval(t);
  }, []);

  // Canvas scale: fit the 1000 × 640 floor into the screen (the side panel slides over it)
  // Edit mode: the panel sits BESIDE the floor (sideways iPad) or in a dock BELOW it (upright iPad / phone),
  // never on top of it — so every table can be reached and dragged.
  const PANEL_W = 360;
  const dockH = Math.round(height * 0.36);
  const editDock = editMode && !wide;
  const availW = width - 24 - (editMode && wide ? PANEL_W : 0);
  const availH = editMode ? height - 250 - (editDock ? dockH : 0) : wide ? height - 205 : Number.POSITIVE_INFINITY; // phones: fit width, scroll down for the summary
  const scale = Math.max(0.3, Math.min(availW / FLOOR_W, availH / FLOOR_H));

  const table = layout.find((t) => t.no === selected) ?? null;
  const status: TableStatus | null = table ? tableStatus(orders, table.no, seatings[table.no]) : null;
  const active = useMemo(() => (table ? activeTableOrders(orders, table.no) : []), [orders, table]);
  const unpaid = active.filter((o) => o.payment_status === 'unpaid');
  const unpaidTotal = round2(unpaid.reduce((s, o) => s + o.total, 0));

  const counts = useMemo(() => {
    const c: Record<TableStatus, number> = { free: 0, seated: 0, ordered: 0, late: 0, ready: 0, bill: 0 };
    let covers = 0;
    for (const t of layout) {
      const st = tableStatus(orders, t.no, seatings[t.no]);
      c[st] += 1;
      if (st !== 'free') covers += seatings[t.no]?.guests ?? activeTableOrders(orders, t.no)[0]?.guests ?? 0;
    }
    return { ...c, covers };
  }, [layout, orders, seatings]);

  useEffect(() => {
    if (table) setGuests(seatings[table.no]?.guests ?? active.find((o) => o.guests)?.guests ?? Math.min(2, table.seats));
  }, [selected]);

  function openOrder(tableNo: number, g: number) {
    seatTable(tableNo, g);
    setTicket({ kind: 'table', tableNo, guests: g });
    setCart([]);
    setSelected(null);
    onOpenRegister();
  }

  function updateTable(no: number, changes: Partial<FloorTable>) {
    setLayout(layout.map((t) => (t.no === no ? { ...t, ...changes } : t)));
  }

  function renumber(t: FloorTable, to: number) {
    if (to < 1 || to > 999 || layout.some((x) => x.no === to)) return;
    setLayout(layout.map((x) => (x.no === t.no ? { ...x, no: to } : x)));
    setSelected(to);
  }

  function updateZone(id: string, changes: Partial<Landmark>) {
    setZones(zones.map((z) => (z.id === id ? { ...z, ...changes } : z)));
  }

  function addZone(label: string) {
    const id = `z-${Date.now()}`;
    setZones([...zones, { id, label, x: 600, y: 520, w: 140, h: 80, solid: true }]);
    setZoneSel(id);
    setSelected(null);
  }

  function addTable(shape: TableShape) {
    const no = nextTableNo(layout);
    const seats = shape === 'round' ? 2 : shape === 'square' ? 4 : 6;
    const pos = snapPosition({ no, seats, shape, x: 0, y: 0 }, 560, 260);
    setLayout([...layout, { no, seats, shape, ...pos }]);
    setSelected(no);
  }

  // ---------- side panel content ----------
  const panel = (() => {
    if (editMode) {
      const zone = zones.find((z) => z.id === zoneSel) ?? null;
      const tableBusy = table ? tableStatus(orders, table.no, seatings[table.no]) !== 'free' : false;
      return (
        <View>
          <Text style={s.panelTitle}>Edit floor layout</Text>
          <Text style={s.p}>Drag tables and landmarks to move them, or tap one and use the arrows. Tap one to change it.</Text>

          <Text style={s.label}>Add a table</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn small kind="secondary" label="◯ 2-seat" onPress={() => addTable('round')} style={{ flex: 1 }} />
            <Btn small kind="secondary" label="▢ 4-seat" onPress={() => addTable('square')} style={{ flex: 1 }} />
            <Btn small kind="secondary" label="▭ 6-seat" onPress={() => addTable('rect')} style={{ flex: 1 }} />
          </View>

          {table ? (
            <View style={s.editBox}>
              <Text style={s.panelSub}>Table {table.no}</Text>
              <Nudge onMove={(dx, dy) => updateTable(table.no, snapPosition(table, table.x + dx, table.y + dy))} />
              <Stepper label="Table number" value={table.no} min={1} max={999} onChange={(v) => {
                // skip numbers already in use
                const dir = v > table.no ? 1 : -1;
                let n = v;
                while (layout.some((x) => x.no === n && x !== table) && n > 0 && n < 1000) n += dir;
                if (!tableBusy) renumber(table, n);
              }} />
              {tableBusy ? <Text style={s.p}>Number can't change while guests are seated.</Text> : null}
              <Stepper label="Seats" value={table.seats} min={1} max={20} onChange={(v) => updateTable(table.no, { seats: v })} />
              <Text style={s.label}>Shape</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {(['round', 'square', 'rect'] as TableShape[]).map((sh) => (
                  <Btn
                    key={sh}
                    small
                    kind={table.shape === sh ? 'primary' : 'secondary'}
                    label={sh === 'round' ? 'Round' : sh === 'square' ? 'Square' : 'Long'}
                    onPress={() => updateTable(table.no, { shape: sh, ...snapPosition({ ...table, shape: sh }, table.x, table.y) })}
                    style={{ flex: 1 }}
                  />
                ))}
              </View>
              <Btn
                small
                kind="danger"
                label={`Remove table ${table.no}`}
                disabled={tableBusy}
                onPress={() => {
                  setLayout(layout.filter((t) => t.no !== table.no));
                  setSelected(null);
                }}
                style={{ marginTop: 14 }}
              />
            </View>
          ) : null}

          <Text style={s.label}>Landmarks</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {LANDMARK_PRESETS.map((l) => (
              <Chip key={l} label={`+ ${l}`} onPress={() => addZone(l)} />
            ))}
          </View>
          {zone ? (
            <View style={s.editBox}>
              <Text style={s.panelSub}>Landmark</Text>
              <Nudge onMove={(dx, dy) => updateZone(zone.id, snapBox(zone.w, zone.h, zone.x + dx, zone.y + dy))} />
              <Text style={s.label}>Name</Text>
              <TextInput value={zone.label} onChangeText={(v) => updateZone(zone.id, { label: v.slice(0, 24) })} style={s.input} />
              <Stepper label="Width" value={zone.w / 10} min={6} max={60} onChange={(v) => updateZone(zone.id, { w: v * 10, ...snapBox(v * 10, zone.h, zone.x, zone.y) })} />
              <Stepper label="Height" value={zone.h / 10} min={4} max={40} onChange={(v) => updateZone(zone.id, { h: v * 10, ...snapBox(zone.w, v * 10, zone.x, zone.y) })} />
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                <Btn small kind={zone.solid ? 'primary' : 'secondary'} label="Filled" onPress={() => updateZone(zone.id, { solid: true })} style={{ flex: 1 }} />
                <Btn small kind={!zone.solid ? 'primary' : 'secondary'} label="Label only" onPress={() => updateZone(zone.id, { solid: false })} style={{ flex: 1 }} />
              </View>
              <Btn small kind="danger" label="Remove landmark" onPress={() => { setZones(zones.filter((z) => z.id !== zone.id)); setZoneSel(null); }} style={{ marginTop: 12 }} />
            </View>
          ) : null}

          <Btn label="Done editing" onPress={() => { setEditMode(false); setSelected(null); setZoneSel(null); }} style={{ marginTop: 18 }} />
          <Btn small kind="ghost" label="Reset to default layout" onPress={() => { setLayout(DEFAULT_LAYOUT); setZones(DEFAULT_ZONES); setSelected(null); setZoneSel(null); }} style={{ marginTop: 6 }} />
        </View>
      );
    }

    if (!table || !status) return null;

    const st = STATUS_STYLE[status];
    const seating = seatings[table.no];
    return (
      <View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Text style={s.panelTitle}>Table {table.no}</Text>
          <View style={[s.pill, { backgroundColor: st.color }]}>
            <Text style={s.pillText}>{st.label}</Text>
          </View>
          {wide ? (
            <Pressable onPress={() => setSelected(null)} hitSlop={12} style={{ marginLeft: 'auto' }} accessibilityLabel="Close table">
              <Ionicons name="close" size={24} color={C.muted} />
            </Pressable>
          ) : null}
        </View>
        <Text style={s.p}>
          {table.seats} seats{seating ? ` · seated ${minutesAgo(seating.openedAt)}` : ''}
        </Text>

        {status === 'free' ? (
          <>
            <Stepper label="How many guests?" value={guests} min={1} max={30} onChange={setGuests} big />
            <Btn label={`Seat ${guests} & start order`} onPress={() => openOrder(table.no, guests)} style={{ marginTop: 14 }} />
            <Btn small kind="ghost" label="Just seat them (order later)" onPress={() => { seatTable(table.no, guests); showToast(`Table ${table.no} seated · ${guests} guests`); }} style={{ marginTop: 6 }} />
          </>
        ) : (
          <>
            <Stepper label="Guests" value={guests} min={1} max={30} onChange={(v) => { setGuests(v); seatTable(table.no, v); }} />
            {active.length ? (
              <View style={s.check}>
                {active.map((o) => (
                  <View key={o.id} style={{ marginBottom: 8 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={s.orderHead}>
                        #{o.order_no} · {SOURCE_STYLE[o.source].label} · {o.status} · {minutesAgo(o.created_at)}
                      </Text>
                      <Pressable onPress={() => setAdjustId(o.id)} hitSlop={8}>
                        <Text style={{ color: C.brand, fontWeight: '700', fontSize: 12 }}>Void / comp</Text>
                      </Pressable>
                    </View>
                    {o.items.map((i, idx) => (
                      <Text key={idx} style={[s.checkLine, i.voided && { textDecorationLine: 'line-through', color: C.muted }]}>
                        {i.qty}× {i.name}
                        {i.voided ? <Text style={{ color: C.danger, fontWeight: '800' }}> VOID</Text> : i.comped ? <Text style={{ color: C.good, fontWeight: '800' }}> COMP</Text> : null}
                        {lineParts(i).length ? <Text style={{ color: C.muted }}> ({lineParts(i).map((p) => p.text).join(', ')})</Text> : null}
                      </Text>
                    ))}
                    {o.discount?.amount ? <Text style={{ color: C.good, fontWeight: '700' }}>Discount −{money(o.discount.amount)}</Text> : null}
                  </View>
                ))}
                <View style={s.checkTotal}>
                  <Text style={{ fontWeight: '800', fontSize: 17 }}>To pay</Text>
                  <Text style={{ fontWeight: '800', fontSize: 17 }}>{money(unpaidTotal)}</Text>
                </View>
              </View>
            ) : (
              <Text style={[s.p, { marginTop: 12 }]}>No orders yet.</Text>
            )}
            <Btn label="+ Add items" onPress={() => openOrder(table.no, guests)} style={{ marginTop: 12 }} />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              <Btn label={`Pay ${money(unpaidTotal)}`} kind="good" disabled={unpaidTotal <= 0} onPress={() => setPaying(true)} style={{ flex: 1 }} />
              <Btn label="Clear table" kind="secondary" onPress={() => setConfirmClear(true)} style={{ flex: 1 }} />
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              <Btn small kind="secondary" label="⇄ Move items" disabled={!unpaid.length} onPress={() => setTransfer('items')} style={{ flex: 1 }} />
              <Btn small kind="secondary" label="↦ Move table" onPress={() => setTransfer('table')} style={{ flex: 1 }} />
            </View>
            <Btn
              small
              kind="secondary"
              label="🧾 Print bill"
              disabled={!unpaid.length}
              onPress={async () => {
                const e = await printToCounter(billDocket(unpaid, business, { server: currentStaff?.name }));
                // bill printed → table shows "Check" (orange) until it's paid
                for (const o of unpaid) if (o.status !== 'completed' && o.status !== 'cancelled') updateStatus(o, 'completed');
                if (e) showToast(e.status === 'failed' ? `Bill not printed: ${e.error}` : `Bill for table ${table.no} → ${e.station}`);
              }}
              style={{ marginTop: 8 }}
            />
          </>
        )}
      </View>
    );
  })();

  const openTables = layout.length - counts.free;
  const showPanel = !!panel;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {/* legend */}
      <View style={s.legend}>
        {(['free', 'seated', 'ordered', 'bill'] as TableStatus[]).map((k) => (
          <View key={k} style={s.legendItem}>
            <View style={[s.legendDot, { backgroundColor: STATUS_STYLE[k].fill }]} />
            <Text style={s.legendText}>
              {STATUS_STYLE[k].label}
              {counts[k] ? ` · ${counts[k]}` : ''}
            </Text>
          </View>
        ))}
      </View>

      <ScrollView
        style={{ flex: 1 }}
        scrollEnabled={!editMode}
        contentContainerStyle={{ paddingLeft: 12, paddingRight: editMode && wide ? PANEL_W + 12 : 12, paddingBottom: 12, alignItems: 'center' }}
      >
        {editMode ? (
          <View style={[s.editBanner, { width: FLOOR_W * scale }]}>
            <Ionicons name="move" size={18} color="#fff" />
            <Text style={{ color: '#fff', fontWeight: '800' }}>Edit mode — drag tables to arrange your floor</Text>
          </View>
        ) : null}
        <View style={[s.floor, { width: FLOOR_W * scale, height: FLOOR_H * scale }]}>
          {zones.map((z) => (
            <ZoneView
              key={z.id}
              z={z}
              scale={scale}
              editMode={editMode}
              selected={zoneSel === z.id}
              onPress={() => {
                if (!editMode) return;
                setZoneSel(zoneSel === z.id ? null : z.id);
                setSelected(null);
              }}
              onMove={(x, y) => updateZone(z.id, snapBox(z.w, z.h, x, y))}
            />
          ))}
          {layout.map((t) => (
            <TableView
              key={t.no}
              t={t}
              scale={scale}
              status={tableStatus(orders, t.no, seatings[t.no])}
              since={seatings[t.no]?.openedAt ?? activeTableOrders(orders, t.no).slice(-1)[0]?.created_at ?? null}
              selected={selected === t.no}
              editMode={editMode}
              onPress={() => {
                setSelected(t.no === selected ? null : t.no);
                setZoneSel(null);
              }}
              onMove={(x, y) => updateTable(t.no, snapPosition(t, x, y))}
            />
          ))}
        </View>
      </ScrollView>

      {/* bottom action bar */}
      <View style={s.bar}>
        <BarButton icon="lock-closed" label={narrow ? '' : `Lock · ${currentStaff?.name ?? ''}`} onPress={lockScreen} />
        <BarButton
          icon="bag-handle"
          label={narrow ? '' : 'New takeaway'}
          onPress={() => {
            setTicket({ kind: 'takeaway' });
            onOpenRegister();
          }}
        />
        <BarButton icon="receipt" label={narrow ? '' : 'Orders'} onPress={onOpenOrders} />
        <BarButton
          icon={editMode ? 'checkmark' : 'create'}
          label={narrow ? '' : editMode ? 'Done editing' : 'Edit floor'}
          onPress={async () => {
            if (editMode) {
              setEditMode(false);
              setSelected(null);
              setZoneSel(null);
            } else if (await authorize('editFloor', 'edit the floor plan')) {
              setEditMode(true);
              setSelected(null);
            }
          }}
        />
        <View style={{ flex: 1 }} />
        {narrow ? null : (
          <Text style={s.barSummary}>
            <Text style={{ fontWeight: '800', color: C.text }}>{openTables}</Text> open ·{' '}
            <Text style={{ fontWeight: '800', color: C.text }}>{counts.covers}</Text> guests ·{' '}
            <Text style={{ fontWeight: '800', color: C.text }}>{counts.free}</Text> free
          </Text>
        )}
      </View>

      {wide && showPanel ? (
        <View style={s.panelWrap}>
          <ScrollView contentContainerStyle={{ padding: 18 }}>{panel}</ScrollView>
        </View>
      ) : null}
      {editDock ? (
        <View style={[s.dock, { height: dockH }]}>
          <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
            {panel}
          </ScrollView>
        </View>
      ) : null}
      {!wide && !editMode ? (
        <Sheet visible={showPanel} onClose={() => setSelected(null)} title=" ">
          {panel}
        </Sheet>
      ) : null}

      <Sheet visible={confirmClear} onClose={() => setConfirmClear(false)} title={`Clear table ${table?.no ?? ''}?`} width={420}>
        <Text style={s.p}>
          {unpaidTotal > 0
            ? `This table still owes ${money(unpaidTotal)}. Clearing it cancels those unpaid orders and needs a manager.`
            : 'The table will show as available again.'}
        </Text>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
          <Btn label="Keep" kind="secondary" onPress={() => setConfirmClear(false)} style={{ flex: 1 }} />
          <Btn
            label="Clear table"
            kind="danger"
            onPress={async () => {
              if (table) {
                if (unpaid.length) {
                  const auth = await authorize('cancelOrder', `clear table ${table.no} with ${money(unpaidTotal)} unpaid`);
                  if (!auth) return;
                  await Promise.all(unpaid.map((o) => updateStatus(o, 'cancelled')));
                  logAudit({ action: 'Clear unpaid table', detail: `Table ${table.no}`, amount: unpaidTotal, by: auth.by.name, approvedBy: auth.approvedBy?.name ?? null, orderNo: unpaid[0].order_no });
                }
                clearTable(table.no);
                showToast(`Table ${table.no} cleared`);
              }
              setConfirmClear(false);
              setSelected(null);
            }}
            style={{ flex: 1 }}
          />
        </View>
      </Sheet>

      <CheckoutModal
        visible={paying && !!table}
        title={table ? `Table ${table.no}` : ''}
        orders={unpaid}
        ticket={table ? { kind: 'table', tableNo: table.no, guests: unpaid[0]?.guests ?? guests } : { kind: 'takeaway' }}
        onCancel={() => setPaying(false)}
        onDone={() => {
          if (table) {
            clearTable(table.no);
            showToast(`Table ${table.no} paid`);
          }
          setPaying(false);
          setSelected(null);
        }}
      />
      <OrderAdjustSheet orderId={adjustId} onClose={() => setAdjustId(null)} />
      {table && transfer ? (
        <TransferSheet
          mode={transfer}
          fromTable={table.no}
          onClose={() => setTransfer(null)}
          onDone={(to) => {
            setTransfer(null);
            setSelected(to);
          }}
        />
      ) : null}
    </View>
  );

}

/** Drag support for tables and landmarks in edit mode; a tap (no drag) calls onPress. */
function useDrag(x: number, y: number, scale: number, editMode: boolean, onMove: (x: number, y: number) => void, onPress: () => void) {
  const [drag, setDrag] = useState({ dx: 0, dy: 0 });
  const latest = useRef({ x, y, scale, editMode, onMove, onPress });
  latest.current = { x, y, scale, editMode, onMove, onPress };
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onStartShouldSetPanResponderCapture: () => latest.current.editMode,
        onMoveShouldSetPanResponderCapture: () => latest.current.editMode,
        onMoveShouldSetPanResponder: (_e, g) => latest.current.editMode && (Math.abs(g.dx) > 3 || Math.abs(g.dy) > 3),
        onPanResponderMove: (_e, g) => {
          if (latest.current.editMode) setDrag({ dx: g.dx, dy: g.dy });
        },
        onPanResponderRelease: (_e, g) => {
          const L = latest.current;
          setDrag({ dx: 0, dy: 0 });
          if (L.editMode && (Math.abs(g.dx) > 3 || Math.abs(g.dy) > 3)) L.onMove(L.x + g.dx / L.scale, L.y + g.dy / L.scale);
          else L.onPress();
        },
        // While editing, keep the drag (iOS otherwise hands it to scrolling and the table jumps back)
        onPanResponderTerminationRequest: () => !latest.current.editMode,
        onShouldBlockNativeResponder: () => true,
        onPanResponderTerminate: (_e, g) => {
          const L = latest.current;
          setDrag({ dx: 0, dy: 0 });
          // if the system did take the gesture, still keep the move made so far
          if (L.editMode && (Math.abs(g.dx) > 3 || Math.abs(g.dy) > 3)) L.onMove(L.x + g.dx / L.scale, L.y + g.dy / L.scale);
        },
      }),
    [],
  );
  return { drag, handlers: pan.panHandlers };
}

function ZoneView({
  z,
  scale,
  editMode,
  selected,
  onPress,
  onMove,
}: {
  z: Landmark;
  scale: number;
  editMode: boolean;
  selected: boolean;
  onPress: () => void;
  onMove: (x: number, y: number) => void;
}) {
  const { drag, handlers } = useDrag(z.x, z.y, scale, editMode, onMove, onPress);
  return (
    <View
      {...(editMode ? handlers : {})}
      pointerEvents={editMode ? 'auto' : 'none'}
      style={[
        s.zone,
        z.solid && s.zoneSolid,
        {
          left: z.x * scale + drag.dx,
          top: z.y * scale + drag.dy,
          width: z.w * scale,
          height: z.h * scale,
          zIndex: drag.dx || drag.dy ? 10 : 0,
        },
        editMode && { borderWidth: selected ? 3 : 1.5, borderStyle: 'dashed', borderColor: selected ? C.brand : '#B5BAC2' },
      ]}
    >
      <Text style={[s.zoneText, { fontSize: Math.max(10, 13 * scale) }]} numberOfLines={1}>
        {z.label}
      </Text>
    </View>
  );
}

function TableView({
  t,
  scale,
  status,
  since,
  selected,
  editMode,
  onPress,
  onMove,
}: {
  t: FloorTable;
  scale: number;
  status: TableStatus;
  since: string | null;
  selected: boolean;
  editMode: boolean;
  onPress: () => void;
  onMove: (x: number, y: number) => void;
}) {
  const { drag, handlers } = useDrag(t.x, t.y, scale, editMode, onMove, onPress);

  const { w, h } = SHAPE_SIZE[t.shape];
  const st = STATUS_STYLE[status];
  const radius = t.shape === 'round' ? (w * scale) / 2 : 8 * scale;
  const sub = status === 'free' ? `${t.seats} seats` : status === 'bill' ? 'Check' : status === 'ready' ? 'Ready' : since ? elapsed(since) : st.label;

  return (
    <View
      {...handlers}
      accessibilityRole="button"
      accessibilityLabel={`Table ${t.no}, ${st.label}`}
      style={[
        s.table,
        {
          left: t.x * scale + drag.dx,
          top: t.y * scale + drag.dy,
          width: w * scale,
          height: h * scale,
          borderRadius: radius,
          backgroundColor: st.fill,
          borderColor: selected ? C.brand : editMode ? '#9AA1AC' : 'transparent',
          borderWidth: selected ? 4 : editMode ? 2 : 0,
          zIndex: drag.dx || drag.dy ? 10 : 1,
        },
        editMode && { borderStyle: 'dashed' },
      ]}
    >
      <Text style={[s.tableNo, { color: st.text, fontSize: Math.max(15, 28 * scale) }]}>{t.no}</Text>
      <Text style={[s.tableSub, { color: st.text, opacity: status === 'free' ? 0.8 : 0.95, fontSize: Math.max(10, 14 * scale) }]} numberOfLines={1}>
        {sub}
      </Text>
    </View>
  );
}

/** Arrow buttons: move the selected table / landmark one small step — handy when dragging is fiddly. */
function Nudge({ onMove }: { onMove: (dx: number, dy: number) => void }) {
  const step = 10;
  const B = ({ icon, dx, dy, label }: { icon: React.ComponentProps<typeof Ionicons>['name']; dx: number; dy: number; label: string }) => (
    <Pressable onPress={() => onMove(dx, dy)} style={({ pressed }) => [s.nudge, pressed && { backgroundColor: C.border }]} accessibilityLabel={label}>
      <Ionicons name={icon} size={22} color={C.text} />
    </Pressable>
  );
  return (
    <View style={{ marginTop: 10 }}>
      <Text style={s.label}>Move</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <B icon="arrow-back" dx={-step} dy={0} label="Move left" />
        <View style={{ gap: 6 }}>
          <B icon="arrow-up" dx={0} dy={-step} label="Move up" />
          <B icon="arrow-down" dx={0} dy={step} label="Move down" />
        </View>
        <B icon="arrow-forward" dx={step} dy={0} label="Move right" />
      </View>
    </View>
  );
}

function BarButton({ icon, label, onPress }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.barBtn, pressed && { backgroundColor: C.bg }]} accessibilityRole="button" accessibilityLabel={label || icon}>
      <Ionicons name={icon} size={20} color={C.text} />
      {label ? <Text style={s.barText}>{label}</Text> : null}
    </Pressable>
  );
}

function Stepper({ label, value, min, max, onChange, big }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void; big?: boolean }) {
  return (
    <View style={{ marginTop: 14 }}>
      <Text style={s.label}>{label}</Text>
      <View style={s.stepper}>
        <Pressable onPress={() => onChange(Math.max(min, value - 1))} style={[s.stepBtn, big && { width: 56, height: 56 }]} accessibilityLabel={`Decrease ${label}`}>
          <Ionicons name="remove" size={big ? 28 : 22} color={C.brand} />
        </Pressable>
        <Text style={[s.stepNum, big && { fontSize: 28, width: 60 }]}>{value}</Text>
        <Pressable onPress={() => onChange(Math.min(max, value + 1))} style={[s.stepBtn, big && { width: 56, height: 56 }]} accessibilityLabel={`Increase ${label}`}>
          <Ionicons name="add" size={big ? 28 : 22} color={C.brand} />
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, paddingHorizontal: 18, paddingVertical: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 14, height: 14, borderRadius: 4 },
  legendText: { color: C.muted, fontWeight: '600', fontSize: 13 },
  floor: { backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: C.border },
  zone: { position: 'absolute', borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  zoneSolid: { backgroundColor: '#F1F2F5' },
  zoneText: { color: '#A0A6B0', fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1 },
  table: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  tableNo: { fontWeight: '800' },
  tableSub: { fontWeight: '700', marginTop: 1 },
  editBanner: { flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: C.accent, borderRadius: 12, padding: 10, marginBottom: 10 },
  bar: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderTopWidth: 1, borderColor: C.border, paddingHorizontal: 8, minHeight: 60 },
  barBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 10 },
  barText: { color: C.text, fontWeight: '700', fontSize: 15 },
  barSummary: { color: C.muted, fontSize: 15, paddingHorizontal: 12 },
  dock: { position: 'absolute', left: 0, right: 0, bottom: 60, backgroundColor: C.card, borderTopWidth: 1, borderColor: C.border, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 12, shadowOffset: { width: 0, height: -4 }, elevation: 8 },
  nudge: { width: 48, height: 48, borderRadius: 12, backgroundColor: C.bg, borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center' },
  panelWrap: { position: 'absolute', top: 0, right: 0, bottom: 60, width: 360, backgroundColor: C.card, borderLeftWidth: 1, borderColor: C.border, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 16, shadowOffset: { width: -4, height: 0 }, elevation: 8 },
  panelTitle: { fontSize: 24, fontWeight: '800', color: C.text },
  panelSub: { fontSize: 18, fontWeight: '800', color: C.text },
  p: { color: C.muted, fontSize: 15, lineHeight: 21, marginTop: 4 },
  label: { fontSize: 12, fontWeight: '800', color: C.muted, textTransform: 'uppercase', marginTop: 16, marginBottom: 8 },
  pill: { paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999 },
  pillText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  check: { backgroundColor: C.bg, borderRadius: 12, padding: 12, marginTop: 14 },
  orderHead: { color: C.muted, fontWeight: '700', fontSize: 12, marginBottom: 3 },
  checkLine: { color: C.text, fontSize: 15, marginBottom: 2 },
  checkTotal: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderColor: C.border, paddingTop: 8, marginTop: 4 },
  editBox: { marginTop: 16, backgroundColor: C.bg, borderRadius: 12, padding: 12 },
  stepper: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 4 },
  stepBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  input: { backgroundColor: C.card, borderRadius: 10, borderWidth: 1.5, borderColor: C.border, padding: 10, fontSize: 16, color: C.text },
  stepNum: { width: 44, textAlign: 'center', fontSize: 20, fontWeight: '800', color: C.text },
});
