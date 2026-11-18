// EXPEDITIONS map drawing (scenes/expedition.js): painted map (bg/expedition_map), fog of war, animated trails between
// the location pins (icons/exp_<type>), "?" frontier pins, party tokens walking camp -> site -> camp, small shared
// widgets (danger pips, power verdict, reward preview). Pure drawing: the scene owns state and input.
// V9 (docs/STORY_V9.md §11a) — map PAGES: every drawing function takes the page v (1-4 = Volume = MAPS[v].art, its own
// camp pageCamp(v), its places locsOfVol(v)); the book-page frame (gutter, stacked page edges, curled corners = prev /
// next page), the ribbon bookmark tabs I-IV (ui/map_ribbon_N, sealed pages: ui/map_seal) with badges, the page-turn
// animation (drawPageTurn: vertical fold, cream page back, ui/map_page_curl) and the "NEW VOLUME" banner.
import { W, H } from '../core/engine.js';
import { assets } from '../core/assets.js';
import { createCanvas } from '../core/env.js';
import { text, drawShadow, glow, roundRect, rgba, measure, diamond, ring, drawSprite } from '../core/render.js';
import { easeOutBack, clamp } from '../core/math.js';
import { tr } from '../core/i18n.js';
import { heroHead } from './hub_ui.js';
import { glyph, chunky, drawKeys } from './screens_ui.js';
import { LOCATIONS, EXP_TYPES, CAMP, CAMP_ID, DANGER, MOON_ID, MAPS, MAP_ORDER, locsOfVol, volOf } from '../data/expeditions.js';
import { expOf, locState, progressOf, routeTo, hashStr, pageCamp, linksOn, pageInfo, pagesOf } from '../game/expedition.js';
import { VOLUMES } from '../data/explore_story.js';
import { GOLD_ID, STAR_ID } from '../data/items.js';
import { objectiveInfo } from '../game/explore_story.js';
import { arcBattles } from '../game/explore_arcs.js';

export const MAP_ID = 'bg/expedition_map';
/** The painting is drawn at full height on the left; the right column (COL) covers its sea edge. */
export const MAP = { x: 0, y: 0, w: 1620, h: 1080 };
export const COL = { x: 1446, w: W - 1446 };
const TAU = Math.PI * 2;

/** V9: painted map of page v (MAPS[v].art; Vol 1 = bg/expedition_map). */
export const mapArt = (v) => (MAPS[v] && MAPS[v].art) || MAP_ID;
/** Map node: a place, or the camp of page v (pageCamp). */
export const nodeOf = (id, v = 1) => (id === CAMP_ID ? pageCamp(v) : LOCATIONS[id]);
/** Screen position of a pin; the camp is the one of page v (a place is always on its own page). */
export function pinXY(id, v = 1) { const n = nodeOf(id, v); return { x: MAP.x + n.x * MAP.w, y: MAP.y + n.y * MAP.h }; }
export function typeOf(id) { return id === CAMP_ID ? { name: 'Camp', icon: CAMP.icon, color: '#ffd890' } : EXP_TYPES[LOCATIONS[id].type]; }
/** Neighbour list of a node on page v (the camp's = that page's places that link to it). */
export function linksOf(id, v = 1) { return linksOn(id, id === CAMP_ID ? v : volOf(id)); }

// ------------------------------------------------------------------ base map
export function drawMapBase(ctx, t, v = 1) {
  ctx.fillStyle = '#10141c'; ctx.fillRect(0, 0, W, H);
  const art = mapArt(v);
  const fit = MAPS[v] && MAPS[v].fit;   // a painting of another shape drawn at its own rect (the story map)
  if (assets.has(art)) { if (fit) ctx.drawImage(assets.img(art), fit.x, fit.y, fit.w, fit.h); else ctx.drawImage(assets.img(art), MAP.x, MAP.y, MAP.w, MAP.h); }
  else if (assets.has(MAP_ID)) {   // V9 stand-in: the Vol 1 painting tinted per page
    ctx.drawImage(assets.img(MAP_ID), MAP.x, MAP.y, MAP.w, MAP.h);
    ctx.fillStyle = ['', '', 'rgba(150,90,50,0.3)', 'rgba(20,40,110,0.38)', 'rgba(60,70,140,0.32)'][v] || 'rgba(0,0,0,0)'; ctx.fillRect(MAP.x, MAP.y, MAP.w, MAP.h);
  } else {   // stand-in: green land, blue sea
    const g = ctx.createLinearGradient(0, 0, MAP.w, 0);
    g.addColorStop(0, '#3a6a32'); g.addColorStop(0.78, '#5a8a3a'); g.addColorStop(0.82, '#e0c890'); g.addColorStop(0.86, '#2a5a9a');
    ctx.fillStyle = g; ctx.fillRect(MAP.x, MAP.y, MAP.w, MAP.h);
  }
  // drifting cloud shadows (soft, slow)
  ctx.save();
  for (let i = 0; i < 4; i++) {
    const x = ((t * (9 + i * 3) + i * 520) % (MAP.w + 700)) - 350, y = 140 + i * 230 + Math.sin(t * 0.2 + i) * 30;
    const g = ctx.createRadialGradient(x, y, 10, x, y, 260);
    g.addColorStop(0, 'rgba(20,24,40,0.12)'); g.addColorStop(1, 'rgba(20,24,40,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 260, y - 260, 520, 520);
  }
  ctx.restore();
}

// ------------------------------------------------------------------ fog of war
const FOG_K = 4;
/** Offscreen fog (1/4 resolution) of map page v: cloudy mist with holes around explored places + their trails. */
export function buildFog(p, v = 1) {
  const c = createCanvas(MAP.w / FOG_K, MAP.h / FOG_K);
  const g = c && c.getContext && c.getContext('2d');
  if (!g) return null;
  const w = c.width, h = c.height;
  g.fillStyle = 'rgb(206,214,230)'; g.fillRect(0, 0, w, h);
  let s = 12345;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 260; i++) {   // cloud texture
    const x = rnd() * w, y = rnd() * h, r = 8 + rnd() * 34, light = rnd() < 0.6;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, light ? 'rgba(250,252,255,0.55)' : 'rgba(120,132,160,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, a = 1) => {
    const gr = g.createRadialGradient(x, y, r * 0.25, x, y, r);
    gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(0.6, `rgba(0,0,0,${a * 0.85})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const vis = [CAMP_ID, ...expOf(p).unlocked.filter((id) => volOf(id) === v)];
  const at = (id) => { const q = pinXY(id, v); return { x: q.x / FOG_K, y: q.y / FOG_K }; };
  for (const id of vis) {
    const a = at(id);
    hole(a.x, a.y, id === CAMP_ID ? 64 : 46);
    for (const nb of linksOf(id, v)) {   // clear the trail toward every neighbour (fully between explored places)
      const b = at(nb), both = vis.includes(nb), n = 6;
      for (let k = 1; k < n; k++) { const f = k / n; if (!both && f > 0.6) break; hole(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, both ? 30 : 22, both ? 1 : 0.7); }
    }
  }
  for (const id of locsOfVol(v)) if (locState(p, id) === 'frontier') { const a = at(id); hole(a.x, a.y, 26, 0.55); }
  g.globalCompositeOperation = 'source-over';
  return c;
}
export function drawFog(ctx, fog, t) {
  if (!fog) return;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.globalAlpha = 0.9;
  ctx.drawImage(fog, MAP.x, MAP.y, MAP.w, MAP.h);
  ctx.globalAlpha = 0.22;   // second, drifting copy = slow moving mist
  ctx.drawImage(fog, MAP.x + Math.sin(t * 0.13) * 18, MAP.y + Math.cos(t * 0.11) * 12, MAP.w, MAP.h);
  ctx.restore();
}

// ------------------------------------------------------------------ trails
export function edgeCtrl(a, b, key) {
  const bend = (((hashStr(key) % 5) - 2) * 14);
  const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
  return { x: (a.x + b.x) / 2 - (dy / l) * bend, y: (a.y + b.y) / 2 + (dx / l) * bend };
}
const edgeKey = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
/** Every trail between two shown places of page v. hot = Set of edge keys on an active party's route. */
export function drawEdges(ctx, p, t, hot, v = 1) {
  const done = new Set();
  const shown = (id) => id === CAMP_ID || locState(p, id) !== 'hidden';
  const known = (id) => id === CAMP_ID || locState(p, id) === 'unlocked';
  for (const id of [CAMP_ID, ...locsOfVol(v)]) {
    if (!shown(id)) continue;
    for (const nb of linksOf(id, v)) {
      const k = edgeKey(id, nb);
      if (done.has(k) || !shown(nb)) continue;
      done.add(k);
      if (!known(id) && !known(nb)) continue;
      const a = pinXY(id, v), b = pinXY(nb, v), c = edgeCtrl(a, b, k);
      const path = () => { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(c.x, c.y, b.x, b.y); };
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (known(id) && known(nb)) {
        const isHot = hot && hot.has(k);
        path(); ctx.lineWidth = isHot ? 13 : 10; ctx.strokeStyle = 'rgba(30,16,6,0.6)'; ctx.stroke();
        path(); ctx.setLineDash(isHot ? [16, 14] : [12, 12]); ctx.lineDashOffset = -t * (isHot ? 60 : 16);
        ctx.lineWidth = isHot ? 6 : 4.5; ctx.strokeStyle = isHot ? '#ffd23f' : 'rgba(255,240,200,0.88)'; ctx.stroke();
        if (isHot) { ctx.globalCompositeOperation = 'lighter'; path(); ctx.setLineDash([]); ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(255,200,80,0.12)'; ctx.stroke(); }
      } else {
        path(); ctx.setLineDash([4, 12]); ctx.lineDashOffset = -t * 8; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(40,40,60,0.45)'; ctx.stroke();
        path(); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.stroke();
      }
      ctx.restore();
    }
  }
}
/** Polyline (sampled curves) camp -> id along the route (the camp of the place's own page); -> {pts, len[]}. Cached per id. */
const ROUTES = new Map();
export function routePoly(id) {
  let r = ROUTES.get(id);
  if (r) return r;
  const ids = routeTo(id), pts = [], v = volOf(id);
  for (let i = 0; i < ids.length - 1; i++) {
    const a = pinXY(ids[i], v), b = pinXY(ids[i + 1], v), c = edgeCtrl(a, b, edgeKey(ids[i], ids[i + 1]));
    for (let k = i ? 1 : 0; k <= 12; k++) { const f = k / 12, u = 1 - f; pts.push({ x: u * u * a.x + 2 * u * f * c.x + f * f * b.x, y: u * u * a.y + 2 * u * f * c.y + f * f * b.y }); }
  }
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  r = { pts, len, ids, keys: ids.slice(1).map((x, i) => edgeKey(ids[i], x)) };
  ROUTES.set(id, r);
  return r;
}
function along(r, f) {
  const L = r.len[r.len.length - 1] * clamp(f, 0, 1);
  for (let i = 1; i < r.pts.length; i++) if (r.len[i] >= L) {
    const k = (L - r.len[i - 1]) / Math.max(1e-6, r.len[i] - r.len[i - 1]);
    return { x: r.pts[i - 1].x + (r.pts[i].x - r.pts[i - 1].x) * k, y: r.pts[i - 1].y + (r.pts[i].y - r.pts[i - 1].y) * k, dir: Math.sign(r.pts[i].x - r.pts[i - 1].x) || 1 };
  }
  const e = r.pts[r.pts.length - 1];
  return { x: e.x, y: e.y, dir: 1 };
}
/** Where a party token is: out (first 18 % of the trip), at the site, then back home in the last 12 %. */
export function tokenPos(a, now) {
  const pr = progressOf(a, now), E = pr.plan.endFrac, f = pr.frac, r = routePoly(a.loc);
  if (pr.done) return Object.assign(along(r, 0), { phase: 'home', pr });
  if (f < 0.18) return Object.assign(along(r, f / 0.18), { phase: 'out', pr });
  if (f > E - 0.12) return Object.assign(along(r, 1 - (f - (E - 0.12)) / 0.12), { phase: 'back', pr, back: true });
  return Object.assign(along(r, 1), { phase: 'site', pr });
}
/** Party tokens of the trips on page v (parties are global; a token only walks on its own page). */
export function drawTokens(ctx, p, t, now, v = 1) {
  const e = expOf(p);
  e.active.filter((a) => volOf(a.loc) === v).forEach((a, i) => {
    const tp = tokenPos(a, now), lead = a.heroes[0].id;
    let x = tp.x, y = tp.y;
    if (tp.phase === 'site') { x += (tp.pr.paused ? Math.sin(t * 9) * 3 : Math.cos(t * 1.2 + i * 2) * 8) - 62; y += Math.sin(t * 1.2 + i * 2) * 5 + 12; }   // camping left of the pin (shaking when a battle waits)
    if (tp.phase === 'home') { x += 40 + i * 44; y -= 46; }
    const hop = tp.phase === 'out' || tp.phase === 'back' ? Math.abs(Math.sin(t * 7 + i)) * 7 : Math.sin(t * 2 + i) * 2;
    drawShadow(ctx, x, y + 26, 22, 7, 0.4);
    // little banner pole behind the head
    ctx.save(); ctx.strokeStyle = '#2a1406'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 18, y + 18 - hop); ctx.lineTo(x + 18, y - 44 - hop); ctx.stroke();
    ctx.fillStyle = tp.pr.returning ? '#d8402e' : '#ffd23f';
    ctx.beginPath(); ctx.moveTo(x + 19, y - 44 - hop); ctx.lineTo(x + 42 + Math.sin(t * 6) * 2, y - 38 - hop); ctx.lineTo(x + 19, y - 30 - hop); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    heroHead(ctx, lead, x, y - hop, 20, { ring: tp.pr.done ? '#ffd23f' : '#fff3c4', flip: tp.dir < 0 });
    if (a.heroes.length > 1) {
      ctx.beginPath(); ctx.arc(x - 16, y + 14 - hop, 11, 0, TAU); ctx.fillStyle = '#2a1406'; ctx.fill();
      text(ctx, '+' + (a.heroes.length - 1), x - 16, y + 15 - hop, { size: 14, color: '#fff3c4', sw: 0 });
    }
  });
}

// ------------------------------------------------------------------ pins
/** Draw every shown pin of page st.v; returns [{id, r}] hit boxes. st = {v (page), sel, hover, t, now, pop (selection anim)} */
export function drawPins(ctx, p, st) {
  const out = [], e = expOf(p), t = st.t, v = st.v || 1;
  if (st.storyLoc === undefined) { const oi = objectiveInfo(p); st.storyLoc = oi.hidden ? oi.via : oi.loc; st.storyBattle = oi.battle && !oi.hidden; }
  if (!st.taleLocs) st.taleLocs = new Set(arcBattles(p).map((b) => b.loc));   // V8: places with a Hero Tale battle waiting
  const here = new Map(e.active.map((a) => [a.loc, a]));
  const ids = [CAMP_ID, ...locsOfVol(v)].filter((id) => id === CAMP_ID || locState(p, id) !== 'hidden');
  ids.sort((a, b) => pinXY(a, v).y - pinXY(b, v).y);
  for (const id of ids) {
    const { x, y } = pinXY(id, v), state = locState(p, id), sel = st.sel === id, hov = st.hover === id;

    const size = id === CAMP_ID ? 74 : 70;
    const k = sel ? 1 + 0.14 * easeOutBack(clamp(st.pop * 4, 0, 1)) : hov ? 1.07 : 1;
    const bob = state === 'frontier' ? Math.sin(t * 2 + x) * 3 : 0;
    const R = (size / 2) * k, cy = y - 6 + bob;
    drawShadow(ctx, x, y + R * 0.78, R * 0.85, R * 0.28, 0.45);
    if (sel) glow(ctx, x, cy, 140, '#ffd23f', 0.5 + 0.18 * Math.sin(t * 5));
    else if (hov) glow(ctx, x, cy, 100, '#fff0c0', 0.32);
    if (state === 'frontier') {
      ctx.save(); ctx.globalAlpha *= 0.92;
      ctx.beginPath(); ctx.arc(x, cy, R, 0, TAU); ctx.fillStyle = '#2a3346'; ctx.fill();
      ctx.lineWidth = 6; ctx.strokeStyle = '#9aa8c0'; ctx.stroke();
      ctx.lineWidth = 3; ctx.strokeStyle = '#1a1420'; ctx.beginPath(); ctx.arc(x, cy, R + 3, 0, TAU); ctx.stroke();
      text(ctx, '?', x, cy + 2, { size: R * 1.2, color: '#e8eefc', stroke: '#1a1420', sw: 6 });
      ctx.restore();
    } else {
      const ty = typeOf(id), img = ty && ty.icon && assets.has(ty.icon) ? assets.img(ty.icon) : null;
      if (img) { const s = (R * 2) / Math.max(img.width, img.height); ctx.drawImage(img, x - (img.width * s) / 2, cy - (img.height * s) / 2, img.width * s, img.height * s); }
      else { ctx.beginPath(); ctx.arc(x, cy, R, 0, TAU); ctx.fillStyle = (ty && ty.color) || '#ffd890'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = '#1a1420'; ctx.stroke(); }
      if (id !== CAMP_ID) {
        const L = LOCATIONS[id], dc = DANGER[L.danger].color;
        for (let i = 0; i < L.danger; i++) diamond(ctx, x - (L.danger - 1) * 8 + i * 16, cy + R + 4, 6.5, dc, '#1a0d06', 2.5);
        if (!e.scouted.includes(id) && !here.has(id)) {   // never visited: a twinkling "new" star
          const s2 = 1 + Math.sin(t * 5 + x) * 0.15;
          ctx.save(); ctx.translate(x - R * 0.78, cy - R * 0.72); ctx.scale(s2, s2); glyph(ctx, 'star', 0, 0, 22, '#ffe27a'); ctx.restore();
        }
      }
      const a = here.get(id);
      if (a) {   // a party is here: progress ring (or a bouncing "!" when back, a red "!" when a battle waits)
        const pr = progressOf(a, st.now), bx = x + R * 0.78, by = cy - R * 0.72;
        if (pr.paused) fightAlert(ctx, bx, by, 17, t);
        else if (pr.done) {
          const b2 = Math.abs(Math.sin(t * 4)) * 6;
          ctx.beginPath(); ctx.arc(bx, by - b2, 15, 0, TAU); ctx.fillStyle = '#ffd23f'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#2a1406'; ctx.stroke();
          text(ctx, '!', bx, by - b2 + 1, { size: 22, color: '#2a1406', sw: 0 });
        } else {
          ctx.beginPath(); ctx.arc(bx, by, 15, 0, TAU); ctx.fillStyle = 'rgba(16,8,6,0.85)'; ctx.fill();
          ring(ctx, bx, by, 12, pr.barFrac, pr.returning ? '#ff6a4a' : '#7fe0ff', 4);
          glyph(ctx, 'hourglass', bx, by, 12, '#fff3c4');
        }
      }
    }
    if (sel || hov || id === CAMP_ID) {
      const name = id === CAMP_ID ? 'Camp' : state === 'frontier' ? 'Unexplored' : placeLabel(id);
      const sz = id === CAMP_ID && !sel && !hov ? 19 : 23;
      const tw = measure(ctx, name, sz, 'body', 800) + 26, ly = cy + R + (id === CAMP_ID ? 18 : 30);
      const lx = Math.max(tw / 2 + 8, Math.min(PAGE_R - tw / 2 - 8, x));   // pins near the page edge: keep the whole name on the map
      ctx.fillStyle = 'rgba(14,8,12,0.84)'; roundRect(ctx, lx - tw / 2, ly - sz * 0.75, tw, sz * 1.5, 9); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = sel ? '#ffd23f' : 'rgba(255,214,120,0.6)'; ctx.stroke();
      text(ctx, name, lx, ly + 1, { size: sz, font: 'body', weight: 800, color: '#fff3c4', sw: 0 });
    }
    if (id === st.storyLoc) storyMarker(ctx, x - R * 0.2, cy - R - 34, t, st.storyBattle);
    else if (st.taleLocs.has(id) && state === 'unlocked') taleMarker(ctx, x - R * 0.2, cy - R - 30, t);   // V8 Hero Tale battle
    out.push({ id, r: { x: x - R, y: cy - R, w: R * 2, h: R * 2 + 14 } });
  }
  return out;
}

// ------------------------------------------------------------------ small widgets
/** Explore v2: pulsing red "!" alert (paused battles: map pins, party rows, tabs, the camp table). */
export function fightAlert(ctx, x, y, r, t) {
  const k = 1 + Math.sin(t * 8) * 0.12;
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  glow(ctx, 0, 0, r * 3.2, '#ff3b3b', 0.45 + Math.sin(t * 8) * 0.15);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fillStyle = '#e0302a'; ctx.fill();
  ctx.lineWidth = Math.max(2, r * 0.18); ctx.strokeStyle = '#fff3dc'; ctx.stroke();
  text(ctx, '!', 0, 1, { size: r * 1.45, color: '#fff8e0', stroke: '#5a0a0a', sw: 3 });
  ctx.restore();
}
/** V8: pink "TALE" pennant over a place where a Hero Tale battle waits. */
export function taleMarker(ctx, x, y, t) {
  const b = Math.sin(t * 3 + 1) * 5;
  ctx.save(); ctx.translate(x, y + b);
  glow(ctx, 0, 0, 56, '#ff6a9a', 0.32);
  ctx.strokeStyle = '#2a1406'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(0, 22); ctx.lineTo(0, -18); ctx.stroke();
  ctx.fillStyle = '#e04a7a';
  ctx.beginPath(); ctx.moveTo(2, -18); ctx.lineTo(56 + Math.sin(t * 5) * 3, -9); ctx.lineTo(2, 0); ctx.closePath(); ctx.fill();
  ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, 'TALE', 26, -9, { size: 12, font: 'body', weight: 800, color: '#fff8e0', sw: 0 });
  ctx.restore();
}
/** Explore v2: gold "STORY" flag over the pin of the current story objective. */
export function storyMarker(ctx, x, y, t, battle) {
  const b = Math.sin(t * 3) * 6;
  ctx.save(); ctx.translate(x, y + b);
  glow(ctx, 0, 0, 70, battle ? '#ff7a3a' : '#ffd23f', 0.35);
  ctx.strokeStyle = '#2a1406'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, 26); ctx.lineTo(0, -22); ctx.stroke();
  ctx.fillStyle = battle ? '#c2361c' : '#ffd23f';
  ctx.beginPath(); ctx.moveTo(2, -22); ctx.lineTo(70 + Math.sin(t * 5) * 3, -12); ctx.lineTo(2, -2); ctx.closePath(); ctx.fill();
  ctx.lineWidth = 3; ctx.stroke();
  text(ctx, battle ? 'BATTLE' : 'STORY', 32, -12, { size: 13, font: 'body', weight: 800, color: battle ? '#fff8e0' : '#2a1406', sw: 0 });
  ctx.restore();
}
export function dangerRow(ctx, danger, x, y, size = 10) {
  const d = DANGER[danger] || DANGER[1];
  for (let i = 0; i < 5; i++) diamond(ctx, x + i * size * 2.1, y, size, i < danger ? d.color : 'rgba(60,40,30,0.25)', i < danger ? '#2a1406' : 'rgba(60,40,30,0.4)', 2.5);
  return d;
}
/** Party power vs recommended: {text, color}. */
export function verdict(power, rec) {
  const k = power / Math.max(1, rec);
  if (k >= 1.25) return { text: 'Great odds', color: '#5ac04a', k };
  if (k >= 0.95) return { text: 'Good odds', color: '#9ad04a', k };
  if (k >= 0.75) return { text: 'Risky', color: '#e8a020', k };
  return { text: 'Very risky', color: '#e0402a', k };
}
/** Reward preview entries of a place: top materials + Gold Tokens + a type special. */
export function rewardPreview(id) {
  const L = LOCATIONS[id];
  if (!L) return [];
  const mats = L.mats.slice().sort((a, b) => b[1] - a[1]).slice(0, 4).map(([m]) => ({ id: m }));
  const special = L.type === 'shrine' ? { id: MOON_ID } : L.type === 'lair' || L.danger >= 4 ? { id: STAR_ID } : { id: 'star_shard' };
  return [{ id: GOLD_ID }, ...mats, special];
}
/** Silver Token tile stand-in (not an item): crescent feather icon on a dark tile. */
export function moonTile(ctx, x, y, size, n) {
  ctx.fillStyle = '#241a30'; roundRect(ctx, x, y, size, size, size * 0.14); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#a8b8ff'; ctx.stroke();
  if (assets.has('icons/feather')) { const img = assets.img('icons/feather'), k = (size * 0.74) / Math.max(img.width, img.height); ctx.drawImage(img, x + size / 2 - (img.width * k) / 2, y + size / 2 - (img.height * k) / 2, img.width * k, img.height * k); }
  else glyph(ctx, 'feather', x + size / 2, y + size / 2, size * 0.6, '#d8e0ff');
  if (n > 1) text(ctx, String(n), x + size - 6, y + size - size * 0.16, { size: Math.max(14, size * 0.24), color: '#fff8e0', stroke: '#120a08', sw: 4, align: 'right' });
}
// ------------------------------------------------------------------ V9: map pages (book frame, ribbons, page turn)
/** Display name of a place: Vol 2-4 places go through tr() (th_v9_story.js), Vol 1 names stay Latin. */
export function placeLabel(id) {
  if (id === CAMP_ID) return 'Camp';
  const L = LOCATIONS[id];
  return !L ? String(id) : (L.vol || 1) > 1 ? tr(L.name) : L.name;
}
export const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];
/** Right edge of the visible page (the column covers the rest of the painting). */
export const PAGE_R = COL.x;
/** Ribbon bookmark tabs hanging from the top edge: x = 60 + 86·i, 60 wide, 64 long (the current page 84). */
export const RIBBON = { x0: 60, dx: 86, w: 60, len: 64, lenCur: 84 };
export const ribbonRect = (v) => ({ x: RIBBON.x0 + RIBBON.dx * (v - 1), y: 0, w: RIBBON.w, h: RIBBON.lenCur });
/** Curled page corners: bottom-left = previous page, bottom-right of the visible map = next page. */
export const CURLS = { prev: { x: 0, y: H - 140, w: 140, h: 140 }, next: { x: PAGE_R - 148, y: H - 148, w: 148, h: 148 } };
/** Page-turn length and the first-opening timeline (s): turn, seal shakes then cracks, banner drops, done. */
export const TURN_DUR = 0.65;
export const OPEN_T = { shake: 0.7, crack: 1.45, banner: 1.6, end: 4.9 };
const PAPER = '#efe4c8';
const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

/** Gutter shadow (spine), 3 stacked page edges along the bottom, the curled corners (prev / next open page) and the
 *  ribbon tabs I-IV with their badges. Hit boxes (S.hit) only while the map page is interactive. */
export function drawPageFrame(ctx, S, t, now) {
  const p = S.p, P = pagesOf(p), cur = S.flip ? S.flip.to : P.cur;
  const live = S.mode === 'map' && S.tab === 'map' && !S.flip && !S.opening;
  // spine: gutter shadow along the left edge of the painting + a faint crease
  const g = ctx.createLinearGradient(0, 0, 30, 0);
  g.addColorStop(0, 'rgba(24,12,4,0.62)'); g.addColorStop(0.5, 'rgba(24,12,4,0.2)'); g.addColorStop(1, 'rgba(24,12,4,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 30, H);
  ctx.fillStyle = 'rgba(255,240,210,0.14)'; ctx.fillRect(14, 0, 1.5, H);
  // stacked page edges under the painting (bottom)
  ctx.fillStyle = 'rgba(28,16,8,0.82)'; ctx.fillRect(0, H - 13, PAGE_R, 13);
  for (let i = 0; i < 3; i++) {
    const y = H - 12 + i * 4, x0 = 18 + i * 9;
    ctx.fillStyle = i === 0 ? '#f4ead2' : i === 1 ? '#e2d4b0' : '#cdbd96'; ctx.fillRect(x0, y, PAGE_R - x0 - 4 - i * 6, 2.4);
  }
  // curled corners (only toward an OPEN neighbouring page)
  const prevV = P.open.includes(cur - 1) ? cur - 1 : 0, nextV = P.open.includes(cur + 1) ? cur + 1 : 0;
  for (const [side, v] of [['prev', prevV], ['next', nextV]]) {
    if (!v || S.opening || S.flip) continue;
    const r = CURLS[side], hot = live && (S.isFocus('curl:' + side) || (S.ptr && S.ptr.in(r)));
    drawCurl(ctx, r, side, hot, t, v);
    if (live) S.hit('curl:' + side, r, () => S.flipTo(v));
  }
  // ribbons (pageInfo of the 4 pages refreshed 5x a second)
  let tip = null;
  const tick = Math.floor((S.t || 0) * 5);
  if (!S._pinfo || S._pinfo.tick !== tick) S._pinfo = { tick, I: Object.fromEntries(MAP_ORDER.map((v) => [v, pageInfo(p, v, now)])) };
  for (const v of MAP_ORDER) {
    const I = S._pinfo.I[v], r = ribbonRect(v), isCur = v === cur;
    const op = S.opening && S.opening.v === v ? S.opening : null;
    const sealed = !I.open || (op && op.t < OPEN_T.crack);
    const hov = live && (S.isFocus('rib:' + v) || (S.ptr && S.ptr.in({ x: r.x - 8, y: 0, w: r.w + 16, h: r.h + 12 })));
    const len = (isCur ? RIBBON.lenCur : RIBBON.len) + (hov ? 8 : 0);
    drawRibbon(ctx, v, r.x + r.w / 2, len, { t, cur: isCur, sealed, hot: hov });
    if (sealed) drawSeal(ctx, r.x + r.w / 2, len - 30, 46, op ? op.t : 0, t);
    else if (op && op.t < OPEN_T.crack + 0.6) drawSealHalves(ctx, r.x + r.w / 2, len - 30, 46, (op.t - OPEN_T.crack) / 0.6);
    const bx = r.x + r.w - 4, by = len - 6;
    if (I.open && !sealed) {
      if (I.fights) fightAlert(ctx, bx, by, 11, t);
      else if (I.ready) { ctx.beginPath(); ctx.arc(bx, by, 11, 0, TAU); ctx.fillStyle = '#ffd23f'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#2a1406'; ctx.stroke(); text(ctx, '!', bx, by + 1, { size: 17, color: '#2a1406', sw: 0 }); }
      else if (I.parties) { ctx.beginPath(); ctx.arc(bx, by, 11, 0, TAU); ctx.fillStyle = 'rgba(16,8,6,0.9)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#7fe0ff'; ctx.stroke(); text(ctx, String(I.parties), bx, by + 1, { size: 15, color: '#bfefff', sw: 0 }); }
      if (I.star) { const k = 1 + Math.sin(t * 5 + v) * 0.12; ctx.save(); ctx.translate(r.x + 4, by); ctx.scale(k, k); glow(ctx, 0, 0, 26, '#ffd23f', 0.5); glyph(ctx, 'star', 0, 0, 22, '#ffe27a'); ctx.restore(); }
      if (I.fresh && !op) { const k = 1 + Math.sin(t * 6) * 0.08; ctx.save(); ctx.translate(r.x + r.w / 2, len + 14); ctx.scale(k, k); ctx.fillStyle = '#c2361c'; roundRect(ctx, -25, -11, 50, 22, 11); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#ffe08a'; ctx.stroke(); text(ctx, 'NEW', 0, 1, { size: 14, color: '#fff', sw: 0 }); ctx.restore(); }
    }
    if (hov) tip = { v, I, x: r.x, y: len + 18 };
    if (live) S.hit('rib:' + v, { x: r.x - 8, y: 0, w: r.w + 16, h: len + 12 }, () => S.ribbon(v));
  }
  if (tip) ribbonTip(ctx, tip);
}
/** Tooltip under a hovered ribbon: book + page title, the volume, its progress (or how to break the seal). */
function ribbonTip(ctx, { v, I, x, y }) {
  const M = MAPS[v], V = VOLUMES[v];
  const l1 = `${tr(M.book).toUpperCase()}  ·  ${tr(M.title)}`, l2 = `Volume ${ROMAN[v]}: ${tr(V.title)}`;
  const l3 = I.open ? `Places explored ${I.explored} / ${I.total}  ·  Story ${I.story.done} / ${I.story.total}` : tr(`Finish Volume ${v - 1} to break the seal.`);
  const w = Math.max(measure(ctx, l1, 20, 'body', 800), measure(ctx, l2, 22, 'body', 800), measure(ctx, l3, 18, 'body', 700)) + 36;
  const h = 98, tx = Math.min(x, PAGE_R - w - 20);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; roundRect(ctx, tx + 4, y + 5, w, h, 12); ctx.fill();
  ctx.fillStyle = 'rgba(20,12,10,0.94)'; roundRect(ctx, tx, y, w, h, 12); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = M.ribbon; ctx.stroke();
  text(ctx, l1, tx + 18, y + 22, { size: 20, font: 'body', weight: 800, color: '#ffe08a', sw: 0, align: 'left' });
  text(ctx, l2, tx + 18, y + 50, { size: 22, font: 'body', weight: 800, color: '#fff3dc', sw: 0, align: 'left' });
  text(ctx, l3, tx + 18, y + 78, { size: 18, font: 'body', weight: 700, italic: !I.open, color: I.open ? '#cfc2a8' : '#ffb09a', sw: 0, align: 'left' });
}
/** One fabric bookmark (ui/map_ribbon_v; stand-in: a drawn notched ribbon), bottom at y = len. */
export function drawRibbon(ctx, v, cx, len, o = {}) {
  const id = 'ui/map_ribbon_' + v, M = MAPS[v] || MAPS[1], sway = Math.sin((o.t || 0) * 1.5 + v * 1.7) * 0.025;
  ctx.save(); ctx.translate(cx, 0); ctx.rotate(sway);
  if (o.cur) glow(ctx, 0, len - 30, 70, M.ribbon, 0.35);
  if (assets.has(id)) {
    const img = assets.img(id), h = img.height * (RIBBON.w / img.width);
    drawSprite(ctx, id, 4, len + 4, { ax: 0.5, ay: 1, h, tint: '#000000', tintAlpha: 1, alpha: 0.32 });
    drawSprite(ctx, id, 0, len, { ax: 0.5, ay: 1, h, tint: o.sealed ? '#5c5862' : o.cur || o.hot ? null : '#1a1020', tintAlpha: o.sealed ? 0.74 : 0.28 });
  } else {
    ctx.fillStyle = o.sealed ? '#6a666e' : M.ribbon;
    ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(30, 0); ctx.lineTo(30, len); ctx.lineTo(0, len - 14); ctx.lineTo(-30, len); ctx.closePath(); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#1a0d06'; ctx.stroke();
  }
  if (!o.sealed) text(ctx, ROMAN[v], 0, len - 34, { size: o.cur ? 30 : 25, color: '#fff8e0', stroke: '#2a1406', sw: 5 });
  ctx.restore();
}
/** Wax seal with a keyhole (ui/map_seal; stand-in: a drawn red disc). ot = the first-opening clock (shakes + cracks). */
export function drawSeal(ctx, x, y, size, ot = 0, t = 0) {
  const shake = ot > OPEN_T.shake ? clamp((ot - OPEN_T.shake) / (OPEN_T.crack - OPEN_T.shake), 0, 1) : 0;
  ctx.save(); ctx.translate(x + (shake ? Math.sin(t * 47) * 3 * shake : 0), y); ctx.rotate(shake ? Math.sin(t * 31) * 0.18 * shake : 0);
  const k = 1 + shake * 0.35; ctx.scale(k, k);
  if (shake) glow(ctx, 0, 0, size * 1.6, '#ffb070', 0.3 + shake * 0.5);
  sealArt(ctx, size);
  if (shake > 0.45) {   // cracks spreading from the keyhole
    const c = (shake - 0.45) / 0.55;
    ctx.strokeStyle = '#2a0604'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -size * 0.5 * c); ctx.lineTo(-3, -size * 0.2); ctx.lineTo(3, 0); ctx.lineTo(-2, size * 0.2); ctx.lineTo(1, size * 0.5 * c); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(3, 0); ctx.lineTo(size * 0.32 * c, -size * 0.08); ctx.stroke();
  }
  ctx.restore();
}
function sealArt(ctx, size) {
  if (assets.has('ui/map_seal')) { const img = assets.img('ui/map_seal'), k = size / Math.max(img.width, img.height); ctx.drawImage(img, -img.width * k / 2, -img.height * k / 2, img.width * k, img.height * k); return; }
  ctx.beginPath(); ctx.arc(0, 0, size / 2, 0, TAU); ctx.fillStyle = '#b8261c'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#e8b84a'; ctx.stroke();
  ctx.fillStyle = '#4a0806'; ctx.beginPath(); ctx.arc(0, -size * 0.08, size * 0.11, 0, TAU); ctx.fill(); ctx.fillRect(-size * 0.06, -size * 0.06, size * 0.12, size * 0.24);
}
/** The two halves of a cracked seal flying apart (u = 0..1). */
export function drawSealHalves(ctx, x, y, size, u) {
  u = clamp(u, 0, 1);
  if (u >= 1) return;
  for (const s of [-1, 1]) {
    ctx.save(); ctx.globalAlpha *= 1 - u;
    ctx.translate(x + s * (8 + 46 * u), y + 70 * u * u - 10 * u); ctx.rotate(s * 1.4 * u);
    ctx.beginPath(); ctx.rect(s < 0 ? -size : 0, -size, size, size * 2); ctx.clip();
    sealArt(ctx, size * 1.3);
    ctx.restore();
  }
}
/** A curled page corner (ui/map_page_curl is a top-right curl: mirrored to bottom-right / bottom-left) with the
 *  numeral of the page it turns to; lifts on hover. */
function drawCurl(ctx, r, side, hot, t, v) {
  const cx = side === 'next' ? r.x + r.w : r.x, cy = r.y + r.h, lift = hot ? 1.16 : 1 + Math.sin(t * 2.2) * 0.025;
  const s = r.w * lift, sx = side === 'next' ? 1 : -1;
  ctx.save(); ctx.translate(cx, cy);
  if (hot) glow(ctx, -sx * s * 0.45, -s * 0.45, s * 0.9, '#ffe9b0', 0.4);
  ctx.save(); ctx.scale(sx, -1);
  if (assets.has('ui/map_page_curl')) { const img = assets.img('ui/map_page_curl'), k = s / img.width; ctx.drawImage(img, -img.width * k, 0, img.width * k, img.height * k); }
  else { ctx.fillStyle = PAPER; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-s, 0); ctx.lineTo(0, s); ctx.closePath(); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#5a3a1c'; ctx.stroke(); }
  ctx.restore();
  const lx = -sx * s * 0.3, ly = -s * 0.2;
  text(ctx, side === 'next' ? `${ROMAN[v]} ›` : `‹ ${ROMAN[v]}`, lx, ly, { size: hot ? 28 : 24, color: '#5a2e0e', stroke: '#fff3dc', sw: 4 });
  if (hot) drawKeys(ctx, [side === 'next' ? ']' : '['], lx + (side === 'next' ? -54 : 30), ly - 34, 16);
  ctx.restore();
}

/** One page-turn frame. F = {from, to, t, dur}; drawPage(v) draws a whole page (map, fog, trails, pins, tokens).
 *  Forward: the current page lifts from its right edge, a vertical fold sweeps right -> left; the part past the fold is
 *  the page's back (cream paper, faint ruled lines, the painting showing through mirrored), darker toward the fold,
 *  with a soft shadow along the fold on the page below. Back: the same turn played backwards. */
export function drawPageTurn(ctx, F, drawPage) {
  const k = easeInOutCubic(clamp(F.t / (F.dur || TURN_DUR), 0, 1)), fwd = F.to > F.from;
  const turning = fwd ? F.from : F.to, under = fwd ? F.to : F.from, q = fwd ? k : 1 - k;
  const R = PAGE_R, f = R * (1 - q), fl = 2 * f - R;   // fold x; the lifted flap lies over [fl, f]
  // the page underneath (right of the fold) + the fold's shadow on it
  ctx.save(); ctx.beginPath(); ctx.rect(f, 0, W - f, H); ctx.clip();
  drawPage(under);
  const sw = 12 + 28 * Math.sin(Math.PI * q), g = ctx.createLinearGradient(f, 0, f + sw, 0);
  g.addColorStop(0, 'rgba(24,12,4,0.55)'); g.addColorStop(1, 'rgba(24,12,4,0)');
  ctx.fillStyle = g; ctx.fillRect(f, 0, sw, H);
  ctx.restore();
  // the still-flat part of the turning page (left of the flap) + the flap's shadow on it
  if (fl > 0) {
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, fl, H); ctx.clip();
    drawPage(turning);
    const g2 = ctx.createLinearGradient(fl, 0, fl - 34, 0);
    g2.addColorStop(0, 'rgba(24,12,4,0.42)'); g2.addColorStop(1, 'rgba(24,12,4,0)');
    ctx.fillStyle = g2; ctx.fillRect(fl - 34, 0, 34, H);
    ctx.restore();
  }
  // the flap = the back of the turning page
  const x0 = Math.max(0, fl), w = f - x0;
  if (w > 0.5) {
    ctx.save(); ctx.beginPath(); ctx.rect(x0, 0, w, H); ctx.clip();
    ctx.fillStyle = PAPER; ctx.fillRect(x0, 0, w, H);
    const art = mapArt(turning);
    if (assets.has(art)) { ctx.save(); ctx.globalAlpha *= 0.09; ctx.translate(2 * f, 0); ctx.scale(-1, 1); ctx.drawImage(assets.img(art), MAP.x, MAP.y, MAP.w, MAP.h); ctx.restore(); }
    ctx.fillStyle = 'rgba(120,96,64,0.18)';
    for (let y = 92; y < H - 40; y += 40) ctx.fillRect(x0, y, w, 1.5);
    ctx.fillStyle = 'rgba(190,80,60,0.22)'; if (fl + 70 > x0) ctx.fillRect(fl + 70, 0, 1.5, H);   // margin line
    const g3 = ctx.createLinearGradient(fl, 0, f, 0);
    g3.addColorStop(0, 'rgba(255,252,240,0.28)'); g3.addColorStop(0.65, 'rgba(110,76,40,0.08)'); g3.addColorStop(1, 'rgba(70,42,18,0.5)');
    ctx.fillStyle = g3; ctx.fillRect(x0, 0, w, H);
    ctx.restore();
    ctx.fillStyle = 'rgba(70,42,18,0.65)'; ctx.fillRect(f - 1, 0, 2, H);                    // the fold
    if (fl > 0) { ctx.fillStyle = 'rgba(255,252,240,0.95)'; ctx.fillRect(fl - 1, 0, 2.5, H); }   // the page's outer edge
    // the page's bottom corner curling as it turns (ui/map_page_curl)
    const cs = 120 * Math.sin(Math.PI * q);
    if (cs > 8 && fl > -cs && assets.has('ui/map_page_curl')) {
      const img = assets.img('ui/map_page_curl'), kk = cs / img.width;
      ctx.save(); ctx.translate(Math.max(0, fl), H); ctx.scale(-1, -1); ctx.drawImage(img, -img.width * kk, 0, img.width * kk, img.height * kk); ctx.restore();
    }
  }
}

/** "NEW VOLUME" banner of a page's first opening: k = drop-in 0..1, a = alpha. */
export function drawVolumeBanner(ctx, v, k, a, t) {
  const V = VOLUMES[v], M = MAPS[v];
  if (!V || !M || a <= 0) return;
  const w = 1080, h = 236, x = PAGE_R / 2 - w / 2, y = -h - 20 + (h + 300) * easeOutBack(clamp(k, 0, 1));
  ctx.save(); ctx.globalAlpha *= a;
  glow(ctx, x + w / 2, y + h / 2, 680, M.ribbon, 0.35);
  // two cords from the top of the screen
  ctx.strokeStyle = '#3a220e'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x + 120, 0); ctx.lineTo(x + 120, y + 10); ctx.moveTo(x + w - 120, 0); ctx.lineTo(x + w - 120, y + 10); ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; roundRect(ctx, x + 6, y + 8, w, h, 20); ctx.fill();
  ctx.fillStyle = M.ribbon; roundRect(ctx, x, y, w, h, 20); ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = '#1a0d06'; ctx.stroke();
  ctx.fillStyle = PAPER; roundRect(ctx, x + 18, y + 18, w - 36, h - 36, 14); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = rgba(M.ribbon, 0.8); roundRect(ctx, x + 28, y + 28, w - 56, h - 56, 10); ctx.stroke();
  text(ctx, 'NEW VOLUME', x + w / 2, y + 62, { size: 28, font: 'body', weight: 800, color: '#8a4a1a', sw: 0 });
  chunky(ctx, `VOLUME ${ROMAN[v]}: ${tr(V.title)}`, x + w / 2, y + 116, 52, { maxWidth: w - 190 });
  text(ctx, `${tr(V.realm)}  ·  ${tr(M.book)}`, x + w / 2, y + 172, { size: 26, font: 'body', weight: 700, italic: true, color: '#5a3a1c', sw: 0, maxWidth: w - 100 });
  const s = 1 + Math.sin(t * 4) * 0.06;
  for (const sx of [x + 62, x + w - 62]) { ctx.save(); ctx.translate(sx, y + h / 2); ctx.scale(s, s); glyph(ctx, 'star', 0, 0, 34, '#ffd23f'); ctx.restore(); }
  ctx.restore();
}
export { rgba };
