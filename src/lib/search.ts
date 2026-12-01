import type { MenuItem } from '../types';

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Edit distance, capped early — used to forgive small typos like "buter" or "momoss". */
function within1(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

function scoreToken(token: string, item: MenuItem): number {
  const name = norm(item.name);
  const nameWords = name.split(' ');
  const desc = norm(item.description);
  const cat = norm(item.category);
  const variants = (item.variants ?? []).map((v) => norm(v.name)).join(' ');

  if (name.startsWith(token)) return 100;
  if (nameWords.some((w) => w.startsWith(token))) return 80;
  if (name.includes(token)) return 60;
  if (token.length >= 4 && nameWords.some((w) => within1(token, w.slice(0, token.length + 1)) || within1(token, w)))
    return 45;
  if (cat.includes(token) || variants.includes(token)) return 35;
  if (desc.split(' ').some((w) => w.startsWith(token))) return 30;
  if (token.length >= 5 && desc.split(' ').some((w) => within1(token, w))) return 15;
  return 0;
}

/** Ranks menu items for a query. Every word must match somewhere. */
export function searchMenu(items: MenuItem[], query: string): MenuItem[] {
  const tokens = norm(query).split(' ').filter(Boolean);
  if (!tokens.length) return [];
  const scored: { item: MenuItem; score: number }[] = [];
  for (const item of items) {
    let total = 0;
    let ok = true;
    for (const t of tokens) {
      const s = scoreToken(t, item);
      if (s === 0) {
        ok = false;
        break;
      }
      total += s;
    }
    if (ok) scored.push({ item, score: total });
  }
  return scored.sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name)).map((s) => s.item);
}
