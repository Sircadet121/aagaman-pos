// Values come from the .env file (see .env.example). Leave them blank to run in DEMO mode.
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
export const ORDER_SITE_URL = process.env.EXPO_PUBLIC_ORDER_SITE_URL ?? '';

export const IS_LIVE = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const RESTAURANT_NAME = 'Aagaman';
export const RESTAURANT_FULL_NAME = 'Aagaman Indian Nepalese Restaurant';
