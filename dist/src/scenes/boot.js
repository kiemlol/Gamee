// Boot / loading screen (Foundation): loads every image from assets/manifest.json with a progress bar,
// waits for web fonts (best effort), then goes to the start scene (title, or ?scene=... debug target).
// First start of a save (save.seenIntro unset, no ?scene= debug target): waits on "Ready!" for a click / key / pad
// button (that gesture also unlocks the audio) and plays the "sucked into the book" prologue (scenes/intro.js)
// before the title. ?intro=0 skips it, ?intro=1 forces it.
import { W, H } from '../core/engine.js';
import { assets } from '../core/assets.js';
import { input } from '../core/input.js';
import { text, glow, drawSprite, vignette } from '../core/render.js';

/** True when the boot screen should hand over to the intro cutscene (first start of this save). */
/** Which prologue scene to play: the modern 'zapped into the Book' (default) or ?intro=classic (book on a stand). */
export function introScene(game) {
  const p = (game && game.params) || {};
  if (p.intro === 'classic' || !game.scenes.intro_modern) return 'intro';
  return 'intro_modern';
}
/** After the forced login: on with the normal start. */
export function continueBoot(game) {
  if (wantsIntro(game)) game.goto(introScene(game), { next: 'title', first: true }, 'fade');
  else if (game.startTarget) game.startTarget();
  else game.goto('title');
}
export function wantsIntro(game) {
  const p = game.params || {};
  if ((!game.scenes.intro && !game.scenes.intro_modern) || p.intro === '0') return false;
  if (p.intro === '1' || p.intro === 'modern' || p.intro === 'classic') return true;
  if (p.scene && p.scene !== 'title' && p.scene !== 'boot') return false;   // debug quick-start targets skip it
  return false;   // user: the prologue now plays when a NEW adventurer (ID) is created (profile.js), not at boot
}

/** A ?scene= start target past the title (it needs every image: two-phase load in core/assets.js). */
function deepTarget(game) { const s = game && game.params && game.params.scene; return !!s && s !== 'title' && s !== 'boot'; }

export default class BootScene {
  constructor(game) { this.game = game; this.t = 0; this.done = 0; this.total = 1; this.ready = false; this.left = false; this.intro = null; this.waitT = 0; }
  enter() {
    if (assets.loaded) { this.ready = true; return; }
    const fonts = (typeof document !== 'undefined' && document.fonts && document.fonts.load)
      ? Promise.all(['400 40px "Lilita One"', '400 30px "Alegreya"', '700 30px "Alegreya"', '800 30px "Alegreya"', 'italic 400 30px "Alegreya"', 'italic 700 30px "Alegreya"'].map((f) => document.fonts.load(f).catch(() => null))
        // V2: Thai player names fall back to Kanit — load its Thai + Latin subsets for every weight the UI uses
        .concat(['400', '600', '700'].map((w) => document.fonts.load(`${w} 30px "Kanit"`, 'ทดสอบ นักผจญภัย Aa').catch(() => null))))
      : Promise.resolve();
    // fonts never hold the game for long (2026-11-06: Google Fonts can be slow on a phone network) - after 6 s the game goes on with the fallback font
    const fontsOrLate = Promise.race([fonts, new Promise((r) => setTimeout(r, 6000))]);
    Promise.all([assets.load((d, t) => { this.done = d; this.total = Math.max(1, t); }), fontsOrLate])
      .then(() => (deepTarget(this.game) ? assets.rest : null))   // ?scene= debug targets: the bar keeps filling until the background half is in
      .then(() => { this.ready = true; })
      .catch((e) => { console.error('[boot] load failed', e); this.ready = true; });
  }
  update(dt) {
    this.t += dt;
    if (!this.ready || this.left || this.t <= 0.35) return;
    // nobody plays without an account (user 2026-11-05: "บังคับล็อกอิน", game/cloud_save.js)
    if (this.gate !== 'ok') {
      if (!this.gate) {
        this.gate = 'wait';
        import('../game/cloud_save.js').then((C) => C.cloudGate(this.game)).then((r) => {
          if (r === 'ok') { this.gate = 'ok'; return; }
          this.left = true;
          if (r === 'login') this.game.goto('account', { forced: true, next: 'title' }, 'fade');
          else this.game.goto(r === 'banned' ? 'banned' : 'serverdown', {}, 'fade');
        }).catch((e) => { console.error('[boot] login check failed', e); this.left = true; this.game.goto('serverdown', {}, 'fade'); });
      }
      return;
    }
    if (this.intro === null) this.intro = wantsIntro(this.game);
    if (this.intro) {
      // first start: "Ready!" waits for a gesture (browsers only start audio after one), then the prologue
      this.waitT += dt;
      const m = input.menuAny();
      if (this.waitT > 0.25 && (input.anyKeyPressed() || m.confirm || m.start || m.click)) {
        this.left = true;
        this.game.audio.unlock();
        this.game.audio.sfx('ui_confirm');
        this.game.goto(introScene(this.game), { next: 'title', first: true }, 'fade');
      }
      return;
    }
    this.left = true;
    if (this.game.startTarget) Promise.resolve(deepTarget(this.game) ? assets.rest : null).then(() => this.game.startTarget()).catch((e) => { console.error(e); this.game.goto('title'); });   // debug / quick-start targets: wait for the background images (two-phase load)
    else this.game.goto('title');
  }
  render(ctx) {
    ctx.fillStyle = '#07050c'; ctx.fillRect(0, 0, W, H);
    const k = this.ready ? 1 : this.done / this.total;
    const t = this.t;
    // Book of Heroes logo (1536x1024, 3:2): big and centred above the progress bar
    const ly = 455 + Math.sin(t * 1.4) * 5;
    glow(ctx, W / 2, ly, 560, '#ffc870', 0.16 + 0.12 * k);
    glow(ctx, W / 2, ly - 60, 300, '#7fa8ff', 0.1 + 0.08 * k);
    if (assets.has('ui/logo')) drawSprite(ctx, 'ui/logo', W / 2, ly, { ax: 0.5, ay: 0.5, h: 560 });
    else {
      text(ctx, 'SAMKOK MONSTER', W / 2, ly - 30, { size: 130, color: '#ffe08a', sw: 14, stroke: '#0d1030', gradient: ['#fff6c8', '#e8a62a'] });
      text(ctx, 'THREE KINGDOMS', W / 2, ly + 80, { size: 46, font: 'body', weight: 800, color: '#ffe8b0', sw: 6, stroke: '#0d1030' });
    }
    const bw = 640, bx = W / 2 - bw / 2, by = H - 190;
    ctx.fillStyle = '#1a1220'; ctx.fillRect(bx - 4, by - 4, bw + 8, 28);
    const grd = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    grd.addColorStop(0, '#ff9a3a'); grd.addColorStop(1, '#ffe08a');
    ctx.fillStyle = grd; ctx.fillRect(bx, by, bw * k, 20);
    glow(ctx, bx + bw * k, by + 10, 60, '#fff0b0', 0.6);
    // the pet panda bounces along on the bar's leading edge (user 2026-11-01: "ตอนโหลดให้มี แพนด้ากระเด้ง เอาแพนด้าสัตว์เลี้ยงมาใส่หน้าโหลด")
    const hop = Math.abs(Math.sin(t * 4.2)), pf = 'pets/taro_' + (hop > 0.75 ? 2 : hop > 0.2 ? 1 : 0), sq = hop < 0.18 ? 1 - (0.18 - hop) * 1.1 : 1;
    if (assets.has(pf)) {
      const px = bx + bw * k;
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(px, by - 2, 46 - hop * 18, 9 - hop * 3, 0, 0, Math.PI * 2); ctx.fill();
      drawSprite(ctx, pf, px, by - 4 - hop * 74, { h: 130, sx: 2 - sq, sy: sq });
    }
    text(ctx, this.ready ? 'Ready! Click or tap to start' : `Opening Samkok Monster... ${Math.round(k * 100)}%`, W / 2, by + 58, { size: 30, font: 'body', weight: 700, color: '#e6d4ab', sw: 0 });
    if (this.intro && !this.left) {
      const a = Math.min(1, this.waitT * 3) * (0.55 + 0.45 * Math.sin(this.waitT * 4.2));
      text(ctx, 'Click or press any button to begin', W / 2, by + 106, { size: 26, font: 'body', weight: 800, italic: true, color: '#ffe8a8', stroke: '#07050c', sw: 4, alpha: a });
    }
    vignette(ctx, 0.6);
  }
}
