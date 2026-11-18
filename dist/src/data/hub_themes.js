// V4 camp themes (GDD_V4 §6): the Adventurers' Camp can wear one of several painted backgrounds with the campfire and
// every station in the same place. Pure data (Node-safe). The chosen theme is saved per adventurer (profile.hubTheme);
// `?hubtheme=<id>` previews one without saving (tools: `--hubtheme <id>`). Missing art falls back to the bright Sakura camp.
//   bright   : true = daytime look — no dark night grade (the camp's lights only add a soft glow)
//   ambient  : floating particles {kind: 'fireflies'|'petals'|'sakura'|'leaves'|'sparkles'|'sprinkles'|'spores'|'bubbles'|'confetti'|'snow',
//              colors[], rate (per second), size}
//   tint     : optional subtle colour wash [color, alpha]; fire: campfire glow strength (0..1); walk: optional
//              walkable-ellipse override {cx, cy, rx, ry} for a background that needs it.
export const HUB_THEMES = {
  // MyTeam Warlords main town (user 2026-10-23): the Sakura castle camp (TK4 training arena 'bg/arena_camp_sakura'):
  // white walls, gate + red bridge over the koi moat on the right. layout squeezes the camp x into the plaza
  // (x' = ax + bx * x, scenes/hub_layout.js setLayout); bonfire = props/camp_bonfire, dummy = pick 2 (docs/dummy).
  sakuracamp: { name: 'Sakura Castle', desc: 'Our castle camp: white walls, a koi moat and cherry blossoms.', bg: 'bg/arena_camp_sakura_bright', bright: true,   /* bright redraw (user 2026-10-30 "ใส่ค่ายซากุระแบบ 1 เลย"); old art: bg/arena_camp_sakura */
    ambient: { kind: 'sakura', colors: ['#ffc0d8', '#ff9ac0', '#ffe0ec', '#ffffff'], rate: 9, size: 1.1 }, fire: 0.55, swatch: ['#ff9ac0', '#c8b080'],
    walk: { cx: 760, cy: 640, rx: 660, ry: 320 },
    layout: { ax: -70, bx: 0.82, fire: { sprite: 'props/camp_bonfire', h: 150 }, dummy: { sprite: 'props/dummy_armored', h: 175 },
      props: { signpost: { x: 1220, y: 720 }, lantern_post: { x: -2000, y: -2000, r: 0 } }, stations: { sign: { x: 1150, y: 750 } },   // signpost: open ground right of the dummy; lantern post removed (user 2026-10-30: "เอาเสาตรงนี้ออก")
      spots: { misa: { x: 205, y: 592 }, pile: { x: 140, y: 572, h: 74, r: 30 }, mybook: { x: 250, y: 650 }, pip: { x: 1045, y: 240 }, margaret: { dx: 45, dy: -30 } } } },   // pip: next to Neko's stall (user 2026-10-30)   // Misa + her book stall left of Margaret's map board (user 2026-10-30: "ย้าย misa มาในวงส้ม")
};
// (2026-10-30, user: "ฉากอันก่อนๆของเกมเก่าเอาออกให้หมด แล้วลบทิ้งเลย"): the TK4 camps (Forest Camp, Spring Meadow, Sakura Grove, Autumn Woods,
// Rainbow Falls, Candy Land, Mushroom Hollow, Sunny Beach, Tulip Fields, Crystal Garden, Winter Festival, the old Christmas Camp) are gone;
// their art is in backup/old_camp_themes. Saved picks fall back to the Sakura camp (validTheme).
const sakuraLike = (id, name, desc, ambient, swatch, bg, more = {}) => { HUB_THEMES[id] = Object.assign({}, HUB_THEMES.sakuracamp, { name, desc, ambient, swatch, bg }, more); };
// SAKURA SEASONS (user 2026-10-30: "ที่เป็น หิมะบ้าง ใบไม้ผลิบ้าง" -> kept 1 / 4 / 5): the bright Sakura camp in a season (assets/src/camp_season, same layout)
sakuraLike('sakuraseason1', 'Sakura Winter', 'Snow on the roofs, a frozen moat and falling snow.', { kind: 'snow', colors: ['#ffffff', '#f4fbff', '#dcefff'], rate: 16, size: 1.1 }, ['#dcefff', '#ff9ac0'], 'bg/camp_sakura_season1');
sakuraLike('sakuraseason4', 'Sakura Autumn', 'Red maples, golden ginkgo and falling leaves.', { kind: 'leaves', colors: ['#ff8a2a', '#e0482a', '#ffc23a', '#c86a1a'], rate: 10, size: 1.2 }, ['#e0602a', '#ffc23a'], 'bg/camp_sakura_season4');
sakuraLike('sakuraseason5', 'Sakura Mist', 'A misty spring morning with white plum blossoms.', { kind: 'petals', colors: ['#ffffff', '#f4f4ff', '#e8f6ff'], rate: 7, size: 0.9 }, ['#cfe6f0', '#ffffff'], 'bg/camp_sakura_season5');
// SAKURA FESTIVALS (user 2026-10-30: "ลองทำพวกเทศกาล ฮาโลวีนด้วย"; assets/src/camp_fest, same layout)
sakuraLike('sakurafest1', 'Sakura Halloween', 'Pumpkin lanterns, friendly ghosts and bats.', { kind: 'leaves', colors: ['#ff8a2a', '#8a4ad0', '#ffc23a', '#5a2a8a'], rate: 8, size: 1.1 }, ['#8a4ad0', '#ff8a2a'], 'bg/camp_sakura_fest1');
sakuraLike('sakurafest2', 'Sakura New Year', 'Red lanterns, couplets and golden coins.', { kind: 'petals', colors: ['#ff3a3a', '#ffd23f', '#ff8a5a', '#ffffff'], rate: 9, size: 1.1 }, ['#e0302a', '#ffd23f'], 'bg/camp_sakura_fest2');
sakuraLike('sakurafest3', 'Sakura Moon Festival', 'Full moon, rabbit lanterns and osmanthus.', { kind: 'sparkles', colors: ['#fff0a0', '#ffd27a', '#ffffff'], rate: 7, size: 1 }, ['#2a3a6a', '#ffd27a'], 'bg/camp_sakura_fest3');
sakuraLike('sakurafest5', 'Sakura Songkran', 'Flower garlands, water jars and sparkling splashes.', { kind: 'bubbles', colors: ['#dff8ff', '#bfefff', '#ffffff'], rate: 7, size: 1 }, ['#3ab8ff', '#ff9ac0'], 'bg/camp_sakura_fest5');
// Battle Pass Premium Lv 10 reward (locked until claimed: profile.unlockedThemes). Same id 'christmas' so adventurers who already claimed it keep it;
// the art is now the snowy Sakura Christmas camp (user 2026-10-30: "Christmas อันนี้เอาไปแทน ตัวเก่าใน battle pass").
sakuraLike('christmas', 'Sakura Christmas', 'Snow everywhere, decorated pines and twinkling lights.', { kind: 'snow', colors: ['#ffffff', '#f4fbff', '#dcefff'], rate: 16, size: 1.1 }, ['#2a8a4a', '#e0302a'], 'bg/camp_sakura_fest4',
  { tint: ['#bfe0ff', 0.03], lock: 'battlepass', lockHint: 'Battle Pass — Premium Lv 10' });
// FOR SALE (user 2026-10-30: "ธีมแจก ให้เหลือแค่ winter autumn mist พอ ... เอาไว้ขาย"): the festival camps are locked until they are sold
// (lock 'shop'; owning = profile.unlockedThemes like the Battle Pass theme). Free: Sakura Castle, Winter, Autumn, Mist.
for (const id of ['sakurafest1', 'sakurafest2', 'sakurafest3', 'sakurafest5']) Object.assign(HUB_THEMES[id], { lock: 'shop', lockHint: 'Shop', hidden: true });   // hidden from the picker until sold (user 2026-10-30: "ไม่ล๊อค เราไม่แสดงให้เห็นเลย")
for (const id in HUB_THEMES) HUB_THEMES[id].id = id;
export const THEME_ORDER = ['sakuracamp', 'sakuraseason1', 'sakuraseason4', 'sakuraseason5', 'christmas'];   // the festival camps (sakurafest*) are not listed: kept for the shop
export const DEFAULT_THEME = 'sakuracamp';   // MyTeam Warlords main town

/** The picker list for an adventurer: THEME_ORDER plus every hidden theme they own (festival camps once bought; user 2026-10-30: "ถ้ามีค่อยแสดงให้เห็น"). */
export function themeList(p) {
  const own = (p && Array.isArray(p.unlockedThemes) ? p.unlockedThemes : []).filter((id) => HUB_THEMES[id] && HUB_THEMES[id].hidden && !THEME_ORDER.includes(id));
  return THEME_ORDER.concat(own);
}
/** Theme object for an id (unknown -> default). */
export function themeOf(id) { return HUB_THEMES[id] || HUB_THEMES[DEFAULT_THEME]; }
export function validTheme(id) { return HUB_THEMES[id] ? id : DEFAULT_THEME; }
/** V5.1: true when a theme is locked for this adventurer (Battle Pass themes until claimed: p.unlockedThemes). */
export function themeLocked(p, id) {
  const t = HUB_THEMES[id];
  if (!t || !t.lock) return false;
  return !(p && Array.isArray(p.unlockedThemes) && p.unlockedThemes.includes(id));
}
/** Background art id to draw: the theme's own bg when loaded, else the classic camp. `has` = assets.has. */
export function themeBg(theme, has) {
  const t = typeof theme === 'string' ? themeOf(theme) : theme || themeOf(DEFAULT_THEME);
  if (has && has(t.bg)) return t.bg;
  if (has && has('bg/arena_camp_sakura_bright')) return 'bg/arena_camp_sakura_bright';
  return 'bg/camp';
}
/** True when the theme's background art exists (themes without art are still selectable but show the classic camp). */
export function themeReady(theme, has) {
  const t = typeof theme === 'string' ? themeOf(theme) : theme;
  return !!(t && has && has(t.bg));
}
export default HUB_THEMES;
