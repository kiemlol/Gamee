// INVENTORY (the camp crates, GDD_V3 §7): 3 tabs (Consumables / Equipment / Materials) x 200 slots in a scrollable
// grid with rarity colours; the right panel shows the item card (stats + compare with what the chosen hero wears),
// and the actions Use / Open / Equip to <hero> / Unequip, plus Sort. Items worn by any hero are faded with an
// "EQUIPPED" tag + the wearer's head. Opening a box shows what came out. Mouse (hover, click, wheel), keyboard
// (arrows / WASD, Enter = actions, Esc, 1-3 tabs, Q / E hero) and gamepad (stick / D-pad, A, B, LB / RB hero).
// V5.1: 150 new items (Mythic gear with crimson-gold frames, keys for locked boxes, elixirs / Phoenix Feather queued for
// the next adventure (shown under the hero), Star Shards x10 -> Star Token, Pet Eggs, Fireworks, BP XP tickets...); box
// reveal wraps into rows; the Rename Quill opens the adventurer editor.
// V10: gear has class / level rules (data/items.canEquip): the item card shows Type, Classes and Required level plus a
// red "Cannot equip: Mages cannot use Axes" line for the chosen hero, pieces that hero cannot wear get a red lock badge
// in the grid, and Equip is refused with the reason.
// OPEN ALL: a box / pouch / key stack gets "Open All (xN)" (locked boxes: as many as keys allow), and the Consumables tab
// has an "Open All Boxes" button (also in the Enter menu, key O); 10+ boxes ask first, then a summary popup merges all
// the loot (inventory_openall.js).
// params {back: 'hub', hero, tab}
import { act as doAct } from '../game/acts.js';   // paid actions go through the server
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { text, panel, glow, vignette, roundRect, measure, rgba, drawShadow } from '../core/render.js';
import { Particles } from '../core/particles.js';
import { easeOutBack, easeOutCubic, clamp } from '../core/math.js';
import { activeProfile, loadProfiles, heroList, heroData, tickStamina, STAMINA_MAX, heroUnlocked } from '../game/profile.js';
import {
  inventoryOf, useItem, equipItem, unequipSlot, equippedMap, itemByUid, sortTab, INV_SLOTS, countOf, canHeroEquip,
  openAll, openAllBoxes, openAllInfo, openableList, isNew, newCount, markAllSeen, SeenDwell,
} from '../game/inventory.js';
import { OpenAllConfirm, OpenAllPopup } from './inventory_openall.js';
import { addMail, MAIL_FROM_CAMP, MAIL_TEXT } from '../game/mail.js';   // a single box whose loot does not fit: the rest goes to the Mailbox
import { TABS, TAB_NAMES, CONSUMABLES, itemName, rarityOf, boostList, RUN_BOOSTS, GOLD_ID, STAR_ID, gearClassText } from '../data/items.js';
import { boxKey, MATERIALS, gearLine } from '../data/items.js';   // MATERIALS: Items tab usable materials
import { tr } from '../core/i18n.js';   // key messages are player-facing: Thai in Thai mode   // a box's (editable) key: no key in the bag -> the Open button is blocked
import { sellPrice } from '../data/shop.js';
import { nekoSellUnit } from '../game/inventory.js';   // Town Friendship: Neko's sell bonus
import { boostIcons, mythicSparkles } from './hub_ui.js';
import { PETS } from '../data/pets.js';
import { drawPet } from '../game/pet.js';
import { screenBg, chunky, cream, ink, glyph, hintRow, anyTok, Pointer, Motes, chevron, INK, INK_SOFT } from './screens_ui.js';
import { heroInfo, heroHead, levelPill, itemTile, staminaBar, newDot, atBar } from './hub_ui.js';
import { tickAt, AT_MAX } from '../game/atpower.js';
import { itemCard, bumpers, backButton, pillButton, wheel } from './hub_items.js';
// the HUNT GEAR in the bag's Equipment tab (user 2026-10-29: "ของผมดรอปไอเทมเป็นชุดมาแล้วแต่กลับเข้าเกม ไม่แสดงผล" - the old gear list was
// all this tab showed): every owned Yellow Turban Set / Lv 1 basic piece, one tile per kind with its count, worn on the picked hero here
import { huntPiece, wearHunt, takeOffHunt, canWearHunt, huntCopies, moveHunt, huntKindTh, huntGlows } from '../game/hunt_equip.js';
import { statLine, ytIcon, YT_GEAR } from '../data/yt_items.js';
const HUNT_SLOT_TH = { weapon: 'อาวุธ', armor: 'เกราะ', cloak: 'ผ้าคลุม', ring: 'แหวน', accessory: 'เครื่องราง', gem: 'อัญมณี' };

const COLS = 10, TS = 92, GAP = 14, ROWS_VIS = 6;
const GRID = { x: 70, y: 268 };
const LEFT = { x: 34, y: 178, w: 1150, h: 826 };
const RIGHT = { x: 1206, y: 120, w: 680, h: 884 };
const BACK = { x: 1846, y: 62, r: 38 };

export default class InventoryScene {
  constructor(game) {
    this.game = game; this.t = 0; this.left = false; this.tab = 1; this.cursor = 0; this.scroll = 0; this.zone = 'grid';
    this.menu = null; this.reveal = null; this.msg = null; this.confirm = null; this.bulk = null; this.bump = {}; this.rects = {};
    this.seen = new SeenDwell();   // NEW tags clear after ~0.4 s under the cursor / pointer
    this.ptr = new Pointer(); this.parts = new Particles(); this.motes = new Motes(24, { colors: ['#ffd890', '#ffb060'], size: 0.8 });
  }
  enter(params = {}) {
    const g = this.game;
    loadProfiles(g);
    this.p = activeProfile(g);
    if (!this.p) { this.redirect = true; return; }
    g.audio.music('calm');
    inventoryOf(this.p);
    this.back = params.back || 'hub';
    this.heroes = heroList().filter((id) => heroUnlocked(this.p, id));   // V5.1: no gear for locked Battle Pass heroes
    const hid = params.hero && this.heroes.includes(params.hero) ? params.hero : this.p.heroId;
    this.heroIdx = Math.max(0, this.heroes.indexOf(hid));
    const ti = TABS.indexOf(params.tab);
    this.tab = ti >= 0 ? ti : 1;
    // debug / shots: cursor=<index> or cursor=mythic (first Mythic piece) / cursor=<item id>
    if (params.cursor != null) {
      const L = this.list(), c = String(params.cursor);
      const i = /^\d+$/.test(c) ? +c : L.findIndex((e) => (c === 'mythic' ? e.rarity === 'mythic' : (e.id || e.base) === c));
      if (i >= 0) { this.cursor = i; this.ensureVisible(); }
    }
    this.wheel = wheel();
  }
  exit() { if (this.wheel) this.wheel.destroy(); }
  hero() { return this.heroes[this.heroIdx]; }
  list() {
    const L = inventoryOf(this.p)[TABS[this.tab]];
    if (TABS[this.tab] !== 'equipment') return L;
    const own = (this.p.huntBags && this.p.huntBags.yt && this.p.huntBags.yt.gear) || {};
    const hunt = Object.keys(own).filter((id) => own[id] > 0 && huntPiece(id)).sort((a, b) => !!YT_GEAR[b] - !!YT_GEAR[a])
      .flatMap((id) => huntCopies(this.p, id).map((c) => ({ id, n: 1, k: c.k, by: c.by, hunt: true, icon: ytIcon(id), name: huntPiece(id).th })));   // one tile per piece, never stacked
    return hunt.concat(L);
  }
  entry() { return this.list()[this.cursor] || null; }
  say(s, color = '#ffe08a') { this.msg = { s, t: 2.8, color }; }
  setTab(i) {
    i = (i + 3) % 3;
    if (i === this.tab) return;
    this.tab = i; this.cursor = 0; this.scroll = 0; this.menu = null;
    this.game.audio.sfx('ui_card', { vol: 0.6 });
  }
  leave() {
    if (this.left) return;
    this.left = true;
    this.game.audio.sfx('ui_back');
    this.game.goto(this.back, { from: 'inventory' }, 'fade');
  }

  /** Actions available for the entry at the cursor: [{id, label, color}] */
  actions(e) {
    if (!e) return [];
    const hid = this.hero(), hn = heroInfo(hid).name;
    if (e.hunt) {   // a hunt piece: wear on / take off the picked hero
      const ok = canWearHunt(hid, e.id);   // this one piece: worn by e.by (or free)
      if (e.by === hid) return [{ id: 'huntoff', label: `ถอดจาก ${hn}`, color: '#a0502a' }];
      if (!ok.ok) return e.by ? [{ id: 'huntoff', label: `ถอดจาก ${heroInfo(e.by).name}`, color: '#a0502a' }] : [{ id: 'huntwear', label: `${hn}: ${ok.msg}`, color: '#6a5a48', blocked: ok.msg }];
      if (!e.by && ((heroData(this.p, hid).huntEquip || {})[huntPiece(e.id).slot]) === e.id) return [{ id: 'huntwear', label: `${hn} ใส่ชิ้นนี้อยู่แล้ว`, color: '#6a5a48', blocked: `${hn} ใส่ชิ้นนี้อยู่แล้ว` }];
      if (e.by) return [{ id: 'huntwear', label: `ย้ายมาใส่ให้ ${hn}`, color: '#2e9447' }, { id: 'huntoff', label: `ถอดจาก ${heroInfo(e.by).name}`, color: '#a0502a' }];
      return [{ id: 'huntwear', label: `ใส่ให้ ${hn}`, color: '#2e9447' }];
    }
    if (e.base) {
      const who = equippedMap(this.p).get(e.uid);
      const out = [];
      const chk = canHeroEquip(this.p, hid, e);
      if (who === hid) out.push({ id: 'unequip', label: `Unequip from ${hn}`, color: '#a0502a' });
      else if (!chk.ok) out.push({ id: 'equip', label: `${hn}: ${chk.msg}`, color: '#6a5a48', blocked: chk.msg });   // V10 class / level rule
      else out.push({ id: 'equip', label: who ? `Equip to ${hn} (from ${heroInfo(who).name})` : `Equip to ${hn}`, color: '#2e9447' });
      if (who && who !== hid) out.push({ id: 'unequip', label: `Unequip from ${heroInfo(who).name}`, color: '#a0502a' });
      return out;
    }
    const d = CONSUMABLES[e.id] || (MATERIALS[e.id] && Array.isArray(MATERIALS[e.id].effects) ? MATERIALS[e.id] : null);   // Items tab: usable material
    if (!d) return [];
    const bk = boxKey(e.id);
    if (bk && !countOf(this.p, bk) && d.use !== 'box' && d.use !== 'gold') return [{ id: 'use', label: `Needs a ${itemName(bk)}`, color: '#6a5a48', blocked: `Locked! It needs a ${itemName(bk)}.` }];   // e.g. a locked Pet Egg
    if (d.use === 'box' || d.use === 'key' || d.use === 'gold') {
      const out = bk && !countOf(this.p, bk) ? [{ id: 'use', label: `Needs a ${itemName(bk)}`, color: '#6a5a48', blocked: `Locked! It needs a ${itemName(bk)}.` }]
        : d.use === 'box' || d.use === 'gold' ? [{ id: 'use', label: bk ? `Open (uses ${itemName(bk)})` : 'Open', color: '#c88a1a' }]
        : !d.opens ? [{ id: 'use', label: 'Opens no box right now', color: '#6a5a48', blocked: 'No box needs this key right now.' }]
        : [{ id: 'use', label: `Open a ${itemName(d.opens)}`, color: countOf(this.p, d.opens) ? '#c88a1a' : '#6a5a48' }];
      const inf = openAllInfo(this.p, e.id);
      if (inf.have >= 2) out.push({ id: 'openall', label: inf.can ? `Open All (x${inf.can})` : `Open All (no ${itemName(inf.key)})`, short: inf.can ? `Open All x${inf.can}` : 'Open All: no keys', color: inf.can ? '#d06a10' : '#6a5a48', box: inf.id });
      return out;
    }
    if (d.use === 'boost') return [{ id: 'use', label: 'Use for next adventure', color: '#7a3ad0' }];
    if (d.use === 'shard') return [{ id: 'use', label: `Fuse ${d.cost || 10} into a Star Token`, color: countOf(this.p, e.id) >= (d.cost || 10) ? '#7a3ad0' : '#6a5a48' }];
    if (d.use === 'rename') return [{ id: 'use', label: 'Rename adventurer', color: '#2e9447' }];
    return [{ id: 'use', label: d.hero ? `Use on ${hn}` : 'Use', color: '#2e9447' }];
  }
  run(act) {
    const g = this.game, e = this.entry(), hid = this.hero();
    if (!e || !act) return;
    if (act.id === 'huntwear' || act.id === 'huntoff') {   // hunt pieces (game/hunt_equip.js)
      if (act.blocked) { g.audio.sfx('ui_back'); this.say(act.blocked, '#ffb0a0'); return; }
      const g0 = huntPiece(e.id);
      if (act.id === 'huntoff') { takeOffHunt(this.p, e.by || hid, g0.slot); g.audio.sfx('ui_back'); this.say(`ถอด ${g0.th} แล้ว`); }
      else { const r = e.by ? moveHunt(this.p, e.by, hid, e.id) : wearHunt(this.p, hid, e.id); if (!r.ok) { g.audio.sfx('ui_back'); this.say(r.msg, '#ffb0a0'); return; } g.audio.sfx('ui_confirm'); this.say(`${heroInfo(hid).name} ใส่ ${g0.th}!`, '#b8f07a'); this.burstAtCursor('magic'); }
      g.persist && g.persist(); return;
    }
    if (act.id === 'equip') {
      const r = equipItem(g, this.p, hid, e.uid);
      if (r.ok) { g.audio.sfx('ui_confirm'); g.audio.sfx('hit_heavy', { vol: 0.3 }); this.say(`${itemName(e)} equipped on ${heroInfo(hid).name}!`, '#b8f07a'); this.burstAtCursor('magic'); }
      else { g.audio.sfx('ui_back'); this.say(`${heroInfo(hid).name} cannot equip ${itemName(e)}: ${r.msg}${r.reason === 'class' ? `  ·  ${gearClassText(e)} only` : ''}`, '#ffb0a0'); }   // V10 class / level rule
    } else if (act.id === 'unequip') {
      const who = equippedMap(this.p).get(e.uid);
      if (who) { unequipSlot(g, this.p, who, e.slot); g.audio.sfx('ui_back'); this.say(`${itemName(e)} taken off ${heroInfo(who).name}.`); }
    } else if (act.id === 'use' && act.blocked) {   // locked box without its key: nothing happens, say why
      g.audio.sfx('ui_back'); this.say(tr(act.blocked), '#ffb0a0');
    } else if (act.id === 'use') {
      const d = CONSUMABLES[e.id] || {};
      doAct(g, 'item.use', { index: this.cursor, hero: hid, tab: TABS[this.tab] === 'material' ? 'material' : 'consumable' }, (r) => {
      const isBox = d.use === 'box' || d.use === 'key' || !!(r && r.box);   // r.box: any box roll (edited pouches / eggs too)
      if (!r.ok) { g.audio.sfx('ui_back'); this.say(r.locked ? tr(r.msg) : r.msg, '#ffb0a0'); }
      else if (r.goto) {   // V5.1 Rename Quill
        this.left = true; g.audio.sfx('ui_confirm');
        g.goto(r.goto.scene, r.goto.params, 'fade');
        return;
      } else {
        g.audio.sfx(isBox || r.fx === 'firework' || r.fx === 'egg' ? 'blessing' : r.exp && r.exp.levels ? 'level_up' : 'pickup', { vol: 0.7 });
        this.say(r.msg, r.color);
        this.burstAtCursor(isBox || r.fx ? 'confetti' : 'holy');
        if (r.fx === 'firework') for (let i = 0; i < 6; i++) this.parts.burst('confetti', 200 + Math.random() * 900, 200 + Math.random() * 500, 30, { r: 90 });
        if (isBox && r.lost && r.lost.length) {   // bag full: nothing is lost, the leftovers wait in the Mailbox (same as Daily / Quests)
          addMail(this.p, { id: 'box-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e6).toString(36), from: MAIL_FROM_CAMP, title: MAIL_TEXT.bagTitle, body: MAIL_TEXT.bagBody,
            items: r.lost.map((x) => ({ id: x.id || x.base, n: x.base ? 1 : x.n || 1 })) });
          if (g.persist) g.persist();
        }
        if (isBox) this.reveal = { items: r.gained || [], lost: (r.lost || []).length, t: 0, name: CONSUMABLES[r.box] ? CONSUMABLES[r.box].name : itemName(e) };
        else if (r.fx === 'egg' && r.pet) this.reveal = { items: [], pet: r.pet, t: 0, name: 'Pet Egg' };
        else if (r.fx === 'stars') this.reveal = { items: r.gained || [], t: 0, name: itemName(e), title: 'Star Token!' };
        this.cursor = Math.min(this.cursor, Math.max(0, this.list().length - 1));
      }
      });
    } else if (act.id === 'openall') { this.menu = null; this.askOpen(act.box); return;
    } else if (act.id === 'openallboxes') { this.menu = null; this.askOpen(null); return;
    } else if (act.id === 'seenall') { this.markAll(); this.menu = null; return;
    } else if (act.id === 'sort') { sortTab(g, this.p, TABS[this.tab]); g.audio.sfx('ui_card'); this.say(`${TAB_NAMES[TABS[this.tab]]} sorted.`); this.cursor = 0; this.scroll = 0; }
    this.menu = null;
  }
  /** OPEN ALL step 1: box id (one kind) or null (every box). 10+ boxes -> confirm box first. */
  askOpen(id) {
    const g = this.game;
    const L = id ? [openAllInfo(this.p, id)] : openableList(this.p);
    const can = L.reduce((a, o) => a + o.can, 0), locked = L.reduce((a, o) => a + o.needKey, 0);
    if (!can) {
      g.audio.sfx('ui_back');
      const o = L.find((x) => x.needKey);
      this.say(!L.some((x) => x.have) ? 'No boxes to open.' : o ? `Locked! ${o.needKey} need${o.needKey === 1 ? "s" : ""} a ${itemName(o.key)}.` : 'Nothing to open.', '#ffb0a0');
      return;
    }
    if (can < 10) { this.doOpen(id); return; }
    const lines = [];
    if (id && L[0].key) lines.push(`Uses ${can} ${plural(itemName(L[0].key), can)}` + (locked ? `  ·  ${locked} stay locked` : ''));
    else if (!id) {   // what opens, 3 kinds per line (max 3 lines)
      const ks = L.filter((o) => o.can).map((o) => `${o.can} ${plural(itemName(o.id), o.can)}`);
      for (let i = 0; i < Math.min(ks.length, 9); i += 3) lines.push(ks.slice(i, i + 3).join('  ·  ') + (i + 3 >= 9 && ks.length > 9 ? `  ·  +${ks.length - 9} more` : ''));
    }
    if (!id && locked) lines.push({ s: `${locked} locked ${plural('box', locked)} wait for keys`, color: '#ffd08a' });
    const free = Math.min(...TABS.map((t) => INV_SLOTS - inventoryOf(this.p)[t].length));
    if (free < 30) lines.push({ s: `Bag almost full (${free} free slots): opening stops when it is full`, color: '#ff9a7a' });
    this.confirm = new OpenAllConfirm({ title: id ? `Open all ${can} ${plural(itemName(id), can)}?` : `Open all ${can} ${plural('box', can)}?`, lines, act: id });
    g.audio.sfx('ui_card');
  }
  /** OPEN ALL step 2: open + summary popup. */
  doOpen(id) {
    const g = this.game, hid = this.hero();
    const r = id ? openAll(g, this.p, id, Math.random, { heroId: hid }) : openAllBoxes(g, this.p, Math.random, { heroId: hid });
    if (!r.ok) { g.audio.sfx('ui_back'); this.say(r.msg, '#ffb0a0'); return; }
    g.audio.sfx('blessing', { vol: 0.8 });
    for (let i = 0; i < 4; i++) this.parts.burst('confetti', 360 + Math.random() * 1200, 200 + Math.random() * 300, 26, { r: 80 });
    const notes = [];
    if (id) { if (r.needKey) notes.push({ s: `${r.needKey} need${r.needKey === 1 ? "s" : ""} a ${itemName(r.key)}` }); }
    else for (const x of r.needKey) notes.push({ s: `${x.n} ${plural(itemName(x.id), x.n)} need${x.n === 1 ? "s" : ""} a ${itemName(x.key)}` });
    if (r.bagFull) notes.push({ s: `Bag full! ${r.left} ${plural('box', r.left)} kept unopened`, bad: true });
    const title = id ? `OPENED ${r.opened} × ${r.name}` : `OPENED ${r.opened} ${r.opened > 1 ? 'BOXES' : 'BOX'}`;
    const ks = (r.kinds || []).map((k) => `${k.opened} × ${k.name}`);
    const sub = id ? null : ks.slice(0, 4).join('   ·   ') + (ks.length > 4 ? `   ·   +${ks.length - 4} more kind${ks.length > 5 ? 's' : ''}` : '');
    this.bulk = new OpenAllPopup(r, { title, sub, notes });
    this.cursor = Math.min(this.cursor, Math.max(0, this.list().length - 1));
  }
  /** "Mark all seen": clears every NEW tag in the bag. */
  markAll() {
    const k = markAllSeen(this.p);
    if (k) { this.game.persist(); this.game.audio.sfx('ui_confirm', { vol: 0.6 }); this.say('Every new item marked as seen.', '#b8f07a'); }
    else this.game.audio.sfx('ui_back', { vol: 0.4 });
  }
  /** Boxes that Open All Boxes would open now (Consumables tab button). */
  openableCount() { return openableList(this.p).reduce((a, o) => a + o.can, 0); }
  burstAtCursor(kind) {
    const r = this.cellRect(this.cursor);
    if (r) this.parts.burst(kind, r.x + TS / 2, r.y + TS / 2, kind === 'confetti' ? 40 : 18, { r: 40 });
  }
  cellRect(i) {
    const row = Math.floor(i / COLS) - this.scroll, c = i % COLS;
    if (row < 0 || row >= ROWS_VIS) return null;
    return { x: GRID.x + c * (TS + GAP), y: GRID.y + row * (TS + GAP + 6), w: TS, h: TS };
  }
  ensureVisible() {
    const row = Math.floor(this.cursor / COLS);
    if (row < this.scroll) this.scroll = row;
    if (row >= this.scroll + ROWS_VIS) this.scroll = row - ROWS_VIS + 1;
  }

  // ------------------------------------------------------------------ update
  update(dt) {
    const g = this.game;
    if (this.redirect) { this.redirect = false; g.goto('profile', { mode: 'select', back: 'title' }, 'none'); return; }
    if (!this.p) return;
    this.t += dt;
    this.parts.update(dt); this.motes.update(dt);
    if (this.msg) { this.msg.t -= dt; if (this.msg.t <= 0) this.msg = null; }
    if (this.reveal) this.reveal.t += dt;
    // NEW tags: the entry under the cursor (shown in the item card) counts as seen after SEEN_DWELL seconds
    const looking = !this.left && this.zone === 'grid' && !this.menu && !this.reveal && !this.bulk && !this.confirm ? this.entry() : null;
    this.seen.tick(this.p, dt, looking, () => g.persist());
    if (this.left || this.t < 0.15) return;
    const m = input.menuAny(), p = this.ptr.update(), bd = bumpers(this.bump);
    if (this.bulk) {
      const steps = this.wheel ? this.wheel.take() : 0;
      if (this.bulk.update(dt, m, p, steps, g) === 'close') this.bulk = null;
      return;
    }
    if (this.confirm) {
      const a = this.confirm.update(dt, m, p, g);
      if (a === 'yes') { const id = this.confirm.act; this.confirm = null; this.doOpen(id); }
      else if (a === 'no') { this.confirm = null; g.audio.sfx('ui_back'); }
      return;
    }
    if (this.reveal) {
      if ((m.confirm || m.back || p.click) && this.reveal.t > 0.5) { this.reveal = null; g.audio.sfx('ui_confirm'); }
      return;
    }
    if (bd) { this.heroIdx = (this.heroIdx + bd + this.heroes.length) % this.heroes.length; g.audio.sfx('ui_move'); }
    for (let i = 0; i < 3; i++) if (input.pressedKey('Digit' + (i + 1))) this.setTab(i);
    if (this.menu) { this.updateMenu(m, p); return; }
    // mouse
    const steps = this.wheel ? this.wheel.take() : 0;
    if (steps) this.scroll = clamp(this.scroll + steps, 0, INV_SLOTS / COLS - ROWS_VIS);
    if (p.moved) {
      for (let i = this.scroll * COLS; i < (this.scroll + ROWS_VIS) * COLS; i++) { const r = this.cellRect(i); if (r && p.in(r)) { this.cursor = i; this.zone = 'grid'; } }
    }
    if (p.click) {
      const R = this.rects;
      const ti = (R.tabs || []).findIndex((r) => p.in(r));
      if (ti >= 0) { this.setTab(ti); return; }
      if (R.back && p.in(R.back)) { this.leave(); return; }
      if (R.heroL && p.in(R.heroL)) { this.heroIdx = (this.heroIdx + this.heroes.length - 1) % this.heroes.length; g.audio.sfx('ui_move'); return; }
      if (R.heroR && p.in(R.heroR)) { this.heroIdx = (this.heroIdx + 1) % this.heroes.length; g.audio.sfx('ui_move'); return; }
      if (R.openAll && p.in(R.openAll)) { this.askOpen(null); return; }
      if (R.seenAll && p.in(R.seenAll)) { this.markAll(); return; }
      const bi = (R.btns || []).findIndex((b) => p.in(b.r));
      if (bi >= 0) { this.run(R.btns[bi].act); return; }
      if (R.up && p.in(R.up)) { this.scroll = Math.max(0, this.scroll - 1); return; }
      if (R.down && p.in(R.down)) { this.scroll = Math.min(INV_SLOTS / COLS - ROWS_VIS, this.scroll + 1); return; }
      for (let i = this.scroll * COLS; i < (this.scroll + ROWS_VIS) * COLS; i++) {
        const r = this.cellRect(i);
        if (r && p.in(r)) { if (this.cursor === i && this.entry()) this.openMenu(); this.cursor = i; this.zone = 'grid'; g.audio.sfx('ui_move', { vol: 0.5 }); return; }
      }
    }
    // keys / pad
    if (this.zone === 'tabs') {
      if (m.left) this.setTab(this.tab - 1);
      if (m.right) this.setTab(this.tab + 1);
      if (m.down || m.confirm) { this.zone = 'grid'; g.audio.sfx('ui_move'); }
      if (m.back) this.leave();
      return;
    }
    let c = this.cursor;
    if (m.left && c % COLS > 0) c--;
    if (m.right && c % COLS < COLS - 1) c++;
    if (m.down) c = Math.min(INV_SLOTS - 1, c + COLS);
    if (m.up) { if (c - COLS < 0) { this.zone = 'tabs'; g.audio.sfx('ui_move'); } else c -= COLS; }
    if (c !== this.cursor) { this.cursor = c; this.ensureVisible(); g.audio.sfx('ui_move', { vol: 0.5 }); }
    if (m.confirm) { if (this.entry()) this.openMenu(); else g.audio.sfx('ui_back', { vol: 0.4 }); }
    if (input.pressedKey('KeyR')) this.run({ id: 'sort' });
    if (input.pressedKey('KeyN')) this.markAll();
    if (input.pressedKey('KeyO') && TABS[this.tab] === 'consumable') { this.askOpen(null); return; }
    if (m.back) this.leave();
  }
  openMenu() {
    const acts = this.actions(this.entry());
    const nb = TABS[this.tab] === 'consumable' ? this.openableCount() : 0;
    const more = nb ? [{ id: 'openallboxes', label: `Open All Boxes (${nb})`, color: '#d06a10' }] : [];
    const seen = newCount(this.p) ? [{ id: 'seenall', label: `Mark all seen (${newCount(this.p)} new)`, color: '#b8323a' }] : [];
    const opts = acts.concat(more, seen, [{ id: 'sort', label: 'Sort this tab', color: '#6a5a48' }, { id: 'cancel', label: 'Cancel', color: '#5a4a3a' }]);
    this.menu = { opts, sel: 0, t: 0, rects: [] };
    this.game.audio.sfx('ui_card', { vol: 0.6 });
  }
  updateMenu(m, p) {
    const mn = this.menu, n = mn.opts.length;
    mn.t += 1 / 60;
    if (m.up) { mn.sel = (mn.sel + n - 1) % n; this.game.audio.sfx('ui_move'); }
    if (m.down) { mn.sel = (mn.sel + 1) % n; this.game.audio.sfx('ui_move'); }
    if (p.moved) { const k = p.pick(mn.rects); if (k >= 0) mn.sel = k; }
    if (m.back) { this.menu = null; this.game.audio.sfx('ui_back'); return; }
    let go = m.confirm && mn.t > 0.08;
    if (p.click) { const k = p.pick(mn.rects); if (k >= 0) { mn.sel = k; go = true; } else { this.menu = null; return; } }
    if (go) { const o = mn.opts[mn.sel]; if (o.id === 'cancel') { this.menu = null; this.game.audio.sfx('ui_back'); } else this.run(o); }
  }

  // ------------------------------------------------------------------ render
  render(ctx) {
    const t = this.t;
    screenBg(ctx, assets.has('bg/arena_camp_sakura_bright') ? 'bg/arena_camp_sakura_bright' : 'bg/camp', 0.72, { zoom: 1.1, tint: '#0c0612' });
    this.motes.render(ctx, 0.5);
    vignette(ctx, 0.5);
    if (!this.p) return;
    const k = easeOutCubic(clamp(t / 0.3, 0, 1));
    ctx.save(); ctx.globalAlpha = k;
    panel(ctx, 600 - 260, -6, 520, 104, 'wood', { seed: 51 });
    chunky(ctx, 'INVENTORY', 600, 48, 64, { gradient: ['#fff8d8', '#ffd76a'] });
    this.rects = { btns: [] };
    this.renderTabs(ctx);
    this.renderGrid(ctx);
    this.renderSide(ctx);
    const bh = this.ptr.in({ x: BACK.x - BACK.r, y: BACK.y - BACK.r, w: BACK.r * 2, h: BACK.r * 2 });
    this.rects.back = backButton(ctx, BACK.x, BACK.y, BACK.r, bh);
    ctx.restore();
    this.parts.render(ctx);
    if (this.menu) this.renderMenu(ctx);
    if (this.reveal) this.renderReveal(ctx);
    if (this.confirm) this.confirm.render(ctx);
    if (this.bulk) this.bulk.render(ctx);
    if (this.msg && !this.bulk && !this.confirm) {
      const a = Math.min(1, this.msg.t * 3), w = measure(ctx, this.msg.s, 28, 'body', 800) + 60;
      ctx.save(); ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(16,8,6,0.9)'; roundRect(ctx, 610 - w / 2, 960 - 30, w, 56, 28); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = this.msg.color; ctx.stroke();
      text(ctx, this.msg.s, 610, 958, { size: 28, font: 'body', weight: 800, color: this.msg.color, sw: 0 });
      ctx.restore();
    }
    const pad = input.lastKind === 'pad';
    const hints = this.bulk ? (!this.bulk.finished() ? [[[anyTok('confirm')], 'Skip']] : this.bulk.rows > this.bulk.vis ? [[[anyTok('move')], 'Scroll'], [[anyTok('confirm')], 'OK']] : [[[anyTok('confirm')], 'OK']])
      : this.confirm ? [[[anyTok('move')], 'Choose'], [[anyTok('confirm')], 'Confirm'], [[anyTok('back')], 'Cancel']]
      : this.reveal ? [[[anyTok('confirm')], 'OK']] : this.menu ? [[[anyTok('move')], 'Choose'], [[anyTok('confirm')], 'Do it'], [[anyTok('back')], 'Cancel']]
      : [[[anyTok('move')], 'Move'], [[anyTok('confirm')], 'Actions'], [[pad ? 'LB' : 'Q', '/', pad ? 'RB' : 'E'], 'Hero'], [pad ? ['D-pad'] : ['1', '2', '3'], 'Tabs']]
        .concat(!pad && newCount(this.p) ? [[['N'], 'Mark all seen']] : [], [[[anyTok('back')], 'Camp']]);
    hintRow(ctx, hints, { y: H - 26, size: 23 });
  }

  renderTabs(ctx) {
    const inv = inventoryOf(this.p);
    this.rects.tabs = [];
    TABS.forEach((tb, i) => {
      const w = 350, x = LEFT.x + 10 + i * (w + 18), y = 110, sel = i === this.tab;
      const foc = this.zone === 'tabs' && sel;
      this.rects.tabs.push({ x, y, w, h: 64 });
      ctx.save(); ctx.translate(x + w / 2, y + 32);
      if (sel) glow(ctx, 0, 0, 220, '#ffd23f', foc ? 0.4 : 0.22);
      panel(ctx, -w / 2, -32, w, 64, sel ? 'parchment' : 'dark', { seed: 52 + i });
      const label = `${TAB_NAMES[tb]}  ${tb === "equipment" ? inv[tb].length + Object.values((this.p.huntBags && this.p.huntBags.yt && this.p.huntBags.yt.gear) || {}).reduce((a, n) => a + Math.max(0, n || 0), 0) : inv[tb].length}`;   // + the hunt pieces
      if (sel) ink(ctx, label, 0, 2, 32, { font: 'display', weight: 400, color: '#5a2a0c' });
      else cream(ctx, label, 0, 2, 30, { alpha: this.ptr.in({ x, y, w, h: 64 }) ? 1 : 0.75 });
      if (foc) { ctx.lineWidth = 4; ctx.strokeStyle = '#ffd23f'; roundRect(ctx, -w / 2 - 3, -35, w + 6, 70, 14); ctx.stroke(); }
      ctx.restore();
      newDot(ctx, x + w - 8, y + 4, newCount(this.p, tb), this.t, 15);   // NEW items in this tab
    });
  }

  renderGrid(ctx) {
    const t = this.t, list = this.list(), eqMap = equippedMap(this.p);
    panel(ctx, LEFT.x, LEFT.y, LEFT.w, LEFT.h, 'dark', { seed: 55, alpha: 0.92 });
    text(ctx, `${list.length} / ${INV_SLOTS} slots`, LEFT.x + 36, LEFT.y + 44, { size: 24, font: 'body', weight: 800, color: '#e6d4ab', sw: 0, align: 'left' });
    this.rects.openAll = null;
    const nOpen = TABS[this.tab] === 'consumable' ? this.openableCount() : 0;
    if (nOpen) {
      const r = { x: LEFT.x + LEFT.w - 36 - 340, y: LEFT.y + 17, w: 340, h: 54 };
      this.rects.openAll = r;
      glow(ctx, r.x + r.w / 2, r.y + r.h / 2, 200, '#ffb84a', 0.16 + Math.sin(this.t * 3) * 0.05);
      pillButton(ctx, `Open All Boxes (${nOpen})`, r.x, r.y, r.w, r.h, { color: '#d06a10', sel: this.ptr.in(r), size: 24 });
      if (input.lastKind !== 'pad') {   // keyboard shortcut chip
        ctx.fillStyle = 'rgba(255,240,210,0.14)'; roundRect(ctx, r.x - 50, r.y + 12, 34, 32, 7); ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,240,210,0.4)'; ctx.stroke();
        text(ctx, 'O', r.x - 33, r.y + r.h / 2 + 1, { size: 19, font: 'body', weight: 900, color: '#e6d4ab', sw: 0 });
      }
    } else text(ctx, TABS[this.tab] === 'material' ? 'Materials stack to 999 · kept for crafting (coming soon)' : TABS[this.tab] === 'equipment' ? 'Faded = worn by a hero' : 'Stacks up to 999', LEFT.x + LEFT.w - 36, LEFT.y + 44, { size: 20, font: 'body', weight: 700, italic: true, color: '#a89878', sw: 0, align: 'right' });
    // NEW tags: "Mark all seen" (N key / Enter menu)
    this.rects.seenAll = null;
    const nNew = newCount(this.p);
    if (nNew) {
      const r = { x: LEFT.x + 250, y: LEFT.y + 22, w: 250, h: 44 };
      this.rects.seenAll = r;
      pillButton(ctx, `Mark all seen (${nNew})`, r.x, r.y, r.w, r.h, { color: '#b8323a', sel: this.ptr.in(r), size: 19 });
    }
    const first = this.scroll * COLS, last = (this.scroll + ROWS_VIS) * COLS;
    for (let i = first; i < last; i++) {
      const r = this.cellRect(i), e = list[i] || null;
      const sel = i === this.cursor && this.zone === 'grid';
      const who = e && e.base ? eqMap.get(e.uid) : null;
      if (sel) glow(ctx, r.x + TS / 2, r.y + TS / 2, TS, '#ffd23f', 0.3);
      if (e && e.hunt) {   // a hunt piece: count + who wears it
        if (huntGlows(huntPiece(e.id))) glow(ctx, r.x + TS / 2, r.y + TS / 2, TS * 0.7, '#ffd84a', 0.22);
        itemTile(ctx, e, r.x, r.y, TS, { sel, glowT: t });
        if (e.by) {   // worn: the wearer's head + a "สวมใส่อยู่" bar (user 2026-10-29: "มีคนใส่ไอเทมแล้วก็ต้องขึ้นว่าสวมใส่อยู่")
          heroHead(ctx, e.by, r.x + TS - 14, r.y + 14, 13, { ring: '#4ae070' });
          ctx.fillStyle = 'rgba(30,110,50,0.92)'; roundRect(ctx, r.x + 4, r.y + TS - 26, TS - 8, 22, 8); ctx.fill();
          text(ctx, 'สวมใส่อยู่', r.x + TS / 2, r.y + TS - 15, { size: 14, font: 'body', weight: 900, color: '#ffffff', sw: 0 });
        }
        continue;
      }
      itemTile(ctx, e, r.x, r.y, TS, { sel, faded: !!who, glowT: t, fresh: isNew(this.p, e), freshLeft: !!who });
      if (e && e.base && !who && !canHeroEquip(this.p, this.hero(), e).ok) lockBadge(ctx, r.x + 16, r.y + 16);   // V10: the chosen hero cannot wear it
      if (who) {
        heroHead(ctx, who, r.x + TS - 14, r.y + 14, 13, { ring: '#ffd23f' });
        ctx.fillStyle = 'rgba(122,74,10,0.92)'; roundRect(ctx, r.x + 6, r.y + TS - 24, TS - 12, 20, 8); ctx.fill();
        text(ctx, 'EQUIPPED', r.x + TS / 2, r.y + TS - 14, { size: 13, color: '#ffe8a0', sw: 0 });
      }
    }
    // scrollbar
    const rowsAll = INV_SLOTS / COLS, sx = GRID.x + COLS * (TS + GAP) + 6, sy = GRID.y + 30, sh = ROWS_VIS * (TS + GAP + 6) - 70;
    ctx.fillStyle = 'rgba(255,240,210,0.12)'; roundRect(ctx, sx, sy, 14, sh, 7); ctx.fill();
    const kh = sh * ROWS_VIS / rowsAll, ky = sy + (sh - kh) * (this.scroll / (rowsAll - ROWS_VIS));
    ctx.fillStyle = '#c8a060'; roundRect(ctx, sx, ky, 14, kh, 7); ctx.fill();
    this.rects.up = { x: sx - 12, y: sy - 34, w: 38, h: 30 }; this.rects.down = { x: sx - 12, y: sy + sh + 4, w: 38, h: 30 };
    chevron(ctx, sx + 7, sy - 18, 13, 'up', this.scroll > 0 ? '#ffb84a' : 'rgba(255,184,74,0.3)');
    chevron(ctx, sx + 7, sy + sh + 18, 13, 'down', this.scroll < rowsAll - ROWS_VIS ? '#ffb84a' : 'rgba(255,184,74,0.3)');
    text(ctx, `Rows ${this.scroll + 1}-${this.scroll + ROWS_VIS} of ${rowsAll}`, LEFT.x + LEFT.w / 2, LEFT.y + LEFT.h - 30, { size: 19, font: 'body', weight: 700, italic: true, color: '#a89878', sw: 0 });
  }

  renderSide(ctx) {
    const t = this.t, hid = this.hero(), hh = heroData(this.p, hid), e = this.entry();
    panel(ctx, RIGHT.x, RIGHT.y + 58, RIGHT.w, RIGHT.h - 58, 'parchment', { seed: 56 });
    // hero chooser
    const hy = RIGHT.y + 118;
    ink(ctx, 'For hero', RIGHT.x + 40, hy - 26, 20, { align: 'left', color: INK_SOFT });
    heroHead(ctx, hid, RIGHT.x + 90, hy + 26, 38, { ring: heroInfo(hid).color || '#ffd23f' });
    text(ctx, heroInfo(hid).name, RIGHT.x + 144, hy + 14, { size: 32, color: '#3a2412', sw: 0, align: 'left' });
    levelPill(ctx, hh.level, RIGHT.x + 144 + measure(ctx, heroInfo(hid).name, 32, 'display') + 52, hy + 14, 19);
    if (hh.pet && PETS[hh.pet]) drawPet(ctx, hh.pet, RIGHT.x + 120, hy + 66, { h: 40 });
    text(ctx, input.lastKind === 'pad' ? 'LB / RB: change hero' : 'Q / E: change hero', RIGHT.x + 144, hy + 48, { size: 18, font: 'body', weight: 800, italic: true, color: INK_SOFT, sw: 0, align: 'left' });
    this.rects.heroL = { x: RIGHT.x + RIGHT.w - 132, y: hy - 6, w: 50, h: 56 };
    this.rects.heroR = { x: RIGHT.x + RIGHT.w - 70, y: hy - 6, w: 50, h: 56 };
    chevron(ctx, RIGHT.x + RIGHT.w - 107, hy + 22, 18, 'left'); chevron(ctx, RIGHT.x + RIGHT.w - 45, hy + 22, 18, 'right');
    // ATpower (consumables tab: the potions / snacks restore it since 2026-10-20)
    if (TABS[this.tab] === 'consumable') {
      const at = tickAt(this.p); atBar(ctx, at.cur, AT_MAX, RIGHT.x + 40, hy + 82, 300, { h: 40 });
      const bl = boostList(this.p.nextRun || {});   // V5.1 queued next-adventure boosts
      if (bl.length) { ink(ctx, 'Next adventure:', RIGHT.x + 362, hy + 102, 18, { align: 'left', color: '#2f6a2c' }); boostIcons(ctx, bl.slice(0, 5), RIGHT.x + 500, hy + 102, 30, { t, back: 'rgba(58,36,18,0.85)' }); }
    }
    // item card
    const cy = RIGHT.y + 270;
    if (!e) {
      ink(ctx, 'Empty slot', RIGHT.x + RIGHT.w / 2, cy + 80, 30, { italic: true, color: INK_SOFT });
      text(ctx, 'Win rooms, beat bosses and open treasure boxes to fill your bag!', RIGHT.x + RIGHT.w / 2, cy + 124, { size: 20, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0, maxWidth: RIGHT.w - 60 });
    } else if (e.hunt) {   // a hunt piece card
      const g0 = huntPiece(e.id);
      ctx.fillStyle = 'rgba(90,58,28,0.1)'; roundRect(ctx, RIGHT.x + 30, cy, RIGHT.w - 60, 300, 18); ctx.fill();
      if (huntGlows(g0)) glow(ctx, RIGHT.x + 120, cy + 110, 110, '#ffd84a', 0.3);
      itemTile(ctx, e, RIGHT.x + 50, cy + 30, 150, { glowT: t });
      text(ctx, g0.th, RIGHT.x + 230, cy + 60, { size: 34, color: huntGlows(g0) ? '#8a5a0a' : '#3a2412', sw: 0, align: 'left', maxWidth: RIGHT.w - 280 });
      text(ctx, `${huntKindTh(g0)} Lv ${g0.lv || 1} · ${HUNT_SLOT_TH[g0.slot] || g0.slot} · ${g0.job === 'ALL' ? 'ทุกอาชีพ' : g0.job}`, RIGHT.x + 230, cy + 102, { size: 20, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left', maxWidth: RIGHT.w - 280 });
      text(ctx, gearLine(g0), RIGHT.x + 230, cy + 140, { size: 24, font: 'body', weight: 900, color: '#2f6a2c', sw: 0, align: 'left', maxWidth: RIGHT.w - 280 });
      text(ctx, e.by ? 'สวมใส่อยู่: ' + heroInfo(e.by).name : 'ยังไม่มีใครใส่', RIGHT.x + 230, cy + 182, { size: 18, font: 'body', weight: 700, color: INK_SOFT, sw: 0, align: 'left', maxWidth: RIGHT.w - 280 });
    } else {
      const who = e.base ? equippedMap(this.p).get(e.uid) : null;
      const cmp = e.base ? itemByUid(this.p, hh.equip[e.slot]) : null;
      itemCard(ctx, e, RIGHT.x + 30, cy, RIGHT.w - 60, { compare: cmp && cmp !== e ? cmp : null, wornBy: who, note: this.noteFor(e), noteColor: this.noteColor, hero: hid, heroLevel: hh.level });
    }
    // action buttons
    const acts = this.actions(e).concat([{ id: 'sort', label: 'Sort', color: '#6a5a48' }]);
    const by = RIGHT.y + RIGHT.h - 86;
    let x = RIGHT.x + 30;
    const wAll = RIGHT.w - 60, gap = 12;
    const ws = acts.map((a) => (a.id === 'sort' ? 120 : 0));
    const flex = acts.filter((a) => a.id !== 'sort').length;
    const fw = flex ? (wAll - 120 - gap * (acts.length - 1)) / flex : 0;
    acts.forEach((a, i) => {
      const w = ws[i] || fw, r = { x, y: by, w, h: 62 };
      this.rects.btns.push({ r, act: a });
      pillButton(ctx, acts.length > 2 && a.short ? a.short : a.label, r.x, r.y, r.w, r.h, { color: a.color, sel: this.ptr.in(r), size: 24 });
      x += w + gap;
    });
    if (!e || (!e.base && !CONSUMABLES[e.id])) text(ctx, e ? 'Materials are kept for crafting (coming soon).' : '', RIGHT.x + RIGHT.w / 2, by - 24, { size: 19, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0 });
  }

  /** V5.1 extra tooltip line: key / box pairing, shard progress, queued boost, sell value. */
  noteFor(e) {
    this.noteColor = null;
    if (!e) return null;
    if (e.base) { const v = nekoSellUnit(this.p, e); return v ? `Neko buys it for ${v} Gold Tokens` : null; }
    const d = CONSUMABLES[e.id];
    if (!d) { const v = nekoSellUnit(this.p, e); return v ? `Sells for ${v} Gold Tokens each at Neko's` : null; }
    const bk = boxKey(e.id);
    if (bk) { const n = countOf(this.p, bk); if (!n) this.noteColor = '#c2361c'; return `Needs a ${itemName(bk)}  ·  you have ${n}`; }
    if (d.use === 'key' && !d.opens) { this.noteColor = '#c2361c'; return 'No box needs this key right now.'; }
    if (d.use === 'key') { const n = countOf(this.p, d.opens); if (!n) this.noteColor = '#c2361c'; return `${itemName(d.opens)} in your bag: ${n}`; }
    if (d.use === 'shard') { const n = countOf(this.p, e.id); return `${n} / ${d.cost || 10} shards${n >= (d.cost || 10) ? '  ·  ready to fuse!' : ''}`; }
    if (d.use === 'boost') { const on = this.p.nextRun && this.p.nextRun[d.boost] > 0; if (on) this.noteColor = '#2f6a2c'; return on ? `${RUN_BOOSTS[d.boost].name}: already active for the next adventure` : 'Lasts for one adventure'; }
    return null;
  }
  renderMenu(ctx) {
    const mn = this.menu, r = this.cellRect(this.cursor) || { x: GRID.x, y: GRID.y, w: TS, h: TS };
    const w = 470, h = mn.opts.length * 64 + 24;
    let x = r.x + TS + 16, y = r.y - 10;
    if (x + w > LEFT.x + LEFT.w + 20) x = r.x - w - 16;
    if (y + h > 1000) y = 1000 - h;
    const k = easeOutBack(clamp(mn.t / 0.18, 0, 1));
    ctx.save(); ctx.translate(x, y + h / 2); ctx.scale(k, k); ctx.translate(-x, -(y + h / 2));
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; roundRect(ctx, x + 6, y + 8, w, h, 18); ctx.fill();
    panel(ctx, x, y, w, h, 'dark', { seed: 58 });
    mn.rects = [];
    mn.opts.forEach((o, i) => {
      const rr = { x: x + 14, y: y + 14 + i * 64, w: w - 28, h: 56 };
      mn.rects.push(rr);
      const sel = i === mn.sel;
      if (sel) { glow(ctx, rr.x + rr.w / 2, rr.y + rr.h / 2, rr.w * 0.5, '#ffb84a', 0.3); ctx.fillStyle = rgba(o.color, 0.9); roundRect(ctx, rr.x, rr.y, rr.w, rr.h, 14); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#ffd23f'; ctx.stroke(); }
      text(ctx, o.label, rr.x + 22, rr.y + rr.h / 2 + 1, { size: 25, font: 'body', weight: 800, color: sel ? '#fff8e0' : '#e6d4ab', stroke: '#120a08', sw: sel ? 4 : 0, align: 'left', maxWidth: rr.w - 40 });
    });
    ctx.restore();
  }

  renderReveal(ctx) {
    const rv = this.reveal, t = this.t;
    ctx.fillStyle = `rgba(6,3,8,${0.7 * Math.min(1, rv.t * 4)})`; ctx.fillRect(0, 0, W, H);
    const k = easeOutBack(clamp(rv.t / 0.3, 0, 1));
    const n = rv.items.length, cols = Math.max(1, Math.min(8, n)), rows = Math.max(1, Math.ceil(n / cols)), ts = n > 8 ? 104 : 120, gap = 26;
    const w = Math.max(760, cols * (ts + gap) + 120), h = 470 + (rows - 1) * (ts + 64);
    const x = W / 2 - w / 2, y = H / 2 - h / 2;
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(k, k); ctx.translate(-W / 2, -H / 2);
    const myth = rv.items.some((it) => it.rarity === 'mythic');
    glow(ctx, W / 2, y + 220, 520, myth ? '#ff4a5a' : '#ffd23f', myth ? 0.42 : 0.3);
    panel(ctx, x, y, w, h, 'parchment', { seed: 59 });
    chunky(ctx, rv.title || (rv.pet ? 'The egg hatched!' : `${rv.name} opened!`), W / 2, y + 66, 56, { maxWidth: w - 60 });
    if (rv.pet && PETS[rv.pet]) {
      const pk = easeOutBack(clamp((rv.t - 0.25) / 0.4, 0, 1)), pd = PETS[rv.pet];
      glow(ctx, W / 2, y + 220, 160, pd.color || '#ffd23f', 0.5 * pk);
      drawPet(ctx, rv.pet, W / 2, y + 290 - Math.abs(Math.sin(t * 4)) * 14, { h: 150 * pk, frame: 2 });
      text(ctx, `${pd.name}  (+1 copy)`, W / 2, y + 330, { size: 30, color: '#3a2412', sw: 0 });
    }
    if (myth) text(ctx, 'MYTHIC!', W / 2, y + 112, { size: 30, color: '#ff3d5e', gradient: ['#ffd23f', '#ff2a4a'], stroke: '#1a0d06', sw: 5 });
    const gx = W / 2 - (cols * ts + (cols - 1) * gap) / 2;
    rv.items.forEach((it, i) => {
      const st = 0.25 + i * (n > 8 ? 0.1 : 0.18), pk = easeOutBack(clamp((rv.t - st) / 0.3, 0, 1));
      if (pk <= 0) return;
      const ix = gx + (i % cols) * (ts + gap), iy = y + 140 + Math.floor(i / cols) * (ts + 64);
      const rar = it.base ? rarityOf(it) : null;
      ctx.save(); ctx.translate(ix + ts / 2, iy + ts / 2); ctx.scale(pk, pk); ctx.translate(-(ix + ts / 2), -(iy + ts / 2));
      if (rar && rar.tier) glow(ctx, ix + ts / 2, iy + ts / 2, ts, rar.glow, 0.35);
      if (it.rarity === 'mythic') glow(ctx, ix + ts / 2, iy + ts / 2, ts * 1.2, '#ff4a5a', 0.4 + Math.sin(t * 4) * 0.1);
      itemTile(ctx, it, ix, iy, ts, { glowT: t });
      const nm = it.id === GOLD_ID ? `${it.n} Gold Token${it.n > 1 ? 's' : ''}` : it.id === STAR_ID ? `${it.n} Star Token${it.n > 1 ? 's' : ''}` : itemName(it);
      text(ctx, nm, ix + ts / 2, iy + ts + 24, { size: 19, font: 'body', weight: 800, color: rar && rar.tier ? '#3a2412' : INK, sw: 0, maxWidth: ts + gap - 4 });
      if (rar) text(ctx, rar.name, ix + ts / 2, iy + ts + 48, { size: 17, color: rar.tier ? rar.color : INK_SOFT, stroke: rar.tier ? '#1a0d06' : null, sw: rar.tier ? 3 : 0 });
      ctx.restore();
    });
    if (rv.lost) text(ctx, `Bag full: ${rv.lost} item(s) sent to the Mailbox.`, W / 2, y + h - 90, { size: 22, font: 'body', weight: 800, color: '#c2361c', sw: 0 });
    void mythicSparkles;
    pillButton(ctx, 'OK!', W / 2 - 110, y + h - 74, 220, 58, { sel: true, size: 30 });
    ctx.restore();
    void drawShadow;
  }
}

/** "Wooden Box" x3 -> "Wooden Boxes", "Silver Key" -> "Silver Keys", "box" -> "boxes". */
function plural(name, n) {
  if (n === 1) return name;
  if (/(x|s|ch|sh)$/i.test(name)) return name + 'es';
  if (/[^aeiou]y$/i.test(name)) return name.slice(0, -1) + 'ies';
  return name + 's';
}

/** V10: small red padlock badge on a grid tile the chosen hero cannot wear (class / level rule). */
function lockBadge(ctx, x, y) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, 13, 0, Math.PI * 2); ctx.fillStyle = 'rgba(194,54,28,0.92)'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#1a0d06'; ctx.stroke();
  ctx.lineWidth = 2.4; ctx.strokeStyle = '#fff3e0';
  ctx.beginPath(); ctx.arc(x, y - 2, 4.2, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = '#fff3e0'; roundRect(ctx, x - 6, y - 2, 12, 9, 2); ctx.fill();
  ctx.restore();
}
