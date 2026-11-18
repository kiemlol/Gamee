// QUEST map (GDD §4.8, V2 §4), owned by the Run/Biomes agent: branching node graph over the painted world map
// (bg/world_map_9 since V3 — nine regions — zoomed on the act biome's region; bg/world_map_6 / legacy bg/world_map as
// fallbacks when that art is missing), yellow
// trails, party token, left parchment quest panel with START QUEST, act title 'ACT II · Frostfang Peaks'.
// Wild Rift nodes get a swirl badge; 'altar' nodes are shown as Flag Capture. Any player moves the cursor; confirm
// walks the token to the node and enters it.
import { heroDrawScale } from '../data/heroes.js';
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { text, drawSprite, drawCover, panel, glow, vignette, diamond, button, wrapText, crossMark, checkMark, drawShadow, tri, bar, measure, keyPrompt, roundRect } from '../core/render.js';
import { header, footerHints, heroBadge, partyColor } from '../core/ui.js';
import { easeInOutQuad, easeOutBack, clamp } from '../core/math.js';
import { availableNodes, currentNode, nodeById, enterNode, feathersFor, reachableIds, WORLD_MAP_SIZE, NODE_OBJECTIVE, ACT_LAYOUT, ACT_NAMES, actTitle, actLayout } from '../game/run.js';
import { iconOr, featherIcon, drawGlyph } from '../game/run_ui.js';
import { DIFFICULTY } from '../data/config.js';
import { BIOMES } from '../data/biomes.js';
import { MODE } from '../game/mode_hook.js';   // optional mission modes (node icon + panel tag)
import { nodeInfo } from '../game/node_info.js';
import { tr } from '../core/i18n.js';   // mission description = story text (Thai in Thai mode; labels stay English)   // MISSION panel: monsters / drops / difficulty
import { itemTile } from './hub_ui.js';
import { spriteInBox } from './codex_text.js';

const VIEW = { x: 735, y: 112, w: 1170, h: 880 };
const PANEL = { x: 24, y: 122, w: 690, h: 870 };
const GLYPH = { battle: 'battle', survive: 'survive', altar: 'flag', elite: 'elite', event: 'event', rest: 'rest', treasure: 'treasure', boss: 'boss' };
const NODE_COL = { battle: '#f2e6c8', survive: '#bfe6ff', altar: '#ffe08a', elite: '#ff9a7a', event: '#e8b0ff', rest: '#ffc070', treasure: '#ffd23f', boss: '#ff6a5a' };
const REWARD = {
  battle: 'Blessing', survive: 'Blessing', altar: 'Blessing', elite: 'Rare Blessing', treasure: 'Rare Blessing',
  event: 'Shared Curse', rest: 'Heal + Boon', boss: 'Next Act',
};
const SKY_ICONS = [['icons/time_day', 'sun'], ['icons/time_dusk', 'sun'], ['icons/time_night', 'moon']];

function camFor(layout, nodes) {
  let x0 = layout.start.x, x1 = x0, y0 = layout.start.y, y1 = y0;
  for (const n of nodes) { const px = n.x * WORLD_MAP_SIZE.w, py = n.y * WORLD_MAP_SIZE.h; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
  x0 -= 95; x1 += 165; y0 -= 150; y1 += 80;   // extra right margin keeps the boss clear of the difficulty sign
  const k = clamp(Math.min(VIEW.w / (x1 - x0), VIEW.h / (y1 - y0)), 1.28, 1.75);
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, k };
}

export default class MapScene {
  constructor(game) { this.game = game; this.t = 0; this.sel = 0; this.travel = null; this.cam = null; }
  enter() {
    const run = this.game.run;
    this.game.audio.music('map');
    if (!run) { this.game.goto('title'); return; }
    this.sel = 0;
    const avail = availableNodes(run);
    // start on the node that keeps the party on its row
    const cur = currentNode(run);
    if (cur && avail.length > 1) { let best = 0, bd = 1e9; avail.forEach((n, i) => { const d = Math.abs(n.row - cur.row); if (d < bd) { bd = d; best = i; } }); this.sel = best; }
    const map = run.map;
    if (!map.layout) map.layout = actLayout(run.act | 0, map.biome, map.mapId) || ACT_LAYOUT[clamp(run.act | 0, 0, 2)];
    if (!map.start) map.start = { x: map.layout.start.x / WORLD_MAP_SIZE.w, y: map.layout.start.y / WORLD_MAP_SIZE.h };
    this.camTo = camFor(map.layout, map.nodes);
    this.camFrom = map.intro && map.prevLayout ? { cx: (map.prevLayout.start.x + map.prevLayout.end.x) / 2, cy: (map.prevLayout.start.y + map.prevLayout.end.y) / 2, k: this.camTo.k } : null;
    this.introT = map.intro ? 0 : 99;
    this.selAnim = 0;
  }
  sortedAvail() { return availableNodes(this.game.run).slice().sort((a, b) => a.row - b.row); }

  // ---------------------------------------------------------------- camera
  camera() {
    let c = this.camTo;
    if (this.camFrom && this.introT < 2.2) {
      const p = easeInOutQuad(clamp((this.introT - 0.3) / 1.6, 0, 1));
      c = { cx: this.camFrom.cx + (c.cx - this.camFrom.cx) * p, cy: this.camFrom.cy + (c.cy - this.camFrom.cy) * p, k: c.k };
    }
    let k = c.k;
    let ox = VIEW.x + VIEW.w / 2 - c.cx * k, oy = VIEW.y + VIEW.h / 2 - c.cy * k;
    // gentle drift toward the selected node
    const sel = this.sortedAvail()[this.sel];
    if (sel && (!this.camFrom || this.introT > 2.2)) { ox -= (sel.x * WORLD_MAP_SIZE.w - c.cx) * k * 0.05; oy -= (sel.y * WORLD_MAP_SIZE.h - c.cy) * k * 0.05; }
    // the map may slide down under the header bar (it hides the strip above the painting), so top regions centre well
    ox = clamp(ox, W - WORLD_MAP_SIZE.w * k, VIEW.x - 70); oy = clamp(oy, H - WORLD_MAP_SIZE.h * k, 92);
    return { ox, oy, k };
  }
  toScreen(cam, nx, ny) { return { x: cam.ox + nx * WORLD_MAP_SIZE.w * cam.k, y: cam.oy + ny * WORLD_MAP_SIZE.h * cam.k }; }
  pos(cam, n) { return this.toScreen(cam, n.x, n.y); }
  startPos(cam) { const s = this.game.run.map.start; return this.toScreen(cam, s.x, s.y); }

  // ---------------------------------------------------------------- update
  update(dt) {
    this.t += dt; this.introT += dt;
    const run = this.game.run;
    if (!run) return;
    if (this.travel) {
      this.travel.t += dt;
      const p = this.travel.t / this.travel.dur;
      const hop = Math.floor(p * 3);
      if (hop !== this.travel.hop) { this.travel.hop = hop; this.game.audio.sfx('step', { vol: 0.7, pitch: 0.9 + hop * 0.1 }); }
      if (p >= 1 && !this.travel.entered) { this.travel.entered = true; enterNode(this.game, this.travel.node); }
      return;
    }
    const avail = this.sortedAvail();
    const m = input.menuAny();
    if (m.start || m.back) { this.game.pushOverlay('pause', {}); return; }
    if (!avail.length || this.introT < 0.9) return;
    this.sel = Math.min(this.sel, avail.length - 1);
    if (m.up || m.left) { this.sel = (this.sel + avail.length - 1) % avail.length; this.selAnim = 0; this.game.audio.sfx('ui_move'); }
    if (m.down || m.right) { this.sel = (this.sel + 1) % avail.length; this.selAnim = 0; this.game.audio.sfx('ui_move'); }
    // mouse
    const cam = this.camera();
    let clickHit = false;
    if (input.mouse) {
      const mx = input.mouse.x, my = input.mouse.y;
      avail.forEach((n, i) => {
        const p = this.pos(cam, n);
        if (Math.hypot(mx - p.x, my - (p.y - 10)) < 56) { if (input.mouse.moved && i !== this.sel) { this.sel = i; this.selAnim = 0; this.game.audio.sfx('ui_move'); } if (m.click) clickHit = true; }
      });
      const bx = PANEL.x + PANEL.w / 2, by = PANEL.y + PANEL.h - 86;
      if (m.click && Math.abs(mx - bx) < 200 && Math.abs(my - by) < 44) clickHit = true;
    }
    this.selAnim += dt;
    if ((m.confirm || clickHit) && this.t > 0.35) {
      const node = avail[this.sel];
      this.game.audio.sfx('ui_confirm');
      const cur = currentNode(run);
      const from = cur ? this.pos(cam, cur) : this.startPos(cam);
      const to = this.pos(cam, node);
      this.travel = { node, from: cur || null, t: 0, dur: Math.max(0.45, Math.min(0.9, Math.hypot(to.x - from.x, to.y - from.y) / 420)), hop: -1 };
    }
  }

  // ---------------------------------------------------------------- render
  edgeCtrl(a, b, seedStr) {
    let h = 0; for (let i = 0; i < seedStr.length; i++) h = (h * 31 + seedStr.charCodeAt(i)) >>> 0;
    const bend = ((h % 3) - 1) * 22;
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
    return { x: (a.x + b.x) / 2 - dy / l * bend, y: (a.y + b.y) / 2 + dx / l * bend };
  }
  drawEdge(ctx, a, b, c, kind, t) {
    const path = () => { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(c.x, c.y, b.x, b.y); };
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (kind === 'trav' || kind === 'avail' || kind === 'hot') {
      path(); ctx.lineWidth = kind === 'hot' ? 17 : 15; ctx.strokeStyle = '#2a1606'; ctx.stroke();
      path(); ctx.lineWidth = kind === 'hot' ? 10 : 8; ctx.strokeStyle = kind === 'trav' ? '#e8b828' : '#ffd23f'; ctx.stroke();
      if (kind === 'hot') {
        path(); ctx.setLineDash([18, 26]); ctx.lineDashOffset = -t * 70; ctx.lineWidth = 5; ctx.strokeStyle = '#fff6c8'; ctx.stroke();
      }
    } else {
      const faint = kind === 'dead';
      ctx.setLineDash([13, 13]);
      path(); ctx.lineWidth = 10; ctx.strokeStyle = faint ? 'rgba(20,10,6,0.35)' : 'rgba(30,16,6,0.75)'; ctx.stroke();
      path(); ctx.lineWidth = 5; ctx.strokeStyle = faint ? 'rgba(255,236,190,0.28)' : 'rgba(255,236,190,0.85)'; ctx.stroke();
    }
    ctx.restore();
  }
  drawNode(ctx, n, p, st, t) {
    const boss = n.type === 'boss';
    const r = boss ? 52 : 40;
    const bob = st.avail ? Math.sin(t * 3 + n.col) * 3 : 0;
    const s = st.sel ? 1 + 0.12 * easeOutBack(Math.min(1, this.selAnim * 4)) : 1;
    const x = p.x, y = p.y + bob;
    const a0 = ctx.globalAlpha;
    if (st.dead) ctx.globalAlpha = a0 * 0.5;
    drawShadow(ctx, x, y + r * 0.95 * s, r * 0.9 * s, r * 0.3 * s, 0.45);
    if (st.sel) { glow(ctx, x, y, 150, '#ffd23f', 0.55 + 0.2 * Math.sin(t * 5)); }
    else if (st.avail) glow(ctx, x, y, 100, '#ffe08a', 0.25 + 0.12 * Math.sin(t * 4 + n.row));
    if (boss) glow(ctx, x, y, 170, '#ff3040', 0.25 + 0.1 * Math.sin(t * 2.5));
    const R = r * s;
    if (n.wild && !st.done) {   // swirling rift halo in the other biome's portal colour
      const wc = (BIOMES[n.wild] || BIOMES.rift).portalColor || '#b04cff';
      glow(ctx, x, y, R * 2.4, wc, 0.32 + 0.12 * Math.sin(t * 3 + n.row));
      ctx.save(); ctx.translate(x, y); ctx.rotate(t * 1.6);
      ctx.lineWidth = 4; ctx.strokeStyle = wc; ctx.globalAlpha *= 0.75;
      for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(0, 0, R + 16, k * 2.094, k * 2.094 + 1.2); ctx.stroke(); }
      ctx.restore();
    }
    diamond(ctx, x, y, R + 6, '#120a10', null);
    diamond(ctx, x, y, R, st.done ? '#b8ac98' : boss ? '#ffd0c0' : '#f6ecd4', '#120a10', 5);
    diamond(ctx, x, y, R - 11, boss ? '#4a0e18' : st.done ? '#3a3036' : '#2a2232', '#120a10', 3);
    const icon = n.type === 'altar' ? 'icons/node_flag' : 'icons/node_' + n.type;
    if (!(n.mode && MODE.api && MODE.api.drawNodeIcon(ctx, n, x, y, R, st, t)))   // mission modes draw their own icon
      iconOr(ctx, icon, GLYPH[n.type] || 'star', x, y - R * 0.18, R * (assets.has(icon) ? 0.95 : 0.62), { color: NODE_COL[n.type], accent: boss ? '#ffb020' : '#ffd23f', alpha: st.done ? 0.55 : 1 });
    if (n.wild) this.drawWildBadge(ctx, n, x - R * 0.7, y - R * 0.7, t, st.done);
    if (st.done) checkMark(ctx, x + R * 0.62, y - R * 0.62, 15);
    if (st.sel) {
      const ay = y - R - 26 + Math.sin(t * 7) * 5;
      tri(ctx, x, ay, 15, 'down', '#ffd23f', '#2a1606', 5);
    }
    ctx.globalAlpha = a0;
  }
  drawToken(ctx, run, x, y, t, hopY = 0) {
    const lead = run.players.find((p) => !p.isBot) || run.players[0];
    if (!lead) return;
    const bob = Math.sin(t * 3) * 3;
    drawShadow(ctx, x, y + 4, 42, 14, 0.5);
    diamond(ctx, x, y, 34, '#f6ecd4', '#120a10', 5);
    diamond(ctx, x, y, 22, '#2a2232', '#120a10', 3);
    glow(ctx, x, y - 40, 90, partyColor(lead.colorIdx), 0.25);
    drawSprite(ctx, `heroes/${lead.heroId}_${hopY > 2 ? 1 : 0}`, x, y + 4 - hopY + bob * (hopY ? 0 : 1), { h: 112 * heroDrawScale(lead.heroId), sy: 1 + Math.sin(t * 3) * 0.015 });
  }

  render(ctx) {
    const run = this.game.run;
    ctx.fillStyle = '#0d0912'; ctx.fillRect(0, 0, W, H);
    if (!run) return;
    const t = this.t;
    const cam = this.camera();
    // painted world map
    // painted map the act was laid out on; if its art is missing fall back to world_map_9 > world_map_6 > world_map
    const mapId = [run.map.mapId, 'bg/world_map_9', 'bg/world_map_6', 'bg/world_map'].find((id) => id && assets.has(id)) || 'bg/world_map';
    const img = assets.img(mapId);
    if (assets.has(mapId)) ctx.drawImage(img, cam.ox, cam.oy, WORLD_MAP_SIZE.w * cam.k, WORLD_MAP_SIZE.h * cam.k);
    else { ctx.fillStyle = '#2a3a22'; ctx.fillRect(0, 0, W, H); }
    ctx.fillStyle = 'rgba(12,6,20,0.16)'; ctx.fillRect(0, 0, W, H);

    const map = run.map;
    const avail = this.sortedAvail();
    const selN = this.travel ? this.travel.node : avail[this.sel];
    const cur = currentNode(run);
    const reach = reachableIds(run);
    const availIds = new Set(avail.map((n) => n.id));
    const from = cur && cur.done ? cur : null;
    const atStart = !cur;
    // ---- trails
    const S = this.startPos(cam);
    const drawE = (a, b, aNode, bNode, key) => {
      let kind;
      if (bNode.done || (cur && bNode === cur)) kind = 'trav';
      else if ((aNode === null && atStart && availIds.has(bNode.id)) || (aNode && aNode === from && availIds.has(bNode.id))) kind = selN === bNode ? 'hot' : 'avail';
      else if (reach.has(bNode.id) && (aNode === null || reach.has(aNode.id) || aNode === from)) kind = 'future';
      else kind = 'dead';
      if (kind === 'trav' && aNode && !aNode.done) kind = 'dead';
      this.drawEdge(ctx, a, b, this.edgeCtrl(a, b, key), kind, t);
    };
    const col0 = map.nodes.filter((n) => n.col === 0);
    for (const n of col0) drawE(S, this.pos(cam, n), null, n, 'start' + n.id);
    for (const n of map.nodes) for (const id of n.next) { const b = nodeById(run, id); if (b) drawE(this.pos(cam, n), this.pos(cam, b), n, b, n.id + id); }
    // start marker (camp flag)
    diamond(ctx, S.x, S.y, 16, '#f6ecd4', '#120a10', 4);
    // ---- nodes (back to front)
    const order = map.nodes.slice().sort((a, b) => a.y - b.y);
    for (const n of order) {
      const p = this.pos(cam, n);
      this.drawNode(ctx, n, p, { avail: availIds.has(n.id) && !this.travel, sel: n === selN, done: n.done, dead: !n.done && !reach.has(n.id) && n !== cur }, t);
    }
    // ---- selected node name tag
    if (selN && !this.travel) {
      const p = this.pos(cam, selN);
      const label = selN.title;
      const tw = measure(ctx, label, 26, 'body', 800) + 34;
      const tok = cur ? this.pos(cam, cur) : S;
      const near = Math.abs(tok.x - p.x) < tw / 2 + 50 && tok.y - p.y > -40 && tok.y - p.y < 200;
      const ly = near ? p.y - (selN.type === 'boss' ? 138 : 118) : p.y + (selN.type === 'boss' ? 82 : 70);
      ctx.fillStyle = 'rgba(14,8,12,0.82)'; roundRect(ctx, p.x - tw / 2, ly - 20, tw, 40, 10); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,214,120,0.7)'; ctx.stroke();
      text(ctx, label, p.x, ly, { size: 26, font: 'body', weight: 800, color: '#fff3c4', sw: 0 });
      if (selN.wild) {
        const wc = (BIOMES[selN.wild] || BIOMES.rift).portalColor || '#b04cff';
        text(ctx, 'WILD RIFT', p.x, ly + (near ? -34 : 34), { size: 22, color: '#ffffff', stroke: wc, sw: 6 });
      }
    }
    // ---- party token
    let tp, hopY = 0;
    if (this.travel) {
      const tr = this.travel, p = Math.min(1, tr.t / tr.dur);
      const a = tr.from ? this.pos(cam, tr.from) : S, b = this.pos(cam, tr.node);
      const c = this.edgeCtrl(a, b, (tr.from ? tr.from.id : 'start') + tr.node.id);
      const e = easeInOutQuad(p), u = 1 - e;
      tp = { x: u * u * a.x + 2 * u * e * c.x + e * e * b.x, y: u * u * a.y + 2 * u * e * c.y + e * e * b.y };
      hopY = Math.abs(Math.sin(p * Math.PI * 3)) * 26;
    } else tp = cur ? this.pos(cam, cur) : S;
    this.drawToken(ctx, run, tp.x, tp.y - (cur && !this.travel ? 6 : 0), t, hopY);
    vignette(ctx, 0.5);
    // ---- header + difficulty sign
    header(ctx, 'MISSION', 58, { h: 84, size: 62 });
    this.drawActTitle(ctx, run, map, t);
    const signId = 'ui/sign_' + run.difficulty;
    const sx = W - 128, sy = 84;
    const dname = (DIFFICULTY[run.difficulty] || DIFFICULTY.normal).name.toUpperCase();
    const dcol = run.difficulty === 'extreme' ? '#ff6a5a' : run.difficulty === 'hard' ? '#ffb03a' : '#bff59a';
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(Math.sin(t * 1.3) * 0.025);
    if (assets.has(signId)) drawSprite(ctx, signId, 0, 0, { h: 176, ay: 0 });
    else panel(ctx, -80, 50, 160, 110, 'wood', { seed: 5 });
    text(ctx, 'DIFFICULTY', 0, 176 * 0.5, { size: 17, font: 'body', weight: 800, color: '#f6ecd4', stroke: '#2a1406', sw: 4 });
    text(ctx, dname, 0, 176 * 0.63, { size: 30, color: dcol, stroke: '#2a1406', sw: 7, maxWidth: 108 });
    ctx.restore();
    // ---- act banner during intro
    if (this.introT < 3) {
      const a = clamp(Math.min(this.introT / 0.35, (3 - this.introT) / 0.6), 0, 1);
      const bx = VIEW.x + VIEW.w / 2, by = 230;
      ctx.save(); ctx.globalAlpha = a;
      panel(ctx, bx - 300, by - 62, 600, 124, 'wood', { seed: 21 });
      text(ctx, ACT_NAMES[run.act] || 'ACT', bx, by - 16, { size: 60, gradient: ['#fff8d8', '#ffc93c'], stroke: '#2a1406', sw: 10 });
      text(ctx, (BIOMES[map.biome] || BIOMES.forest).name, bx, by + 34, { size: 30, font: 'body', weight: 800, color: (BIOMES[map.biome] || BIOMES.forest).mapColor || '#f6ecd4', stroke: '#2a1406', sw: 5 });
      ctx.restore();
    }
    // ---- left quest panel
    this.drawPanel(ctx, run, selN);
    this.drawParty(ctx, run);
    footerHints(ctx, [[input.promptAny('move'), 'Choose Path'], [input.promptAny('confirm'), 'Start'], [input.promptAny('pause'), 'Menu']]);
  }

  drawPanel(ctx, run, n) {
    const { x, y, w, h } = PANEL;
    panel(ctx, x, y, w, h, 'parchment', { seed: 61 });
    if (!n) return;
    const biome = BIOMES[n.biome] || BIOMES.forest;
    // illustration banner
    const bx = x + 40, by = y + 44, bw = w - 80, bh = 180;
    const art = n.type === 'boss' ? biome.bossBg : n.type === 'rest' ? 'bg/camp' : biome.arenas[(n.row + n.col) % biome.arenas.length];
    ctx.save();
    ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.clip();
    drawCover(ctx, art, bx, by, bw, bh, { zoom: 1.12, oy: bh * 0.95 });
    ctx.fillStyle = n.type === 'event' ? 'rgba(120,10,30,0.45)' : 'rgba(10,6,20,0.12)'; ctx.fillRect(bx, by, bw, bh);
    if (!this.gBanner) { this.gBanner = ctx.createLinearGradient(0, by, 0, by + 90); this.gBanner.addColorStop(0, 'rgba(8,4,10,0.8)'); this.gBanner.addColorStop(1, 'rgba(8,4,10,0)'); }
    ctx.fillStyle = this.gBanner; ctx.fillRect(bx, by, bw, 90);
    ctx.restore();
    ctx.lineWidth = 5; ctx.strokeStyle = '#1a0f0a'; ctx.strokeRect(bx, by, bw, bh);
    text(ctx, n.quest || n.title, bx + 22, by + 38, { size: 40, color: '#ffe14a', stroke: '#1a0f0a', sw: 8, align: 'left', maxWidth: bw - 44 });
    if (n.mode && MODE.api && MODE.api.drawPanelTag(ctx, n, bx, by, bw, bh)) { /* mission mode tag */ }
    else if (n.wild || n.type === 'altar') {   // tag in the illustration's bottom-right corner
      const wb = BIOMES[n.wild] || null;
      const label = n.wild ? 'WILD RIFT \u00b7 ' + wb.name : 'FLAG CAPTURE';
      const col = n.wild ? wb.portalColor || '#b04cff' : '#c0302a';
      const tw = measure(ctx, label, 22, 'body', 800) + 54;
      const tx = bx + bw - tw - 12, ty = by + bh - 46;
      ctx.fillStyle = 'rgba(14,8,12,0.78)'; roundRect(ctx, tx, ty, tw, 36, 9); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = col; ctx.stroke();
      if (n.wild) drawGlyph(ctx, 'swirl', tx + 22, ty + 18, 13);
      else iconOr(ctx, 'icons/node_flag', 'flag', tx + 22, ty + 18, 14);
      text(ctx, label, tx + 40, ty + 19, { size: 22, font: 'body', weight: 800, color: '#fff3e6', sw: 0, align: 'left' });
    }
    // red objective ribbon
    const ry = by + bh + 2;
    panel(ctx, x + 26, ry, w - 52, 60, 'red', { seed: 33 });
    iconOr(ctx, 'icons/quest_shield', 'shield', x + 70, ry + 30, 22, { color: '#e8d8b0' });
    text(ctx, n.objective || NODE_OBJECTIVE[n.type] || '', x + 102, ry + 31, { size: 30, font: 'body', weight: 800, color: '#fff3e6', stroke: '#3a0a0a', sw: 4, align: 'left', maxWidth: w - 150 });
    // description
    // (Thai runs a little longer: step the size down until it fits above the info block at y + 440)
    const desc = tr(n.desc || '');
    let dsz = 26, dlh = 33;
    while (dsz > 19 && wrapText(ctx, desc, 0, 0, w - 104, dlh, { size: dsz, font: 'body', weight: 500, measureOnly: true }) > 440 - (ry - y) - 94 + dlh * 0.5) { dsz -= 2; dlh = Math.round(dsz * 1.27); }
    wrapText(ctx, desc, x + 52, ry + 94, w - 104, dlh, { size: dsz, font: 'body', weight: 500, color: '#2a1a0e', boldColor: '#120804' });
    // V12 (user): the Nightmare / Sky / Curse / Rewards block is gone -> real room info (game/node_info.js)
    this.drawNodeInfo(ctx, run, n, x, y + 440, w);
    // START
    const sel = !this.travel && Math.sin(this.t * 4) > -0.4;
    const byB = y + h - 86;
    button(ctx, '', x + w / 2, byB, 440, 84, { selected: sel });
    const kw = keyPrompt(ctx, input.promptAny('confirm'), x + w / 2 - 62, byB, { size: 30, color: '#d8f8d0' }) || 52;
    text(ctx, 'Start', x + w / 2 - 62 + kw / 2 + 18, byB + 1, { size: 40, font: 'body', weight: 800, color: sel ? '#fffbe6' : '#f2ecd6', stroke: '#0d2a14', sw: 6, align: 'left' });
  }
  /** Difficulty stars + Monsters row + Drops row for node n (top y0, panel x / w; ~294 px tall). */
  drawNodeInfo(ctx, run, n, x, y0, w) {
    const I = this._infoN === n && this._info ? this._info : (this._info = nodeInfo(run, n));
    this._infoN = n;
    const L = x + 52, R = x + w - 52, IW = R - L;
    // difficulty row
    const dy = y0 + 18;
    text(ctx, 'Difficulty', L, dy, { size: 28, font: 'body', weight: 800, color: '#4a3020', sw: 0, align: 'left' });
    const s0 = L + measure(ctx, 'Difficulty', 28, 'body', 800) + 34;
    for (let i = 0; i < 5; i++) {
      const on = i < I.stars, a0 = ctx.globalAlpha;
      if (!on) ctx.globalAlpha = a0 * 0.3;
      drawGlyph(ctx, 'star', s0 + i * 40, dy, 16, on ? '#ffe14a' : '#8a7a60', on ? '#e08a10' : '#5a4a3a');
      ctx.globalAlpha = a0;
    }
    const tcol = I.stars >= 5 ? '#b0101a' : I.stars >= 4 ? '#c8401a' : I.stars >= 3 ? '#b07010' : '#2a7a2a';
    text(ctx, I.threat, R, dy + 1, { size: 30, color: tcol, stroke: '#fff3e0', sw: 4, align: 'right' });
    // monsters
    const my = y0 + 44, bh = 120;
    this.box(ctx, L, my, IW, bh);
    text(ctx, 'Monsters', L + 14, my + 18, { size: 22, font: 'body', weight: 800, color: '#6a4a2a', sw: 0, align: 'left' });
    if (!I.monsters.length) text(ctx, I.empty || '-', L + IW / 2, my + 66, { size: 26, font: 'body', weight: 700, color: '#5a4030', sw: 0 });
    else {
      const N = I.monsters.length, sp = Math.min(104, IW / N), cx0 = L + IW / 2 - (sp * (N - 1)) / 2;
      I.monsters.forEach((m, k) => this.monsterHead(ctx, m, cx0 + k * sp, my + 62, m.kind === 'boss' ? 30 : 26, sp - 6));
    }
    // drops
    const qy = my + bh + 10;
    this.box(ctx, L, qy, IW, bh);
    text(ctx, 'Drops', L + 14, qy + 18, { size: 22, font: 'body', weight: 800, color: '#6a4a2a', sw: 0, align: 'left' });
    if (I.lootText) text(ctx, I.lootText, R - 14, qy + 18, { size: 20, font: 'body', weight: 700, color: '#6a5040', sw: 0, align: 'right' });
    if (!I.drops.length) text(ctx, I.noDrops || '-', L + IW / 2, qy + 66, { size: 26, font: 'body', weight: 700, color: '#5a4030', sw: 0 });
    else {
      const N = I.drops.length, sp = Math.min(96, IW / N), ts = Math.min(54, sp - 14), cx0 = L + IW / 2 - (sp * (N - 1)) / 2;
      I.drops.forEach((d, k) => {
        const cx = cx0 + k * sp;
        itemTile(ctx, d.entry, cx - ts / 2, qy + 34, ts, { count: false });
        text(ctx, d.label, cx, qy + 104, { size: 16, font: 'body', weight: 800, color: '#3a2414', sw: 0, maxWidth: sp - 4 });
      });
    }
  }
  /** Round monster portrait (idle frame) + name; elite = red ring, boss = gold ring, night-only = moon badge. */
  monsterHead(ctx, m, cx, cy, r, nameW) {
    const ring = m.kind === 'boss' ? '#ffc93c' : m.kind === 'elite' ? '#e0302a' : '#e6cf96';
    ctx.beginPath(); ctx.arc(cx, cy + 2, r + 4, 0, Math.PI * 2); ctx.fillStyle = 'rgba(30,16,6,0.35)'; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = m.kind === 'boss' ? '#5a2030' : m.kind === 'elite' ? '#4a2424' : '#4a3424'; ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
    spriteInBox(ctx, m.sprite, cx - r * 0.95, cy - r * 0.9, r * 1.9, r * 1.85, 0, { still: true, shadow: false, glyph: 'skull', color: '#e6d8c0' });
    ctx.restore();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.lineWidth = m.kind === 'normal' ? 3 : 4; ctx.strokeStyle = ring; ctx.stroke();
    if (m.tag === 'night') drawGlyph(ctx, 'moon', cx + r * 0.78, cy - r * 0.72, 9, '#d8e4ff', '#8a6bff');
    if (m.kind !== 'normal') {
      const lbl = m.kind === 'boss' ? 'BOSS' : m.tag === 'rare' ? 'ELITE?' : 'ELITE', tw = measure(ctx, lbl, 13, 'body', 800) + 12;
      ctx.fillStyle = m.kind === 'boss' ? '#b07a10' : '#b0201a'; roundRect(ctx, cx - tw / 2, cy - r - 9, tw, 17, 8); ctx.fill();
      text(ctx, lbl, cx, cy - r, { size: 13, font: 'body', weight: 800, color: '#fff3e0', sw: 0 });
    }
    text(ctx, m.name, cx, cy + r + 15, { size: 16, font: 'body', weight: 800, color: m.kind === 'elite' ? '#a0201a' : m.kind === 'boss' ? '#8a5a08' : '#3a2414', sw: 0, maxWidth: nameW });
  }  drawActTitle(ctx, run, map, t) {
    const title = map.title || actTitle(run, map.act != null ? map.act : run.act);
    const biome = BIOMES[map.biome] || BIOMES.forest;
    const x = 58, y = 58;
    drawGlyph(ctx, biome.emblem || (map.biome === 'rift' ? 'moon' : map.biome === 'castle' ? 'crown' : 'star'), x, y, 20, '#f2e6c8', biome.mapColor || '#ffd23f');
    text(ctx, title, x + 34, y + 2, { size: 34, color: biome.mapColor || '#fff3c4', stroke: '#2a1406', sw: 7, align: 'left', maxWidth: 600 });
  }
  drawWildBadge(ctx, n, x, y, t, done) {
    const wc = (BIOMES[n.wild] || BIOMES.rift).portalColor || '#b04cff';
    const a0 = ctx.globalAlpha;
    if (done) ctx.globalAlpha = a0 * 0.6;
    ctx.beginPath(); ctx.arc(x, y, 19, 0, Math.PI * 2); ctx.fillStyle = '#120a10'; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.fillStyle = wc; ctx.fill();
    ctx.save(); ctx.translate(x, y); ctx.rotate(-t * 2.2); drawGlyph(ctx, 'swirl', 0, 0, 12); ctx.restore();
    ctx.globalAlpha = a0;
  }
  box(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(255,248,226,0.38)'; ctx.fillRect(x, y, w, h);
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(90,60,30,0.45)'; ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
  }
  slot(ctx, x, y, draw) {
    ctx.fillStyle = '#2a5a32'; ctx.fillRect(x - 26, y - 26, 52, 52);
    ctx.lineWidth = 4; ctx.strokeStyle = '#120a10'; ctx.strokeRect(x - 26, y - 26, 52, 52);
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(x - 22, y - 22, 44, 10);
    draw();
  }
  drawParty(ctx, run) {
    // party HP strip + run counters under the panel
    let x = 64;
    // V4.3: 5..MAX_PARTY heroes -> a tighter strip (party part stays within ~760 px, clear of the footer hints)
    const y = H - 44, n = run.players.length, sp = Math.min(140, Math.floor(760 / Math.max(1, n))), big = sp < 140;
    for (const p of run.players) {
      heroBadge(ctx, p.heroId, x, y, big ? 21 : 24, p.colorIdx);
      bar(ctx, x + (big ? 27 : 32), y - 8, sp - (big ? 44 : 54), 16, p.hpFrac == null ? 1 : p.hpFrac, { fill: partyColor(p.colorIdx), skew: 5 });
      x += sp;
    }
    const nb = Object.values(run.blessings).reduce((a, b) => a + b, 0);
    featherIcon(ctx, x + 10, y, 16);
    text(ctx, String(run.feathers), x + 34, y + 2, { size: 30, color: '#fff3c4', sw: 6, align: 'left' });
    x += 34 + measure(ctx, String(run.feathers), 30, 'display') + 26;
    drawGlyph(ctx, 'star', x, y, 15, '#f2e6c8', '#ffd23f');
    text(ctx, String(nb), x + 22, y + 2, { size: 30, color: '#fff3c4', sw: 6, align: 'left' });
    x += 22 + measure(ctx, String(nb), 30, 'display') + 26;
    text(ctx, 'Rerolls ' + run.rerolls, x, y + 2, { size: 26, font: 'body', weight: 800, color: '#fff3c4', sw: 5, align: 'left' });
  }
}
