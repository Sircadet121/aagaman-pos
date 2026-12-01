/** QR link for a table (or the takeaway link when no table is given). */
export function tableUrl(base: string, table?: number): string {
  if (!base) return '';
  const clean = base.replace(/\/+$/, '');
  return table ? `${clean}/?table=${table}` : `${clean}/`;
}
