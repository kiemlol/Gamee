// MYBOOK (user 2026-10-20): the camp book shop. Misa the bookkeeper (glasses girl, MIRA'S YOUNGER SISTER, Mira-sized) stands by a pile of books
// where the Inventory crates used to be; talking to her (E / click / key L) opens the MyBook screen (scenes/mybook.js).
// Each BOOK is a themed collection of heroes. Opening a book plays a gacha-style animation (cover opens, pages flutter,
// light bursts out) but nothing is random: the player CHOOSES which hero (ขุนพล) to buy from that book's list.
// Logic: game/mybook.js (pure, Node-safe). Hero ownership: game/profile.js heroOwnership 'book' (new adventurers own only
// Milo + their main job; older saves keep every hero they had). Misa's friendship: data/town_npcs.js 'misa' (Town Bonds).
// Everything here is data: books, hero lists, prices, currencies and unlock costs (also editable in the Balance Editor,
// editor.html "MyBook" tab -> src/data/balance_overrides.json `books`, applied by data/overrides.js).
//   currency  'moon' = Silver Tokens (game.save.feathers, shared by the save)  ·  'star' = Star Tokens (profile.stars)
//   book.currency   what this book's heroes cost (one row may override it with `currency`)
//   book.unlock     null = open from the start, else {cost, currency} paid once per adventurer
// Art is swappable by asset id: book covers `cover` (ui/mybook/cover_<id>), the opening animation (MYBOOK_ART.book*),
// the camp pile (props/book_pile) and Misa (props/npc_misa_0..2); clean procedural / existing placeholders until it lands.
// Speech (Thai): src/i18n/th_mybook.js.

import { gachaRules } from './config.js';   // Misa's summon perks (misaPerkOf / misaPerkLines read the Gacha rules live)
/** Currencies a book or a hero may be priced in. */
export const CURRENCIES = {
  moon: { id: 'moon', name: 'Silver Tokens', one: 'Silver Token', icon: 'icons/feather', color: '#ffe08a' },
  star: { id: 'star', name: 'Star Tokens', one: 'Star Token', icon: 'items/star_token', color: '#d8b0ff' },
};
export const CURRENCY_IDS = Object.keys(CURRENCIES);
/** What a locked book costs to open when its data does not say (user: 1000 Silver Tokens). */
export const BOOK_UNLOCK_DEFAULT = { cost: 1000, currency: 'moon' };
/** Heroes every adventurer owns from the start (+ its own main-job hero, data/jobs.js). */
export const STARTER_HEROES = ['milo'];
export const MAX_BOOK_PRICE = 99999;

/**
 * The shelf, left to right. Fields: id, title, sub (theme line), blurb, color / accent / ink (cover palette),
 * emblem ('flame' | 'peach' | 'star' | 'compass': procedural cover glyph, used only when the art is missing), art (art set
 * id: ui/mybook/<art>_closed | _half | _open = shelf cover + flying book / opening step / spread under the light), currency,
 * unlock (null | {cost, currency}), heroes [{id, price, currency?}].
 */
export const BOOKS = [
  {
    id: 'book1', title: 'Chronicle of Heroes', sub: 'Heroes of the Campfire', emblem: 'flame', art: 'book1',
    blurb: 'The six friends who lit the very first campfire in the Chronicle of Heroes.',
    color: '#b8321e', accent: '#ffd23f', ink: '#fff2c8', currency: 'moon', unlock: null,
    heroes: [
      { id: 'bram', price: 300 }, { id: 'mira', price: 300 }, { id: 'fen', price: 300 },
      { id: 'rosa', price: 350 }, { id: 'gus', price: 400 }, { id: 'garrick', price: 450 },
    ],
  },
  {
    id: 'book2', title: 'Oath of the Peach Garden', sub: 'Three Kingdoms', emblem: 'peach', art: 'book2',
    blurb: 'Sworn brothers, a sleeping dragon and the young phoenix ride out of an old war chronicle.',
    color: '#2e7a3a', accent: '#ffb0a0', ink: '#f2ffe8', currency: 'star', unlock: { cost: 1000, currency: 'moon' },
    heroes: [
      { id: 'guanyu', price: 50 }, { id: 'zhangfei', price: 45 }, { id: 'zhaoyun', price: 50 }, { id: 'zhugeliang', price: 60 },
      { id: 'machao', price: 45 }, { id: 'pangtong', price: 40 }, { id: 'huangzhong', price: 40 },
      { id: 'lubu', price: 60, added: '2026-10-21T12:00:00Z' },   // Lu Bu (added: shown even when an older Balance Editor book list replaces this one, data/overrides.js applyBook)
    ],
  },
  {
    id: 'book3', title: 'The Starlit Grimoire', sub: 'Mages and Elves', emblem: 'star', art: 'book3',
    blurb: 'Witches, star mages and elf archmages whose spells still glow between the pages.',
    color: '#2a3a8a', accent: '#9ad8ff', ink: '#eef4ff', currency: 'star', unlock: { cost: 1000, currency: 'moon' },
    heroes: [
      { id: 'yuki', price: 30 }, { id: 'sera', price: 30 }, { id: 'sora', price: 35 }, { id: 'sumi', price: 40 },
      { id: 'solenne', price: 40 }, { id: 'invo', price: 45 }, { id: 'raija', price: 45 }, { id: 'zenvoker', price: 50 },
    ],
  },
  {
    id: 'book4', title: "Wanderers' Almanac", sub: 'Tales from the Road', emblem: 'compass', art: 'book4',
    blurb: 'Travellers, tinkers, peddlers and holy friars met on the long roads between the chapters.',
    color: '#7a4a1e', accent: '#ffc870', ink: '#fff0d8', currency: 'star', unlock: { cost: 1000, currency: 'moon' },
    heroes: [
      { id: 'brakka', price: 30 }, { id: 'thorgar', price: 35 }, { id: 'rei', price: 35 }, { id: 'brynn', price: 35 },
      { id: 'ayame', price: 40 }, { id: 'tobin', price: 40 }, { id: 'barley', price: 35 }, { id: 'nils', price: 35 },
      { id: 'oren', price: 35 }, { id: 'aurel', price: 40 }, { id: 'corin', price: 35 }, { id: 'celine', price: 40 },
    ],
  },
];
export const BOOK_ORDER = BOOKS.map((b) => b.id);
export const bookById = (id) => BOOKS.find((b) => b.id === id) || null;
/** The book a hero is sold in (first match) or null. */
export const bookOfHero = (heroId) => BOOKS.find((b) => b.heroes.some((h) => h.id === heroId)) || null;
/** Currency id of one hero row of a book. */
export const rowCurrency = (book, row) => (row && CURRENCIES[row.currency] ? row.currency : CURRENCIES[book.currency] ? book.currency : 'moon');
/** Unlock rule of a book: null (open) or {cost, currency}. */
export const unlockRule = (book) => (!book || !book.unlock ? null : { cost: Math.max(0, Math.floor(+book.unlock.cost || 0)), currency: CURRENCIES[book.unlock.currency] ? book.unlock.currency : BOOK_UNLOCK_DEFAULT.currency });

/** Book art sets (user picks 2026-10-20, assets/src/mybook_v1/books4): Wanderer Map Journal, Jade Three-Kingdoms, Golden Sun
 *  Codex, Black-and-Silver Moon Tome. Each = 3 uniform 760 x 760 frames. A book may use any set (Balance Editor). */
export const BOOK_ART_SETS = { book1: 'Wanderer Map Journal', book2: 'Jade Three-Kingdoms', book3: 'Golden Sun Codex', book4: 'Black-and-Silver Moon Tome' };
/** Sprite ids of a book's art set: {closed, half, open} (null when the book has no art set). */
export const bookArt = (book) => (book && book.art ? { closed: `ui/mybook/${book.art}_closed`, half: `ui/mybook/${book.art}_half`, open: `ui/mybook/${book.art}_open` } : null);

/** PRISTINE copy of the shelf (captured at import, before any Balance Editor override): editor defaults / reset. */
export const BOOKS_DEFAULT = JSON.parse(JSON.stringify(BOOKS));

// ------------------------------------------------------------------ Misa, the bookkeeper (NPC3: camp service NPC)
/** Name (UI, Latin) + her Thai name (used in Thai speech). Title shown under her name in Town Bonds. */
/** Misa is MIRA'S YOUNGER SISTER (user 2026-10-20): Mira studies fire, Misa keeps the books that hold the heroes. */
export const MISA = { id: 'misa', name: 'Misa', nameTh: 'มิสะ', title: 'Summon Keeper',   // was 'Bookkeeper' (the MyBook book is gone, 2026-10-31)
  sister: 'mira', tagline: "Mira's little sister", color: '#5ac8c0' };
/**
 * Art ids (swappable): when `props/npc_misa_0` exists it is used (0 idle, 1 presenting a book, 2 waving), else the
 * placeholder skin. `has` is set by the scenes (assets.has) so this module stays Node-safe.
 */
export const MISA_ART = {
  base: 'props/npc_misa', placeholder: 'heroes/skins/mira_snowscholar', has: null,
  /** sprite base id in use (portraits / camp). */
  sprite() { return this.has && this.has(this.base + '_0') ? this.base : this.placeholder; },
};
/** Book-opening animation + camp pile art (optional; procedural stand-ins draw when missing). */
export const MYBOOK_ART = {
  pile: 'props/book_pile', icon: 'icons/hub/mybook_v1',
  bookGlow: 'ui/mybook/book_glow', bookPages: 'ui/mybook/book_pages',   // shared light burst + loose flying pages (per-book art: bookArt)
};

/**
 * Misa's friendship perks = SUMMON perks since 2026-10-31 (user: "ให้มี misa ด้วย เมื่อความสัมพันเพิ่มจะได้ลดราคาตั๋วกาชาลง"; the MyBook
 * book perks - hero discount, Daily Bookmark, book unlock cut, Star back - went with the book screen). Index = friendship
 * level 0..4 (levels + gifts: data/town_npcs.js 'misa'). Numbers live in GAME_RULES (data/config.js gachaRules, หลังบ้าน
 * Rules 'Gacha'): default x1 / x10 pull price -0 / 5 / 10 / 15 / 20 %, and at Lv 4 the first x1 of each day is free.
 *   misaPerkOf(p) -> {lv, pct (% off), disc (0..1), free (this level has the free daily x1)}
 */
export const MISA_MAX_LV = 4;
export function misaPerkOf(p) {
  const lv = Math.max(0, Math.min(MISA_MAX_LV, Math.floor(+(p && p.town && p.town.misa && p.town.misa.lv) || 0))), R = gachaRules();
  const pct = R.misaDisc[lv] || 0;
  return { lv, pct, disc: pct / 100, free: R.freeLv > 0 && lv >= R.freeLv };
}
/** The friendship-panel perk line of every level (English; Thai via the th_mybook.js rules). */
export function misaPerkLines() {
  const R = gachaRules();
  return [0, 1, 2, 3, 4].map((lv) => {
    const pct = R.misaDisc[lv] || 0, free = R.freeLv > 0 && lv >= R.freeLv;
    if (!pct && !free) return 'No summon perk yet';
    return [pct ? `Summon -${pct}%` : '', free ? 'Free x1 daily' : ''].filter(Boolean).join('  ·  ');
  });
}
export const MISA_PERK_TEXT = misaPerkLines();   // the defaults (town_npcs.js reads misaPerkLines() live)

// ------------------------------------------------------------------ speech (Thai: src/i18n/th_mybook.js)
export const MISA_GREET_LINES = [
  'Welcome to MyBook! Every book here is full of heroes.',
  'Oh! A reader! Come in, come in.',
  'Looking for a new friend? They are all waiting between the pages.',
  'Hello! Mind the stacks, they wobble a little.',
];
/** Greetings once you are close friends (friendship Lv 3+): the special greeting perk. */
export const MISA_FRIEND_LINES = [
  'My favourite reader is back! I saved you the best seat.',
  'I bookmarked a page just for you today, {name}!',
  'There you are, {name}! The books were asking about you.',
];
/** Said to the player when the played hero is Mira (her big sister). */
export const MISA_SISTER_LINES = [
  'Big sis! Did you set anything on fire today?',
  'Sis! Please do not cast fireballs near my books again.',
  'Mira! You came to visit your little sister? I am so happy!',
];
export const MISA_IDLE_LINES = [
  'Books do not choose you. You choose them!',
  'Careful with the gold ones. The light inside is very bright.',
  'A cup of tea, a good book and a quiet camp. Perfect.',
  'I found a quill that writes by itself. It only writes poems.',
  'Each book keeps its heroes safe until the right reader comes.',
  'My big sister Mira reads spellbooks. I read every other book!',
  'The locked books open for 1000 Silver Tokens. They are worth it!',
];
/** Town Friendship chat (+2 % once a day, data/town_npcs.js talk). */
export const MISA_TALK_LINES = [
  'I read three books today. One of them read me back, I think.',
  'Mira and I got the same glasses. Hers are always a little sooty.',
  'When we were small, Mira burned my picture book. I still tease her about it!',
  'Did you know? The Peach Garden book smells like real peaches.',
  'A quill from a griffin writes the bravest stories.',
  'Friends of MyBook get the best prices. That is a promise!',
  'Shh... the Starlit Grimoire is sleeping. It glows when it dreams.',
];
/** Little camp exchanges with her sister Mira when Mira wanders close: [Misa, Mira]. */
export const MISA_MIRA_LINES = [
  ['Sis, you have ash on your nose again.', 'It is called research, Misa.'],
  ['Mira! Do not touch the red book, it bites.', 'I was only going to read the title!'],
  ['Did you eat breakfast, big sis?', 'Fire mages run on toast and ambition.'],
  ['I kept your old spellbook safe, you know.', 'You are the best little sister in the whole Book.'],
];
/** Said in the MyBook screen. */
export const MISA_OPEN_LINES = [
  'Here it comes... hold on to your hat!',
  'Open gently. The heroes are shy at first.',
  'Look at that light! They are excited to meet you.',
];
export const MISA_BUY_LINES = [
  'A wonderful choice! Take good care of them.',
  'They jumped right out of the page! Welcome to the camp!',
  'Another hero joins your story!',
];
/** Bought her sister from Book 1. */
export const MISA_BUY_MIRA_LINES = [
  'You picked my big sister! Please keep her away from my books.',
];
export const MISA_UNLOCK_LINES = [
  'The clasp is open! This book is yours to read now.',
  'Oh, I love this one. Enjoy every page!',
];
export const MISA_SHORT_LINES = [
  'Hmm, not quite enough tokens yet. Adventure a little more!',
  'Come back with a few more tokens and they are yours.',
];
export const MISA_OWNED_LINES = [
  'That hero already travels with you!',
  'You have that one already. Pick another friend?',
];
export const MISA_BOOKMARK_LINES = [
  'A little bookmark for my favourite reader. Silver Tokens inside!',
  'Here, a gift tucked between the pages. See you tomorrow!',
];
