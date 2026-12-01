export const MAX_RECENT = 8;

/** Newest first, no duplicates (case-insensitive), capped at 8. */
export function pushRecent(list: string[], term: string): string[] {
  const t = term.trim();
  if (!t) return list;
  return [t, ...list.filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, MAX_RECENT);
}
