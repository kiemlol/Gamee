// Title — key art (or a composed key-art scene while bg/keyart_title is missing) with god-ray shimmer and
// drifting motes, bouncing "Book of Heroes: Bound by Destiny" logo (ui/logo, 1536x1024 = 3:2), "PRESS ANY BUTTON"
// attract loop with lore / tagline cards, then the chunky main menu ("Prologue" replays scenes/intro.js).
// enter({phase: 'menu', sel}) opens straight on the menu (coming back from the prologue; shot.mjs --phase menu).
import { heroDrawScale } from '../data/heroes.js';
import { W, H } from '../core/engine.js';
import { introScene } from './boot.js';   // which prologue plays (modern default / ?intro=classic)
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { createCanvas } from '../core/env.js';
import { text, drawCover, drawSprite, vignette, glow, drawShadow } from '../core/render.js';
import { easeOutElastic, easeOutBack, easeOutCubic, clamp } from '../core/math.js';
import { TAGLINES } from '../data/config.js';
import {
  Motes, Pointer, lightRays, sideShade, gradientCanvas, chunky, chunkyMenu, controlsChart, hintRow, anyTok,
  navList, icon, CREAM,
} from './screens_ui.js';

const upTok = (t) => (t === 'Esc' ? 'ESC' : t);   // the key name on this page's hint row, in capitals like the rest
const ITEMS = [
  { id: 'start', label: 'START', sub: '' },   // (2026-11-06 user: just "Start"; 2026-11-07 user: all capitals)
  // (2026-11-06 user: Online Account + Options left the title menu - login happens at boot, Options live in the camp + pause menu)
];
// moving key art: layers cut from assets/src/keyart_samkok (split_layers.py); x, y = top-left in the 1536x1024 picture,
// moved a little so nobody is cropped at 16:9. 1536 wide -> 1920 screen = 1.25.
const KEY_K = 1.25, KEY_SLICE = 4;
const KEY_LAYERS = [
  { id: 'bg/keyart_title_dragon', x: 399, y: 25, bob: 1.15, amp: 7, ph: 0, wave: { speed: 1.5, len: 5.5, head: 5, tail: 20 } },
  { id: 'bg/keyart_title_panda', x: 526, y: 96, bob: 1.9, amp: 16, ph: 1.2, rot: 0.05 },
  { id: 'bg/keyart_title_qilin', x: 980, y: 453, bob: 3.1, amp: 11, ph: 2.4, rot: 0.028 },
];
const CLOUDS = [
  { x: 0, y: 760, s: 620, v: 16, a: 0.5 }, { x: 760, y: 900, s: 820, v: 24, a: 0.6 }, { x: 1500, y: 620, s: 480, v: 11, a: 0.42 },
  { x: 2200, y: 820, s: 700, v: 19, a: 0.5 }, { x: 1100, y: 330, s: 400, v: 9, a: 0.32 },
];
let cloudC = null;
/** One soft white cloud puff, painted once. */
function cloudCanvas() {
  if (cloudC) return cloudC;
  cloudC = createCanvas(512, 308);
  const g = cloudC.getContext('2d');
  for (const [x, y, r] of [[110, 190, 90], [200, 140, 110], [300, 130, 120], [400, 185, 92], [255, 205, 112]]) {
    const rg = g.createRadialGradient(x, y, r * 0.2, x, y, r);
    rg.addColorStop(0, 'rgba(255,255,255,0.95)'); rg.addColorStop(0.7, 'rgba(255,255,255,0.7)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  return cloudC;
}
const LOGO_X = 480;
const LOGO_ASPECT = 1.5;   // ui/logo is 1536x1024
// logo centre y / height: attract loop -> main menu (menu phase shrinks it to the top-left above the list)
const LOGO_Y = 378, LOGO_H = 520, LOGO_Y_MENU = 212, LOGO_H_MENU = 330;
const MENU_Y = 468, MENU_GAP = 84;
// composed key-art cast: [hero, x, feetY, height, row]
const CAST = [
  ['yuki', 985, 862, 232], ['mira', 1128, 848, 240], ['rosa', 1378, 846, 240],
  ['fen', 1062, 952, 262], ['gus', 1462, 958, 270], ['bram', 1252, 976, 300],
];

let islandC = null;
function islandCanvas() {
  if (islandC) return islandC;
  islandC = createCanvas(1000, 440);
  if (!islandC) return null;
  try {
    const g = islandC.getContext('2d');
    // rocky underside
    g.beginPath();
    g.moveTo(40, 118);
    g.bezierCurveTo(120, 260, 300, 300, 420, 380); g.lineTo(520, 432); g.lineTo(600, 372);
    g.bezierCurveTo(720, 300, 880, 250, 960, 118); g.closePath();
    const rg = g.createLinearGradient(0, 110, 0, 430);
    rg.addColorStop(0, '#7a5638'); rg.addColorStop(0.5, '#4a3226'); rg.addColorStop(1, '#22151a');
    g.fillStyle = rg; g.fill(); g.lineWidth = 7; g.strokeStyle = '#140a0c'; g.stroke();
    g.strokeStyle = 'rgba(20,10,12,0.55)'; g.lineWidth = 4;
    for (let i = 0; i < 9; i++) {
      const y = 160 + i * 26, x0 = 120 + i * 38, x1 = 880 - i * 40;
      g.beginPath(); g.moveTo(x0, y); g.quadraticCurveTo(500, y + 24 - (i % 3) * 12, x1, y + (i % 2) * 10); g.stroke();
    }
    // dirt lip
    g.beginPath(); g.ellipse(500, 128, 466, 92, 0, 0, Math.PI); g.fillStyle = '#6a4a30'; g.fill();
    // grass top
    g.beginPath(); g.ellipse(500, 110, 470, 92, 0, 0, Math.PI * 2);
    const gg = g.createRadialGradient(500, 70, 40, 500, 110, 480);
    gg.addColorStop(0, '#8bc95a'); gg.addColorStop(0.6, '#4f9a3e'); gg.addColorStop(1, '#2f6a2c');
    g.fillStyle = gg; g.fill(); g.lineWidth = 7; g.strokeStyle = '#13240c'; g.stroke();
    // grass tufts + flowers
    let s = 99; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < 60; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r());
      const x = 500 + Math.cos(a) * 430 * d, y = 110 + Math.sin(a) * 80 * d;
      g.fillStyle = ['#ff9ad0', '#fff4d0', '#ffd84a', '#bfe8ff'][i % 4];
      g.beginPath(); g.arc(x, y, 3 + r() * 3, 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = '#2a5a22'; g.lineWidth = 3;
    for (let i = 0; i < 26; i++) {
      const x = 70 + r() * 860, y = 118 + Math.sin((x - 40) / 920 * Math.PI) * 80;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 16); g.moveTo(x, y); g.lineTo(x + 7, y + 14); g.stroke();
    }
  } catch (e) { /* */ }
  return islandC;
}

export default class TitleScene {
  constructor(game) {
    this.game = game; this.t = 0; this.phase = 'press'; this.phaseT = 0; this.sel = 0;
    this.controls = false; this.ctrlT = 0; this.flash = 0; this.idle = 0;
    this.motes = new Motes(70); this.ptr = new Pointer(); this.rects = [];
    this.hop = { i: -1, t: 0, next: 2.5 };
  }
  enter(params = {}) {
    this.game.audio.music('title');
    this.game.run = null;
    if (true) {   // user request: the intro / boot go straight to the main menu (no PRESS ANY BUTTON attract page)
      this.t = 2; this.setPhase('menu'); this.phaseT = 1;
      this.sel = Math.max(0, Math.min(ITEMS.length - 1, params.sel != null ? +params.sel || 0 : 0));
    }
  }
  setPhase(p) { this.phase = p; this.phaseT = 0; this.idle = 0; }
  activate(id) {
    const g = this.game;
    g.audio.sfx('ui_confirm');
    if (id === 'start') { g.audio.sfx('blessing', { vol: 0.5 }); g.goto('profile', { mode: 'select', back: 'title' }); }
    else if (id === 'grace') g.goto('grace', { back: 'title' });
    else if (id === 'prologue') { g.audio.sfx('holy', { vol: 0.4 }); g.goto(introScene(g), { next: 'title', replay: true, sel: ITEMS.findIndex((it) => it.id === 'prologue') }); }
    else if (id === 'options') g.pushOverlay('options', { overlay: true });
    else if (id === 'account') g.goto('account', { back: 'title', backParams: { sel: ITEMS.findIndex((it) => it.id === 'account') } });
    else if (id === 'controls') { this.controls = true; this.ctrlT = 0; }
  }
  update(dt) {
    const g = this.game;
    this.t += dt; this.phaseT += dt; this.ctrlT += dt;
    this.flash = Math.max(0, this.flash - dt * 3);
    this.motes.update(dt);
    // a random hero hops now and then (composed key art)
    this.hop.t += dt;
    if (this.hop.t > this.hop.next) { this.hop.i = (Math.random() * CAST.length) | 0; this.hop.t = 0; this.hop.next = 2 + Math.random() * 2.5; }
    const m = input.menuAny();
    const p = this.ptr.update();
    if (this.phase === 'press') {
      if (this.t > 0.5 && (input.anyKeyPressed() || m.confirm || m.start || p.click)) {
        this.setPhase('menu'); this.flash = 0.6; g.audio.sfx('ui_confirm'); g.audio.sfx('holy', { vol: 0.4 });
      }
      return;
    }
    if (this.controls) {
      if ((m.confirm || m.back || p.click) && this.ctrlT > 0.12) { this.controls = false; g.audio.sfx('ui_back'); }
      return;
    }
    const any = m.up || m.down || m.left || m.right || m.confirm || m.back || p.moved;
    this.idle = any ? 0 : this.idle + dt;
    // (no idle return to the attract loop any more)
    this.sel = navList(g, this.sel, ITEMS.length, m, 'y');
    if (p.moved) { const k = p.pick(this.rects); if (k >= 0 && k !== this.sel) { this.sel = k; g.audio.sfx('ui_move'); } }
    if (this.phaseT < 0.3) return;
    if (m.back) { this.setPhase('press'); g.audio.sfx('ui_back'); return; }
    if (m.confirm || (p.click && p.pick(this.rects) === this.sel)) this.activate(ITEMS[this.sel].id);
  }

  // ------------------------------------------------------------------ render
  /** Moving Samkok Monster key art (user 2026-11-01): sky plate drifts, clouds float by, the dragon ripples, the others bob. */
  renderMovingArt(ctx, t) {
    ctx.fillStyle = '#07050c'; ctx.fillRect(0, 0, W, H);
    drawCover(ctx, 'bg/keyart_title_back', 0, 0, W, H, { zoom: 1.07 + Math.sin(t * 0.17) * 0.01, ox: Math.sin(t * 0.09) * 26, oy: Math.cos(t * 0.07) * 10 });
    for (let i = 0; i < CLOUDS.length; i++) {
      const c = CLOUDS[i], span = W + 900, x = ((c.x + t * c.v) % span) - 450;
      ctx.globalAlpha = c.a; ctx.drawImage(cloudCanvas(), x - c.s / 2, c.y + Math.sin(t * 0.4 + i) * 8 - c.s * 0.3, c.s, c.s * 0.6);
    }
    ctx.globalAlpha = 1;
    const k = KEY_K, px = Math.sin(t * 0.09) * 10, py = Math.cos(t * 0.07) * 4;   // characters drift further than the sky
    const sx = (x) => W / 2 + (x - 768) * k + px, sy = (y) => H / 2 + (y - 512) * k + py;
    for (const l of KEY_LAYERS) {
      const img = assets.img(l.id);
      if (!img || !img.width) continue;
      const bob = Math.sin(t * l.bob + l.ph) * l.amp, w = img.width * k, h = img.height * k, x0 = sx(l.x), y0 = sy(l.y) + bob;
      if (l.wave) {   // vertical slices on a travelling sine, growing from the head (left) to the tail (right)
        for (let i = 0; i < img.width; i += KEY_SLICE) {
          const u = i / img.width, sw = Math.min(KEY_SLICE + 1, img.width - i);
          const dy = Math.sin(t * l.wave.speed - u * l.wave.len) * (l.wave.head + (l.wave.tail - l.wave.head) * u);
          ctx.drawImage(img, i, 0, sw, img.height, x0 + i * k, y0 + dy, sw * k, h);
        }
      } else {
        const rot = Math.sin(t * l.bob * 0.8 + l.ph + 1) * l.rot;
        ctx.save(); ctx.translate(x0 + w / 2, y0 + h / 2); ctx.rotate(rot); ctx.drawImage(img, -w / 2, -h / 2, w, h); ctx.restore();
      }
    }
    lightRays(ctx, W * 0.64, H * 0.2, 760, t, 0.16);
  }

  renderKeyArt(ctx) {
    const t = this.t;
    if (assets.has('bg/keyart_title_back') && assets.has('bg/keyart_title_dragon')) { this.renderMovingArt(ctx, t); return; }
    if (assets.has('bg/keyart_title')) {
      ctx.fillStyle = '#07050c'; ctx.fillRect(0, 0, W, H);
      drawCover(ctx, 'bg/keyart_title', 0, 0, W, H, { zoom: 1.06 + Math.sin(t * 0.17) * 0.012, ox: Math.sin(t * 0.07) * 16, oy: Math.cos(t * 0.05) * 9 });
      lightRays(ctx, W * 0.64, H * 0.2, 760, t, 0.22);
      return;
    }
    // composed key art: gradient sky, sun-ray altar on a floating island with the six heroes
    ctx.drawImage(gradientCanvas(), -20 + Math.sin(t * 0.07) * 10, -12, W + 40, H + 24);
    lightRays(ctx, 1252, 330, 900, t, 0.42);
    glow(ctx, 1252, 330, 420, '#ffe9a8', 0.55);
    for (const [id, x, y, h, ph] of [['props/floating_rock', 1720, 300, 150, 0], ['props/floating_rock', 790, 230, 96, 2], ['props/floating_rock', 1840, 760, 110, 4]]) {
      if (assets.has(id)) drawSprite(ctx, id, x, y + Math.sin(t * 0.9 + ph) * 12, { h, alpha: 0.95 });
    }
    const isl = islandCanvas();
    const iy = 778 + Math.sin(t * 0.6) * 6;
    if (isl) ctx.drawImage(isl, 1252 - 500, iy);
    const lift = iy - 778;
    drawSprite(ctx, 'props/flag_yellow', 1252, 840 + lift, { h: 460 });
    glow(ctx, 1252, 860 + lift, 380, '#ffc870', 0.28);
    // Yellow Turbans peeking at the island edge (were a goblin + a skeleton of the old game, swapped 2026-10-30)
    drawSprite(ctx, 'enemies/yt_spear_0', 770, 1000 + lift, { h: 170, tint: '#1a0c2c', tintAlpha: 0.45 });
    drawSprite(ctx, 'enemies/yt_archer_0', 1772, 1006 + lift, { h: 196, flip: true, tint: '#1a0c2c', tintAlpha: 0.45 });
    CAST.forEach(([id, x, y, h], i) => {
      let hop = 0;
      if (this.hop.i === i && this.hop.t < 0.42) hop = Math.sin((this.hop.t / 0.42) * Math.PI) * 34;
      const sq = 1 + Math.sin(t * 3 + i * 1.7) * 0.018;
      drawShadow(ctx, x, y + lift, h * 0.24, h * 0.07, 0.4);
      drawSprite(ctx, `heroes/${id}_${hop > 0 ? 1 : 0}`, x, y + lift - hop, { h: h * heroDrawScale(id), flip: x > 1260, sy: sq, sx: 2 - sq });
    });
  }
  render(ctx) {
    const t = this.t, menu = this.phase === 'menu';
    const mk = menu ? easeOutCubic(this.phaseT / 0.5) : 1 - easeOutCubic(this.phaseT / 0.4) * (this.phaseT < 0.4 ? 1 : 0);
    const mp = menu ? mk : 0;
    this.renderKeyArt(ctx);
    sideShade(ctx, 0.75 + mp * 0.2, 1150);
    this.motes.render(ctx);
    vignette(ctx, 0.6);

    // ---- logo
    const lt = clamp((t - 0.25) / 1.1, 0, 1);
    const ls = lt <= 0 ? 0 : easeOutElastic(lt);
    const ly = LOGO_Y + (LOGO_Y_MENU - LOGO_Y) * mp + Math.sin(t * 1.6) * 6;
    const lh = LOGO_H + (LOGO_H_MENU - LOGO_H) * mp;
    if (ls > 0) {
      const ga = Math.min(1, lt * 3);
      glow(ctx, LOGO_X, ly, lh * LOGO_ASPECT * 0.62, '#ffb04a', (0.26 + Math.sin(t * 2) * 0.05) * ga);
      glow(ctx, LOGO_X, ly - lh * 0.2, lh * 0.55, '#7f9cff', 0.16 * ga);
      if (assets.has('ui/logo')) drawSprite(ctx, 'ui/logo', LOGO_X, ly, { ax: 0.5, ay: 0.5, h: lh, scale: ls, rot: Math.sin(t * 0.9) * 0.012 });
      else {
        ctx.save(); ctx.translate(LOGO_X, ly); ctx.scale(ls * lh / LOGO_H, ls * lh / LOGO_H);
        chunky(ctx, 'SAMKOK', 0, -120, 120, { gradient: ['#fff8e0', '#ffd27a'] }); chunky(ctx, 'MONSTER', 0, 20, 170, { gradient: ['#fff8e0', '#e8a020'] });
        text(ctx, 'THREE KINGDOMS', 0, 140, { size: 48, font: 'body', weight: 800, color: '#ffe8b0', stroke: '#0d1030', sw: 7 });
        ctx.restore();
      }
    }

    // ---- press any button + tagline attract cards
    const pa = menu ? 1 - mk : clamp((t - 1.0) / 0.5, 0, 1);
    if (pa > 0.01) {
      const ti = Math.floor(t / 3.6) % TAGLINES.length, tt = (t % 3.6) / 3.6;
      const ta = Math.min(1, tt * 6, (1 - tt) * 6) * pa;
      // both kept left of the dragon's head in bg/keyart_title (Samkok Monster key art, user 2026-11-01)
      const tx = 350 + (1 - easeOutBack(Math.min(1, tt * 5))) * -60;
      text(ctx, TAGLINES[ti], tx, 712, { size: 36, font: 'body', weight: 800, color: '#fff6d8', stroke: '#0d1030', sw: 7, alpha: ta, maxWidth: 560 });
      const pulse = 0.55 + 0.45 * Math.sin(t * 4.2);
      ctx.save(); ctx.translate(320, 830); const s = 1 + Math.sin(t * 4.2) * 0.03; ctx.scale(s, s);
      chunky(ctx, 'PRESS ANY BUTTON', 0, 0, 50, { alpha: pa * (0.35 + pulse * 0.65) });
      ctx.restore();
    }

    // ---- main menu
    if (menu) {
      this.rects = chunkyMenu(ctx, ITEMS, this.sel, { x: LOGO_X, y: MENU_Y, gap: MENU_GAP, w: 520, h: 76 }, t,
        (i) => easeOutBack(clamp((this.phaseT - 0.12 - i * 0.07) / 0.4, 0, 1)));
      const sub = ITEMS[this.sel].sub;
      text(ctx, sub, LOGO_X, MENU_Y + ITEMS.length * MENU_GAP + 18, { size: 26, font: 'body', weight: 700, italic: true, color: '#e8dcff', stroke: '#0a0614', sw: 4, alpha: mk });
      // feathers + stats
      const save = this.game.save;
      icon(ctx, 'icons/feather', 62, H - 44, 46, 'feather', '#ffe08a');
      text(ctx, String(save.feathers || 0), 98, H - 42, { size: 40, color: '#ffe08a', sw: 7, align: 'left' });
      const st = save.stats || {}, pr = this.game.profile;
      const info = pr ? `LAST ADVENTURER: ${pr.name}  ·  LV ${pr.level}` : `RUNS ${st.runs || 0}  ·  VICTORIES ${st.wins || 0}`;   // (2026-11-08 user: this whole page in capitals; the player's own name stays as typed)
      text(ctx, info, 98 + 20 + String(save.feathers || 0).length * 22, H - 40, { size: 22, font: 'body', weight: 800, color: '#cfc2a8', sw: 4, align: 'left' });
      hintRow(ctx, [[[anyTok('move')], 'SELECT'], [[anyTok('confirm')], 'CONFIRM'], [[upTok(anyTok('back'))], 'BACK']]);
    }
    if (this.flash > 0) { ctx.fillStyle = `rgba(255,240,200,${this.flash * 0.35})`; ctx.fillRect(0, 0, W, H); }
    if (this.controls) {
      const k = easeOutBack(clamp(this.ctrlT / 0.35, 0, 1));
      ctx.fillStyle = `rgba(6,4,12,${0.7 * Math.min(1, this.ctrlT * 5)})`; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.translate(0, (1 - k) * 140); ctx.globalAlpha = Math.min(1, this.ctrlT * 5);
      controlsChart(ctx, 230, 70, W - 460, 900);
      ctx.restore();
      hintRow(ctx, [[[upTok(anyTok('back'))], 'BACK']]);
    }
    text(ctx, 'V2.0', W - 30, 28, { size: 18, font: 'body', weight: 700, color: CREAM, sw: 3, align: 'right', alpha: 0.5 });
  }
}
