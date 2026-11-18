// BOARD REWARDS (user 2026-10-21): every ranked board of the online server gets rank-band rewards that the admin edits in
// the back office (tools/editor/editor_worldboss.js, "Board Rewards" tab -> balance_overrides.json `boardRewards`,
// validated by data/overrides_schema.js cleanBoardRewards). The server pays them by MAIL once per board period
// (server/board_payouts.mjs: idempotent by period key, logged in data/board_payouts.json).
// Pure + Node-safe (no imports): server/online.mjs, server/world_boss.mjs, the back office and the tests read it.
//   board = { enabled, period, bands: [{from, to, items: [{id, n}]}], participation: {items, min} }
//   period: 'pvp_week' = the PvP weekly reset (Saturday 21:00, server/online.mjs) | 'wb_week' = the World Boss week change
//           (Sunday 12:00 by default, data/world_boss.js schedule). The board's standings at that moment are paid.
//   participation: everyone ranked below the last band whose score is >= min gets these items (empty = nothing).

const R = (stars, gold, ...items) => [{ id: 'star_token', n: stars }, { id: 'gold_coin', n: gold }, ...items.map(([id, n]) => ({ id, n }))];
const band = (from, to, items) => ({ from, to, items });
/** The ranked boards of the game (Notice Board tabs STAR SCORE / PVP WINS / WORLD BOSS). The local boards (Fastest
 *  Clear / Top Adventurers) live in each browser's save and have no accounts to mail, so they have no rewards. */
export const BOARDS = {
  pvp_sun: { name: 'Star Score (PvP)', tab: 'STAR SCORE', score: 'Star Score', periods: ['pvp_week', 'wb_week'], defPeriod: 'pvp_week',
    desc: 'PvP ladder: Star Score this week (players with at least one fight). Weekly reset Saturday 21:00 -> everyone back to 1000.' },
  pvp_wins: { name: 'PvP Wins', tab: 'PVP WINS', score: 'wins', periods: ['pvp_week', 'wb_week'], defPeriod: 'pvp_week',
    desc: 'Most PvP wins this week (players with at least one win).' },
  // BOSS HUNTERS (user 2026-11-01: "หน้า notice board เปลี่ยนจาก top adventurers เป็นใคร ล่าบอสชนะบ่อยสุดให้ติด top rank แจกรางวัล"): Hunt Book bosses beaten this week
  hunt_wins: { name: 'Boss Hunters', tab: 'BOSS HUNTERS', score: 'boss wins', periods: ['pvp_week', 'wb_week'], defPeriod: 'pvp_week',
    desc: 'Most Hunt Book bosses beaten this week (players with at least one win).' },
  wb_week: { name: 'World Boss weekly damage', tab: 'WORLD BOSS', score: 'damage', periods: ['wb_week', 'pvp_week'], defPeriod: 'wb_week',
    desc: 'Total World Boss damage of the week (verified hunts). Paid when the beast changes (Sunday 12:00 by default).' },
};
export const BOARD_IDS = Object.keys(BOARDS);
export const PERIODS = { pvp_week: 'PvP week (Sat 21:00)', wb_week: 'World Boss week (Sun 12:00)' };
/** Defaults: the PvP tables are the ones the weekly reset always paid (server/online.mjs SUN_REWARDS / WIN_REWARDS);
 *  the World Boss table is docs/design/world_boss.md §4 (no Stamina items, no boxes that can roll them). */
export const BOARD_DEFAULTS = {
  pvp_sun: { enabled: true, period: 'pvp_week', bands: [
    band(1, 1, R(15, 5000, ['golden_box', 3], ['sun_ore', 5])),
    band(2, 2, R(12, 4000, ['golden_box', 2], ['sun_ore', 4])),
    band(3, 3, R(10, 3500, ['golden_box', 2], ['sun_ore', 3])),
    band(4, 10, R(6, 2000, ['golden_box', 1], ['silver_box', 1], ['key_silver', 1], ['sun_ore', 2])),
    band(11, 20, R(4, 1200, ['silver_box', 1], ['key_silver', 1], ['sun_ore', 1])),
    band(21, 30, R(2, 600, ['wooden_box', 2])),
  ], participation: { items: [], min: 1 } },
  pvp_wins: { enabled: true, period: 'pvp_week', bands: [
    band(1, 1, R(8, 3000, ['material_crate', 2], ['key_bronze', 2], ['gem_pouch', 2])),
    band(2, 2, R(6, 2500, ['material_crate', 2], ['key_bronze', 2], ['gem_pouch', 1])),
    band(3, 3, R(5, 2000, ['material_crate', 1], ['key_bronze', 1], ['gem_pouch', 1])),
    band(4, 10, R(3, 1200, ['material_crate', 1], ['key_bronze', 1])),
    band(11, 20, R(2, 700, ['wooden_box', 2])),
    band(21, 30, R(1, 400, ['wooden_box', 1])),
  ], participation: { items: [], min: 1 } },
  hunt_wins: { enabled: true, period: 'pvp_week', bands: [   // no Star Tokens (battles never pay them), no Stamina
    band(1, 1, [{ id: 'gold_coin', n: 5000 }, { id: 'golden_box', n: 3 }, { id: 'gem_pouch', n: 2 }]),
    band(2, 2, [{ id: 'gold_coin', n: 4000 }, { id: 'golden_box', n: 2 }, { id: 'gem_pouch', n: 2 }]),
    band(3, 3, [{ id: 'gold_coin', n: 3000 }, { id: 'golden_box', n: 2 }, { id: 'gem_pouch', n: 1 }]),
    band(4, 10, [{ id: 'gold_coin', n: 2000 }, { id: 'golden_box', n: 1 }, { id: 'material_crate', n: 1 }, { id: 'key_bronze', n: 1 }]),
    band(11, 20, [{ id: 'gold_coin', n: 1000 }, { id: 'wooden_box', n: 2 }]),
    band(21, 30, [{ id: 'gold_coin', n: 500 }, { id: 'wooden_box', n: 1 }]),
  ], participation: { items: [], min: 1 } },
  wb_week: { enabled: true, period: 'wb_week', bands: [
    band(1, 1, R(10, 4000, ['sun_ore', 4])),
    band(2, 3, R(6, 2500, ['sun_ore', 3])),
    band(4, 10, R(3, 1500, ['material_crate', 1], ['key_bronze', 1])),
    band(11, 30, R(1, 800, ['gem_pouch', 1])),
  ], participation: { items: [{ id: 'gold_coin', n: 300 }, { id: 'star_shard', n: 1 }], min: 1000 } },
};
export const BOARD_LIMITS = { bands: 12, items: 8, rank: 1000, qty: 999, currencyQty: 999999, min: 1e9 };

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const clone = (o) => JSON.parse(JSON.stringify(o));
/** Default + the back office edits (overrides.boardRewards[id], already validated) -> the live board config. */
export function boardConfig(ov, id) {
  const d = clone(BOARD_DEFAULTS[id] || { enabled: false, period: 'pvp_week', bands: [], participation: { items: [], min: 1 } });
  const o = isObj(ov) && isObj(ov[id]) ? ov[id] : null;
  if (!o) return d;
  if (typeof o.enabled === 'boolean') d.enabled = o.enabled;
  if (typeof o.period === 'string' && BOARDS[id] && BOARDS[id].periods.includes(o.period)) d.period = o.period;
  if (Array.isArray(o.bands)) d.bands = clone(o.bands).sort((a, b) => a.from - b.from);
  if (isObj(o.participation)) d.participation = Object.assign({ items: [], min: 1 }, clone(o.participation));
  return d;
}
/** Items of rank `rank` with board score `score` -> [{id, n}] ([] = nothing). */
export function rewardForRank(conf, rank, score = 0) {
  if (!conf || conf.enabled === false) return [];
  const b = (conf.bands || []).find((x) => rank >= x.from && rank <= x.to);
  if (b) return clone(b.items || []);
  const P = conf.participation;
  if (P && (P.items || []).length && score >= (P.min || 0)) return clone(P.items);
  return [];
}
/** Is a band table well formed? -> error text | null (from <= to, ascending, no overlaps, 1..BOARD_LIMITS.rank). */
export function bandsError(bands) {
  if (!Array.isArray(bands)) return 'list expected';
  if (bands.length > BOARD_LIMITS.bands) return `at most ${BOARD_LIMITS.bands} bands`;
  let last = 0;
  for (const b of bands) {
    if (!isObj(b) || !Number.isInteger(b.from) || !Number.isInteger(b.to)) return 'each band needs whole numbers from / to';
    if (b.from < 1 || b.to > BOARD_LIMITS.rank || b.from > b.to) return `band ${b.from}-${b.to}: ranks 1-${BOARD_LIMITS.rank}, from <= to`;
    if (b.from <= last) return `band ${b.from}-${b.to} overlaps the band before it (bands go top rank first, no overlaps)`;
    last = b.to;
  }
  return null;
}
