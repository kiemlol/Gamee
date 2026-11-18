// Codex page builders: list entries + block pages for the five tabs. Everything reads the live data modules
// (heroes / stats / blessings / curses / enemies / biomes / config / pets / shop), so new heroes, monsters and
// cards show up automatically. Built per language (texts are translated with T() at build time).
import { traitEntries } from './codex_traits.js';
import { isJobHero } from '../data/jobs.js';
import { DB_ROW } from '../mtw/db_battle.js';   // the Book lists the database generals only
import { isCopyId } from '../game/hero_copies.js';
import { CAPTIVE_HEROES } from '../data/heroes.js';   // main jobs: one per adventurer, never a random / collectible hero
import { hasDropOverride } from '../data/drops.js';
import { assets } from '../core/assets.js';
import { roundRect, rgba, shade, glow, starPath } from '../core/render.js';
import { HEROES, HERO_ORDER, CLASSES, CLASS_ORDER, heroClass, heroesOfClass } from '../data/heroes.js';
import { classIcon } from './hero_class.js';
import { HERO_BASE, computeStats, STAT_RULES } from '../game/stats.js';
import { BLESSINGS, BLESSING_IDS, BLESSING_CATEGORIES, CATEGORY_COLORS } from '../data/blessings.js';
import { CURSES, CURSE_IDS } from '../data/curses.js';
import { ENEMIES, MINIONS, MARCH_FOES, BOSSES, BOSS_BY_BIOME, ENEMY_TUNING } from '../data/enemies.js';
import { BIOMES, FIGHT_BIOMES } from '../data/biomes.js';
import { FLAG_ZONE, ALTAR, SANITY, DAYNIGHT, V3, REVIVE, COMBAT, DASH, DIFFICULTY, DIFFICULTY_ORDER, NODE_TYPES, QUEST_HEADINGS, FEATHERS,
  ROOM, MAP_COLUMNS, CURSE_TIMER, CURSE_FEATHERS, REROLLS_PER_ACT, PLAYER_COUNT_MULT, BOSS_HP_MULT, MAX_PARTY, PARTY_SCALE, coinRules } from '../data/config.js';
import { PETS, PET_ORDER } from '../data/pets.js';
import { CONSUMABLES, MYTHIC_DROPS } from '../data/items.js';
import * as SHOP from '../data/shop.js';
import { monsterDefense } from '../data/defense.js';
import { cardFace } from '../game/run_ui.js';
import { heroHead, itemTile } from './hub_ui.js';
import { activeProfile, heroUnlocked } from '../game/profile.js';   // V8: Explore heroes locked for this adventurer
import { glyph } from './screens_ui.js';
import { MONSTER_LINES, BOSS_LINES, bossFallback } from './codex_data.js';
import { T, N, F, Page, layoutRich, drawRich, rawText, rawMeasure, fitTitle, pill, spriteInBox, imageInBox, lineH, thai, fmtN, pct,
  INK, INK_SOFT, ACCENT } from './codex_text.js';
// V8 Book collection: Townsfolk tab (NPC2 = the 10 original Explore NPCs) + silhouettes for what is not met / seen yet
import { NPC_ROSTER, TOWN_ORDER, PERKS, BOND_TIERS } from '../data/explore_npcs.js';
import { bondOf, tierOf, hearts, questOf } from '../game/explore_bonds.js';
import { LOCATIONS } from '../data/expeditions.js';
import { itemName, itemIcon } from '../data/items.js';
import { npcPortrait, drawNpc, npcArt, artHeight } from './explore_art.js';
import { seenEnemy, seenBoss } from '../game/seen.js';
import { dropsBlock } from './codex_drops.js';   // V8: Drops grid + item detail card
import { EXPLORE_NPCS } from '../data/config.js';
import { itemEntries, itemPage } from './codex_items.js';   // V8: Items tab (every item + details)
import { petEntries, petThumb } from './codex_pets.js';
import { MTW_RULES, foeDropCells, bossDropCells, MAIN_BOSS_IDS, EXPLORE_BOSS_IDS, WORLD_BOSS_IDS, mtwItemGroups } from './codex_mtw.js';   // the new game's pages (user 2026-11-01)   // Pets tab (every pet: art, stats, how to get it, who wears it)

const TAU = Math.PI * 2;
export const TABS = [
  { id: 'heroes', label: 'Heroes', glyph: 'sword', color: '#ffb84a' },
  ...(EXPLORE_NPCS ? [{ id: 'townsfolk', label: 'NPC', glyph: 'heart', color: '#ff8ab0' }] : []),   // V8: NPC2 (old Explore townsfolk) - hidden with them (2026-10-30)
  { id: 'rules', label: 'Rules', glyph: 'feather', color: '#8fd06a' },
  // (the 'cards' tab - old TK4 blessings / curses - is gone, user 2026-11-01: "card เอาออก")
  { id: 'monsters', label: 'Monsters', glyph: 'skull', color: '#c08aff' },
  { id: 'bosses', label: 'Bosses', glyph: 'flame', color: '#ff7a5a' },
  { id: 'items', label: 'Items', glyph: 'shield', color: '#5ab8ff' },   // V8: every item in the game
  { id: 'pets', label: 'Pets', glyph: 'paw', color: '#7fe0b0' },   // every pet (data/pets.js)
  { id: 'traits', label: 'Traits', glyph: 'star', color: '#ffd76a' },   // every former job + personality (scenes/codex_traits.js)
];
const PRIM = [['str', 'STR', '#d8402e'], ['agi', 'AGI', '#2f9a3c'], ['int', 'INT', '#2a6ad0'], ['luk', 'LUK', '#b8860b']];
const SHEET = [['hp', 'MaxHP', (v) => String(Math.round(v))], ['atk', 'Damage', (v) => String(Math.round(v))], ['matk', 'M.Dmg', (v) => String(Math.round(v))],
  ['def', 'Armor', (v) => String(Math.round(v))], ['mdef', 'M.Def', (v) => String(Math.round(v))], ['spd', 'SPD', (v) => String(Math.round(v))],
  ['aspd', 'ASPD', (v) => v.toFixed(2) + 's'], ['lucky', 'LUCKY', (v) => Math.round(v) + '%'], ['lds', 'LDS', (v) => v.toFixed(2)], ['crit', 'CRIT', (v) => Math.round(v * 100) + '%']];

// ------------------------------------------------------------------ small block constructors
const H = (text, o = {}) => Object.assign({ k: 'h', text: T(text) }, o);
const Pp = (text, o = {}) => Object.assign({ k: 'p', text: T(text) }, o);
const NOTE = (text) => ({ k: 'p', text: T(text), size: 20, italic: true, color: INK_SOFT });
const BUL = (items, o = {}) => Object.assign({ k: 'bul', items: items.filter(Boolean).map(T) }, o);
const lazy = () => { const c = {}; return (ctx, key, str, w, size, o) => (c[key] || (c[key] = layoutRich(ctx, str, w, size, o || {}))); };

/** Ribbon banner on a page head: name (chunky), sub line, pills. Returns the y after the pills. */
function nameplate(ctx, x, y, w, name, sub, pills) {
  fitTitle(ctx, name, x, y + 40, 70, w);
  if (sub) rawText(ctx, sub, x, y + 98, { size: 27, weight: 800, color: INK_SOFT, maxWidth: w });
  let px = x;
  const py = sub ? y + 146 : y + 106;
  for (const p of pills || []) { if (!p) continue; px += pill(ctx, p.label, px, py, { size: 21, h: 36, color: p.color, icon: p.icon }) + 10; }
  return py + 24;
}
function artPlate(ctx, x, y, w, h, color) {
  const g = ctx.createRadialGradient(x + w / 2, y + h * 0.62, 10, x + w / 2, y + h * 0.62, Math.max(w, h) * 0.62);
  g.addColorStop(0, rgba(color, 0.42)); g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = 'rgba(70,40,16,0.10)'; roundRect(ctx, x, y, w, h, 22); ctx.fill();
  ctx.fillStyle = g; roundRect(ctx, x, y, w, h, 22); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = rgba(shade(color, -0.4), 0.55); roundRect(ctx, x, y, w, h, 22); ctx.stroke();
  ctx.fillStyle = rgba(color, 0.22); ctx.beginPath(); ctx.ellipse(x + w / 2, y + h - 22, w * 0.36, 16, 0, 0, TAU); ctx.fill();
}

// ================================================================== HEROES
let CODEX_PROFILE = null;
/** V8: the adventurer the Codex is opened for (codex.js enter): Explore heroes they have not recruited show a lock. */
export function setCodexProfile(p) { CODEX_PROFILE = p || null; }
/** The adventurer the Book reads (bonds, unlocks, monsters seen). */
function prof() { let p = CODEX_PROFILE; try { if (!p) p = activeProfile(globalThis.__game); } catch (e) { p = null; } return p || null; }
const SIL_PLATE = '#3a4680';   // art plate colour behind a silhouette
const SIL_BG = '#aab2d6';      // list thumbnail background behind a silhouette
/** V8: an Explore / Battle Pass hero this adventurer has not unlocked yet (silhouette, "???", class badge only). */
function heroLocked(id) { void id; return false; }   // (2026-11-01: the Book shows the database, never the player's unlocks)
const LOCK_HINT = { explore: 'Meet them in Explore', battlepass: 'Unlock in the Battle Pass' };
function heroEntries() {
  // ONLY THE DATABASE GENERALS (user 2026-11-01: "หน้านี้แสดงผลแค่ ในฐานข้อมูลเท่านั้น ทำไมมีตัวซ้ำๆ"): a heroes_db row (DB_ROW), never a
  // player's copy (id~N), a captive alt (cap_*), the old non-database heroes or the player's own job hero (user 2026-11-01: "หน้า book / heroes
  // แสดงผลแค่ในฐานข้อมูล ไม่ต้องดึงของผู้เล่นมา" - nothing of the player: no job hero, no locks)
  // in database order C001 -> the last row (user 2026-11-01: "ให้เรียกลำดับจาก c001-c สุดท้าย")
  return HERO_ORDER.filter((id) => HEROES[id] && !isCopyId(id) && !CAPTIVE_HEROES[id] && !isJobHero(id) && !!DB_ROW[id])
    .sort((a, b) => parseInt(String(DB_ROW[a]).slice(1), 10) - parseInt(String(DB_ROW[b]).slice(1), 10)).map((id) => {
    const h = HEROES[id];
    const c = heroClass(id);
    if (heroLocked(id)) return { id, label: '???', sub: T(LOCK_HINT[h.unlock]), subColor: '#b0401a', cls: c && c.id, thumb: { kind: 'hero', id, sil: true }, color: SIL_PLATE, build: () => lockedHeroPage(id) };
    return { id, label: N(h.name), sub: c ? `${T(h.title)}  ·  ${T(c.name)}` : T(h.title), thumb: { kind: 'hero', id }, color: h.color || '#ffd23f', build: () => heroPage(id) };
  });
}
function abilityChips(slot, s, h) {
  const out = [];
  if (!s) return out;
  if (slot === 'basic') {
    if (s.dmg != null) out.push({ label: T(`Damage ${s.dmg}`), color: '#a0402a' });
    if (s.rate != null) out.push({ label: T(`Every ${fmtN(s.rate)} s`), color: '#6a4a9a' });
    if (s.range != null) out.push({ label: T(`Range ${s.range} px`), color: '#3a6a8a' });
    if (s.pierce) out.push({ label: T(`Pierces ${s.pierce}`), color: '#3a7a4a' });
  } else if (slot === 'skill') {
    const cd = s.cd != null ? s.cd : h.skillCd;
    if (cd != null) out.push({ label: T(`Cooldown ${fmtN(cd)} s`), color: '#2a6ad0' });
  } else out.push({ label: T('Charges from damage, kills and flag captures'), color: '#c0832a' });
  return out;
}
function lockedHeroPage(id) {
  const h = HEROES[id], cls = heroClass(id), bp = h.unlock === 'battlepass';
  const head = {
    k: 'head', h: 430, draw(ctx, x, y, w, t) {
      artPlate(ctx, x, y, 380, 420, SIL_PLATE);
      spriteInBox(ctx, `heroes/${id}`, x + 20, y + 26, 340, 370, t, { off: 0.3, sil: true });
      if (cls) classIcon(ctx, cls.id, x + 52, y + 54, 76);
      const rx = x + 410, rw = w - 410;
      const y2 = nameplate(ctx, rx, y, rw, '???', T(LOCK_HINT[h.unlock]), [
        cls && { label: T(cls.name), color: cls.color, icon: cls.glyph },
        { label: bp ? T('BATTLE PASS') : T('EXPLORE'), color: bp ? '#c0832a' : '#c2461c', icon: bp ? 'star' : 'eye' },
      ]);
      const ll = layoutRich(ctx, T('A hero you have not met yet. Their skills, stats and story stay hidden until they join you.'), rw, 24, { italic: true });
      drawRich(ctx, ll, rx, y2 + 14, lineH(24), 24, { italic: true, color: INK_SOFT });
    },
  };
  return new Page([
    head,
    bp ? { k: 'feat', icon: { glyph: 'star', color: '#c0832a' }, iconSize: 92, title: T('Battle Pass hero'), tag: [{ label: T('BATTLE PASS'), color: '#c0832a' }],
      text: T('Unlock this hero through the Battle Pass. Until then the hero does not join the camp or the party picker.'), card: '#c0832a' }
      : { k: 'feat', icon: { art: 'icons/hero_lock', glyph: 'eye', color: '#c2461c' }, iconSize: 92, title: T('Explore hero'), tag: [{ label: T('EXPLORE'), color: '#c2461c' }],
        text: T('Meet them in Explore: play their Hero Tale (Explore > Story > Hero Tales), then reach 100% Bonds and "Recruit to party".'), card: '#c2461c' },
  ]);
}
function heroPage(id) {
  const h = HEROES[id], cs = computeStats(id), base = HERO_BASE[id] || {};
  const magic = cs.dmgType === 'magic', col = h.color || '#ffd23f';
  const cls = heroClass(id);
  const L = lazy();
  const trait = h.trait || {};
  const head = {
    k: 'head', h: 430, draw(ctx, x, y, w, t) {
      artPlate(ctx, x, y, 380, 420, col);
      glow(ctx, x + 190, y + 250, 210, h.lightColor || col, 0.16);
      spriteInBox(ctx, `heroes/${id}`, x + 20, y + 26, 340, 370, t, { off: 0.3 });
      if (cls) classIcon(ctx, cls.id, x + 52, y + 54, 76);
      const rx = x + 410, rw = w - 410;
      const y2 = nameplate(ctx, rx, y, rw, N(h.name).toUpperCase(), `${T(h.title)}  ·  ${T(h.role)}`, [
        cls && { label: T(cls.name), color: cls.color, icon: cls.glyph },
        { label: magic ? T('MAGIC') : T('PHYSICAL'), color: magic ? '#7a4ad0' : '#c0502a', icon: magic ? 'star' : 'sword' },
        { label: base.ranged ? T('RANGED') : T('CLOSE RANGE'), color: '#3a6a8a', icon: base.ranged ? 'eye' : 'shield' },
        { label: `HP ${cs.hp}`, color: '#3a8a4a', icon: 'heart' },
        { label: `SPD ${Math.round(cs.spd)}`, color: '#8a6a2a', icon: 'feather' },
      ]);
      // trait box
      const tl = L(ctx, 'trait', T(trait.desc || ''), rw - 110, 24);
      const th = 60 + tl.length * lineH(24);
      ctx.fillStyle = 'rgba(255,200,60,0.16)'; roundRect(ctx, rx, y2, rw, th, 16); ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(184,134,11,0.6)'; ctx.stroke();
      ctx.save(); ctx.translate(rx + 46, y2 + th / 2); ctx.rotate(t * 0.4); starPath(ctx, 0, 0, 30, 0.45, 5); ctx.fillStyle = '#ffd23f'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#7a5a0a'; ctx.stroke(); ctx.restore();
      rawText(ctx, `${T('Trait')}: ${T(trait.name || '')}`, rx + 92, y2 + 28, { size: 26, font: 'display', color: '#7a5208' });
      drawRich(ctx, tl, rx + 92, y2 + 46, lineH(24), 24, { color: INK });
      const dl = L(ctx, 'desc', T(h.desc || ''), rw, 22, { italic: true });
      drawRich(ctx, dl.slice(0, 3), rx, y2 + th + 12, lineH(22), 22, { italic: true, color: INK_SOFT });
    },
  };
  const ab = (slot, icon, tag, tagColor, name, desc) => ({
    k: 'feat', icon, iconSize: 92, title: T(name || ''), tag: [{ label: T(tag), color: tagColor }].concat(slot === 'skill' ? [] : []),
    text: T(desc || ''), chips: abilityChips(slot, h.stats && h.stats[slot], h), card: col,
  });
  const icons = h.icons || {};
  const sheetCells = SHEET.map(([k, label, fmt]) => ({ label, value: fmt(cs[k] || 0) }));
  return new Page([
    head,
    H('Abilities', { glyph: 'star' }),
    ab('basic', { glyph: magic ? 'star' : 'sword', color: col, bg: shade(col, -0.55) }, 'BASIC ATTACK', '#7a4a22', h.basicName, h.basicDesc),
    ab('skill', { art: icons.skill || `icons/${id}_skill`, glyph: 'flame', color: col }, 'SKILL', '#2a6ad0', h.skillName, h.skillDesc),
    ab('ult', { art: icons.ult || `icons/${id}_ult`, glyph: 'sun', color: '#ffd23f' }, 'ULTIMATE', '#c0832a', h.ultName, h.ultDesc),
    h.pip && { k: 'feat', icon: { art: 'pets/pip_3', glyph: 'feather', color: '#ffd23a' }, iconSize: 92, title: T('Hero companion: Pip'), tag: [{ label: T('Feathered Partner'), color: '#3a8a4a' }],
      text: T(`Pip shoots a glowing pellet every ${h.pip.rate} s at the nearest monster within ${h.pip.range} px: ${h.pip.dmg} dmg, scaling with Milo's ATK.`) + '\n' +
        T('Pip is not a pet: Milo can still take one of your pets along. Pip also joins when Milo is a hero ally, a summon or a spirit.'), card: col },
    // V10: Barley's shiba Kuri (companion type 'shiba', abilities_barley.js)
    h.companion && h.companion.type === 'shiba' && { k: 'feat', icon: { art: 'pets/kuri_0', glyph: 'heart', color: '#e8a040' }, iconSize: 92, title: T('Hero companion: Kuri'), tag: [{ label: T('Loyal Shiba'), color: '#3a8a4a' }],
      text: T('Kuri follows Barley everywhere, bites the monsters next to him and takes a quarter of every hit on Barley into his own HP.') + '\n' +
        T('Knocked out, Kuri gets back up after a short nap. Kuri is not a pet: Barley can still take one of your pets along.'), card: col },
    // MAIN JOB MERCHANT: the chihuahua Lucky (brown, flat cap) / Cola (black-and-white, tassel hood)
    h.companion && h.companion.type === 'chihuahua' && { k: 'feat', icon: { art: 'pets/lucky_0', glyph: 'heart', color: '#ffd8a0' }, iconSize: 92, title: T('Hero companions: Lucky & Cola'), tag: [{ label: T('Chihuahua'), color: '#3a8a4a' }],
      text: T('Lucky (brown, with the flat-cap look) or Cola (black-and-white, with the tassel-hood look) follows the Merchant, nips the monsters nearby and yips to distract one every few seconds.') + '\n' +
        T('Knocked out, the pup gets back up after a short nap. It is not a pet: the Merchant can still take one of your pets along.'), card: col },
    // V10: Nils' polar cub Tofu (companion type 'polarcub', abilities_nils.js)
    h.companion && h.companion.type === 'polarcub' && { k: 'feat', icon: { art: 'pets/tofu_0', glyph: 'heart', color: '#cfeaff' }, iconSize: 92, title: T('Hero companion: Tofu'), tag: [{ label: T('Polar Cub'), color: '#3a8a4a' }],
      text: T('Tofu follows Nils everywhere, bites the monsters next to him and takes part of every hit on Nils. When Nils is in danger, Tofu stands up and guards him.') + '\n' +
        T('Knocked out, Tofu gets back up after a short nap. Tofu is not a pet: Nils can still take one of your pets along.'), card: col },
    // V5.1: heroes with an unlock rule (Liu Bei: Battle Pass)
    h.unlock === 'explore' && { k: 'feat', icon: { art: 'icons/hero_lock', glyph: 'eye', color: '#c2461c' }, iconSize: 92, title: T('Explore hero'), tag: [{ label: T('EXPLORE'), color: '#c2461c' }],
      text: `Meet ${N(h.name)} in Explore: play their Hero Tale (Explore > Story > Hero Tales), then reach 100% Bonds and "Recruit to party". Until then the hero does not join the camp or the party picker.`, card: col },
    h.unlock === 'battlepass' && { k: 'feat', icon: { glyph: 'star', color: '#c0832a' }, iconSize: 92, title: T('Battle Pass hero'), tag: [{ label: T('BATTLE PASS'), color: '#c0832a' }],
      text: T('Locked at first: unlock this hero through the Battle Pass. Until then the hero does not join the camp or the party picker.'), card: col },
    H('Base stats (level 1)', { glyph: 'shield' }),
    { k: 'bars', items: PRIM.map(([k, label, c]) => ({ label, value: base[k] || 0, max: 12, color: c, text: String(base[k] || 0), labelColor: c })), labelW: 90, valueW: 70, rowH: 40 },
    {
      k: 'head', h: 168, draw(ctx, x, y, w) {
        const cw = w / 5;
        sheetCells.forEach((c, i) => {
          const cx = x + (i % 5) * cw, cy = y + Math.floor(i / 5) * 84;
          ctx.fillStyle = i % 2 ? 'rgba(120,80,30,0.08)' : 'rgba(120,80,30,0.14)'; roundRect(ctx, cx + 4, cy + 4, cw - 8, 76, 12); ctx.fill();
          rawText(ctx, c.label, cx + cw / 2, cy + 24, { size: 20, weight: 800, color: INK_SOFT, align: 'center' });
          rawText(ctx, c.value, cx + cw / 2, cy + 56, { size: 32, font: 'display', color: INK, align: 'center' });
        });
      },
    },
    NOTE(`Level 1 with no gear. Every level gives +${STAT_RULES.apPerLevel} AP to raise STR, AGI, INT or LUK in the Heroes tent.`),
  ]);
}

// ================================================================== TOWNSFOLK (V8: NPC2 - the 10 original Explore NPCs)
/** Bond state of a townsfolk for the Book's adventurer (null = no adventurer / no Explore save yet = not met). */
function bondFor(id) { const p = prof(); if (!p || !p.expedition) return null; try { return bondOf(p, id); } catch (e) { return null; } }
function homeName(id) { const L = LOCATIONS[NPC_ROSTER[id].home]; return L ? L.name : '???'; }
const hintOf = (id) => F('Somewhere around {place}...', { place: N(homeName(id)) });
function heartIcon(ctx, x, y, s, full) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 20, s / 20);
  ctx.beginPath(); ctx.moveTo(0, 7);
  ctx.bezierCurveTo(-12, -2, -8, -12, 0, -6); ctx.bezierCurveTo(8, -12, 12, -2, 0, 7);
  ctx.fillStyle = full ? '#ff5a7a' : 'rgba(90,58,28,0.22)'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = full ? '#5a0a1a' : 'rgba(90,58,28,0.45)'; ctx.stroke();
  ctx.restore();
}
function townEntries() {
  const met = TOWN_ORDER.filter((id) => { const b = bondFor(id); return b && b.met; }).length;
  const out = [{ id: 'about', label: T('Bonds & Perks'), sub: T('How townsfolk work'), thumb: { kind: 'icon', art: null, glyph: 'heart' }, color: '#ff8ab0', build: townAboutPage }];
  out.push({ header: true, label: F('Met {a} / {b}', { a: met, b: TOWN_ORDER.length }), color: '#a0406a' });
  for (const id of TOWN_ORDER) {
    const Nn = NPC_ROSTER[id], b = bondFor(id);
    if (!Nn) continue;
    if (!b || !b.met) { out.push({ id, label: '???', sub: hintOf(id), subColor: INK_SOFT, thumb: { kind: 'npc', id, sil: true }, color: SIL_PLATE, build: () => townPage(id) }); continue; }
    out.push({ id, label: N(Nn.name), sub: b.recruited ? T('IN CAMP') : T(Nn.title), subColor: b.recruited ? '#2a7a2a' : null, thumb: { kind: 'npc', id }, color: Nn.color || '#ffd890', build: () => townPage(id) });
  }
  return out;
}
function townAboutPage() {
  return new Page([
    H('NPC', { glyph: 'heart', color: '#a0406a' }),
    Pp('The **townsfolk** are the people of the Frontier Wilds. They cannot fight, but good friends move into your camp and help every trip.'),
    H('Bonds', { glyph: 'heart' }),
    BUL([
      'Meet them on Explore trips (NPC encounters) or in the story. Until then their page shows only a shadow and a hint.',
      'Talk to them once a day, give gifts of materials they like and do their favours to raise your **bond** (0-100%).',
      'Every 20% is one heart. Answers they like on a trip help too.',
    ]),
    { k: 'chips', items: BOND_TIERS.map((bt) => ({ label: `${T(bt.name)} ${bt.min}%`, color: shade(bt.color, -0.35), icon: 'heart' })) },
    H('Inviting', { glyph: 'plus' }),
    Pp('At **100%** you can invite them to live in your camp (Explore > Bonds). They wander around the camp and chat with your heroes.', { box: '#3a8a3a' }),
    H('Perks', { glyph: 'star' }),
    Pp('Every townsfolk living in the camp gives a small **perk** to every new trip: more Gold Tokens, more finds, faster healing and more. Their page shows it once they are IN CAMP.'),
  ]);
}
function townPage(id) {
  const Nn = NPC_ROSTER[id], b = bondFor(id), met = !!(b && b.met), p = prof();
  const col = met ? Nn.color || '#ffd890' : SIL_PLATE;
  const L = lazy();
  const art = npcArt(id), ah = artHeight(art);
  const drawArt = (ctx, x, y, t) => {
    artPlate(ctx, x, y, 380, 420, col);
    drawNpc(ctx, id, x + 190, y + 396, { h: 340 * ah / 146, sil: !met, shadow: met, frame: 0, sy: 1 + Math.sin(t * 2.2) * 0.012 });
  };
  if (!met) {
    return new Page([{
      k: 'head', h: 430, draw(ctx, x, y, w, t) {
        drawArt(ctx, x, y, t);
        const rx = x + 410, rw = w - 410;
        const y2 = nameplate(ctx, rx, y, rw, '???', hintOf(id), [{ label: T('NOT MET YET'), color: '#5a5a7a', icon: 'eye' }]);
        const ll = L(ctx, 'u', T('You have not met this person yet. Meet them on an Explore trip (an NPC encounter) or in the story.'), rw, 24, { italic: true });
        drawRich(ctx, ll, rx, y2 + 14, lineH(24), 24, { italic: true, color: INK_SOFT });
      },
    }]);
  }
  const tier = tierOf(b.pts);
  const head = {
    k: 'head', h: 430, draw(ctx, x, y, w, t) {
      drawArt(ctx, x, y, t);
      const rx = x + 410, rw = w - 410;
      const y2 = nameplate(ctx, rx, y, rw, N(Nn.name), T(Nn.title), [
        b.recruited ? { label: T('IN CAMP'), color: '#2e8a3a', icon: 'heart' } : null,
        { label: T(tier.name), color: shade(tier.color, -0.4), icon: 'heart' },
        { label: N(homeName(id)), color: '#7a5a3a', icon: 'star' },
      ]);
      // hearts + bond bar
      const hy = y2 + 30, n = hearts(b.pts);
      for (let i = 0; i < 5; i++) heartIcon(ctx, rx + 18 + i * 40, hy, 32, i < n);
      rawText(ctx, `${b.pts}%`, rx + 222, hy + 2, { size: 30, font: 'display', color: '#a0304a' });
      const bx = rx + 310, bw = rw - 310, by = hy - 11;
      ctx.fillStyle = 'rgba(90,58,28,0.2)'; roundRect(ctx, bx, by, bw, 22, 11); ctx.fill();
      if (b.pts > 0) { const g = ctx.createLinearGradient(bx, 0, bx + bw, 0); g.addColorStop(0, '#ff9ac0'); g.addColorStop(1, '#ff4a7a'); ctx.fillStyle = g; roundRect(ctx, bx, by, Math.max(22, bw * b.pts / 100), 22, 11); ctx.fill(); }
      ctx.lineWidth = 2; ctx.strokeStyle = '#5a2a1a'; roundRect(ctx, bx, by, bw, 22, 11); ctx.stroke();
      // backstory (shrinks to fit the space next to the art)
      const top = hy + 36, room = y + 424 - top;
      let sz = 23, sl = L(ctx, 's23', T(Nn.story), rw, sz);
      for (const k of [21, 19, 17]) { if (sl.length * lineH(sz) <= room) break; sz = k; sl = L(ctx, 's' + k, T(Nn.story), rw, sz); }
      drawRich(ctx, sl.slice(0, Math.max(1, Math.floor(room / lineH(sz)))), rx, top, lineH(sz), sz, { color: INK });
    },
  };
  const blocks = [head];
  blocks.push(H('Liked gifts', { glyph: 'heart' }));
  blocks.push({ k: 'grid', cols: 3, artH: 84, cells: Nn.likes.map((m) => ({ art: itemIcon(m), glyph: 'star', color: '#a0406a', title: T(itemName(m)), text: '' })) });
  blocks.push(NOTE('A gift is 3 of a liked material (Explore > Bonds), up to 2 gifts a day.'));
  blocks.push(H('Current favour', { glyph: 'feather' }));
  let qi = null;
  try { qi = questOf(p, id); } catch (e) { qi = null; }
  if (!qi || qi.state === 'complete' || !qi.quest) blocks.push(Pp('All favours done!', { box: '#3a8a3a' }));
  else {
    const q = qi.quest, loc = q.loc && LOCATIONS[q.loc] ? N(LOCATIONS[q.loc].name) : '';
    const goal = q.type === 'bring' ? `${T(itemName(q.item))} ${Math.min(qi.have, qi.need)} / ${qi.need}` : q.type === 'explore' ? `${T('Explore')}: ${loc}` : `${T('Win a fight at')} ${loc}`;
    blocks.push({ k: 'feat', icon: { glyph: qi.state === 'ready' ? 'star' : 'feather', color: '#c88a1a' }, iconSize: 72, title: `${T('Favour')} ${qi.index + 1} / ${Nn.quests.length}`,
      tag: qi.state === 'ready' ? [{ label: T('READY'), color: '#2e8a3a' }] : [], text: `${T(q.text)}\n**${goal}**`, card: '#c88a1a', size: 22 });
  }
  blocks.push(H('Camp perk', { glyph: 'star' }));
  const perk = PERKS[Nn.perk];
  if (b.recruited && perk) blocks.push({ k: 'feat', icon: { glyph: 'heart', color: '#2e8a3a', bg: '#1e4a24' }, iconSize: 72, title: T(perk.name), tag: [{ label: T('IN CAMP'), color: '#2e8a3a' }], text: T(Nn.perk === 'trade' ? 'Lives in your camp. Trade with them once a day (Explore > Bonds).' : 'Lives in your camp. This perk applies to every new trip.'), card: '#2e8a3a', size: 22 });
  else blocks.push(Pp(b.pts >= 100 ? 'Invite them to your camp (Explore > Bonds) to unlock their perk!' : 'Reach 100% bond and invite them to your camp to unlock their perk.', { box: '#8a6a3a' }));
  return new Page(blocks);
}

// ================================================================== RULES
const FLAG_INFO = {
  green: { name: 'GREEN - MEND', color: '#3a9a4a', text: () => `Heals **${pct(FLAG_ZONE.healPct)} max HP** every ${FLAG_ZONE.healEvery} s.` },
  blue: { name: 'BLUE - HASTE', color: '#2a6ad0', text: () => `Skill and dash cooldowns recharge faster (**x${FLAG_ZONE.cdMul}**).` },
  red: { name: 'RED - FURY', color: '#c8302a', text: () => `**+${pct(FLAG_ZONE.redDmg - 1)} damage** for ranged and magic heroes.` },
  yellow: { name: 'YELLOW - SPIRIT', color: '#c89a0a', text: () => 'The first yellow capture of a room summons a **Spirit Ally**: a hero who is not in your party.' },
};
function phaseLines(ph) {
  const out = [];
  const up = (v) => pct(v - 1);
  if (ph.heroSpeed) out.push(`Heroes +${up(ph.heroSpeed)} speed`);
  if (ph.enemySpeed) out.push(`Monsters +${up(ph.enemySpeed)} speed`);
  if (ph.enemyDmg) out.push(`Monsters +${up(ph.enemyDmg)} damage`);
  if (ph.enemyHp) out.push(`Monsters +${up(ph.enemyHp)} HP`);
  if (ph.expMul) out.push(`EXP x${ph.expMul}`);
  if (ph.featherMul) out.push(`Silver Tokens x${ph.featherMul}`);
  if (ph.drain) out.push('Courage drains outside flag zones');
  else if (ph.id === 'dawn') out.push(`Heals ${pct(DAYNIGHT.dawnHeal)} HP and refills Courage`);
  else out.push('Courage regenerates');
  if (ph.wisps) out.push('Shadow wisps join the fight');
  if (ph.dur > 0) out.push(`Lasts ${ph.dur} s`);
  else out.push(ph.id === 'eclipse' ? 'Always in the Eclipse Rift' : 'Lasts the whole room');
  return out.map(T).join('\n');
}
function formulaHead(rows) {
  return {
    k: 'head', h: rows.length * 74 + 6, draw(ctx, x, y) {
      rows.forEach((r, i) => {
        let cx = x + 10; const cy = y + 36 + i * 74;
        for (const part of r) {
          if (part.op) { rawText(ctx, part.op, cx + 18, cy, { size: 40, font: 'display', color: INK_SOFT, align: 'center' }); cx += 40; continue; }
          const w = Math.max(120, rawMeasure(ctx, part.v, 30, 'display') + 40);
          ctx.fillStyle = part.color; roundRect(ctx, cx, cy - 30, w, 60, 14); ctx.fill();
          ctx.lineWidth = 3; ctx.strokeStyle = shade(part.color, -0.5); ctx.stroke();
          rawText(ctx, part.v, cx + w / 2, cy - 6, { size: 30, font: 'display', color: '#fff8e6', align: 'center' });
          rawText(ctx, part.l, cx + w / 2, cy + 19, { size: 16, weight: 800, color: 'rgba(255,248,230,0.85)', align: 'center' });
          cx += w + 8;
        }
      });
    },
  };
}
function livesHead() {
  const heart = (ctx, x, y, s, lost) => {
    const id = lost ? 'icons/life_skull' : 'icons/life_heart';
    if (assets.has(id)) imageInBox(ctx, id, x - s / 2, y - s / 2, s, s);
    else glyph(ctx, lost ? 'skull' : 'heart', x, y, s * 0.9, lost ? '#4a3a3a' : '#e0303a');
  };
  return {
    k: 'head', h: 200, draw(ctx, x, y, w) {
      const states = [[0, 0, T('Ready')], [0, 1, T('1st fall: downed, can be revived')], [1, 1, T('2nd fall: OUT for this run')]];
      const cw = w / 3;
      states.forEach(([a, b, label], i) => {
        const cx = x + cw * i + cw / 2;
        ctx.fillStyle = i === 2 ? 'rgba(80,30,30,0.13)' : 'rgba(120,80,30,0.10)'; roundRect(ctx, cx - cw / 2 + 8, y, cw - 16, 190, 16); ctx.fill();
        heart(ctx, cx - 44, y + 66, 76, !!a); heart(ctx, cx + 44, y + 66, 76, !!b);
        const lines = layoutRich(ctx, label, cw - 40, 22, {});
        drawRich(ctx, lines, cx, y + 120, lineH(22), 22, { align: 'center', color: i === 2 ? '#8a1a1a' : INK });
        if (i < 2) { ctx.fillStyle = INK_SOFT; ctx.beginPath(); ctx.moveTo(x + cw * (i + 1) - 10, y + 56); ctx.lineTo(x + cw * (i + 1) + 10, y + 66); ctx.lineTo(x + cw * (i + 1) - 10, y + 76); ctx.fill(); }
      });
    },
  };
}
function cardPairHead() {
  return {
    k: 'head', h: 300, draw(ctx, x, y, w) {
      const bd = BLESSINGS[BLESSING_IDS[0]], cd = CURSES[CURSE_IDS[0]];
      const cw = 190, ch = 281;
      for (const [i, def, kind] of [[0, bd, 'blessing'], [1, cd, 'curse']]) {
        if (!def) continue;
        const cx = x + w / 2 + (i ? 30 : -30 - cw), img = cardFace(def, kind, 1, cw, ch);
        glow(ctx, cx + cw / 2, y + ch / 2, 200, i ? '#ff5a4a' : '#ffd27a', 0.18);
        ctx.save(); ctx.translate(cx + cw / 2, y + 8 + ch / 2); ctx.rotate(i ? 0.05 : -0.05);
        if (img) ctx.drawImage(img, -cw / 2, -ch / 2, cw, ch);
        ctx.restore();
      }
    },
  };
}
const RULES = [
  { id: 'flags', title: 'Flags', icon: { art: 'props/flag_green', glyph: 'star' }, build: () => [
    H('Capture the flags', { glyph: 'star' }),
    Pp(`Hold **Interact** within ${ALTAR.prayRange} px of a flag to CAPTURE it: ${ALTAR.prayTime[0]} s alone, ${ALTAR.prayTime[ALTAR.prayTime.length - 1]} s with ${ALTAR.prayTime.length} heroes. A monster within ${ALTAR.contestRange} px pauses the capture (CONTESTED).`),
    { k: 'grid', cols: 4, artH: 150, cells: ['green', 'blue', 'red', 'yellow'].map((c) => ({ art: `props/flag_${c}`, glyph: 'star', color: FLAG_INFO[c].color, title: T(FLAG_INFO[c].name), text: T(FLAG_INFO[c].text()) })) },
    Pp(`A captured flag makes a zone (radius ${ALTAR.baseRadius} px). Every hero inside gets its effect and regains Courage.`),
    H('Hold', { glyph: 'shield' }),
    Pp(`Monsters next to an unguarded flag drain its **Hold** (${ALTAR.holdDrain} per second each). At 0 the flag FALLS back to grey. Stand near it or hold Interact to restore it.`),
    Pp('Flags give no light: night stays dark, but their zones still protect your Courage.', { box: '#3a9a4a' }),
  ] },
  { id: 'daynight', title: 'Day & Night', icon: { art: 'icons/time_day', glyph: 'sun' }, build: () => {
    const ph = DAYNIGHT.phases, st = DAYNIGHT.start, tot = Object.values(st).reduce((a, b) => a + b, 0) || 1;
    return [
      H('Time of day', { glyph: 'sun' }),
      Pp(`Every room starts at a random time of day: Day ${pct(st.day / tot)}, Dusk ${pct(st.dusk / tot)}, Night ${pct(st.night / tot)}, Blood Moon ${pct(st.bloodmoon / tot)}. Time moves on while you fight: Day > Dusk > Night > Dawn > Day...`),
      { k: 'grid', cols: 3, artH: 96, cells: ['day', 'dusk', 'night', 'dawn', 'bloodmoon', 'eclipse'].filter((k) => ph[k]).map((k) => ({
        art: ph[k].icon, glyph: k === 'day' ? 'sun' : 'eye', color: shade(ph[k].color, k === 'day' ? -0.45 : 0), title: T(ph[k].name), text: phaseLines(ph[k]) })) },
      NOTE('The Eclipse Rift (the last act) is always in Eclipse. Blood Moon and Eclipse never change during a room.'),
    ];
  } },
  { id: 'courage', title: 'Courage', icon: { art: 'icons/sanity_eye', glyph: 'eye' }, build: () => [
    H('Courage', { glyph: 'eye' }),
    Pp(`Every hero has **Courage** (0-${SANITY.max}). By day it regenerates (+${SANITY.dayRegen}/s). At Night, Blood Moon and Eclipse it drains ${Math.abs(SANITY.nightDrain)}/s outside captured flag zones.`),
    Pp(`Inside a captured flag zone or real light (Rosa's Sanctuary, Lisa's burning ground, Sora's starlit field, Thorgar's keg fire, Milo's Golden Rain, the campfire) it refills +${SANITY.inLight}/s.`),
    BUL([
      `Below ${SANITY.dread}: **DREAD** - you deal ${pct(1 - SANITY.dreadDmg)} less damage.`,
      `At 0: **FEAR** - you lose ${pct(SANITY.fearHpPerSec)} max HP every second until you find light.`,
      'Shadow wisps and some bosses drain Courage with their hits.',
      'Healing Pulse (Rosa) and Dawn restore Courage.',
    ]),
  ] },
  { id: 'stats', title: 'Stats', icon: { glyph: 'sword' }, build: () => {
    const R = STAT_RULES;
    return [
      H('Primary stats', { glyph: 'sword' }),
      Pp('Every hero has four primary stats: class base + AP you spend + gear + pet.'),
      { k: 'table', cols: [0.18, 0.82], head: true, boldFirst: true, rows: [
        [T('Stat'), T('Each point gives')],
        ['**STR**', T(`ATK +${R.atkPerStr}, HP +${R.hpPerStr}, DEF +${R.defPerStr}, M.DEF +${R.mdefPerStr}`)],
        ['**AGI**', T(`SPD +${R.spdPerAgi}; every 10 AGI: ASPD -${R.aspdPer10Agi} s`)],
        ['**INT**', T(`M.ATK +${R.matkPerInt}, M.DEF +${R.mdefPerInt}, SPD +${R.spdPerInt}`)],
        ['**LUK**', T(`LUCKY +${R.luckyPerLuk}, LDS +${R.ldsPerLuk}`)],
      ] },
      H('Derived stats', { glyph: 'shield' }),
      { k: 'table', cols: [0.18, 0.82], boldFirst: true, rows: [
        ['**HP**', T('Health. At 0 you fall (see Two Strikes).')],
        ['**ATK**', T('Power of physical heroes (Bram, Brakka, Fen, Garrick).')],
        ['**M.ATK**', T('Power of magic heroes.')],
        ['**DEF**', T('Blocks physical hits (melee, arrows, thrown weapons).')],
        ['**M.DEF**', T('Blocks magic hits (spells, orbs, breath, elements).')],
        ['**SPD**', T('Move speed in pixels per second.')],
        ['**ASPD**', T('Seconds between basic attacks - LOWER is FASTER.')],
        ['**LUCKY**', T(`Chance to dodge a monster hit (max ${R.luckyMax}%).`)],
        ['**LDS**', T('Party power: every full LDS point opens 1 more party slot in Loadouts and PvP (3 + LDS, max 8). Summons come only from +1 Summon items.')],
        ['**CRIT**', T(`Critical hit chance (${pct(COMBAT.critChance)} base, x${COMBAT.critMult} damage).`)],
      ] },
      H('Attack speed (ASPD)', { glyph: 'hourglass' }),
      Pp(`ASPD is the time between two basic attacks: **lower = faster**. Every 10 AGI makes it ${R.aspdPer10Agi} s shorter (never below ${pct(R.aspdFloor)} of the hero's base).`, { box: '#2f9a3c' }),
      { k: 'bars', labelW: 210, valueW: 90, rowH: 36, items: HERO_ORDER.filter((id) => HERO_BASE[id]).map((id) => ({ label: N(HEROES[id] ? HEROES[id].name : id), value: HERO_BASE[id].classASPD, max: 1, color: (HEROES[id] && HEROES[id].color) || '#d88a2a', text: HERO_BASE[id].classASPD.toFixed(2) + 's',
        head: (ctx, hx, hy) => heroHead(ctx, id, hx + 18, hy, 15) })) },
      NOTE('Basic attack interval at level 1 - a shorter bar attacks faster.'),
    ];
  } },
  { id: 'classes', title: 'Classes', icon: { art: 'icons/class_swordman', glyph: 'sword' }, build: () => [
    H('Classes', { glyph: 'sword' }),
    Pp('Every hero belongs to a **class**. The class tells you how the hero fights: up close or from afar, with weapons (physical damage) or spells (magic damage).'),
    { k: 'grid', cols: 2, artH: 110, cells: CLASS_ORDER.filter((cid) => CLASSES[cid]).map((cid) => {
      const c = CLASSES[cid], names = heroesOfClass(cid).map((hid) => HEROES[hid].name).join(', ');
      return { art: c.icon, glyph: c.glyph, color: c.color, title: T(c.name), text: `${T(c.desc)}\n**${T('Heroes')}: ${names || '-'}**` };
    }) },
    NOTE('The class is shown in the Heroes tent, when choosing a hero and on every hero page of this book.'),
  ] },
  { id: 'damage', title: 'Damage & Defense', icon: { glyph: 'shield' }, build: () => {
    const phys = HERO_ORDER.filter((id) => HERO_BASE[id] && HERO_BASE[id].dmgType !== 'magic').map((id) => HEROES[id] ? HEROES[id].name : id);
    const mag = HERO_ORDER.filter((id) => HERO_BASE[id] && HERO_BASE[id].dmgType === 'magic').map((id) => HEROES[id] ? HEROES[id].name : id);
    return [
      H('Physical and magic', { glyph: 'sword' }),
      { k: 'feat', icon: { glyph: 'sword', color: '#c0502a', bg: '#7a2a14' }, iconSize: 70, title: T('PHYSICAL'), text: `${T('Uses ATK, blocked by DEF.')} ${phys.join(', ')}` },
      { k: 'feat', icon: { glyph: 'star', color: '#7a4ad0', bg: '#3a1a6a' }, iconSize: 70, title: T('MAGIC'), text: `${T('Uses M.ATK, blocked by M.DEF.')} ${mag.join(', ')}` },
      Pp('Monsters: melee hits and arrows are physical; spells, orbs, breath and elemental hazards are magic.'),
      H('How a hit is counted', { glyph: 'shield' }),
      Pp("Damage = the ability's damage x (your power / your level-1 power). Then the target's DEF (physical) or M.DEF (magic) is subtracted."),
      formulaHead([
        [{ v: '30', l: T('hit'), color: '#c0502a' }, { op: '-' }, { v: '8', l: 'DEF', color: '#6a5a4a' }, { op: '=' }, { v: '22', l: T('damage'), color: '#3a8a4a' }],
        [{ v: '6', l: T('hit'), color: '#c0502a' }, { op: '-' }, { v: '9', l: 'DEF', color: '#6a5a4a' }, { op: '=' }, { v: `${V3.minHit[0]}-${V3.minHit[1]}`, l: T('damage'), color: '#8a6a2a' }],
      ]),
      Pp(`If DEF is equal to or higher than the hit, it deals only a random **${V3.minHit[0]}-${V3.minHit[1]}** damage.`, { box: '#6a5a4a' }),
      H('Lucky dodge', { glyph: 'star' }),
      Pp(`Before a monster hit lands, a hero may dodge it: the chance is **LUCKY %** against melee hits, and **half** of that against ranged attacks, skills and magic. A dodge shows a yellow LUCKY! and deals no damage.`),
      Pp(`Critical hits: ${pct(COMBAT.critChance)} chance (plus blessings), x${COMBAT.critMult} damage. Dash: ${DASH.dur} s of invulnerability, ${DASH.cd} s cooldown.`),
    ];
  } },
  { id: 'lives', title: 'Two Strikes', icon: { art: 'icons/life_heart', glyph: 'heart' }, build: () => [
    H('Two strikes per run', { glyph: 'heart', color: '#a0302a' }),
    Pp('Every hero - players, hero allies and summons - may fall **twice per run**.'),
    livesHead(),
    BUL([
      `**1st fall: DOWNED.** A teammate holds Interact within ${REVIVE.range} px for ${REVIVE.time} s to lift the hero up at ${pct(REVIVE.hpFrac)} HP. If the room is won, downed heroes stand up with ${pct(REVIVE.roomWinHpFrac)} HP.`,
      '**2nd fall: OUT.** No revive: the hero fades away and sits out the rest of the run. Summons that fall a second time vanish for good.',
      'If every human hero is OUT, or the whole party is down at once, the quest fails.',
    ], { colors: ['#c89a0a', '#a0302a', '#5a2a2a'] }),
    NOTE('The HUD shows two hearts under each hero; a skull marks a lost life.'),
  ] },
  { id: 'stamina', title: 'Stamina', icon: { art: 'items/stamina_potion', glyph: 'flame' }, build: () => {
    const sp = CONSUMABLES.stamina_potion, gp = CONSUMABLES.grand_stamina_potion;
    return [
      H('Stamina', { glyph: 'flame' }),
      Pp('Every adventurer has **20 / 20** Stamina. Starting an adventure costs **1**.'),
      BUL([
        '+1 Stamina every real hour - even while the game is closed - up to 20.',
        'At 0 the ADVENTURE button is locked and shows the time until the next point.',
      ]),
      H('ATpower', { glyph: 'sword' }),
      Pp('ATpower is your PvP energy: **20 / 20**, +1 every real hour like Stamina. Every PvP match costs **1**.'),
      BUL([
        `ATpower Potions (+${sp ? sp.amount : 5}) and Grand ATpower Potions (+${gp ? gp.amount : 20}) can fill it above 20 (max 99).`,
        'Cancelling a search costs nothing. At 0 you cannot start a PvP match.',
        'A won adventure gives an ATpower Potion.',
      ]),
    ];
  } },
  { id: 'levels', title: 'Levels, AP & SK', icon: { art: 'icons/exp_star', glyph: 'star' }, build: () => {
    const need = (L) => Math.round(50 * Math.pow(L, 1.5));
    return [
      H('Hero levels', { glyph: 'star' }),
      Pp(`Every hero levels up on its own, up to level **${STAT_RULES.maxLevel}**. EXP for the next level = 50 x level^1.5 (Lv 2: ${need(1)}, Lv 10: ${need(9)}, Lv 30: ${need(29)}).`),
      BUL([
        'An adventure gives full EXP to every hero that went along: the hero you played, your hero allies and your summons.',
        'Night gives x1.25 EXP and Blood Moon x2.',
        'Every hit on the training dummy in camp: +1 EXP.',
        'EXP Scrolls and Pet Treats give EXP too.',
      ]),
      H('AP and SK', { glyph: 'plus' }),
      Pp(`Every level up gives **+${STAT_RULES.apPerLevel} AP** (Attribute Points) and **+1 SK** (Skill Points). Spend AP in the Heroes tent on STR, AGI, INT or LUK. SK is saved for future skills.`),
      NOTE('An AP Reset Scroll gives back all AP spent by a hero.'),
    ];
  } },
  { id: 'summons', title: 'Summons', icon: { glyph: 'plus' }, build: () => [
    H('Summons', { glyph: 'plus' }),
    Pp('Summon slots come ONLY from **+1 Summon** items: each Summon pet (Kitten, Raccoon, Panda) worn by your hero opens 1 summon slot.'),
    Pp('**LDS** is separate: every full LDS point opens 1 more party slot (3 + LDS, max 8) in Loadouts and PvP.'),
    BUL([
      'In the lobby, pick your other heroes as summons: they join every room as hero allies with their own level, gear and pet (teal SUMMON tag).',
      `Summons do not count for a party wipe. A fallen summon returns next room with ${pct(V3.summonReturnHp)} HP - but each one may fall only twice per run.`,
      'Summoned heroes also earn full EXP.',
    ]),
  ] },
  { id: 'pets', title: 'Pets', icon: { art: 'pets/mochi_0', glyph: 'heart' }, build: () => [
    H('Pets', { glyph: 'heart' }),
    Pp('Each hero can take one pet along. Pets follow their hero and add stats.'),
    { k: 'grid', cols: 3, artH: 130, cells: PET_ORDER.filter((id) => PETS[id] && !PETS[id].bossPet).map((id) => {
      const p = PETS[id];
      return { art: `${p.sprite}_0`, glyph: 'heart', color: p.dark || '#7a4a22', title: N(p.name), text: `${T(p.desc)}\n**${Object.entries(p.stats).map(([k, v]) => `${k === 'matk' ? 'M.ATK' : k === 'mdef' ? 'M.DEF' : k === 'summons' ? 'SUMMON' : k.toUpperCase()} +${v}`).join('  ')}**` };
    }) },
    Pp('Kitten, Raccoon and Panda give **+1 Summon**: one extra summon slot for the hero who brings them (no cap).'),
    BUL([
      'You start with one copy of Mochi, Sparky and Hoot. Kitten, Raccoon and Panda are sold by Neko. A pet can be worn by as many heroes as copies you own - equipping one that is in use moves it.',
      `Buy more copies in Neko's shop (${SHOP.PET_PRICE || 1500} Gold Tokens each).`,
    ]),
  ] },
  { id: 'gold', title: 'Gold Tokens, Stars & Shop', icon: { art: 'items/gold_coin', glyph: 'sun' }, build: () => {
    const rg = SHOP.ROOM_GOLD || { battle: 20, survive: 25, elite: 40, boss: 100 };
    const rp = SHOP.RARITY_PRICE || { common: 120, rare: 450, epic: 1500, legendary: 5000 };
    const sup = (SHOP.SUPPLIES || []).map((s) => [T((CONSUMABLES[s.id] || {}).name || s.id), `${s.price}`]);
    const so = (SHOP.STAR_OFFERS || []).filter((o) => !o.pet).map((o) => [T(o.name), `${o.price}`]).concat((SHOP.STAR_OFFERS || []).filter((o) => o.pet).slice(0, 1).map((o) => [T('Pet copy (any pet)'), `${o.price}`]));
    return [
      H('Gold Tokens', { glyph: 'sun' }),
      Pp(`Every won room pays Gold Tokens: battle ${rg.battle}, survive / flag ${rg.survive}, elite ${rg.elite}, boss ${rg.boss} - times the act number and the difficulty. Selling and treasure boxes give Gold Tokens too.`),
      H("Neko's shop", { glyph: 'star' }),
      Pp("Neko the cat walks along the top of the camp next to her stall. Talk to her to buy and sell."),
      { k: 'table', cols: [0.62, 0.38], head: true, boldFirst: false, rows: [[T('Supplies'), T('Price (Gold Tokens)')]].concat(sup) },
      Pp(`**Pets:** +1 copy for ${SHOP.PET_PRICE || 1500} Gold Tokens each.`),
      Pp("**Today's Stock:** 6 adventure buff items (elixirs, lucky coins, stamina and EXP items...), 1-5 of each, new every day; some days a material too. Neko no longer sells equipment: gear drops in adventures."),
      Pp(`**Selling:** equipment for ${pct(SHOP.SELL_RATE || 0.25)} of its price, materials for 5-40 Gold Tokens each.`, { box: '#c89a0a' }),
      H('Star Tokens', { glyph: 'star', color: '#8a3aa8' }),
      // 2026-10-25: Star Tokens no longer drop from bosses / runs (STAR_REWARD all 0) - no drop promise here
      Pp('Star Tokens are a rare seven-colour currency. Bosses and adventures no longer drop them: get them from daily rewards, expeditions and the Battle Pass.'),
      { k: 'table', cols: [0.62, 0.38], head: true, boldFirst: false, rows: [[T('Star tab'), T('Price (Stars)')]].concat(so) },
      Pp("Spend them in the **Stars** tab of Neko's shop.", { box: '#8a3aa8' }),
    ];
  } },
  // V5.1 Battle Pass (META: data/battlepass.js, scenes battle pass) + the Mythic rarity
  { id: 'battlepass', title: 'Battle Pass', icon: { art: 'icons/bp_premium', glyph: 'star' }, build: () => [
    H('Battle Pass', { glyph: 'star', color: '#8a3aa8' }),
    Pp('Season 1 - Frost & Fireworks has 100 levels; each level needs 1,000 BP XP.'),
    BUL([
      'Earn BP XP by winning rooms (45, elites 70, bosses 120) and adventures (+250).',
      'x1.25 on Hard and x1.5 on Extreme, +200 for your first win of the day.',
      'BP XP Tickets and the Camp Lantern (+25%) give more.',
    ]),
    Pp('Every level has a **FREE** reward. **PREMIUM** costs 1 Star Token once per season and unlocks a second reward on every level, even ones you already passed:'),
    BUL([
      'the hero **Liu Bei** at Lv 1',
      'the **Christmas Camp** theme at Lv 10',
      // V11 (user): Mythic is off -> those levels give Legendary Equipment Boxes (data/battlepass.js noMythicRewards)
      MYTHIC_DROPS ? 'Mythic gear at Lv 25 / 50 / 75 / 100' : null,
      MYTHIC_DROPS ? 'Mythic Boxes, pet copies and Star Tokens back' : 'pet copies and Star Tokens back',
    ]),
    Pp('Open the pass with the **Battle Pass** button or **V** in the camp; claim rewards one by one or with **Claim all**.', { box: '#8a3aa8' }),
  ].concat(MYTHIC_DROPS ? [
    H('Mythic', { glyph: 'star', color: '#c0302a' }),
    Pp("**Mythic** is the new top rarity above Legendary. Mythic gear comes from Mythic Boxes (opened with a Gold Key) and the Battle Pass.", { box: '#c0302a' }),
  ] : []) },
  { id: 'cards', title: 'Blessings & Nightmares', icon: { art: 'ui/card_frame_blessing', glyph: 'star' }, build: () => [
    H('Storybook Blessing', { glyph: 'star', color: '#8a6a0a' }),
    cardPairHead(),
    Pp(`After a won room the party flips the **blessing coin**. HEADS: four to six blessing cards, a roulette picks **two**. TAILS: one blessing between two red curse cards, the roulette picks **one**. Blessings help the **whole party**; the same card again stacks it (level II, III...). A TAILS coin spends a re-flip and flies again; the party holds at most ${coinRules().reflipMax} re-flip, refilled each act.`),
    H('Eclipse Bargain', { glyph: 'skull', color: '#a0302a' }),
    Pp(`Nightmare rooms offer two red curse cards: choose one within ${CURSE_TIMER} s (or one is picked at random) to earn **${CURSE_FEATHERS} Silver Tokens**. After an act boss the party flips the **boss coin**: red curse cards around two blessings. HEADS gives one of the blessings; TAILS picks any card, and a curse still pays the Silver Tokens. Curses hurt the whole party and stack too.`),
    NOTE('All cards are listed in the Cards tab.'),
  ] },
  { id: 'map', title: 'Map & Rooms', icon: { art: 'icons/node_battle', glyph: 'star' }, build: () => {
    const DESC = {
      battle: `Defeat ${ROOM.battleWaves} waves of monsters.`,
      survive: `Survive the raid for ${ROOM.surviveTime[0]}-${ROOM.surviveTime[1]} s.`,
      altar: `Capture ${ROOM.altarCount} flags while monsters attack.`,
      elite: 'Defeat a mighty elite monster and its escort.',
      event: 'Eclipse Bargain: take a curse for Silver Tokens.',
      rest: 'Campfire: +50% HP, full Courage, then +10 max HP or +1 reroll.',
      treasure: 'A chest: a free (rarer) blessing.',
      boss: 'The boss of the act waits at the end of the map.',
    };
    return [
      H('The quest map', { glyph: 'star' }),
      Pp(`Each act is a map of ${MAP_COLUMNS} columns. Pick your path from left to right; the last stop is the boss. Silver Tokens per room are shown below.`),
      { k: 'grid', cols: 4, artH: 86, cells: NODE_TYPES.map((k) => ({
        art: k === 'altar' ? (assets.has('icons/node_flag') ? 'icons/node_flag' : 'icons/node_altar') : `icons/node_${k}`, glyph: 'star', color: k === 'boss' ? '#a0302a' : k === 'elite' ? '#8a3aa0' : '#6a4a2a',
        title: T(QUEST_HEADINGS[k] || k), text: T(DESC[k] || '') + (FEATHERS[k] ? `\n**${T(`+${FEATHERS[k]} Silver Tokens`)}**` : '') })) },
      Pp('**Wild Rift** rooms (swirl marker) use the arena and monsters of a different land.'),
      Pp('Act 1 and Act 2 each pick a land at random; Act 3 is always the Eclipse Rift. Beat the act boss to travel on.'),
    ];
  } },
  { id: 'difficulty', title: 'Difficulty', icon: { art: 'ui/sign_hard', glyph: 'skull' }, build: () => [
    H('Difficulty', { glyph: 'skull' }),
    { k: 'table', cols: [0.28, 0.18, 0.18, 0.18, 0.18], head: true, boldFirst: true, rows: [[T('Difficulty'), T('Monster HP'), T('Damage'), T('Curses'), T('Silver Tokens')]].concat(
      DIFFICULTY_ORDER.map((d) => { const D = DIFFICULTY[d]; return [`**${T(D.name)}**`, `x${D.hp}`, `x${D.dmg}`, String(D.startCurses), `x${D.feathers}`]; })) },
    Pp('Hard and Extreme also start the run with random curses.'),
    H('Party size', { glyph: 'heart' }),
    Pp(`Fewer heroes = fewer monsters: x${PLAYER_COUNT_MULT.slice(0, 4).join(' / x')} monsters for 1 / 2 / 3 / 4 heroes. Boss HP: x${BOSS_HP_MULT.slice(0, 4).join(' / x')}.`),
    ...(MAX_PARTY > 4 ? [Pp(`Bigger parties (up to ${MAX_PARTY} heroes): every hero past 4 adds x${PARTY_SCALE.countPer} monsters and x${PARTY_SCALE.bossHpPer} boss HP (x${PLAYER_COUNT_MULT[MAX_PARTY - 1]} monsters, x${BOSS_HP_MULT[MAX_PARTY - 1]} boss HP with ${MAX_PARTY}).`)] : []),
    NOTE('Playing solo also gives a little help: less damage taken and a head start on Flag Capture rooms.'),
  ] },
];
function ruleEntries() {   // MyTeam Warlords rules only (scenes/codex_mtw.js; the old TK4 RULES above are no longer listed, user 2026-11-01)
  return MTW_RULES.map((r) => ({ id: r.id, label: T(r.title), thumb: { kind: 'icon', art: r.icon.art, glyph: r.icon.glyph }, color: '#8a6a3a', build: () => new Page(r.build()) }));
}

// ================================================================== CARDS
function cardEntries() {
  const out = [];
  for (const cat of BLESSING_CATEGORIES) {
    const ids = BLESSING_IDS.filter((id) => BLESSINGS[id].category === cat);
    if (!ids.length) continue;
    out.push({ header: true, label: T(cat), color: CATEGORY_COLORS[cat] });
    for (const id of ids) out.push({ id, label: T(BLESSINGS[id].name), sub: BLESSINGS[id].rare ? T('Rare') : null, thumb: { kind: 'card', art: BLESSINGS[id].art, glyph: 'star' }, color: CATEGORY_COLORS[cat], build: () => cardPage(BLESSINGS[id], 'blessing') });
  }
  const others = BLESSING_IDS.filter((id) => !BLESSING_CATEGORIES.includes(BLESSINGS[id].category));
  for (const id of others) out.push({ id, label: T(BLESSINGS[id].name), thumb: { kind: 'card', art: BLESSINGS[id].art }, color: '#8a6a3a', build: () => cardPage(BLESSINGS[id], 'blessing') });
  out.push({ header: true, label: T('Nightmare Curses'), color: CATEGORY_COLORS.Nightmare || '#e0303a' });
  for (const id of CURSE_IDS) out.push({ id, label: T(CURSES[id].name), thumb: { kind: 'card', art: CURSES[id].art, glyph: 'skull' }, color: '#c8302a', build: () => cardPage(CURSES[id], 'curse') });
  return out;
}
function cardPage(def, kind) {
  const curse = kind === 'curse', col = curse ? (CATEGORY_COLORS.Nightmare || '#e0303a') : CATEGORY_COLORS[def.category] || '#8a6a3a';
  const L = lazy();
  const desc = (l) => { try { return T(def.desc(l)); } catch (e) { return ''; } };
  const head = {
    k: 'head', h: 470, draw(ctx, x, y, w, t) {
      const cw = 300, ch = 443;
      glow(ctx, x + cw / 2, y + ch / 2, 300, col, 0.16 + Math.sin(t * 2) * 0.04);
      const img = cardFace(def, kind, 1, cw, ch);
      ctx.fillStyle = 'rgba(30,16,6,0.35)'; roundRect(ctx, x + 8, y + 16, cw, ch, 20); ctx.fill();
      if (img) ctx.drawImage(img, x, y + 6, cw, ch);
      const rx = x + cw + 40, rw = w - cw - 40;
      const sub = thai() ? N(def.name) : null;
      const y2 = nameplate(ctx, rx, y, rw, T(def.name), sub, [
        { label: curse ? T('Nightmare Curse') : T(def.category), color: shade(col, -0.25), icon: curse ? 'skull' : 'star' },
        !curse && def.rare ? { label: T('Rare'), color: '#b8860b', icon: 'star' } : null,
        { label: curse ? T('Hurts the whole party') : T('Shared by the whole party'), color: '#5a4a3a', icon: 'heart' },
      ]);
      const dl = L(ctx, 'd1', desc(1), rw - 40, 30, {});
      const bh = dl.length * lineH(30) + 40;
      ctx.fillStyle = rgba(col, 0.12); roundRect(ctx, rx, y2 + 6, rw, bh, 16); ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = rgba(col, 0.55); ctx.stroke();
      drawRich(ctx, dl, rx + 20, y2 + 26, lineH(30), 30, { color: INK, boldColor: curse ? '#a0201a' : ACCENT });
    },
  };
  return new Page([
    head,
    H('Stacking', { glyph: 'plus' }),
    Pp(curse ? 'Taking the same curse again makes it worse:' : 'Picking the same card again raises its level:'),
    { k: 'table', cols: [0.16, 0.84], head: true, boldFirst: true, color: shade(col, -0.3), size: 22, rows: [[T('Level'), T('Effect')], ['**I**', desc(1)], ['**II**', desc(2)], ['**III**', desc(3)]] },
    curse
      ? Pp(`Curses come from Eclipse Bargains: choose one of two red cards within ${CURSE_TIMER} s to earn ${CURSE_FEATHERS} Silver Tokens.`, { box: col })
      : Pp('Blessings are won after rooms: the party votes and the winning card helps everyone until the run ends.', { box: col }),
  ]);
}

// ================================================================== MONSTERS
const BIOME_ORDER = ['forest', 'castle', 'snow', 'desert', 'volcano', 'mire', 'sky', 'crystal', 'rift'];
function biomeName(b) { return (BIOMES[b] && BIOMES[b].name) || b; }
function biomeColor(b) { return shade((BIOMES[b] && BIOMES[b].mapColor) || '#8a6a3a', -0.45); }
function foundIn(id) {
  const out = [];
  for (const b of FIGHT_BIOMES) { const B = BIOMES[b]; if (B && ((B.pool && B.pool[id] != null) || (B.elites || []).includes(id))) out.push(b); }
  return out;
}
function summonedBy(id) {
  const out = [];
  for (const k in BOSSES) {
    const a = BOSSES[k].attacks || {};
    for (const at of Object.values(a)) if (at && Array.isArray(at.pool) && at.pool.includes(id) && !out.includes(BOSSES[k].name)) out.push(BOSSES[k].name);
  }
  return out;
}
const FOE_GROUPS = [   // the new game's foes by where they are met (user 2026-11-01: "monster ให้เหลือแค่ของเกมใหม่")
  ['กบฏโพกผ้าเหลือง (บทที่ 1)', '#c8a020', /^(yt|ytn|ytz2|ytzb|duel)_/], ['จงซาน (บทที่ 2)', '#3a6a9a', /^zs2_/],
  ['ดันเจี้ยนสำรวจ', '#6a5aa0', /^(exz|exm)_/], ['ล่ากิเลน', '#3a9a7a', /^qm_/], ['สัตว์ป่าและโจร', '#8a5a2a', /^(wb|bb)_/], ['มังกร', '#c0502a', /^dr_/]];
function monsterEntries() {
  const all = MARCH_FOES, used = new Set(), out = [];
  const add = (label, color, ids) => {
    if (!ids.length) return;
    out.push({ header: true, label, color });
    for (const id of ids) {
      used.add(id);
      const e = all[id];
      if (!seenEnemy(prof(), id)) { out.push({ id, label: '???', sub: T('Not seen yet'), subColor: INK_SOFT, thumb: { kind: 'sprite', id: e.sprite || 'enemies/' + id, sil: true }, color: SIL_PLATE, build: () => unseenPage(e.sprite || 'enemies/' + id, 380, 400, false, id) }); continue; }
      out.push({ id, label: N(e.th || e.name), sub: e.elite ? 'อีลิต' : null, subColor: '#c8302a', thumb: { kind: 'sprite', id: e.sprite || 'enemies/' + id }, color, build: () => monsterPage(id, e, color) });
    }
  };
  const foes = Object.keys(all).filter((id) => all[id] && !all[id].boss);
  for (const [label, color, rx] of FOE_GROUPS) add(label, color, foes.filter((id) => rx.test(id)));
  add('อื่นๆ', '#6a4a2a', foes.filter((id) => !used.has(id)));
  const ids = out.filter((x) => !x.header), seen = ids.filter((x) => x.label !== '???').length;
  out.unshift({ header: true, label: F('Seen {a} / {b}', { a: seen, b: ids.length }), color: '#3a4680' });
  return out;
}
/** V8: a monster / boss not met yet: silhouette, "???", no stats. */
function unseenPage(sprite, pw, ph, boss = false, id = null) {
  const L = lazy();
  const cells = id ? (boss ? bossDropCells(id) : foeDropCells(id, null)) : null;
  return withDrops(new Page([{
    k: 'head', h: ph + 10, draw(ctx, x, y, w, t) {
      artPlate(ctx, x, y, pw, ph, SIL_PLATE);
      spriteInBox(ctx, sprite, x + 22, y + 26, pw - 44, ph - 56, t, { sil: true, glyph: 'skull' });
      const rx = x + pw + 30, rw = w - pw - 30;
      const y2 = nameplate(ctx, rx, y, rw, '???', null, [{ label: T('NOT SEEN YET'), color: '#5a5a7a', icon: 'eye' }, boss ? { label: T('BOSS'), color: '#8a1a1a', icon: 'skull' } : null]);
      const ll = L(ctx, 'u', T(boss ? 'You have not faced this boss yet. Reach it on an adventure to fill in its page.' : 'You have not met this monster yet. Meet it in a room to fill in its page.'), rw, 24, { italic: true });
      drawRich(ctx, ll, rx, y2 + 14, lineH(24), 24, { italic: true, color: INK_SOFT });
    },
  }].concat(cells && cells.length ? [{ k: 'h', text: 'ไอเทมที่ดรอป', glyph: 'star' }, { k: 'grid', cols: 4, artH: 80, cells }] : [])), null);
}
/** V8 Drops: the drop-grid block (codex_drops.dropsBlock) is exposed as page.drops for the scene (hover / select / card). */
function withDrops(page, blk) { page.drops = blk || null; return page; }
function dropBlocks(id) {
  const blk = dropsBlock(id);
  if (!blk && hasDropOverride(id)) return { blk: null, list: [] };   // drop list emptied in the dev Balance Editor
  if (!blk) return { blk: null, list: [H('Drops', { glyph: 'star' }), NOTE('Summoned helpers drop nothing - the loot comes from winning the room.')] };
  return { blk, list: [H('Drops', { glyph: 'star' }), blk, NOTE('Loot is rolled for the whole room when you win it. Chances are per won room (Normal, Act 1). Click a drop (or press Confirm) to see its details.')] };
}
function monsterTraits(e) {
  const o = [];
  if (e.flying) o.push('Flies over walls and obstacles.');
  if (e.poison) o.push(`Poison: ${e.poison.dps} dmg/s for ${e.poison.dur} s.`);
  if (e.burn) o.push(`Burn: ${e.burn.dps} dmg/s for ${e.burn.dur} s.`);
  if (e.chill) o.push(`Chill: slows heroes for ${e.chill} s.`);
  if (e.sanityDmg) o.push(`Each hit drains ${e.sanityDmg} Courage.`);
  if (e.lightVuln) o.push(e.lightVulnNight ? `Takes x${e.lightVuln} damage inside light at night.` : `Takes x${e.lightVuln} damage inside light.`);
  if (e.fireVuln) o.push(`Weak to fire: +${pct(e.fireVuln - 1)} fire damage taken.`);
  if (e.armor) o.push(`Front armor: -${pct(1 - e.armor)} damage from the front.`);
  if (e.shield) o.push(`Shield: blocks ${pct(e.shield)} of projectiles from the front.`);
  if (e.split) o.push(`Splits into ${e.split.n} slimelets when it dies.`);
  if (e.regen) o.push(`Regenerates ${(e.regen * 100).toFixed(1)}% HP per second (fire stops it).`);
  if (e.stone) o.push(`Stone skin: takes x${e.stone} damage while not attacking.`);
  if (e.shell) o.push(`Crystal shell: takes x${e.shell} damage until it cracks.`);
  if (e.lifesteal) o.push('Its bites heal it.');
  if (e.ccResist >= 0.4) o.push(`Shrugs off stuns and slows (${pct(e.ccResist)} resistance).`);
  if (e.knockResist >= 0.6) o.push('Hard to knock back.');
  return o;
}
function monsterPage(id, e, gcol) {
  const L = lazy();
  const df = monsterDefense(e) || { def: 0, mdef: 0 };
  const where = foundIn(id), by = summonedBy(id);
  const kinds = [];
  if (df.melee) kinds.push(df.melee); if (df.ranged && !kinds.includes(df.ranged)) kinds.push(df.ranged);
  const dmgKind = kinds.map((k) => T(k === 'magic' ? 'magic' : 'physical')).join(' + ');
  const col = gcol || '#8a5a2a';
  const line = MONSTER_LINES[id] ? T(MONSTER_LINES[id](e)) : T('Watch for its red attack warnings.');
  const head = {
    k: 'head', h: 430, draw(ctx, x, y, w, t) {
      artPlate(ctx, x, y, 380, 400, e.glow || col);
      spriteInBox(ctx, e.sprite || 'enemies/' + id, x + 26, y + 30, 328, 340, t, { aura: e.glow, glyph: 'skull' });
      const rx = x + 410, rw = w - 410;
      const tags = [];
      if (e.elite) tags.push({ label: T('ELITE'), color: '#b8202a', icon: 'skull' });
      if (MINIONS[id]) tags.push({ label: T('SUMMONED'), color: '#2a8a8a', icon: 'plus' });
      if (e.flying) tags.push({ label: T('FLYING'), color: '#3a6a9a', icon: 'feather' });
      const y2 = nameplate(ctx, rx, y, rw, N(e.name), null, tags) + 4;
      // stat tiles
      const tiles = [['HP', String(Math.round(e.hp * (e.elite ? ENEMY_TUNING.eliteHp : ENEMY_TUNING.monsterHp)))], [T('Speed'), String(e.speed || e.burrowSpeed || 0)], [T('Damage'), String(e.dmg || 0)], ['DEF', String(df.def)], ['M.DEF', String(df.mdef)]];
      const tw = (rw - 8 * 4) / 5;
      tiles.forEach(([l, v], i) => {
        const tx = rx + i * (tw + 8), ty = y2 + 6;
        ctx.fillStyle = 'rgba(120,80,30,0.14)'; roundRect(ctx, tx, ty, tw, 84, 14); ctx.fill();
        rawText(ctx, l, tx + tw / 2, ty + 22, { size: 20, weight: 800, color: INK_SOFT, align: 'center', maxWidth: tw - 10 });
        rawText(ctx, v, tx + tw / 2, ty + 56, { size: 34, font: 'display', color: INK, align: 'center' });
      });
      const ll = L(ctx, 'line', line, rw - 36, 25);
      const lh = ll.length * lineH(25) + 30;
      ctx.fillStyle = rgba(col, 0.12); roundRect(ctx, rx, y2 + 106, rw, lh, 14); ctx.fill();
      ctx.fillStyle = col; roundRect(ctx, rx, y2 + 106, 8, lh, 4); ctx.fill();
      drawRich(ctx, ll, rx + 24, y2 + 121, lineH(25), 25, { color: INK, boldColor: ACCENT });
      rawText(ctx, `${T('Hits')}: ${dmgKind}`, rx, y2 + 106 + lh + 26, { size: 21, weight: 800, italic: true, color: INK_SOFT });
    },
  };
  const tr = monsterTraits(e).filter((x) => !/Courage|light|Wild Rift/.test(x));
  const cells = foeDropCells(id, e) || [];
  const blocks = [head, { k: 'h', text: 'ไอเทมที่ดรอป', glyph: 'star' }, { k: 'grid', cols: 4, artH: 80, cells },
    { k: 'p', text: 'โอกาสต่อการล้ม 1 ตัว · แต่ละด่านได้ของรวม 1-5 ชิ้น (เหรียญไม่นับ)', size: 20, italic: true, color: INK_SOFT }];
  if (tr.length) blocks.push(H('Traits', { glyph: 'eye' }), BUL(tr));
  return withDrops(new Page(blocks), null);
}

// ================================================================== BOSSES
function bossEntries() {   // main bosses (chapters + Explore dungeons) and the World Bosses only (user 2026-11-01)
  const out = [];
  const add = (label, color, ids) => {
    const L = ids.filter((id) => BOSSES[id]);
    if (!L.length) return;
    out.push({ header: true, label, color });
    for (const id of L) {
      const b = BOSSES[id];
      if (!seenBoss(prof(), id)) { out.push({ id, label: '???', sub: T('Not seen yet'), subColor: INK_SOFT, thumb: { kind: 'sprite', id: b.sprite || 'bosses/' + id, sil: true }, color: SIL_PLATE, build: () => unseenPage(b.sprite || 'bosses/' + id, 440, 460, true, id) }); continue; }
      out.push({ id, label: N(b.th || b.name), sub: N(b.subtitle || ''), thumb: { kind: 'sprite', id: b.sprite || 'bosses/' + id }, color: b.aura || '#ff7a5a', build: () => bossPage(id, b) });
    }
  };
  add('บอสหลัก', '#a0302a', MAIN_BOSS_IDS);
  add('บอสหน้าสำรวจ', '#3f7a3a', EXPLORE_BOSS_IDS);
  add('บอสโลก', '#6b3ab0', WORLD_BOSS_IDS);
  const ids = out.filter((x) => !x.header), seen = ids.filter((x) => x.label !== '???').length;
  out.unshift({ header: true, label: F('Seen {a} / {b}', { a: seen, b: ids.length }), color: '#3a4680' });
  return out;
}
/** Little telegraph icon (red warning shapes, like in the game). */
function shapeIcon(shape) {
  return {
    draw(ctx, x, y, s, t) {
      ctx.save();
      ctx.fillStyle = '#2a1410'; roundRect(ctx, x, y, s, s, 16); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = '#120806'; ctx.stroke();
      const cx = x + s / 2, cy = y + s / 2, r = s * 0.36, pulse = 0.55 + 0.25 * Math.sin(t * 4);
      const red = (a) => `rgba(255,60,40,${a})`;
      ctx.fillStyle = red(0.35 * pulse + 0.15); ctx.strokeStyle = red(0.95); ctx.lineWidth = 3;
      ctx.beginPath();
      switch (shape) {
        case 'cone': ctx.moveTo(cx - r, cy + r * 0.8); ctx.arc(cx - r, cy + r * 0.8, r * 1.9, -Math.PI / 2.3, -0.2); ctx.closePath(); ctx.fill(); ctx.stroke(); break;
        case 'line': ctx.rect(x + s * 0.12, cy - s * 0.12, s * 0.76, s * 0.24); ctx.fill(); ctx.stroke(); break;
        case 'ring': ctx.arc(cx, cy, r, 0, TAU); ctx.lineWidth = 7; ctx.stroke(); ctx.beginPath(); ctx.arc(cx, cy, r * 0.45, 0, TAU); ctx.lineWidth = 3; ctx.stroke(); break;
        case 'rain': for (const [dx, dy, rr] of [[-0.42, -0.3, 0.3], [0.3, -0.38, 0.26], [0.05, 0.3, 0.34], [-0.5, 0.42, 0.18]]) { ctx.beginPath(); ctx.arc(cx + dx * s * 0.5, cy + dy * s * 0.5, rr * s * 0.42, 0, TAU); ctx.fill(); ctx.stroke(); } break;
        case 'pool': ctx.ellipse(cx, cy + s * 0.1, r * 1.1, r * 0.6, 0, 0, TAU); ctx.fillStyle = `rgba(150,230,60,${0.4 * pulse + 0.2})`; ctx.strokeStyle = 'rgba(120,200,40,0.95)'; ctx.fill(); ctx.stroke(); break;
        case 'summon': ctx.restore(); ctx.save(); glyph(ctx, 'skull', cx - 6, cy + 4, s * 0.5, '#e6d8c0'); glyph(ctx, 'plus', cx + s * 0.25, cy - s * 0.22, s * 0.32, '#ffd23f'); break;
        case 'teleport': ctx.arc(cx, cy, r, 0, Math.PI * 1.5); ctx.strokeStyle = 'rgba(190,120,255,0.95)'; ctx.lineWidth = 5; ctx.stroke(); glyph(ctx, 'eye', cx, cy, s * 0.36, '#d8b0ff'); break;
        case 'tornado': for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(cx + Math.sin(t * 3 + i) * 3, y + s * (0.25 + i * 0.16), s * (0.32 - i * 0.06), s * 0.06, 0, 0, TAU); ctx.strokeStyle = 'rgba(230,200,140,0.95)'; ctx.lineWidth = 4; ctx.stroke(); } break;
        case 'cloud': ctx.fillStyle = `rgba(150,230,60,${0.35 * pulse + 0.2})`; for (const [dx, dy, rr] of [[-0.2, 0.05, 0.22], [0.12, -0.08, 0.26], [0.3, 0.1, 0.18]]) { ctx.beginPath(); ctx.arc(cx + dx * s, cy + dy * s, rr * s, 0, TAU); ctx.fill(); } break;
        case 'flag': ctx.restore(); ctx.save(); imageInBox(ctx, 'props/flag_neutral', x + s * 0.2, y + s * 0.1, s * 0.6, s * 0.8, { glyph: 'star', color: '#e6d8c0' }); ctx.strokeStyle = red(0.95); ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x + s * 0.2, y + s * 0.2); ctx.lineTo(x + s * 0.8, y + s * 0.8); ctx.stroke(); break;
        case 'moon': ctx.restore(); ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fillStyle = '#c8a0ff'; ctx.fill(); ctx.beginPath(); ctx.arc(cx + r * 0.45, cy - r * 0.2, r * 0.9, 0, TAU); ctx.fillStyle = '#2a1410'; ctx.fill(); break;
        case 'snow': ctx.restore(); ctx.save(); for (let i = 0; i < 3; i++) { ctx.save(); ctx.translate(cx, cy); ctx.rotate(i * Math.PI / 3 + t * 0.3); ctx.fillStyle = '#bfefff'; ctx.fillRect(-r, -3, r * 2, 6); ctx.restore(); } break;
        default: ctx.arc(cx, cy, r, 0, TAU); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    },
  };
}
// World Boss pages tell no numbers (user 2026-11-04: "ข้อมูล hp ความเร็ว ดาเมจอะไรให้เป็น xxx ทั้งหมด"). "Phase 2" is a name, it stays.
const hideNumbers = (s) => String(s).replace(/(?<!(?:Phase|เฟส)\s?)\d[\d,.]*%?/g, 'xxx');
function bossPage(id, b) {
  const a = b.attacks || {}, p2 = b.phase2 || {}, secret = WORLD_BOSS_IDS.includes(id), say = secret ? hideNumbers : (x) => x;
  let info;
  try { info = BOSS_LINES[id] ? BOSS_LINES[id](b, a, p2) : bossFallback(b); } catch (e) { info = bossFallback(b); }
  const df = monsterDefense(b) || { def: 0, mdef: 0 };
  const col = b.aura || '#ff7a5a';
  const hp = Math.round(b.hp * (ENEMY_TUNING.bossHp || 1));
  const head = {
    k: 'head', h: 470, draw(ctx, x, y, w, t) {
      artPlate(ctx, x, y, 440, 460, col);
      spriteInBox(ctx, b.sprite || 'bosses/' + id, x + 16, y + 20, 408, 430, t, { aura: col, glyph: 'skull' });
      const rx = x + 470, rw = w - 470;
      const y2 = nameplate(ctx, rx, y, rw, N(b.name), N(b.subtitle || ''), [
        { label: WORLD_BOSS_IDS.includes(id) ? 'บอสโลก' : T('BOSS'), color: WORLD_BOSS_IDS.includes(id) ? '#6b3ab0' : '#8a1a1a', icon: 'skull' },
      ]);
      const tiles = [['HP', String(hp)], [T('Speed'), String(b.speed)], [T('Damage'), String(b.dmg)], ['DEF', String(df.def)], ['M.DEF', String(df.mdef)]].map(([l, v]) => [l, secret ? 'xxx' : v]);
      const tw = (rw - 8 * 4) / 5;
      tiles.forEach(([l, v], i) => {
        const tx = rx + i * (tw + 8), ty = y2 + 8;
        ctx.fillStyle = 'rgba(120,80,30,0.14)'; roundRect(ctx, tx, ty, tw, 84, 14); ctx.fill();
        rawText(ctx, l, tx + tw / 2, ty + 22, { size: 20, weight: 800, color: INK_SOFT, align: 'center', maxWidth: tw - 10 });
        rawText(ctx, v, tx + tw / 2, ty + 56, { size: 34, font: 'display', color: INK, align: 'center' });
      });
      const pw = rw;
      ctx.fillStyle = 'rgba(160,30,30,0.12)'; roundRect(ctx, rx, y2 + 108, pw, 120, 14); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(160,30,30,0.4)'; ctx.stroke();
      rawText(ctx, say(T(`Phase 2 starts at ${pct(p2.at || 0.5)} HP`)), rx + 20, y2 + 138, { size: 26, font: 'display', color: '#8a1a1a' });
      const nl = layoutRich(ctx, T('Every attack is warned by a red shape on the ground first - watch it, then dodge or dash out.'), pw - 40, 21, {});
      drawRich(ctx, nl.slice(0, 2), rx + 20, y2 + 158, lineH(21), 21, { color: INK_SOFT, italic: true });
    },
  };
  const feat = (p, red) => ({ k: 'feat', icon: shapeIcon(p.shape), iconSize: 76, title: T(p.name), text: say(T(p.text)), card: red ? '#b8202a' : '#7a4a22', size: 23 });
  const cells = bossDropCells(id) || [];
  return withDrops(new Page([
    head,
    ...(cells.length ? [{ k: 'h', text: 'ไอเทมที่ดรอป', glyph: 'star' }, { k: 'grid', cols: 4, artH: 80, cells }] : []),
    H('Attack patterns', { glyph: 'sword' }),
    ...info.patterns.map((p) => feat(p, false)),
    H(secret ? 'Phase 2' : `Phase 2 - below ${pct(p2.at || 0.5)} HP`, { glyph: 'flame', color: '#a0201a' }),
    ...info.phase2.map((p) => feat(p, true)),
    info.tip ? Pp(`**${T('Tip')}:** ${say(T(info.tip))}`, { box: '#2f9a3c' }) : null,
  ]), null);
}

// ================================================================== entry lists
/** The new game's gear / materials first in the Items tab (Yellow Turban, Qilin, Explore dungeons: scenes/codex_mtw.js). */
function mtwItems() {
  const nameOf = (id) => { const e = MARCH_FOES[id] || BOSSES[id]; return e ? (e.th || e.name) : id; };
  const out = [];
  for (const g of mtwItemGroups(nameOf)) {
    out.push({ header: true, label: g.label, color: g.color });
    for (const it of g.items) out.push({ id: it.id, label: it.name, sub: it.sub, subColor: INK_SOFT, thumb: { kind: 'icon', art: it.icon, glyph: 'shield' }, color: g.color, build: it.page });
  }
  return out;
}
export function buildEntries(tab) {
  switch (tab) {
    case 'heroes': return heroEntries();
    case 'townsfolk': return townEntries();
    case 'rules': return ruleEntries();
    case 'monsters': return monsterEntries();
    case 'bosses': return bossEntries();
    case 'items': return mtwItems();   // only these groups for now (user 2026-11-04); itemEntries = the old full list, not shown
    case 'pets': return petEntries(prof);
    case 'traits': return traitEntries();
    default: return [];
  }
}
/** List thumbnail (round). */
export function drawThumb(ctx, th, x, y, r, t, sel) {
  if (!th) return;
  if (th.kind === 'hero') { heroHead(ctx, th.id, x, y, r, { ring: sel ? '#ffd23f' : '#e6cf96', frame: 0, sil: th.sil, zoom: th.sil ? 2.3 : undefined, bg: th.sil ? SIL_BG : undefined }); return; }
  if (th.kind === 'item') { itemTile(ctx, th.entry, x - r - 2, y - r - 2, r * 2 + 4, { sel, count: false }); return; }
  if (th.kind === 'pet') { petThumb(ctx, th.id, x, y, r, t, sel); return; }
  if (th.kind === 'npc') { npcPortrait(ctx, th.id, x, y, r, { ring: sel ? '#ffd23f' : '#e6cf96', sil: th.sil, zoom: th.sil ? 2.2 : undefined, bg: th.sil ? SIL_BG : undefined }); return; }
  ctx.beginPath(); ctx.arc(x, y + 2, r + 4, 0, TAU); ctx.fillStyle = 'rgba(30,16,6,0.4)'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r + 2, 0, TAU); ctx.fillStyle = '#1a0d06'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = th.sil ? SIL_BG : th.kind === 'card' ? '#2a1c24' : '#4a3424'; ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
  if (th.kind === 'sprite') spriteInBox(ctx, th.id, x - r * 0.95, y - r * 0.9, r * 1.9, r * 1.85, t, { still: true, shadow: false, glyph: 'skull', color: '#e6d8c0', sil: th.sil });
  else if (th.kind === 'card') imageInBox(ctx, th.art, x - r * 1.05, y - r * 1.05, r * 2.1, r * 2.1, { glyph: th.glyph, color: '#e6d8c0' });
  else imageInBox(ctx, th.art, x - r * 0.78, y - r * 0.78, r * 1.56, r * 1.56, { glyph: th.glyph, color: '#f6e6c0' });
  ctx.restore();
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.lineWidth = Math.max(2, r * 0.09); ctx.strokeStyle = sel ? '#ffd23f' : '#e6cf96'; ctx.stroke();
}

export const bossPageForTest = bossPage;
