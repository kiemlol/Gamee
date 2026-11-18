// BOSS DEBUFF ICONS (user 2026-10-29: "บอสโดน ดีบัฟอะไรบ้างอยากเห็น ให้แสดง icon ใต้ชื่อมัน"): a row of small drawn icons under the
// boss HP bar - one per debuff it carries right now, with its stack level (effects.js) and a ring that runs down with its time left.
// Sources: entity status (stun / freeze / root / slow / chill / burn), the stacking effects map (game/effects.js), and the per-skill
// timers on the foe (_silenceUntil, _weakUntil, _blindUntil, _terrorUntil, _wetUntil, _cpMarkUntil, _lureUntil, _zjShockUntil, poisons).
import { text, roundRect, drawSprite } from '../core/render.js';
import { assets } from '../core/assets.js';

const TAU = Math.PI * 2;
// key -> [colour, Thai name]
const KIND = {
  stun: ['#ffd23f', 'มึน'], freeze: ['#8fe0ff', 'แช่แข็ง'], root: ['#7ccf5a', 'ตรึง'], slow: ['#9ab0ff', 'ช้า'], cold: ['#bfe8ff', 'หนาว'],
  burn: ['#ff8a3a', 'ไฟไหม้'], bleed: ['#ff4a5a', 'เลือดออก'], poison: ['#7fe05a', 'พิษ'], paralysis: ['#f2e04a', 'ชา'], wet: ['#4aa8ff', 'เปียก'],
  blind: ['#c8c0d8', 'ตาบอด'], fear: ['#c07aff', 'หวาดกลัว'], silence: ['#e0c8ff', 'ใบ้'], weak: ['#ff7a6a', 'อ่อนแรง'], mark: ['#ff5a8a', 'ถูกหมาย'], lure: ['#ffd84a', 'หลงทอง'],
};

/** Every debuff on actor `a` now: [{ k, lvl, left, max }] (left / max in s, for the timer ring). */
export function debuffsOf(a, time) {
  const out = [], seen = {}, put = (k, left, max, lvl = 0) => {
    if (!(left > 0)) return;
    if (seen[k]) { seen[k].lvl = Math.max(seen[k].lvl, lvl); seen[k].left = Math.max(seen[k].left, left); return; }
    out.push(seen[k] = { k, lvl, left, max: Math.max(max || left, left) });
  };
  const s = a.status || {};
  put('stun', s.stun, 2); put('freeze', s.freeze, 3); put('root', s.root, 3);
  if (s.slow && s.slow.amt > 0) put('slow', s.slow.t, 4); put('slow', s.chill, 4); put('burn', s.burn && s.burn.t, 5);
  for (const id in a.effects || {}) { const f = a.effects[id]; if (f.t > 0 && KIND[id]) put(id, f.t, 10, f.lvl); }
  for (const k of ['_poison', '_v8poison', '_ayPoison']) if (a[k] && a[k].t > 0) put('poison', a[k].t, 6, a[k].stacks || 0);
  const until = (f, k, max = 5) => { if (a[f] > time) put(k, a[f] - time, max); };
  until('_silenceUntil', 'silence'); until('_weakUntil', 'weak'); until('_blindUntil', 'blind'); until('_terrorUntil', 'fear');
  until('_wetUntil', 'wet'); until('_cpMarkUntil', 'mark', 8); until('_lureUntil', 'lure'); until('_zjShockUntil', 'paralysis');
  return out;
}

/** The glyph of one debuff, centred on (0,0), radius r. */
function glyph(ctx, k, r, col) {
  ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = r * 0.16; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const star = (x, y, R) => { ctx.beginPath(); for (let i = 0; i < 10; i++) { const q = i * Math.PI / 5 - Math.PI / 2, d = i % 2 ? R * 0.45 : R; ctx.lineTo(x + Math.cos(q) * d, y + Math.sin(q) * d); } ctx.closePath(); ctx.fill(); };
  const drop = (R, dy = 0) => { ctx.beginPath(); ctx.moveTo(0, -R + dy); ctx.bezierCurveTo(R * 0.9, -R * 0.1 + dy, R * 0.8, R * 0.9 + dy, 0, R * 0.9 + dy); ctx.bezierCurveTo(-R * 0.8, R * 0.9 + dy, -R * 0.9, -R * 0.1 + dy, 0, -R + dy); ctx.fill(); };
  const flake = () => { for (let i = 0; i < 3; i++) { ctx.save(); ctx.rotate(i * Math.PI / 3); ctx.beginPath(); ctx.moveTo(0, -r * 0.8); ctx.lineTo(0, r * 0.8); ctx.moveTo(-r * 0.25, -r * 0.55); ctx.lineTo(0, -r * 0.35); ctx.lineTo(r * 0.25, -r * 0.55); ctx.moveTo(-r * 0.25, r * 0.55); ctx.lineTo(0, r * 0.35); ctx.lineTo(r * 0.25, r * 0.55); ctx.stroke(); ctx.restore(); } };
  const bolt = () => { ctx.beginPath(); ctx.moveTo(r * 0.2, -r * 0.85); ctx.lineTo(-r * 0.45, r * 0.1); ctx.lineTo(0, r * 0.1); ctx.lineTo(-r * 0.2, r * 0.85); ctx.lineTo(r * 0.45, -r * 0.15); ctx.lineTo(0, -r * 0.15); ctx.closePath(); ctx.fill(); };
  switch (k) {
    case 'stun': star(-r * 0.35, -r * 0.2, r * 0.42); star(r * 0.4, -r * 0.35, r * 0.32); star(r * 0.1, r * 0.4, r * 0.36); break;
    case 'freeze': case 'cold': flake(); break;
    case 'root': for (const x of [-0.4, 0, 0.4]) { ctx.beginPath(); ctx.moveTo(r * x, -r * 0.7); ctx.quadraticCurveTo(r * (x + 0.3), 0, r * x, r * 0.75); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(-r * 0.8, r * 0.75); ctx.lineTo(r * 0.8, r * 0.75); ctx.stroke(); break;
    case 'slow': ctx.beginPath(); ctx.moveTo(0, -r * 0.75); ctx.lineTo(0, r * 0.5); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-r * 0.5, r * 0.1); ctx.lineTo(0, r * 0.7); ctx.lineTo(r * 0.5, r * 0.1); ctx.stroke(); break;
    case 'burn': ctx.beginPath(); ctx.moveTo(0, -r * 0.9); ctx.bezierCurveTo(r * 0.9, -r * 0.1, r * 0.75, r * 0.85, 0, r * 0.85); ctx.bezierCurveTo(-r * 0.75, r * 0.85, -r * 0.8, r * 0.1, -r * 0.3, -r * 0.3); ctx.quadraticCurveTo(-r * 0.15, 0, 0, -r * 0.9); ctx.fill(); ctx.fillStyle = '#ffe08a'; drop(r * 0.35, r * 0.35); break;
    case 'bleed': drop(r * 0.8); break;
    case 'poison': drop(r * 0.65, r * 0.1); ctx.beginPath(); ctx.arc(r * 0.55, -r * 0.55, r * 0.18, 0, TAU); ctx.arc(-r * 0.5, -r * 0.35, r * 0.12, 0, TAU); ctx.fill(); break;
    case 'paralysis': bolt(); break;
    case 'wet': drop(r * 0.5, -r * 0.25); ctx.save(); ctx.translate(r * 0.45, r * 0.3); drop(r * 0.35); ctx.restore(); ctx.save(); ctx.translate(-r * 0.45, r * 0.35); drop(r * 0.3); ctx.restore(); break;
    case 'blind': ctx.beginPath(); ctx.moveTo(-r * 0.8, 0); ctx.quadraticCurveTo(0, -r * 0.75, r * 0.8, 0); ctx.quadraticCurveTo(0, r * 0.75, -r * 0.8, 0); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, r * 0.22, 0, TAU); ctx.fill(); ctx.strokeStyle = '#ff5a5a'; ctx.beginPath(); ctx.moveTo(-r * 0.7, -r * 0.7); ctx.lineTo(r * 0.7, r * 0.7); ctx.stroke(); break;
    case 'fear': ctx.beginPath(); ctx.arc(0, -r * 0.1, r * 0.62, Math.PI, 0); ctx.lineTo(r * 0.45, r * 0.7); ctx.lineTo(-r * 0.45, r * 0.7); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#1a0c20'; ctx.beginPath(); ctx.arc(-r * 0.25, -r * 0.05, r * 0.16, 0, TAU); ctx.arc(r * 0.25, -r * 0.05, r * 0.16, 0, TAU); ctx.fill(); break;
    case 'silence': ctx.beginPath(); ctx.ellipse(0, -r * 0.1, r * 0.75, r * 0.55, 0, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-r * 0.35, r * 0.4); ctx.lineTo(-r * 0.55, r * 0.8); ctx.lineTo(0, r * 0.45); ctx.stroke(); ctx.strokeStyle = '#ff5a5a'; ctx.beginPath(); ctx.moveTo(-r * 0.6, -r * 0.6); ctx.lineTo(r * 0.6, r * 0.4); ctx.stroke(); break;
    case 'weak': ctx.beginPath(); ctx.moveTo(-r * 0.6, -r * 0.6); ctx.lineTo(r * 0.05, r * 0.05); ctx.stroke(); ctx.beginPath(); ctx.moveTo(r * 0.25, r * 0.25); ctx.lineTo(r * 0.65, r * 0.65); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-r * 0.75, -r * 0.2); ctx.lineTo(-r * 0.2, -r * 0.75); ctx.stroke(); break;
    case 'mark': ctx.beginPath(); ctx.arc(0, 0, r * 0.6, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, r * 0.18, 0, TAU); ctx.fill(); for (let i = 0; i < 4; i++) { ctx.save(); ctx.rotate(i * Math.PI / 2); ctx.beginPath(); ctx.moveTo(0, -r * 0.9); ctx.lineTo(0, -r * 0.4); ctx.stroke(); ctx.restore(); } break;
    case 'lure': ctx.beginPath(); ctx.arc(0, 0, r * 0.7, 0, TAU); ctx.fill(); ctx.strokeStyle = '#8a5a0a'; ctx.strokeRect(-r * 0.2, -r * 0.2, r * 0.4, r * 0.4); break;
    default: ctx.beginPath(); ctx.arc(0, 0, r * 0.5, 0, TAU); ctx.fill();
  }
}

/** Draw the row at (x, y) = centre-left of the first icon. Returns the row width.
 *  STEADY (user 2026-10-29: "อย่าให้ icon สถานะเด้งไปเด้งมา"): every icon keeps its place in first-come order, glides (never jumps) when one
 *  in front of it ends, fades in / out, and stays 0.5 s after a status blinks off so a debuff that is re-applied every few frames does not flicker. */
const GRACE = 0.5;
export function drawDebuffRow(ctx, a, time, x, y, size = 44, label = true) {
  const S = a._dbRow || (a._dbRow = { t: time, items: {} }), dt = Math.max(0, Math.min(0.1, time - S.t)); S.t = time;
  const now = debuffsOf(a, time), seen = {};
  for (const d of now) {
    let it = S.items[d.k];
    if (!it) it = S.items[d.k] = { k: d.k, born: time, max: d.max, x: null, al: 0 };
    if (it.gone != null && time - it.gone > GRACE) { it.max = d.max; it.al = 0; }   // a fresh application after it had faded out
    it.gone = null; it.lvl = d.lvl; it.left = d.left; it.max = Math.max(it.max, d.left); seen[d.k] = 1;
  }
  for (const k in S.items) { const it = S.items[k]; if (!seen[k]) { if (it.gone == null) it.gone = time; if (time - it.gone > GRACE) delete S.items[k]; } }
  const list = Object.values(S.items).sort((p, q) => p.born - q.born); if (!list.length) return 0;
  const r = size / 2, gap = label ? 8 : 4, k = 1 - Math.exp(-dt * 12);
  list.forEach((d, i) => {
    const tx = i * (size + gap); d.x = d.x == null ? tx : d.x + (tx - d.x) * k;
    d.al = d.gone != null ? Math.max(0, 1 - (time - d.gone) / GRACE) : Math.min(1, d.al + dt * 6);
    const [col, th] = KIND[d.k] || ['#ffffff', d.k], cx = x + r + d.x, left = d.gone != null ? 0 : d.left;
    ctx.save(); ctx.globalAlpha *= d.al; ctx.translate(Math.round(cx), Math.round(y));
    const id = 'icons/status/' + d.k;
    if (assets.has(id)) {   // the chosen art (style B, user 2026-10-29: "เอาแบบ b ใส่เลย"); time spent = a dark sweep over it
      drawSprite(ctx, id, 0, 0, { h: size + 6, ax: 0.5, ay: 0.5 });
      const used = 1 - Math.min(1, left / d.max);
      if (used > 0.01) { ctx.save(); roundRect(ctx, -r, -r, size, size, 8); ctx.clip(); ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, size, -Math.PI / 2, -Math.PI / 2 + TAU * used); ctx.closePath(); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill(); ctx.restore(); }
    } else {   // drawn fallback
      roundRect(ctx, -r, -r, size, size, 9); ctx.fillStyle = 'rgba(20,10,22,0.88)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = col; ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r - 3, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, left / d.max)); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();   // time left
      glyph(ctx, d.k, r * 0.62, col);
    }
    if (d.lvl > 1) text(ctx, String(d.lvl), r - 2, r - 4, { size: label ? 15 : 11, font: 'body', weight: 900, color: '#ffffff', sw: 3, align: 'right' });
    if (label) text(ctx, th, 0, r + 11, { size: 12, font: 'body', weight: 800, color: col, sw: 3 });
    ctx.restore();
  });
  return list.length * (size + gap);
}
