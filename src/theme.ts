// Placeholder brand colours — swap for Aagaman's real brand colours when you have them.
// Clean grey & white look: charcoal for actions, white surfaces, soft grey background.
// Red is kept only for warnings and destructive actions (void, remove).
export const C = {
  brand: '#2B2F36', // charcoal — primary buttons, selected tab
  brandDark: '#16191D',
  accent: '#8C939E', // neutral grey accent (badges, highlights)
  bg: '#F4F5F6',
  card: '#FFFFFF',
  text: '#1C1F23',
  muted: '#6B7078',
  border: '#E2E4E8',
  good: '#2F8F5B',
  warn: '#C98A12',
  danger: '#D64545',
};

export const SOURCE_STYLE: Record<string, { label: string; color: string }> = {
  pos: { label: 'In-store', color: '#4B5563' },
  website: { label: 'Website', color: '#1F5FA8' },
  qr: { label: 'QR Table', color: '#6A3FA0' },
  ubereats: { label: 'Uber Eats', color: '#06A35A' },
  doordash: { label: 'DoorDash', color: '#E5372B' },
};
