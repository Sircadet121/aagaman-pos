import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Btn, Chip, Sheet } from '../components/ui';
import { money } from '../lib/money';
import { PERMISSIONS, ROLE_LABEL, ROLE_PERMS, can } from '../lib/permissions';
import { hashPin, isValidPin, makeStaff, newSalt } from '../lib/staff';
import { useStore } from '../lib/store';
import { C } from '../theme';
import type { Role, StaffMember } from '../types';

type Tab = 'team' | 'perms' | 'activity';

export function StaffScreen() {
  const { staff, setStaffList, currentStaff, authorize, audit, logAudit, showToast } = useStore();
  const [tab, setTab] = useState<Tab>('team');
  const [activityOk, setActivityOk] = useState(can(currentStaff?.role, 'viewActivity'));
  const [editing, setEditing] = useState<StaffMember | 'new' | null>(null);

  async function openActivity() {
    if (activityOk || (await authorize('viewActivity', 'view the activity log'))) {
      setActivityOk(true);
      setTab('activity');
    }
  }

  async function startEdit(m: StaffMember | 'new') {
    if (await authorize('manageStaff', m === 'new' ? 'add a staff member' : `edit ${m.name}`)) setEditing(m);
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, maxWidth: 900, width: '100%', alignSelf: 'center' }}>
      <View style={{ flexDirection: 'row', marginBottom: 16 }}>
        <Chip label="Team" active={tab === 'team'} onPress={() => setTab('team')} />
        <Chip label="Who can do what" active={tab === 'perms'} onPress={() => setTab('perms')} />
        <Chip label={`Activity log${audit.length ? ` (${audit.length})` : ''}`} active={tab === 'activity'} onPress={openActivity} />
      </View>

      {tab === 'team' && (
        <>
          {staff.map((m) => (
            <View key={m.id} style={[s.row, !m.active && { opacity: 0.5 }]}>
              <View style={[s.avatar, { backgroundColor: m.role === 'manager' ? C.brand : C.accent }]}>
                <Text style={s.avatarText}>{m.name.slice(0, 1).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.name}>
                  {m.name}
                  {m.id === currentStaff?.id ? <Text style={{ color: C.muted, fontWeight: '600' }}> (you)</Text> : null}
                </Text>
                <Text style={s.sub}>
                  {ROLE_LABEL[m.role]}
                  {!m.active ? ' · inactive' : ''}
                </Text>
              </View>
              <Btn small kind="secondary" label="Edit" onPress={() => startEdit(m)} />
            </View>
          ))}
          <Btn label="+ Add staff member" kind="secondary" onPress={() => startEdit('new')} style={{ marginTop: 14 }} />
          <Text style={s.note}>
            PINs are stored as a salted SHA-256 hash, never as the PIN itself. 5 wrong PINs locks that person out for 30 seconds.
          </Text>
        </>
      )}

      {tab === 'perms' && (
        <View style={s.table}>
          <View style={[s.trow, s.thead]}>
            <Text style={[s.tcell, { flex: 2, fontWeight: '800' }]}>Action</Text>
            <Text style={[s.tcell, s.tcenter, { fontWeight: '800' }]}>Staff</Text>
            <Text style={[s.tcell, s.tcenter, { fontWeight: '800' }]}>Manager</Text>
          </View>
          {[
            { label: 'Take orders, send to kitchen, take payment, send receipts', hint: 'Everyday service', staff: true },
            ...PERMISSIONS.map((p) => ({ label: p.label, hint: p.hint, staff: ROLE_PERMS.staff.includes(p.id) })),
          ].map((p) => (
            <View key={p.label} style={s.trow}>
              <View style={[s.tcell, { flex: 2 }]}>
                <Text style={{ fontWeight: '700', color: C.text }}>{p.label}</Text>
                <Text style={s.sub}>{p.hint}</Text>
              </View>
              <View style={[s.tcell, s.tcenter]}>
                {p.staff ? <Ionicons name="checkmark-circle" size={22} color={C.good} /> : <Text style={s.approval}>Manager PIN</Text>}
              </View>
              <View style={[s.tcell, s.tcenter]}>
                <Ionicons name="checkmark-circle" size={22} color={C.good} />
              </View>
            </View>
          ))}
        </View>
      )}

      {tab === 'activity' && activityOk && (
        <>
          {audit.length === 0 ? <Text style={s.note}>No voids, comps, discounts or cancellations yet.</Text> : null}
          {audit.map((a) => (
            <View key={a.id} style={s.logRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.name}>
                  {a.action}
                  {a.orderNo ? <Text style={s.sub}>  · order #{a.orderNo}</Text> : null}
                </Text>
                <Text style={s.sub}>{a.detail}</Text>
                <Text style={s.sub}>
                  {new Date(a.at).toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' })} · by {a.by}
                  {a.approvedBy ? ` · approved by ${a.approvedBy}` : ''}
                </Text>
              </View>
              {a.amount ? <Text style={s.amount}>{money(a.amount)}</Text> : null}
            </View>
          ))}
        </>
      )}

      <StaffEditor
        target={editing}
        staff={staff}
        onClose={() => setEditing(null)}
        onSave={(list, msg) => {
          setStaffList(list);
          setEditing(null);
          showToast(msg);
          if (currentStaff) logAudit({ action: 'Staff change', detail: msg, by: currentStaff.name });
        }}
      />
    </ScrollView>
  );
}

function StaffEditor({
  target,
  staff,
  onClose,
  onSave,
}: {
  target: StaffMember | 'new' | null;
  staff: StaffMember[];
  onClose: () => void;
  onSave: (list: StaffMember[], msg: string) => void;
}) {
  const isNew = target === 'new';
  const m = target && target !== 'new' ? target : null;
  const [name, setName] = useState('');
  const [role, setRole] = useState<Role>('staff');
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [lastKey, setLastKey] = useState<string | null>(null);

  const key = target === 'new' ? 'new' : target?.id ?? null;
  if (key !== lastKey) {
    setLastKey(key);
    setName(m?.name ?? '');
    setRole(m?.role ?? 'staff');
    setPin('');
    setPin2('');
    setError(null);
  }
  if (!target) return null;

  const activeManagers = staff.filter((x) => x.active && x.role === 'manager');
  const isLastManager = !!m && m.role === 'manager' && m.active && activeManagers.length === 1;

  async function save() {
    setError(null);
    const n = name.trim();
    if (!n) return setError('Enter a name');
    if (staff.some((x) => x.name.toLowerCase() === n.toLowerCase() && x.id !== m?.id)) return setError('Someone already has that name');
    if ((isNew || pin) && !isValidPin(pin)) return setError('PIN must be exactly 4 digits');
    if ((isNew || pin) && pin !== pin2) return setError('PINs do not match');
    if (isLastManager && role !== 'manager') return setError('Keep at least one manager');
    if (isNew) {
      onSave([...staff, await makeStaff(n, role, pin)], `Added ${n} (${ROLE_LABEL[role]})`);
      return;
    }
    let updated: StaffMember = { ...m!, name: n, role };
    if (pin) {
      const salt = newSalt();
      updated = { ...updated, salt, pinHash: await hashPin(pin, salt) };
    }
    onSave(staff.map((x) => (x.id === m!.id ? updated : x)), `Updated ${n}${pin ? ' (new PIN)' : ''}`);
  }

  return (
    <Sheet visible onClose={onClose} title={isNew ? 'Add staff member' : `Edit ${m!.name}`} width={460}>
      <Text style={s.label}>Name</Text>
      <TextInput value={name} onChangeText={setName} placeholder="First name" placeholderTextColor={C.muted} maxLength={30} style={s.input} />
      <Text style={s.label}>Role</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {(['staff', 'manager'] as Role[]).map((r) => (
          <Btn key={r} small kind={role === r ? 'primary' : 'secondary'} label={ROLE_LABEL[r]} onPress={() => setRole(r)} style={{ flex: 1 }} />
        ))}
      </View>
      <Text style={s.label}>{isNew ? '4-digit PIN' : 'New PIN (leave blank to keep)'}</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TextInput value={pin} onChangeText={(v) => setPin(v.replace(/\D/g, '').slice(0, 4))} placeholder="PIN" placeholderTextColor={C.muted} keyboardType="number-pad" secureTextEntry style={[s.input, { flex: 1 }]} />
        <TextInput value={pin2} onChangeText={(v) => setPin2(v.replace(/\D/g, '').slice(0, 4))} placeholder="Repeat PIN" placeholderTextColor={C.muted} keyboardType="number-pad" secureTextEntry style={[s.input, { flex: 1 }]} />
      </View>
      {error ? <Text style={{ color: C.danger, fontWeight: '700', marginTop: 10 }}>{error}</Text> : null}
      <Btn label={isNew ? 'Add staff member' : 'Save changes'} onPress={save} style={{ marginTop: 16 }} />
      {m ? (
        <Btn
          small
          kind="ghost"
          label={m.active ? 'Deactivate (can no longer sign in)' : 'Reactivate'}
          disabled={isLastManager}
          onPress={() => onSave(staff.map((x) => (x.id === m.id ? { ...x, active: !x.active } : x)), `${m.active ? 'Deactivated' : 'Reactivated'} ${m.name}`)}
          style={{ marginTop: 8 }}
        />
      ) : null}
    </Sheet>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderRadius: 14, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: C.border },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontSize: 20, fontWeight: '800' },
  name: { fontSize: 16, fontWeight: '800', color: C.text },
  sub: { color: C.muted, fontSize: 13, fontWeight: '500' },
  note: { color: C.muted, marginTop: 14, lineHeight: 20 },
  table: { backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.border, overflow: 'hidden' },
  trow: { flexDirection: 'row', borderBottomWidth: 1, borderColor: C.border, alignItems: 'center' },
  thead: { backgroundColor: C.bg },
  tcell: { flex: 1, padding: 12 },
  tcenter: { alignItems: 'center', textAlign: 'center' },
  approval: { color: C.warn, fontWeight: '700', fontSize: 12, textAlign: 'center' },
  logRow: { flexDirection: 'row', backgroundColor: C.card, borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: C.border },
  amount: { fontWeight: '800', color: C.text, fontSize: 16 },
  label: { fontSize: 12, fontWeight: '800', color: C.muted, textTransform: 'uppercase', marginTop: 14, marginBottom: 6 },
  input: { backgroundColor: C.card, borderRadius: 12, borderWidth: 1.5, borderColor: C.border, padding: 12, fontSize: 17, color: C.text },
});
