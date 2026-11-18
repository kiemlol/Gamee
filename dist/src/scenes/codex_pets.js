// Book "Pets" tab: every pet (data/pets.js PETS / PET_ORDER) with its animated art (game/pet.js drawPet, all four
// poses), look + description, the stats it gives the hero who brings it (with what each stat does), its rarity and
// every way to get one (start copy, Neko's shop, Star Tokens, Pet Eggs, Battle Pass, Present Boxes, Central Market)
// and - for the open adventurer - copies owned and which heroes wear it. Everything is read from the live data, so a
// new pet / price / Battle Pass reward shows up automatically. Built by codex_pages (entries + pages).
import { roundRect, rgba, shade, glow } from '../core/render.js';
import { PETS, PET_ORDER, PET_FRAMES, PET_STAT_INFO, petStart, petRarityId, petEggWeight } from '../data/pets.js';
import { drawPet } from '../game/pet.js';
import { HEROES } from '../data/heroes.js';
import { RARITIES, PRESENT_GOODIES } from '../data/items.js';
import { PET_PRICE, petPrice, STAR_OFFERS, SPECIALS } from '../data/shop.js';
import { BP_TRACK, BP_MAX } from '../data/battlepass.js';
import { keyInfo } from '../data/market.js';
import { petCount, petUsers, petFree } from '../game/inventory.js';
import { heroHead } from './hub_ui.js';
import { PET_SKILLS, petSkillIcon } from '../data/pet_skills.js';
import { GAME_RULES } from '../data/config.js';
import { thai } from './codex_text.js';
import { T, N, F, Page, rawText, fitTitle, pill, layoutRich, drawRich, lineH, INK, INK_SOFT } from './codex_text.js';

const TAU = Math.PI * 2;
// hero page words (fix 2026-11-01, user: "ค่าพลังมันไม่ตรงกับตัวเกมใหม่"): the pet's stats as the hero page sheet stats it adds to
// (data/pets.js PET_STAT_INFO: hp -> MaxHP, atk -> Damage, def -> Armor ...), the same numbers profile.battleSheet / the battle add
const STAT_ORDER = Object.keys(PET_STAT_INFO).filter((k) => k !== 'lds');
const STAT_LBL = Object.fromEntries(STAT_ORDER.map((k) => [k, k === 'summons' ? 'SUMMON' : k === 'spd' ? 'Move speed' : k === 'aspd' ? 'ASPD' : PET_STAT_INFO[k].label]));
const STAT_COL = { hp: '#d8402e', atk: '#c0602a', matk: '#2a6ad0', def: '#7a6a4a', mdef: '#6a4ab0', hit: '#a05a2a', flee: '#2a8a6a', block: '#5a6a7a', counter: '#8a3a3a', crit: '#c03a6a',
  str: '#b0482a', agi: '#2f9a3c', int: '#3a5ac0', luk: '#b8860b', spd: '#2f9a3c', aspd: '#7a8a2a', lucky: '#b8860b', summons: '#1a9a8a' };
const STAT_TXT = {
  hp: 'MaxHP: more health, the hero can take more hits before falling.',
  atk: 'Damage: stronger physical attacks (sword, spear, bow and thrown weapons).',
  matk: 'M.Dmg: stronger magic attacks (spells, orbs and elements).',
  def: 'Armor: taken off every physical hit.',
  mdef: 'M.Def: taken off every magic hit.',
  hit: 'Hit: fewer misses against dodging foes.',
  flee: 'Flee: more enemy attacks miss.',
  block: 'Block: more chance to block a hit.',
  counter: 'Counter: more chance to strike back.',
  crit: 'Critical: more chance of a critical hit.',
  lucky: 'Lucky: more chance to dodge a hit, and less chance to be hit critically.',
  str: 'STR: a main stat - more Damage and MaxHP.',
  agi: 'AGI: a main stat - more Flee, attack speed and move speed.',
  int: 'INT: a main stat - more M.Dmg and M.Def.',
  luk: 'LUK: a main stat - more Critical and Lucky.',
  spd: 'Moves faster around the battlefield (px per second).',
  aspd: 'Attacks faster (seconds off every basic attack).',
  summons: 'One more army seat: bring one more hero into every battle.',
};
const POSES = [['idle', 'Idle'], ['hop', 'Hop'], ['happy', 'Happy'], ['sleep', 'Sleep']];

const ids = () => PET_ORDER.filter((id) => PETS[id]);
const isSummon = (id) => !!(PETS[id].stats && PETS[id].stats.summons);
/** Pet rarity (same as the Central Market): Common pets, start pets Rare, the +1 Summon pets Epic. */
export function petRarity(id) { const k = keyInfo('pet:' + id); return (k && k.rarity) || petRarityId(id); }
const rarInk = (r) => (RARITIES[r] || RARITIES.rare).dark;
/** "HP +40  DEF +5" */
export function petStatLine(id) {
  const s = PETS[id].stats || {};
  return STAT_ORDER.filter((k) => s[k]).map((k) => (k === 'summons' ? `+${s[k]} ${STAT_LBL[k]}` : `${STAT_LBL[k]} +${s[k]}`)).join('  ');
}
/** Pet Egg hatch chance per pet (inventory.rollPetEgg: weight by rarity, data/pets.js PET_EGG_WEIGHT). */
function eggChance(id) {
  const w = petEggWeight;
  const tot = ids().reduce((a, p) => a + w(p), 0);
  return tot ? w(id) / tot : 0;
}
/** Battle Pass levels that give this pet ({pet}) or a Pet Egg, per track. */
function bpSources(id) {
  const out = { pet: { free: [], premium: [] }, egg: { free: [], premium: [] } };
  for (let L = 1; L <= (BP_MAX || 100); L++) {
    const r = BP_TRACK[L];
    if (!r) continue;
    for (const tr of ['free', 'premium']) for (const e of r[tr] || []) {
      if (e.pet === id) out.pet[tr].push(L);
      if (e.id === 'pet_egg') out.egg[tr].push(L);
    }
  }
  return out;
}
const lv = (a) => `Lv ${a.join(', ')}`;   // 'Lv 18, 35, 38'

// ------------------------------------------------------------------ art
function petArt(ctx, id, cx, footY, h, t, frame, off = 0) {
  const p = PETS[id], f = frame == null ? 0 : frame;   // the Book shows the idle pose only (no hop / happy / sleep cycling)
  const hop = f === 1 ? Math.abs(Math.sin((t + off) * 9)) * h * 0.12 : 0;
  const bob = f === 3 ? Math.sin((t + off) * 2) * 0.02 : Math.sin((t + off) * 3) * 0.025;
  const fly = p.flies ? h * 0.1 + Math.sin((t + off) * 2.2) * h * 0.04 : 0;
  ctx.fillStyle = 'rgba(40,20,8,0.22)'; ctx.beginPath(); ctx.ellipse(cx, footY - 2, h * 0.34 * (1 - (hop + fly) / (h * 0.6)), h * 0.07, 0, 0, TAU); ctx.fill();
  drawPet(ctx, id, cx, footY - hop - fly, { h, frame: f, sx: 1 - bob, sy: 1 + bob });
  if (f === 3) {
    const zs = Math.max(22, Math.round(h * 0.2));
    for (let i = 0; i < 2; i++) { const k = ((t * 0.6 + i * 0.5) % 1); rawText(ctx, 'z', cx + h * 0.3 + k * h * 0.12 + Math.sin(t * 2 + i) * 3, footY - h * 0.6 - k * h * 0.3, { size: Math.round(zs * (0.7 + k * 0.5)), font: 'display', color: '#5a6ab8', stroke: '#fff8e6', sw: 3, alpha: Math.min(1, (1 - k) * 2) }); }
  }
}
/** Round list thumbnail of a pet. */
export function petThumb(ctx, id, x, y, r, t, sel) {
  const p = PETS[id];
  if (!p) return;
  ctx.beginPath(); ctx.arc(x, y + 2, r + 4, 0, TAU); ctx.fillStyle = 'rgba(30,16,6,0.4)'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r + 2, 0, TAU); ctx.fillStyle = '#1a0d06'; ctx.fill();
  const g = ctx.createRadialGradient(x, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, shade(p.color, 0.25)); g.addColorStop(1, shade(p.dark || p.color, 0.1));
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
  drawPet(ctx, id, x, y + r * 0.82 - (sel ? Math.abs(Math.sin(t * 5)) * r * 0.12 : 0), { h: r * 1.7, frame: 0 });
  ctx.restore();
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.lineWidth = Math.max(2, r * 0.09); ctx.strokeStyle = sel ? '#ffd23f' : '#e6cf96'; ctx.stroke();
}
function plate(ctx, x, y, w, h, color) {
  const g = ctx.createRadialGradient(x + w / 2, y + h * 0.62, 10, x + w / 2, y + h * 0.62, Math.max(w, h) * 0.62);
  g.addColorStop(0, rgba(color, 0.5)); g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = 'rgba(70,40,16,0.10)'; roundRect(ctx, x, y, w, h, 22); ctx.fill();
  ctx.fillStyle = g; roundRect(ctx, x, y, w, h, 22); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = rgba(shade(color, -0.4), 0.55); roundRect(ctx, x, y, w, h, 22); ctx.stroke();
  ctx.fillStyle = rgba(color, 0.25); ctx.beginPath(); ctx.ellipse(x + w / 2, y + h - 22, w * 0.36, 16, 0, 0, TAU); ctx.fill();
}

// ------------------------------------------------------------------ list
/** Book list entries for the Pets tab. pr() = the open adventurer (or null). */
export function petEntries(pr) {
  const out = [{ id: 'about', label: T('About Pets'), sub: T('How pets work'), thumb: { kind: 'icon', art: 'pets/mochi_0', glyph: 'heart' }, color: '#ff8ab0', build: () => aboutPage(pr) }];
  const group = (label, color, list) => {
    if (!list.length) return;
    out.push({ header: true, label, color });
    for (const id of list) {
      const r = petRarity(id);
      out.push({ id, label: N(PETS[id].name), sub: petStatLine(id), subColor: rarInk(r), thumb: { kind: 'pet', id }, color: PETS[id].color, build: () => petPage(id, pr) });
    }
  };
  const isCommon = (id) => petRarityId(id) === 'common';
  group(T('Starter Pets'), '#2f8a5a', ids().filter((id) => !isSummon(id) && !isCommon(id) && !PETS[id].bossPet));
  group(T('Summon Pets'), '#1a8a8a', ids().filter((id) => isSummon(id)));
  group(T('Common Pets'), (RARITIES.common && RARITIES.common.dark) || '#6a6a6a', ids().filter((id) => isCommon(id) && !isSummon(id)));
  group(T('Boss Pets'), '#a8541c', ids().filter((id) => PETS[id].bossPet));
  return out;
}

// ------------------------------------------------------------------ pages
function aboutPage(pr) {
  const p = pr && pr();
  return new Page([
    { k: 'h', text: T('Pets'), glyph: 'heart' },
    { k: 'p', text: T('Each hero can take one pet along. The pet follows its hero everywhere - in every room, in the camp and on summoned hero allies - and adds its stats to that hero.') },
    { k: 'grid', cols: 3, artH: 150, cells: ids().filter((id) => !PETS[id].bossPet).map((id, i) => ({
      draw: (ctx, x, y, w, h, t) => { glow(ctx, x + w / 2, y + h * 0.6, h * 0.6, PETS[id].color, 0.25); petArt(ctx, id, x + w / 2, y + h - 6, h * 0.82, t, null, i * 1.3); },
      color: PETS[id].dark || '#7a4a22', title: N(PETS[id].name), text: `${T(PETS[id].desc)}\n**${petStatLine(id)}**`,
    })) },
    { k: 'h', text: T('Good to know'), glyph: 'star' },
    { k: 'bul', items: [
      T('Equip a pet on the Heroes screen (pick a hero, then the pet slot).'),
      T('A pet copy can be worn by one hero at a time. Own more copies to give the same pet to more heroes - equipping one that is in use moves it.'),
      T('Kitten, Raccoon and Panda give **+1 Summon**: one more summon slot for the hero who brings them.'),
      T('Puppy, Chick and Frog are **Common** pets: cheaper on the Central Market and the most likely to hatch from a Pet Egg.'),
      F('Buy more copies from Neko for {n} Gold Tokens each, or hatch them from Pet Eggs.', { n: PET_PRICE }),
      T('Feed a Pet Food Bowl to a hero\'s pet: a happy pet gives that hero bonus EXP.'),
      T('Your pet stars in Sylas\' Hero Tale "The Lost Companion" in Explore.'),
    ].filter(Boolean) },
    p ? { k: 'p', text: F('You own **{n}** pet copies in total.', { n: ids().reduce((a, id) => a + petCount(p, id), 0) }), box: '#2f8a5a' } : null,
  ]);
}

function petPage(id, pr) {
  const p = PETS[id], rar = petRarity(id), R = RARITIES[rar] || RARITIES.rare;
  const prof = pr && pr();
  const s = p.stats || {};
  const head = {
    k: 'head', h: 430, draw(ctx, x, y, w, t) {
      plate(ctx, x, y, 380, 420, p.color);
      glow(ctx, x + 190, y + 250, 170, p.color, 0.22);
      petArt(ctx, id, x + 190, y + 380, 250, t);
      const rx = x + 410, rw = w - 410;
      fitTitle(ctx, N(p.name), rx, y + 40, 70, rw);
      const ll = layoutRich(ctx, T(p.look), rw, 26, { weight: 800 });
      drawRich(ctx, ll, rx, y + 84, lineH(26), 26, { color: INK_SOFT, weight: 800 });
      let py = y + 84 + ll.length * lineH(26) + 34, px = rx;
      const pills = [
        { label: T(R.name), color: R.dark, icon: 'star' },
        isSummon(id) && { label: T('+1 SUMMON'), color: '#1a8a8a', icon: 'plus' },
        { label: T(p.flies ? 'Flies' : 'Walks'), color: '#5a6a8a', icon: p.flies ? 'feather' : 'heart' },
        petStart(id) > 0 && { label: T('Starter'), color: '#2f8a5a', icon: 'heart' },
      ];
      for (const pl of pills) { if (pl) px += pill(ctx, pl.label, px, py, { size: 21, h: 36, color: pl.color, icon: pl.icon }) + 10; }
      py += 40;
      const dl = layoutRich(ctx, T(p.desc), rw, 27, { italic: true });
      drawRich(ctx, dl, rx, py, lineH(27), 27, { italic: true, color: INK });
      py += dl.length * lineH(27) + 16;
      // stat summary chips
      px = rx;
      for (const k of STAT_ORDER) if (s[k]) px += pill(ctx, k === 'summons' ? `+${s[k]} ${STAT_LBL[k]}` : `${STAT_LBL[k]} +${s[k]}`, px, py + 18, { size: 24, h: 42, color: STAT_COL[k] }) + 10;
    },
  };
  const poses = {
    k: 'head', h: 200, draw(ctx, x, y, w, t) {
      const n = POSES.length, gap = 16, cw = (w - gap * (n - 1)) / n;
      POSES.forEach(([key, label], i) => {
        const cx = x + i * (cw + gap);
        ctx.fillStyle = rgba(p.color, 0.14); roundRect(ctx, cx, y, cw, 196, 16); ctx.fill();
        ctx.lineWidth = 2.5; ctx.strokeStyle = rgba(shade(p.color, -0.45), 0.5); ctx.stroke();
        petArt(ctx, id, cx + cw / 2, y + 150, 120, t, PET_FRAMES[key], i);
        rawText(ctx, T(label), cx + cw / 2, y + 176, { size: 22, font: 'display', color: shade(p.dark || '#7a4a22', -0.2), align: 'center' });
      });
    },
  };
  // stats: one bar per stat (scaled to the best pet for that stat) + what it does
  const maxOf = (k) => Math.max(1, ...ids().map((q) => (PETS[q].stats || {})[k] || 0));
  const statKs = STAT_ORDER.filter((k) => s[k]);
  const bars = { k: 'bars', labelW: 150, valueW: 110, rowH: 42, items: statKs.map((k) => ({ label: STAT_LBL[k], labelColor: STAT_COL[k], value: s[k], max: maxOf(k), color: STAT_COL[k], text: k === 'summons' ? `+${s[k]}` : `+${s[k]}` })) };
  const statTable = { k: 'table', cols: [0.18, 0.82], boldFirst: true, rows: statKs.map((k) => [`**${STAT_LBL[k]}**`, T(STAT_TXT[k])]) };

  // where to get it
  const bp = bpSources(id), egg = eggChance(id);
  const star = (STAR_OFFERS || []).find((o) => o.pet === id);
  const mk = keyInfo('pet:' + id);
  const presentSold = (SPECIALS || []).find((o) => o.id === 'present_box');
  const presentW = (PRESENT_GOODIES || []).find(([g]) => g === 'pet_egg');
  const rows = [[T('Source'), T('How')]];
  if (petStart(id) > 0) rows.push([T('Starter pet'), F('Every adventurer starts with {n} free copy.', { n: petStart(id) })]);
  if (p.bossPet) rows.push([T('Hunt Book'), T('Drops only from its boss in the Hunt Book.')]);
  if (!p.bossPet && petPrice(id) > 0) rows.push([T("Neko's shop"), F('{n} Gold Tokens per copy (Buy tab, any time).', { n: petPrice(id) })]);   // Balance Editor: per-pet price
  if (star) rows.push([T('Star Tokens'), F('{n} Star Tokens per copy (Stars tab in Neko\'s shop).', { n: star.price })]);
  if (bp.pet.free.length) rows.push([T('Battle Pass (Free)'), F('Given at {lv}.', { lv: lv(bp.pet.free) })]);
  if (bp.pet.premium.length) rows.push([T('Battle Pass (Premium)'), F('Given at {lv}.', { lv: lv(bp.pet.premium) })]);
  if (!p.bossPet) rows.push([T('Pet Egg'), F('**{p}%** chance to hatch {name} from each Pet Egg.', { p: Math.round(egg * 100), name: N(p.name) })]);
  if (mk) rows.push([T('Central Market'), F('Trade with other adventurers - worth about {n} Gold Tokens.', { n: mk.value })]);
  const eggFrom = [];
  if (!p.bossPet && bp.egg.free.length) eggFrom.push(F('Battle Pass Free {lv}', { lv: lv(bp.egg.free) }));
  if (!p.bossPet && bp.egg.premium.length) eggFrom.push(F('Battle Pass Premium {lv}', { lv: lv(bp.egg.premium) }));
  if (!p.bossPet && presentW) eggFrom.push(presentSold ? F('Present Boxes (rare surprise; Neko sells them for {n} Gold Tokens on some days)', { n: presentSold.price }) : T('Present Boxes (rare surprise)'));

  // the open adventurer: copies + wearers
  const users = prof ? petUsers(prof, id).filter((h) => HEROES[h]) : [];
  const own = prof ? {
    k: 'head', h: users.length ? 190 : 70, draw(ctx, x, y, w, t) {
      let px = x;
      px += pill(ctx, F('Owned x{n}', { n: petCount(prof, id) }), px, y + 22, { size: 24, h: 42, color: petCount(prof, id) ? '#2f8a5a' : '#8a6a4a', icon: 'heart' }) + 12;
      pill(ctx, F('{n} free', { n: petFree(prof, id) }), px, y + 22, { size: 24, h: 42, color: '#5a6a8a' });
      users.slice(0, 9).forEach((h, i) => {
        const hx = x + 56 + i * 132, hy = y + 108;
        heroHead(ctx, h, hx, hy, 44, { ring: HEROES[h].color || '#e6cf96' });
        rawText(ctx, N(HEROES[h].name), hx, hy + 66, { size: 22, font: 'display', color: INK, align: 'center', maxWidth: 124 });
      });
    },
  } : null;

  // Boss pets: the one boss move it casts in battle (user 2026-11-04: "นำสกิลพร้อมคำบรรยายไปแสดงผลบนหน้าของ book ด้วย"). Numbers from the rules, so หลังบ้าน changes show here.
  const sk = PET_SKILLS[id], cd = GAME_RULES.petSkillCd, plus = GAME_RULES.petSkillDmg;
  const skill = sk ? [
    { k: 'h', text: thai() ? 'สกิลของสัตว์เลี้ยง' : 'Pet skill', glyph: 'star' },
    { k: 'feat', icon: { art: petSkillIcon(id), glyph: 'star', ring: false }, iconSize: 150, card: sk.c[0], title: thai() ? sk.th : sk.en, tag: { label: thai() ? `ทุก ${cd} วินาที` : `Every ${cd} s`, color: '#a0301a' },
      text: thai() ? `${sk.text}\nใช้เองอัตโนมัติ พร้อมใช้ตั้งแต่เริ่มสู้ แต่ละครั้งที่โดน = Damage หรือ M.Dmg ของฮีโร่ที่พามา + ${plus}` : `${sk.enText}\nCast by itself, ready at the start of a fight. Each hit = the Damage or M.Dmg of the hero who brings it + ${plus}.` },
  ] : [];
  return new Page([
    head,
    ...skill,
    { k: 'h', text: T('Poses'), glyph: 'eye' },
    poses,
    { k: 'h', text: T('What it gives'), glyph: 'shield' },
    { k: 'p', text: T('The hero who brings this pet gets these stats on top of class, AP and gear:') },
    bars,
    statTable,
    isSummon(id) ? { k: 'p', text: T('**+1 Summon**: the only way to get summon slots - 1 slot per Summon pet, in adventures and PvP. Pick the summoned heroes in the lobby / Team Setup.'), box: '#1a8a8a' } : null,
    { k: 'h', text: T('How to get it'), glyph: 'star' },
    { k: 'table', cols: [0.3, 0.7], head: true, color: shade(p.dark || '#7a4a22', -0.1), boldFirst: true, rows },
    eggFrom.length ? { k: 'p', text: `**${T('Pet Eggs come from:')}** ${eggFrom.join(' · ')}`, size: 22 } : null,
    { k: 'h', text: T('Your heroes'), glyph: 'heart' },
    own || { k: 'p', text: T('Open the Book from an adventurer to see your copies.'), size: 20, italic: true, color: INK_SOFT },
    prof && !users.length ? { k: 'p', text: T('No hero is wearing this pet yet. Equip it on the Heroes screen.'), size: 21, italic: true, color: INK_SOFT } : null,
    prof && users.length ? { k: 'p', text: T('Heroes wearing this pet right now.'), size: 20, italic: true, color: INK_SOFT } : null,
  ]);
}
