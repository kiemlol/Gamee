// V8 — the "Explore" lock of the 18 Explore heroes (HEROES[id].unlock 'explore'), shared by the lobby hero picker, the
// Heroes tent, the profile hero picker and the Codex. Such a hero is unlocked by befriending them in Explore (Bonds 100 %
// + their Hero Tale finished -> "Recruit to party" puts the id into profile.unlockedHeroes; game/explore_bonds.js).
// UI text stays English (V4.1 language scope).
import { text, roundRect, glow } from '../core/render.js';
import { icon as iconImg } from './screens_ui.js';
import { HEROES } from '../data/heroes.js';
import { HERO_TABLE } from '../data/explore_heroes.js';

import { bookOfHero } from '../data/mybook.js';
import { BP_HERO_HINT } from '../data/battlepass.js';

export const EXPLORE_COLOR = '#c2461c';
/** Where a locked (not owned) hero comes from: Explore / MyBook (book title) / the Battle Pass. */
export function unlockHint(id) {
  if (isExploreHero(id)) return exploreHint(id);
  if (isStoryHero(id)) return storyHint(id);
  const b = bookOfHero(id);
  return b ? `MyBook: ${b.title}` : BP_HERO_HINT;
}
/** STORY heroes (HEROES[id].unlock 'story', e.g. Odo / Nell): joined by clearing a Story chapter (storyUnlock 'c2' -> 2). */
export function isStoryHero(id) { const h = HEROES[id]; return !!(h && h.unlock === 'story'); }
export function storyHint(id) { const h = HEROES[id], n = h && /^c(\d+)$/.test(h.storyUnlock || '') ? h.storyUnlock.slice(1) : ''; return n ? `Story Chapter ${n}` : 'Story mode'; }
/** Is this an Explore hero (recruited in Explore)? */
export function isExploreHero(id) { const h = HEROES[id]; return !!(h && h.unlock === 'explore') || (!h && !!HERO_TABLE[id]); }
/** Display name (HEROES when filled in, else the brief's roster table). */
export function exploreHeroName(id) { const h = HEROES[id]; return (h && h.name) || (HERO_TABLE[id] && HERO_TABLE[id][0]) || id; }
/** Lock hint: "Meet <Name> in Explore". */
export function exploreHint(id) { void id; return 'Find this hero in Explore'; }   // V8.1: never reveals the name of a hero not found yet

/** Padlock + "EXPLORE" pill (+ hint under it when `size` allows), centred at (x, y). size = the tile size it sits on. */
export function exploreLockBadge(ctx, x, y, size, name, opts = {}) {
  const k = Math.max(0.55, Math.min(1.4, size / 176));
  ctx.save();
  glow(ctx, x, y, 70 * k, '#ff7a4a', 0.28);
  if (opts.icon !== false) iconImg(ctx, 'icons/hero_lock', x, y - 6 * k, 64 * k, 'skull', '#c2361c');
  const pw = 112 * k, ph = 28 * k, py = y + 26 * k;
  ctx.fillStyle = EXPLORE_COLOR; roundRect(ctx, x - pw / 2, py, pw, ph, ph / 2); ctx.fill();
  ctx.lineWidth = Math.max(1.5, 2.5 * k); ctx.strokeStyle = '#ffe27a'; ctx.stroke();
  text(ctx, 'EXPLORE', x, py + ph / 2 + 1, { size: Math.round(17 * k), font: 'body', weight: 800, color: '#fff8e0', sw: 0 });
  if (opts.hint !== false && name && size >= 120) {
    text(ctx, `Meet ${name} in Explore`, x, py + ph + 16 * k, { size: Math.round(14 * k), font: 'body', weight: 800, color: '#ffd8c0', stroke: '#1a0a14', sw: 3, maxWidth: size - 12 });
  }
  ctx.restore();
}
/** Small corner tag "EXPLORE" (lists: Heroes tent roster rows, Codex). Returns its width. */
export function exploreTag(ctx, x, y, h = 22, align = 'left') {
  const w = h * 4.2, lx = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
  ctx.save();
  ctx.fillStyle = EXPLORE_COLOR; roundRect(ctx, lx, y, w, h, h / 2); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#ffe27a'; ctx.stroke();
  text(ctx, 'EXPLORE', lx + w / 2, y + h / 2 + 1, { size: Math.round(h * 0.66), font: 'body', weight: 800, color: '#fff8e0', sw: 0 });
  ctx.restore();
  return w;
}
