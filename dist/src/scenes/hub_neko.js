// V4 Neko, the camp shop keeper (GDD_V4 §8): walks back and forth along the top of the camp past her shop stall
// (props/shop_stall), waves at the player, chatters in speech bubbles (cat-flavoured shop lines) and opens the shop
// when the player walks up to her or the stall ([E] Shop). Art: heroes/skins/snowjade_0..3 (idle, walk,
// raised-arm wave, cast) — falls back to Seraphina's frames. Cosmetic AI (Math.random is fine). Used by hub.js.
import { drawSprite, drawShadow, text, glow } from '../core/render.js';
import { assets } from '../core/assets.js';
import { speechBubble } from './hub_ui.js';
import { nekoLine } from '../data/shop.js';

import { EYE_K } from '../data/eyes.js';
export const NEKO_H = Math.round(150 * 108 / 110 * (EYE_K['heroes/skins/snowjade'] || 1));   // Snow Jade on the eye line (Milo rule)
/** Patrol line in front of the stall (inside the walkable ellipse, between the two top lantern posts). */
export const NEKO_STAY = true;   // user 2026-10-30: "เนโกะให้ไปยืน ที่ร้านตัวเองไม่ต้องเดิน" - she stays by her stall (no pacing)
export const NEKO_PATH = { x0: 904, x1: 1130, y: 392, stall: 960 };   // V4.1 moved up with the stall; V7 starts right of the Central Market (Penny paces x 786..826)
const SPRITE = 'heroes/skins/snowjade_';   // Snow Jade (NPCTOWN gunner_g2f_04, user 2026-10-29: "เปลี่ยน npc เนโกะ เป็น Snow Jade"): 0 idle, 1 walk, 2 wave, 3 cast

export class Neko {
  constructor() {
    this.x = NEKO_PATH.stall + 20; this.y = NEKO_PATH.y; this.facing = -1; this.speed = 92;
    this.state = 'idle'; this.stateT = 1.5; this.target = null; this.animT = 0; this.hop = 0; this.hopV = 0;
    this.bubble = null; this.lineCd = 2.5 + Math.random() * 4; this.waveT = 0; this.waveCd = 0; this.moving = false;
    this.name = 'Neko'; this.tail = Math.random() * 6;
  }
  frameId(f) { return assets.has(SPRITE + f) ? SPRITE + f : `heroes/sera_${f}`; }
  say(s, dur = 3, force = false) {
    if (this.bubble && !force && this.bubble.t < this.bubble.dur - 0.3) return false;
    this.bubble = { text: s, t: 0, dur };
    return true;
  }
  wave(line) { this.waveT = 1.1; if (line) this.say(line, 2.8, true); }   // no hop any more (user 2026-10-30: "เนโกะให้เดิน ไม่กระเด้งแล้ว")
  /** hub = {player, name, near (player close to the shop)} */
  update(dt, hub) {
    if (NEKO_STAY && hub && hub.stall) { this.x = hub.stall.x + 70; this.y = hub.stall.y + 62; }   // right in front of her own stall, a little to its right (follows the camp layout; user 2026-10-30: "ขยับเนโกะเข้าไปที่หน้าร้านตัวเอง ด้านบน")
    this.animT += dt; this.stateT -= dt; this.lineCd -= dt; this.waveCd -= dt; this.tail += dt;
    this.waveT = Math.max(0, this.waveT - dt);
    if (this.hop > 0 || this.hopV > 0) { this.hopV -= 1400 * dt; this.hop = Math.max(0, this.hop + this.hopV * dt); if (this.hop <= 0) this.hopV = 0; }
    if (this.bubble) { this.bubble.t += dt; if (this.bubble.t >= this.bubble.dur) this.bubble = null; }
    const P = hub && hub.player;
    const dP = P ? Math.hypot(P.x - this.x, P.y - this.y) : 9999;
    this.moving = false;
    // the player walks up: stop, face them, wave + greet (not too often)
    if (P && dP < 230) {
      this.facing = P.x >= this.x ? 1 : -1;
      if (this.state === 'walk') { this.state = 'idle'; this.stateT = 2.5; }
      if (this.waveCd <= 0) { this.wave(nekoLine('greet', hub.name)); this.waveCd = 16 + Math.random() * 10; }
      else if (this.lineCd <= 0 && !this.bubble) { this.say(nekoLine(Math.random() < 0.5 ? 'browse' : 'idle', hub.name), 2.8); this.lineCd = 6 + Math.random() * 5; }
      return;
    }
    switch (this.state) {
      case 'walk': {
        this.moving = true;
        const dx = this.target - this.x;
        if (Math.abs(dx) < 4 || this.stateT <= 0) { this.state = 'idle'; this.stateT = 1.4 + Math.random() * 3; this.moving = false; break; }
        this.facing = dx > 0 ? 1 : -1;
        this.x += Math.sign(dx) * Math.min(Math.abs(dx), this.speed * dt);
        break;
      }
      default:
        if (this.lineCd <= 0 && Math.random() < dt * 0.6) {
          const k = Math.random();
          if (k < 0.3) this.wave(nekoLine('wave', hub && hub.name));
          else this.say(nekoLine('idle', hub && hub.name), 3);
          this.lineCd = 7 + Math.random() * 7;
        }
        if (this.stateT <= 0 && NEKO_STAY) { this.stateT = 3 + Math.random() * 3; this.facing = Math.random() < 0.6 ? 1 : -1; }   // stands at her shop, glances around
        else if (this.stateT <= 0) {
          // pace to the other side, sometimes stop at the stall
          const r = Math.random();
          this.target = r < 0.35 ? NEKO_PATH.stall + (Math.random() - 0.5) * 40 : this.x < NEKO_PATH.stall ? NEKO_PATH.x1 - Math.random() * 80 : NEKO_PATH.x0 + Math.random() * 80;
          this.state = 'walk'; this.stateT = 9;
        }
    }
  }
  frame() {
    if (this.waveT > 0) return this.waveT > 0.25 ? 2 : 0;
    return 0;
  }
  draw(ctx, t) {
    drawShadow(ctx, this.x, this.y, 32, 10, 0.36);
    // WALKING: her real 7-frame hero walk (anim/snowjade/walk_0..6, the same as in battle), feet on the ground - no bounce, no sway
    // (user 2026-10-30: "เนโกะให้เดิน ไม่กระเด้งแล้ว ปรับใหม่"); standing: the idle / wave frames
    if (this.moving) {
      const id = `anim/snowjade/walk_${Math.floor(this.animT * 11) % 7}`;
      if (assets.has(id)) {
        const img = assets.img(id), b = assets.bounds ? assets.bounds(id) : null, k = b && b.h ? img.height / b.h : 1;
        drawSprite(ctx, id, this.x, this.y, { h: NEKO_H * 0.993 * k, flip: this.facing < 0, ay: b && b.h ? (b.y + b.h) / img.height : 1 });
        return;
      }
    }
    drawSprite(ctx, this.frameId(this.frame()), this.x, this.y, { h: NEKO_H, flip: this.facing < 0 });
  }
  /** Name tag (always readable near the player) — cat ears on the plate. */
  drawTag(ctx, alpha = 1) {
    if (this.bubble || alpha <= 0.02) return;
    const y = this.y - NEKO_H - 22 - this.hop;
    ctx.save(); ctx.globalAlpha *= alpha;
    ctx.fillStyle = 'rgba(24,52,74,0.9)';   // name plate (Snow Jade: icy blue, no cat ears)
    ctx.fillRect(this.x - 66, y - 14, 132, 28);
    text(ctx, 'Neko', this.x, y, { size: 22, font: 'body', weight: 800, color: '#ffe8d0', stroke: '#2a0a06', sw: 4 });
    ctx.restore();
  }
  drawBubble(ctx) {
    const b = this.bubble;
    if (!b) return;
    const pop = Math.min(1, b.t / 0.15) * (b.t < 0.15 ? 1.08 : 1);
    speechBubble(ctx, b.text, this.x, this.y - NEKO_H - 16 - this.hop, { size: 21, maxW: 290, pop: Math.max(0.2, pop), alpha: Math.min(1, (b.dur - b.t) / 0.3), fill: '#fff0f4', border: '#5a1a24' });
  }
  /** Soft paw-print sparkle when she is waving (drawn in the bright layer). */
  drawFx(ctx) { if (this.waveT > 0.25) glow(ctx, this.x + this.facing * 30, this.y - NEKO_H * 0.75 - this.hop, 60, '#ffb0c8', 0.3); }
}
