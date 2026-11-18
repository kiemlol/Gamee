// V5 hero classes — shared drawing for the class icon + "Gunner" badge (heroes tent, profile hero picker, codex; the
// lobby can use it too). Data: CLASSES / heroClass / heroClassLabel in src/data/heroes.js. Icons 'icons/class_<id>'
// (drawn coloured disc + glyph while the art is missing). UI text stays English (V4.1 language scope).
import { assets } from '../core/assets.js';
import { text, roundRect, rgba, shade, measure, glow } from '../core/render.js';
import { glyph } from './screens_ui.js';
import { CLASSES, heroClass, heroClassLabel } from '../data/heroes.js';

export { CLASSES, heroClass, heroClassLabel };

/** Class icon centred at (x, y), `size` px tall. Returns true when the painted icon was used. */
export function classIcon(ctx, classId, x, y, size, o = {}) {
  const c = CLASSES[classId];
  if (!c) return false;
  const id = c.icon;
  if (id && assets.has(id)) {
    const img = assets.img(id), k = size / Math.max(img.width, img.height);
    const a = ctx.globalAlpha;
    if (o.alpha != null) ctx.globalAlpha = a * o.alpha;
    ctx.drawImage(img, x - (img.width * k) / 2, y - (img.height * k) / 2, img.width * k, img.height * k);
    ctx.globalAlpha = a;
    return true;
  }
  ctx.save();
  ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(x, y, size * 0.46, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = Math.max(2, size * 0.06); ctx.strokeStyle = shade(c.color, -0.5); ctx.stroke();
  ctx.restore();
  glyph(ctx, c.glyph || 'star', x, y, size * 0.52, '#fff8e6');
  return false;
}

/**
 * Class badge of a hero: icon + class name in a rounded pill. o {size (text px, 20), align 'center'|'left'|'right',
 * dark (dark pill for dark screens, default true), alpha}. Returns {w, h} (0 when the hero has no class).
 */
export function classBadge(ctx, heroId, x, y, o = {}) {
  const c = heroClass(heroId);
  if (!c) return { w: 0, h: 0 };
  const size = o.size || 20, h = Math.round(size * 1.7), ic = h * 1.15;
  const label = c.name.toUpperCase();
  const tw = measure(ctx, label, size, 'display');
  const w = ic * 0.78 + tw + size * 0.9;
  const lx = o.align === 'left' ? x : o.align === 'right' ? x - w : x - w / 2;
  ctx.save();
  if (o.alpha != null) ctx.globalAlpha *= o.alpha;
  if (o.glow) glow(ctx, lx + w / 2, y, w * 0.7, c.color, 0.25);
  ctx.fillStyle = o.dark === false ? rgba(c.color, 0.18) : 'rgba(18,10,8,0.72)';
  roundRect(ctx, lx, y - h / 2, w, h, h / 2); ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = rgba(c.color, 0.95); ctx.stroke();
  classIcon(ctx, c.id, lx + ic * 0.32, y - 1, ic);
  text(ctx, label, lx + ic * 0.78 + tw / 2 + size * 0.2, y + 1, { size, color: o.dark === false ? shade(c.color, -0.45) : '#fff3d6', stroke: o.dark === false ? null : '#120a08', sw: o.dark === false ? 0 : 3 });
  ctx.restore();
  return { w, h };
}
