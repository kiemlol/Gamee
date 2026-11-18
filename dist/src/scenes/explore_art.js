// EXPLORE v2 drawing helpers for the NPC cast and cutscene speakers (docs/ARCH.md §21). NPC art comes from the `art`
// block of data/explore_npcs.js (own sheet props/npc_<id>_0..2, or `hero: '<heroId>'` = an existing hero's frames),
// so swapping an NPC to an existing game character only touches the data file.
// V9 (docs/STORY_V9.md §10): speakers 'margin' (a handwritten note card, no portrait: drawn by expedition_story.js),
// 'mon:<monsterId>' (a monster speaks: its sprite frame 0 = game/explore_monsters.js monsterInfo, name = its def name
// through tr()), the 12 V9 NPCs on 4-pose sheets (props/npc_<id>_0..3: 0 idle, 1 walk, 2 wave, 3 special) and
// 'npc:quillan' named "???" (alias "The Pale Stranger") in scenes before his aliasUntil beat (v4_pages).
import { EYE_K } from '../data/eyes.js';
import { assets } from '../core/assets.js';
import { drawSprite, drawShadow, text, glow } from '../core/render.js';
import { HEROES, heroDrawScale } from '../data/heroes.js';
import { NPC_ROSTER } from '../data/explore_npcs.js';
import { heroHead } from './hub_ui.js';
import { PETS } from '../data/pets.js';
import { drawPet } from '../game/pet.js';
import { arcPet } from '../game/explore_arcs.js';
import { monsterInfo } from '../game/explore_monsters.js';
import { ALL_ENEMIES } from '../data/enemies.js';
import { BEAT_BY_ID } from '../data/explore_story.js';
import { tr } from '../core/i18n.js';

const TAU = Math.PI * 2;
export const WREN_ART = { sprite: 'heroes/skins/ironbloom', frames: 2, h: 164 };   // Iron Bloom (2026-10-29) replaced Margaret   // V8.1: Margaret (Milo's Jeweler art) replaced Wren

/** Sprite id of an art block's frame f (frames wrap). V8 hero NPCs: heroes/<id>_f, else `fallback` (the source skin). */
export function artFrame(art, f = 0) {
  if (!art) return null;
  if (art.hero) {
    const id = `heroes/${art.hero}_${Math.max(0, f) % 4}`;
    return !art.fallback || assets.has(`heroes/${art.hero}_0`) ? id : `${art.fallback}_${Math.max(0, f) % 4}`;
  }
  const n = art.frames || 1;
  return `${art.sprite}_${Math.max(0, f) % n}`;
}
/** Camp draw height of an art block (hero art keeps its own size via heroDrawScale). */
export function artHeight(art) {
  if (!art) return 146;
  if (art.hero) return 150 * heroDrawScale(art.hero);
  const k = art.sprite && EYE_K[art.sprite];   // EYE-LINE rule: eyes at Milo's camp eye height
  if (k) return Math.round(150 * 108 / 110 * k);
  return art.h || 146;
}
export function npcArt(id) { const N = NPC_ROSTER[id]; return N ? N.art : null; }
/** Draw an NPC standing at (x, y feet). opts {h (override), scale, frame, flip, alpha, silhouette, sy} */
export function drawNpc(ctx, id, x, y, opts = {}) {
  const art = npcArt(id);
  if (!art) return;
  const h = (opts.h || artHeight(art)) * (opts.scale || 1), fid = artFrame(art, opts.frame || 0);
  if (opts.shadow !== false) drawShadow(ctx, x, y, h * 0.22, h * 0.07, 0.32 * (opts.alpha == null ? 1 : opts.alpha));
  if (!assets.has(fid)) {   // stand-in: a coloured bean with a face
    ctx.save(); ctx.globalAlpha *= opts.alpha == null ? 1 : opts.alpha;
    ctx.fillStyle = opts.silhouette ? '#1a1420' : (NPC_ROSTER[id].color || '#ffd890');
    ctx.beginPath(); ctx.ellipse(x, y - h * 0.45, h * 0.24, h * 0.45, 0, 0, TAU); ctx.fill();
    ctx.restore();
    return;
  }
  drawSprite(ctx, fid, x, y, { h, flip: !!opts.flip, alpha: opts.alpha == null ? 1 : opts.alpha, sy: opts.sy || 1,
    tint: opts.silhouette ? '#120c18' : opts.dim ? '#140c1c' : null, tintAlpha: opts.silhouette ? 1 : opts.dim || 0.55, sil: opts.sil });
}
/** Round portrait (head crop) of an NPC. opts {ring, silhouette, sil (Book: glow silhouette), zoom, bg, frame} */
export function npcPortrait(ctx, id, x, y, r, opts = {}) {
  const art = npcArt(id);
  if (art && art.hero && !opts.silhouette && !opts.sil && (assets.has(`heroes/${art.hero}_0`) || !art.fallback)) { heroHead(ctx, art.hero, x, y, r, { ring: opts.ring || '#e6cf96' }); return; }
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y + 3, r + 5, 0, TAU); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r + 4, 0, TAU); ctx.fillStyle = '#1a0d06'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  const g = ctx.createRadialGradient(x, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, opts.silhouette ? '#4a4258' : '#5a4636'); g.addColorStop(1, opts.silhouette ? '#241c2e' : '#2e2018');
  ctx.fillStyle = opts.bg || g; ctx.fill();
  ctx.save(); ctx.clip();
  const hh = r * (opts.zoom || 3.3);   // the head (top ~40 % of a chibi) fills the circle
  drawNpc(ctx, id, x, y - r * 1.05 + hh, { h: hh, shadow: false, silhouette: !!opts.silhouette, sil: opts.sil, frame: opts.frame || 0 });
  ctx.restore();
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.lineWidth = Math.max(2, r * 0.09); ctx.strokeStyle = opts.ring || '#e6cf96'; ctx.stroke();
  ctx.restore();
}

/** Cutscene speaker: {name, color, kind: 'npc'|'hero'|'wren'|'narrator'|'margin'|'mon', id} — 'lead' = the adventurer's
 *  hero. o = {beat (index of the beat being played: NPC aliases), name (a line's name-plate override)}. */
export function speakerOf(who, p, o = {}) {
  const sp = speakerBase(who, p, o);
  if (o.name && sp.kind !== 'narrator' && sp.kind !== 'margin') { sp.name = o.name; sp.alias = null; }
  return sp;
}
function speakerBase(who, p, o) {
  if (!who || who === 'narrator') return { kind: 'narrator', name: '', color: '#e6d4ab' };
  if (who === 'margin') return { kind: 'margin', name: 'V.', color: '#c8a868' };   // V9: a note in the margin
  if (who.startsWith('mon:')) {   // V9: a monster speaks
    const id = who.slice(4), mi = monsterInfo(id), d = ALL_ENEMIES[id];
    return { kind: 'mon', id, name: mi ? tr(mi.name) : id, sub: d && d.subtitle ? tr(d.subtitle) : '', sprite: mi ? mi.sprite : null, boss: !!(mi && mi.boss), color: (d && (d.glow || d.aura)) || '#b08aff' };
  }
  if (who === 'wren') return { kind: 'wren', name: 'Margaret', color: '#e0b84a' };   // speaker id stays 'wren' (story data)
  if (who === 'pet') { const id = arcPet(p); return { kind: 'pet', id, name: (PETS[id] && PETS[id].name) || 'Mochi', color: '#ffd0e8' }; }   // V8 (Sylas' tale)
  if (who.startsWith('npc:')) {
    const id = who.slice(4), N = NPC_ROSTER[id];
    const ab = N && N.aliasUntil && BEAT_BY_ID[N.aliasUntil], hidden = !!(ab && (o.beat == null || o.beat < ab.index));   // V9: Quillan = "???"
    return { kind: 'npc', id, name: hidden ? '???' : N ? N.name : id, alias: hidden ? tr(N.alias || '') : null, color: (N && N.color) || '#ffe08a' };
  }
  const hid = who === 'lead' ? (p && p.heroId) || 'bram' : who;
  const Hh = HEROES[hid];
  return { kind: 'hero', id: hid, name: Hh ? Hh.name : hid, color: (Hh && (Hh.lightColor || Hh.color)) || '#ffe08a' };
}
/** Big standing art of a speaker (cutscenes): feet at (x, y), h = draw height. */
export function drawSpeaker(ctx, sp, x, y, h, opts = {}) {
  if (!sp || sp.kind === 'narrator') return;
  const t = opts.t || 0, bob = Math.sin(t * 2.2) * 0.012;
  if (opts.glow) glow(ctx, x, y - h * 0.5, h * 0.75, sp.color, 0.25);
  const dim = opts.dim ? { tint: '#140c1c', tintAlpha: opts.dim } : {};   // the listener: darkened, not see-through
  if (sp.kind === 'npc') { drawNpc(ctx, sp.id, x, y, { h: h * (artHeight(npcArt(sp.id)) / 146), flip: !!opts.flip, frame: opts.frame || 0, sy: 1 + bob, alpha: opts.alpha, dim: opts.dim }); return; }
  if (sp.kind === 'mon') {   // V9: a monster speaker (frame 0, bigger for bosses, a soft rim glow in its colour)
    const mh = h * (sp.boss ? 1.3 : 1.05);
    drawShadow(ctx, x, y, mh * 0.24, mh * 0.06, 0.35);
    if (!opts.dim) glow(ctx, x, y - mh * 0.45, mh * 0.6, sp.color, 0.3);
    if (sp.sprite) drawSprite(ctx, sp.sprite, x, y, Object.assign({ h: mh, flip: !!opts.flip, sy: 1 + bob }, dim));
    return;
  }
  if (sp.kind === 'pet') {   // V8: the adventurer's pet (Sylas' tale), drawn small and bouncy
    drawShadow(ctx, x, y, h * 0.12, h * 0.04, 0.3);
    const hop = Math.abs(Math.sin(t * 5)) * h * 0.03;
    ctx.save(); if (opts.dim) ctx.globalAlpha *= 0.55;
    drawPet(ctx, sp.id, x, y - hop, { h: h * 0.42, frame: Math.floor(t * 4) % 2, flip: !!opts.flip });
    ctx.restore();
    return;
  }
  if (sp.kind === 'wren') {
    drawShadow(ctx, x, y, h * 0.2, h * 0.06, 0.3);
    const fid = WREN_ART.sprite + '_' + ((opts.frame || 0) % 2 ? 3 : 0);   // Margaret: idle wave / pointing
    drawSprite(ctx, fid, x, y, Object.assign({ h: h * (108 / 110) * (EYE_K['heroes/skins/milo_jeweler'] || 1), flip: !!opts.flip, sy: 1 + bob, alpha: opts.alpha == null ? 1 : opts.alpha }, dim));
    return;
  }
  drawShadow(ctx, x, y, h * 0.2, h * 0.06, 0.3);
  drawSprite(ctx, `heroes/${sp.id}_${(opts.frame || 0) % 2}`, x, y, Object.assign({ h: h * heroDrawScale(sp.id), flip: !!opts.flip, sy: 1 + bob, alpha: opts.alpha == null ? 1 : opts.alpha }, dim));
}
export { text };
