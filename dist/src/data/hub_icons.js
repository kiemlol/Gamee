// Camp button icons (V6): 10 round medallion variants per camp button, art assets/img/icons/hub/<key>_<n>.png.
// Pick one per button with ACTIVE_HUB_ICONS (index 0..9). Contact sheets: python -I tools/icon_sheet.py
// (docs/templates/hub_icons_<key>.png + hub_icons_all.png). Skill: .claude/skills/hero-templates ("ขอดู icon").
// Preview without editing: ?hubicons=inventory:0,book:0 (main.js copies it into ACTIVE_HUB_ICONS).

export const HUB_ICON_KEYS = ['leaderboard', 'heroes', 'inventory', 'shop', 'book', 'grace', 'options', 'adventurers', 'camptheme'];

/** Per button: label (as shown in the camp) + 10 short variant names (index = the number on the sheet; Codex prompt order). */
export const HUB_ICONS = {
  leaderboard: { label: 'Leaderboard', names: ['Trophy', 'Podium', 'Star Crown', 'Laurel Medal', 'Bar Chart', 'Rosette', 'Crown Shield', 'Star Flag', 'Sealed Scroll', 'Winged Cup'] },
  heroes: { label: 'Heroes', names: ['Helmet', 'Sword Shield', 'Three Heroes', 'Sword & Staff', 'Hero Face', 'Hero Mask', 'Sword Banner', 'Heart Shield', 'Gauntlet', 'Winged Helm'] },
  inventory: { label: 'Inventory', names: ['Backpack', 'Chest', 'Coin Pouch', 'Crate', 'Potion Satchel', 'Open Chest', 'Item Slots', 'Magic Bag', 'Potion & Sword', 'Barrel & Sack'] },
  shop: { label: 'Shop', names: ['Market Stall', 'Coin Pile', 'Price Purse', 'Basket', 'Balance Scale', 'Cat Coin', 'Shop Sign', 'Lucky Cat', 'Gift Box', 'Treasure Sack'] },
  book: { label: 'Book', names: ['Old Book', 'Gem Tome', 'Book Stack', 'Scroll', 'Magnifier Book', 'Spellbook', 'Bookmark', 'Question Book', 'Quill Book', 'Rune Tome'] },
  grace: { label: 'Shrine', names: ['Gold Feather', 'Angel Wings', 'Halo', 'Praying Hands', 'Holy Sun', 'Feather Altar', 'Blessing Hand', 'Dove', 'Radiant Heart', 'Holy Chalice'] },
  options: { label: 'Options', names: ['Gear', 'Two Gears', 'Wrench & Driver', 'Sliders', 'Gem Cog', 'Toolbox', 'Wrench & Hammer', 'Knob', 'Star Gear', 'Bolt Cog'] },
  adventurers: { label: 'Adventurers', names: ['Smiling Heart', 'Party Heads', 'Guild Badge', 'Handshake', 'Campfire Friends', 'Hat & Map', 'Compass', 'Bracelet', 'Heart Banner', 'Portrait Frame'] },
  camptheme: { label: 'Camp Theme', names: ['Palette', 'Sun Tent', 'Brush & Paint', 'Lit Pine', 'Sakura', 'Rainbow', 'Painting', 'Beach Umbrella', 'Snow & Leaf', 'Starry Fire'] },
};

/** The chosen variant (0..9) per button. Edit this to switch icons ("Inventory ใช้ icon 3" → inventory: 3). */
export const ACTIVE_HUB_ICONS = {
  leaderboard: 9,
  heroes: 6,
  inventory: 0,
  shop: 0,
  book: 0,
  grace: 1,
  options: 0,
  adventurers: 1,
  camptheme: 3,
};

/** Asset id of the chosen icon for a button key (e.g. 'icons/hub/book_0'); null for unknown keys. */
export function hubIcon(key) {
  if (!HUB_ICONS[key]) return null;
  const n = ACTIVE_HUB_ICONS[key] | 0;
  return `icons/hub/${key}_${Math.max(0, Math.min(9, n))}`;
}

/** Apply "key:n,key:n" (URL ?hubicons=) to ACTIVE_HUB_ICONS (preview only, not saved). */
export function applyHubIconParam(str) {
  if (!str) return;
  for (const pair of String(str).split(',')) {
    const [k, v] = pair.split(':');
    if (HUB_ICONS[k] && /^\d$/.test(v || '')) ACTIVE_HUB_ICONS[k] = +v;
  }
}

// V8.1 Central Market pill (camp, under Camp Theme): icons/hub/market_<n> medallions in the same style (n = 0..3).
export let MARKET_ICON = 0;
/** Asset id of the Market pill medallion. */
export function hubMarketIcon() { return `icons/hub/market_${MARKET_ICON}`; }
