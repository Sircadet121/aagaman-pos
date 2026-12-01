import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import type { Role, StaffMember } from '../types';

const KEY = 'aagaman.staff.v1';

export async function hashPin(pin: string, salt: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);
}

export function newSalt(): string {
  return Crypto.randomUUID();
}

export const isValidPin = (pin: string) => /^\d{4}$/.test(pin);

// Demo team — change these in ☰ → Staff & permissions before going live.
export const DEMO_STAFF: { name: string; role: Role; pin: string }[] = [
  { name: 'Rupesh', role: 'manager', pin: '1234' },
  { name: 'Sita', role: 'staff', pin: '1111' },
  { name: 'Liam', role: 'staff', pin: '2222' },
];

export async function makeStaff(name: string, role: Role, pin: string): Promise<StaffMember> {
  const salt = newSalt();
  return { id: Crypto.randomUUID(), name: name.trim(), role, salt, pinHash: await hashPin(pin, salt), active: true };
}

export async function loadStaff(): Promise<StaffMember[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed) && parsed.length && parsed.every((s) => s?.id && s?.pinHash && s?.salt)) return parsed;
  } catch {
    // fall through to demo team
  }
  const seeded = await Promise.all(DEMO_STAFF.map((d) => makeStaff(d.name, d.role, d.pin)));
  await saveStaff(seeded);
  return seeded;
}

export async function saveStaff(list: StaffMember[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // won't persist
  }
}

/** Constant-ish time compare so the check doesn't leak how many characters matched. */
export function sameHash(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function checkPin(member: StaffMember, pin: string): Promise<boolean> {
  return sameHash(await hashPin(pin, member.salt), member.pinHash);
}

/** Lock a person out for 30s after 5 wrong PINs in a row. */
export const MAX_ATTEMPTS = 5;
export const LOCKOUT_MS = 30_000;
