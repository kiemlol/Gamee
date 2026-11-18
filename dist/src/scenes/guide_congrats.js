// Guided first adventure done (game/guide.js): after the 3rd won room of a new adventurer's first run, Milo and Bruno
// congratulate on top of the run (overlay 'guidecongrats'), then the run simply goes on (free play; retreat any time).
// Lines are speech (game/guide.js GUIDE_LINES -> Thai in i18n/th_tutorial.js); the header is UI (English).
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { text, drawSprite, glow, wrapText, panel } from '../core/render.js';
import { easeOutBack, clamp } from '../core/math.js';
import { say } from '../core/i18n.js';
import { heroDrawScale } from '../data/heroes.js';
import { activeProfile } from '../game/profile.js';
import { GUIDE_LINES, freeHeroOf } from '../game/guide.js';
import { BOX, boardCanvas, plainLen } from './dialogue.js';
import { chunky, hintRow, anyTok, chevron, Pointer } from './screens_ui.js';
import { heroInfo } from './hub_ui.js';

const LINES = [
  { who: 'milo', key: 'done1' },
  { who: 'bruno', key: 'done2' },
  { who: 'milo', key: 'done3' },
];
const INK = '#2a1a0e';

export default class GuideCongratsScene {
  constructor(game) { this.game = game; this.t = 0; this.i = 0; this.chars = 0; this.lineT = 0; this.ptr = new Pointer(); }
  enter() {
    this.p = activeProfile(this.game);
    this.game.audio.sfx('im_fanfare', { vol: 0.7 }); this.game.audio.sfx('level_up', { vol: 0.6 });
  }
  line() {
    const l = LINES[this.i];
    return say(String(GUIDE_LINES[l.key]).replace(/\{name\}/g, (this.p && this.p.name) || ''));
  }
  update(dt) {
    this.t += dt; this.lineT += dt;
    const len = plainLen(this.line());
    if (this.t > 0.5 && this.chars < len) this.chars = Math.min(len, this.chars + dt * 52);
    const m = input.menuAny(), p = this.ptr.update();
    if (this.t < 0.6 || !(m.confirm || m.back || p.click)) return;
    if (this.chars < len) { this.chars = len; return; }
    if (this.i + 1 < LINES.length) { this.i++; this.chars = 0; this.lineT = 0; this.game.audio.sfx('ui_card', { vol: 0.45 }); return; }
    this.game.audio.sfx('ui_confirm');
    this.game.popOverlay();
  }
  render(ctx) {
    const t = this.t, k = clamp(t / 0.35, 0, 1), l = LINES[this.i];
    ctx.fillStyle = `rgba(6,4,14,${0.72 * k})`; ctx.fillRect(0, 0, W, H);
    glow(ctx, W / 2, 300, 700, '#ffe08a', 0.25 * k);
    const e = easeOutBack(k);
    ctx.save(); ctx.translate(W / 2, 150); ctx.scale(e, e);
    chunky(ctx, 'FIRST ADVENTURE CLEARED!', 0, 0, 70, { gradient: ['#fffbe0', '#ffd23f'], maxWidth: 1500 });
    ctx.restore();
    const hero = freeHeroOf(this.p);
    text(ctx, `3 stages cleared${hero ? ` with Milo and ${heroInfo(hero).name}` : ''}  ·  the adventure goes on`, W / 2, 222, { size: 26, font: 'body', weight: 800, color: '#fff4dc', stroke: '#140a10', sw: 5, alpha: k });
    // Milo (left) + Bruno (right): the speaker lit
    const fig = (id, x, flip, lit) => {
      const sprite = id === 'milo' ? 'heroes/milo_0' : 'props/npc_smith_0';
      const h = (id === 'milo' ? 150 * heroDrawScale('milo') : 142) * 3.3;
      drawSprite(ctx, sprite, x, 820 + (lit ? 0 : 18), { h, flip, tint: lit ? null : '#07040e', tintAlpha: lit ? 0 : 0.55, alpha: k });
    };
    fig('milo', 420, false, l.who === 'milo');
    fig('bruno', W - 440, true, l.who === 'bruno');
    const bc = boardCanvas();
    if (bc) ctx.drawImage(bc, BOX.x - 30, BOX.y - 30);
    const right = l.who === 'bruno', pw = 400, ph = 96, nx = right ? BOX.x + BOX.w - 70 - pw : BOX.x + 70, ny = BOX.y - 64;
    panel(ctx, nx, ny, pw, ph, 'wood', { seed: 74 });
    panel(ctx, nx + 16, ny + 12, pw - 32, ph - 24, 'parchment', { seed: 75 });
    text(ctx, l.who === 'milo' ? 'MILO' : 'BRUNO', nx + pw / 2, ny + ph / 2 + 3, { size: 46, color: INK, stroke: '#f6ecd4', sw: 4 });
    const str = this.line();
    wrapText(ctx, str.slice(0, Math.floor(this.chars)), BOX.x + 300, BOX.y + 92, BOX.w - 600, 50, { size: 38, weight: 700, color: INK });
    if (this.chars >= plainLen(str)) chevron(ctx, BOX.x + BOX.w - 290, BOX.y + BOX.h - 52 + Math.sin(t * 7) * 6, 14, 'down', '#a0300f');
    hintRow(ctx, [[[anyTok('confirm')], 'Next']], { y: H - 22, size: 24 });
  }
}
