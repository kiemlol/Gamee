// BOT BATTLE SCOREBOARD (game/bot_battle.js): per-hero match stats for both teams + the scoreboard tables drawn on the
// end-of-match summary screen and on the live hold-Tab / hold-pad-Back overlay.
// Stats come from the real damage path: dealDamage / heal emit world.events 'damage' / 'heal' (after DEF, shields,
// the PvP multiplier), and every source is walked up its owner chain (projectile.owner / .source, companion.owner, burn
// DoT src) to the hero that owns it, so summons / projectiles / DoTs count for their hero. Per hero row:
//   dmg (to enemy heroes), taken (all damage), heal (HP restored to own team incl. self), kills (last hit, else the
//   most recent enemy hitter), deaths, assists (enemy heroes that hit the victim in the last ASSIST_T s, killer excluded),
//   ults (casts: game/scoreboard.js room record, counted in player.fire).
import { W, H } from '../core/engine.js';
import { text, roundRect, glow, rgba } from '../core/render.js';
import { holderOf, roomScore } from './scoreboard.js';
import { heroHead } from '../scenes/hub_ui.js';
import { crown } from '../scenes/screens_ui.js';

export const ASSIST_T = 6;
const COL = { blue: '#4aa8ff', red: '#ff4d5a' };

/** 12345.6 -> '12,346'. */
export function fmtInt(v) { return String(Math.round(v || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

/** Stat row of a hero actor (or of whatever it owns: projectile, summon, DoT source); null for monsters / props. */
function rowOf(S, x) {
  for (let i = 0; i < 6 && x; i++) {
    const r = S.by.get(x);
    if (r) return r;
    const o = x.owner || x.source || x.caster;
    if (!o || o === x) return null;
    x = o;
  }
  return null;
}

/** Start tracking (call once both teams are on the field). blue / red = hero actor lists. */
export function installStats(world, blue, red) {
  const S = { rows: [], by: new Map(), world };
  const add = (p, side) => {
    if (!p || S.by.has(p)) return;
    const r = { actor: p, side, heroId: p.hero.id, name: p.hero.name, you: !!(p.slotData && !p.slotData.isBot),
      dmg: 0, taken: 0, heal: 0, kills: 0, deaths: 0, assists: 0, ultsBase: 0, down: false, hitBy: new Map() };
    const h = holderOf(p);
    r.ultsBase = h ? roomScore(h, world).ults : 0;
    S.rows.push(r); S.by.set(p, r);
  };
  for (const p of blue) add(p, 'blue');
  for (const p of red) add(p, 'red');
  world.events.on('damage', (ev) => {
    const tr = S.by.get(ev.target);
    if (!tr || !(ev.amount > 0)) return;
    tr.taken += ev.amount;
    const sr = rowOf(S, ev.source);
    if (sr && sr.side !== tr.side) { sr.dmg += ev.amount; tr.hitBy.set(sr, world.time); }
  });
  world.events.on('heal', (ev) => {
    const tr = S.by.get(ev.target), sr = rowOf(S, ev.source);
    if (tr && sr && sr.side === tr.side && ev.amount > 0) sr.heal += ev.amount;
  });
  return S;
}

/** Count falls (every fall is OUT in a battle): deaths, kill to the last hitter (or the most recent enemy hitter), assists. */
export function pollDeaths(S) {
  if (!S) return;
  const now = S.world.time;
  for (const r of S.rows) {
    const a = r.actor;
    if (r.down || !(a.out || a.dead || a.downed)) continue;
    r.down = true; r.deaths++;
    let killer = rowOf(S, a.lastHitBy);
    if (killer && killer.side === r.side) killer = null;
    if (!killer) { let bt = -1; for (const [att, t] of r.hitBy) if (att.side !== r.side && t > bt) { bt = t; killer = att; } }
    if (killer) killer.kills++;
    for (const [att, t] of r.hitBy) if (att !== killer && att.side !== r.side && now - t <= ASSIST_T) att.assists++;
  }
}

/** Ult casts this match (scoreboard.js room record minus what it held when the match began). */
function ults(S, r) { const h = holderOf(r.actor); return h ? Math.max(0, roomScore(h, S.world).ults - r.ultsBase) : 0; }
/** MVP score: damage + kills / assists. */
export function mvpScore(r) { return r.dmg + r.kills * 150 + r.assists * 50; }

/** Rows of one side sorted by damage (then kills), plus derived fields; snapshot for tests / rendering. */
export function teamRows(S, side) {
  if (!S) return [];
  return S.rows.filter((r) => r.side === side).map((r) => Object.assign(r, { ults: ults(S, r), out: r.down || !!r.actor.out }))
    .sort((a, b) => b.dmg - a.dmg || b.kills - a.kills);
}
export function mvpOf(S) {
  let best = null;
  if (S) for (const r of S.rows) if (mvpScore(r) > 0 && (!best || mvpScore(r) > mvpScore(best))) best = r;
  return best;
}

// ------------------------------------------------------------------ render
// table columns (x relative to the table's left edge; table width TW)
const TW = 900;
const C = { head: 52, name: 96, nameW: 196, kda: 344, bar: 420, barW: 210, taken: 704, heal: 792, ults: 866 };

/** Two team tables (Blue left, Red right) between y0 and y1. opts {alive:{blue,red}, alpha}. */
export function drawTables(ctx, S, y0, y1, opts = {}) {
  const blue = teamRows(S, 'blue'), red = teamRows(S, 'red');
  let top = 1;
  for (const r of blue.concat(red)) top = Math.max(top, r.dmg);
  const mvp = mvpOf(S);
  const gap = W - 2 * TW - 2 * 40;
  drawTable(ctx, 'blue', blue, 40, y0, y1, top, mvp, opts);
  drawTable(ctx, 'red', red, 40 + TW + gap, y0, y1, top, mvp, opts);
}

function drawTable(ctx, side, rows, x, y0, y1, top, mvp, opts) {
  const col = COL[side], n = Math.max(1, rows.length);
  // rows fill the space up to a comfortable height; the panel shrinks to fit (4v4 / 1v1 leave room below)
  const ry0 = y0 + 92, rh = Math.min(118, (y1 - 10 - ry0) / n);
  y1 = Math.min(y1, ry0 + n * rh + 10);
  ctx.save();
  // panel
  ctx.fillStyle = rgba(side === 'blue' ? '#06142a' : '#2a060c', opts.live ? 0.72 : 0.82);
  roundRect(ctx, x, y0, TW, y1 - y0, 18); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = rgba(col, 0.7); ctx.stroke();
  // team header: name, heroes left, team totals
  const hy = y0 + 30;
  ctx.fillStyle = rgba(col, 0.22); roundRect(ctx, x + 6, y0 + 6, TW - 12, 48, 13); ctx.fill();
  text(ctx, side === 'blue' ? 'BLUE TEAM' : 'RED TEAM', x + 24, hy, { size: 32, color: col, stroke: '#0a0610', sw: 6, align: 'left' });
  const alive = opts.alive ? opts.alive[side] : rows.filter((r) => !r.out).length;
  let k = 0, d = 0, dm = 0;
  for (const r of rows) { k += r.kills; d += r.deaths; dm += r.dmg; }
  text(ctx, `${alive}/${rows.length} standing  ·  ${k} kills  ·  ${fmtInt(dm)} dmg`, x + TW - 22, hy, { size: 21, font: 'body', weight: 800, color: '#f2e6c8', stroke: '#0a0610', sw: 4, align: 'right' });
  // column labels
  const ly = y0 + 74, lab = { size: 17, font: 'body', weight: 800, color: '#bfb196', sw: 0 };
  text(ctx, 'HERO', x + C.name, ly, Object.assign({ align: 'left' }, lab));
  text(ctx, 'K / D / A', x + C.kda, ly, lab);
  text(ctx, 'DAMAGE', x + C.bar, ly, Object.assign({ align: 'left' }, lab));
  text(ctx, 'TAKEN', x + C.taken, ly, lab);
  text(ctx, 'HEALING', x + C.heal, ly, lab);
  text(ctx, 'ULTS', x + C.ults, ly, lab);
  // rows
  const R = Math.max(14, Math.min(40, rh * 0.38));
  rows.forEach((r, i) => {
    const ry = ry0 + i * rh, cy = ry + rh / 2, isMvp = r === mvp;
    if (isMvp) { glow(ctx, x + TW / 2, cy, TW * 0.42, '#ffd36b', 0.22); ctx.fillStyle = 'rgba(255,210,100,0.16)'; }
    else if (r.you) ctx.fillStyle = rgba(col, 0.2);
    else ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(255,255,255,0.07)';
    roundRect(ctx, x + 8, ry + 2, TW - 16, rh - 4, 10); ctx.fill();
    if (isMvp || r.you) { ctx.lineWidth = 2.5; ctx.strokeStyle = isMvp ? '#ffd36b' : rgba(col, 0.9); ctx.stroke(); }
    // portrait (eye-locked head) + MVP crown
    heroHead(ctx, r.heroId, x + C.head, cy, R, { ring: r.out ? '#6a6070' : col, alpha: r.out ? 0.55 : 1 });
    if (r.out) { ctx.save(); ctx.globalAlpha *= 0.5; ctx.beginPath(); ctx.arc(x + C.head, cy, R, 0, Math.PI * 2); ctx.fillStyle = '#05030a'; ctx.fill(); ctx.restore(); }
    if (isMvp) crown(ctx, x + C.head, cy - R - 4, Math.max(9, R * 0.42));
    // name + tags
    const ns = Math.min(26, Math.max(17, rh * 0.32));
    const tags = [];
    if (r.you) tags.push(['YOU', '#fff6c0', '#2a1606']);
    if (isMvp) tags.push(['MVP', '#ffd36b', '#2a1606']);
    if (r.out) tags.push(['OUT', '#5a5060', '#f2e6c8']);
    const twoLine = tags.length && rh >= 50;
    const nx = x + Math.max(C.name, C.head + R + 12), nEnd = x + C.name + C.nameW;
    text(ctx, r.name, nx, twoLine ? cy - ns * 0.42 : cy, { size: ns, color: r.out ? '#a89c90' : '#fff2e0', stroke: '#0a0610', sw: 4, align: 'left', maxWidth: nEnd - nx });
    let tx = nx;
    const ty = twoLine ? cy + ns * 0.55 : cy, ts = Math.max(13, ns * 0.62);
    if (tags.length && !twoLine) tx = nEnd - tags.length * (ts * 3.2 + 6);
    for (const [lbl, bg, fg] of tags) {
      const tw = ts * 3.2;
      ctx.fillStyle = bg; roundRect(ctx, tx, ty - ts * 0.62, tw, ts * 1.24, 6); ctx.fill();
      text(ctx, lbl, tx + tw / 2, ty + 1, { size: ts, color: fg, sw: 0 });
      tx += tw + 6;
    }
    // numbers
    const vs = Math.min(26, Math.max(16, rh * 0.3)), num = { size: vs, font: 'body', weight: 800, color: '#fff2e0', stroke: '#0a0610', sw: 4 };
    text(ctx, `${r.kills} / ${r.deaths} / ${r.assists}`, x + C.kda, cy, num);
    // damage bar (relative to the match's top damage)
    const bh = Math.min(28, Math.max(14, rh * 0.36)), bx = x + C.bar, by = cy - bh / 2;
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; roundRect(ctx, bx, by, C.barW, bh, bh / 2); ctx.fill();
    const f = top > 0 ? r.dmg / top : 0;
    if (f > 0) { ctx.fillStyle = isMvp ? '#ffcf5a' : col; roundRect(ctx, bx, by, Math.max(bh, C.barW * f), bh, bh / 2); ctx.fill(); }
    text(ctx, fmtInt(r.dmg), bx + 12, cy + 1, Object.assign({}, num, { size: Math.min(vs, bh * 0.95), align: 'left' }));
    text(ctx, fmtInt(r.taken), x + C.taken, cy, Object.assign({}, num, { color: '#ffb0a8' }));
    text(ctx, fmtInt(r.heal), x + C.heal, cy, Object.assign({}, num, { color: r.heal > 0 ? '#9cf5a0' : '#8a8478' }));
    text(ctx, String(r.ults), x + C.ults, cy, Object.assign({}, num, { color: '#aaffff' }));
  });
  ctx.restore();
}

/** Live overlay (hold Tab / pad Back during the fight): translucent, the fight keeps running underneath. */
export function drawLiveBoard(ctx, S, k, opts = {}) {
  ctx.save();
  ctx.globalAlpha = k;
  ctx.fillStyle = 'rgba(5,3,10,0.58)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'SCOREBOARD', W / 2, 232, { size: 44, color: '#ffe08a', stroke: '#140a10', sw: 8 });
  drawTables(ctx, S, 262, H - 96, Object.assign({ live: true }, opts));
  ctx.fillStyle = 'rgba(8,5,14,0.85)'; roundRect(ctx, W / 2 - 190, H - 84, 380, 44, 22); ctx.fill();
  text(ctx, opts.hint || 'Release Tab to close', W / 2, H - 62, { size: 22, font: 'body', weight: 800, color: '#e8dcc0', stroke: '#0a0610', sw: 4 });
  ctx.restore();
}
