import type { MenuItem, Modifier } from '../types';

/**
 * Item options shown after tapping a dish.
 * Add-ons reuse real menu prices (rice, naan, raita, papadums) so totals stay honest.
 * Confirm the final list of modifiers with Aagaman's kitchen.
 */

export const COURSES = ['Drinks', 'Entrée', 'Main', 'Dessert'] as const;
export const SPICE_LEVELS = ['Mild', 'Medium', 'Hot', 'Extra hot'] as const;

const SPICY_CATEGORIES = ['From the Streets', 'Aagaman Signatures', 'The Classics', 'Vegetarian / Vegan', 'Rice & Biryani', 'From the Flames'];
const CURRY_CATEGORIES = ['Aagaman Signatures', 'The Classics', 'Vegetarian / Vegan'];

/** Free requests. `alert` ones print in red on the kitchen ticket. */
export const DIETARY: Modifier[] = [
  { name: 'No onion', price: 0 },
  { name: 'No garlic', price: 0 },
  { name: 'No coriander', price: 0 },
  { name: 'Gluten-free request', price: 0, alert: true },
  { name: 'Dairy-free request', price: 0, alert: true },
  { name: 'NUT ALLERGY', price: 0, alert: true },
];

const CURRY_ADDONS: Modifier[] = [
  { name: 'Add basmati rice', price: 6.0 },
  { name: 'Add garlic naan', price: 7.0 },
  { name: 'Add raita', price: 5.5 },
];
const SNACK_ADDONS: Modifier[] = [
  { name: 'Add raita', price: 5.5 },
  { name: 'Add papadums', price: 4.9 },
];

export const QUICK_NOTES = ['Sauce on the side', 'Serve first', 'Bring together', 'Pack to take away'];

export function defaultCourse(item: MenuItem): string {
  if (item.category === 'Drinks') return 'Drinks';
  if (item.category === 'Desserts') return 'Dessert';
  if (item.category === 'From the Streets' || item.category === 'From the Flames') return 'Entrée';
  return 'Main';
}

export function showsSpice(item: MenuItem): boolean {
  return SPICY_CATEGORIES.includes(item.category) && item.category !== 'Desserts';
}

export function addOnsFor(item: MenuItem): Modifier[] {
  if (CURRY_CATEGORIES.includes(item.category)) return CURRY_ADDONS;
  if (item.category === 'From the Streets' || item.category === 'From the Flames') return SNACK_ADDONS;
  return [];
}

/** Line key: the same dish with the same options stacks; anything different gets its own line. */
export function lineKey(p: {
  itemId: string;
  variant?: string;
  seat?: number | null;
  course?: string;
  spice?: string;
  mods: Modifier[];
  note?: string;
}): string {
  return [p.itemId, p.variant ?? '', p.seat ?? '', p.course ?? '', p.spice ?? '', p.mods.map((m) => m.name).sort().join('+'), (p.note ?? '').trim()].join('|');
}
