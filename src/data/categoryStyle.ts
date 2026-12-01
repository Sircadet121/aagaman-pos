/**
 * Colour + icon for each menu category. Muted, greyed-down tones so they sit
 * quietly on the grey/white theme but still tell categories apart at a glance.
 */
export type CategoryStyle = { color: string; tint: string; icon: string };

export const CATEGORY_STYLE: Record<string, CategoryStyle> = {
  'Feed Me': { color: '#6F6A9E', tint: '#EFEEF5', icon: '🍽️' }, // dusk violet
  'From the Streets': { color: '#B4744F', tint: '#F6EEE9', icon: '🥟' }, // clay
  'From the Flames': { color: '#A95C52', tint: '#F5ECEA', icon: '🔥' }, // ember
  'Aagaman Signatures': { color: '#4D5562', tint: '#ECEDEF', icon: '⭐' }, // slate
  'The Classics': { color: '#A3843F', tint: '#F4F0E6', icon: '🍛' }, // turmeric (muted)
  'Vegetarian / Vegan': { color: '#4F8466', tint: '#EAF1EC', icon: '🥬' }, // sage
  'Rice & Biryani': { color: '#928458', tint: '#F2F0E8', icon: '🍚' }, // basmati
  'Naan & Roti': { color: '#7D6B5D', tint: '#F0ECE9', icon: '🫓' }, // tandoor
  Sides: { color: '#4E8189', tint: '#E9F0F1', icon: '🥗' }, // sea glass
  Desserts: { color: '#A66B84', tint: '#F4EBEF', icon: '🍮' }, // dusty rose
  Drinks: { color: '#5A7FA0', tint: '#EAF0F5', icon: '🥤' }, // slate blue
};

;

const FALLBACK: CategoryStyle = { color: '#5B6472', tint: '#EEF0F3', icon: '🍴' };

export const catStyle = (category: string): CategoryStyle => CATEGORY_STYLE[category] ?? FALLBACK;
