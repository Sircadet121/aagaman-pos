import raw from '../data/menu.json';
import type { MenuItem } from '../types';

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

type RawItem = {
  name: string;
  description: string;
  price?: number;
  variants?: { name: string; price: number }[];
  unit?: string;
  tags: string[];
};

export const CATEGORIES: string[] = raw.categories.map((c) => c.name);

export const LOCAL_MENU: MenuItem[] = raw.categories.flatMap((c) =>
  (c.items as RawItem[]).map((i) => ({
    id: slugify(i.name),
    category: c.name,
    name: i.name,
    description: i.description,
    price: i.price,
    variants: i.variants,
    unit: i.unit,
    tags: i.tags,
    available: true,
  })),
);

/** Lowest price, for "from $x" labels on items with variants. */
export function basePrice(item: MenuItem): number {
  if (item.variants?.length) return Math.min(...item.variants.map((v) => v.price));
  return item.price ?? 0;
}
