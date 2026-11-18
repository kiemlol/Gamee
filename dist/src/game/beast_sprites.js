// Painted skill beasts (user 2026-10-25: "ให้สกิลมังกรขงเบ้ง วาดมังกรขึ้นมาเหมือนจิ้งจอกสุมาอี้ ให้มี 5 สี ... วาดมังกรใหม่ให้สกิลกวนอูด้วย
// และสกิลเตียวหุยเป็นงู"). Sheets cut by assets/src/shu_beasts/cut_beasts.py into skills/<set>_<1..5>.png, colours in this order:
// 1 cyan, 2 violet, 3 gold, 4 orange-red, 5 green.
//   zl_dragon  Zhuge Liang's diving dragons   (drawn diving down-right at 45 deg)
//   gy_dragon  Guan Yu's charging dragon      (side view, head on the right)
//   zf_snake   Zhang Fei's striking serpent   (side view, head on the right)
import { drawSprite, glow } from '../core/render.js';
import { assets } from '../core/assets.js';

export const BEAST_COLORS = ['#3ae8ff', '#b07aff', '#ffd25a', '#ff7a3a', '#5aff8a'];
/** Look 'a'..'e' (or 1..5) -> sprite number 1..5. */
export const beastN = (style) => { const i = 'abcde'.indexOf(style); return i >= 0 ? i + 1 : Math.max(1, Math.min(5, style | 0 || 1)); };
export const beastReady = (set, n) => !!assets.img(`skills/${set}_${n}`);

/**
 * Draw beast sprite `set`_n at (x, y) heading along angle `dir`; `native` = the angle the sprite itself faces (0 = right,
 * PI/4 = down-right). Mirrored when heading left so it is never upside down. h = drawn height, ax/ay = anchor.
 * glowA > 0 adds a soft colour halo and a light pass on top (the skills glow).
 */
// lit: alpha of the additive (glowing) copy of the sprite on top (was always 0.3); shine: blurred colour halo hugging the body
export function drawBeast(ctx, set, n, x, y, dir, native, h, { ax = 0.5, ay = 0.5, alpha = 1, glowA = 0.5, glowR = null, lit = 0.3, shine = 0 } = {}) {
  const img = assets.img(`skills/${set}_${n}`);
  if (!img || !img.width || alpha <= 0) return false;
  const left = Math.cos(dir) < 0, rot = left ? dir - (Math.PI - native) : dir - native, scale = h / img.height;
  const o = { raw: true, scale, ax, ay, flip: left, rot, alpha };
  if (glowA > 0) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, y, glowR || h * 0.8, BEAST_COLORS[n - 1], glowA * alpha);
    ctx.restore();
  }
  if (shine > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = BEAST_COLORS[n - 1]; ctx.shadowBlur = 28; drawSprite(ctx, `skills/${set}_${n}`, x, y, Object.assign({}, o, { alpha: Math.min(1, alpha * shine) })); ctx.restore(); }
  drawSprite(ctx, `skills/${set}_${n}`, x, y, o);
  if (glowA > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; drawSprite(ctx, `skills/${set}_${n}`, x, y, Object.assign({}, o, { alpha: Math.min(1, alpha * lit) })); ctx.restore(); }
  return true;
}
