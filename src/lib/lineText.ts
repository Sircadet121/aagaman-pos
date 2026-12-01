import type { Modifier } from '../types';

type LineLike = {
  variant?: string | null;
  seat?: number | null;
  course?: string | null;
  spice?: string | null;
  mods?: Modifier[];
  note?: string | null;
};

export type Part = { text: string; alert?: boolean };

/** Short labels describing how a dish was ordered, for the cart, kitchen tickets and receipts. */
export function lineParts(l: LineLike, opts: { showCourse?: boolean } = {}): Part[] {
  const parts: Part[] = [];
  if (l.variant) parts.push({ text: l.variant });
  if (l.seat) parts.push({ text: `Seat ${l.seat}` });
  if (opts.showCourse && l.course) parts.push({ text: l.course });
  if (l.spice) parts.push({ text: l.spice });
  for (const m of l.mods ?? []) parts.push({ text: m.price ? `+ ${m.name.replace(/^Add /, '')}` : m.name, alert: m.alert });
  if (l.note) parts.push({ text: `“${l.note}”` });
  return parts;
}
