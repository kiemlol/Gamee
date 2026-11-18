// BOOK - Traits tab (user 2026-11-04: "หน้า book ให้เพิ่มหมวดรายละเอียด trait ติดตัวแต่ละอันลงไปด้วย ที่เป็นอาชีพเก่า กับ นิสัย"): every former job + personality a general can roll (mtw/recruit.js TRAIT_POOLS), read live from the same data as the hero page's ติดตัว tab.
import { assets } from '../core/assets.js';
import { roundRect, text } from '../core/render.js';
import { TRAIT_POOLS } from '../mtw/recruit.js';
import { traitInfo } from '../mtw/hero_sheet.js';
import { Page, INK_SOFT } from './codex_text.js';

const JOB = { label: 'อาชีพเก่า', color: '#a8541c' }, MIND = { label: 'นิสัย', color: '#2a6ad0' };

function traitPage(id, kind) {
  const T = traitInfo(id), S = 220;
  return new Page([
    { k: 'head', h: S + 24, draw: (ctx, x, y) => {
      if (assets.has(T.icon)) { ctx.save(); roundRect(ctx, x, y, S, S, 16); ctx.clip(); ctx.drawImage(assets.img(T.icon), x, y, S, S); ctx.restore(); }
      ctx.lineWidth = 4; ctx.strokeStyle = '#1a0d06'; roundRect(ctx, x, y, S, S, 16); ctx.stroke();
      const tx = x + S + 34;
      text(ctx, kind.label, tx, y + 36, { size: 24, font: 'body', weight: 800, color: kind.color, sw: 0, align: 'left' });
      text(ctx, T.name, tx, y + 92, { size: 52, font: 'body', weight: 800, color: '#5a2a08', sw: 0, align: 'left' });
      if (T.en) text(ctx, T.en, tx, y + 146, { size: 24, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left' });
    } },
    { k: 'h', text: 'ค่าพลัง', glyph: 'star' },
    { k: 'p', text: T.status ? `**${T.status}**` : 'ไม่มีค่าพลังเพิ่ม' },
    { k: 'h', text: 'รายละเอียด', glyph: 'feather' },
    { k: 'p', text: T.detail || 'ไม่มีรายละเอียดเพิ่ม' },
  ]);
}
function group(out, kind, ids) {
  out.push({ header: true, label: `${kind.label} (${ids.length})`, color: kind.color });
  for (const id of ids) {
    const T = traitInfo(id);
    out.push({ id, label: T.name, sub: T.status, subColor: kind.color, thumb: { kind: 'card', art: T.icon, glyph: 'star' }, color: kind.color, build: () => traitPage(id, kind) });
  }
}
export function traitEntries() {
  const out = [];
  group(out, JOB, TRAIT_POOLS.background);
  group(out, MIND, TRAIT_POOLS.personality);
  return out;
}
