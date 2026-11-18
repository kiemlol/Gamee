// EXPLORE STORY townsfolk visiting the camp (data/exp_story.js, game/exp_story.js profile.expStory.townsfolk): once met in the
// story, ลุงเกลือ หยานป๋อ and หลวงจีนเหอสุ่ย stroll between the camp spots (7-frame NPCTOWN walk npcs/exp_<id>_walk_N, idle
// npcs/exp_<id>_0), say a line now and then, and answer when the player walks up to them. They join hub.actors (depth sort +
// bubbles by the hub). Cosmetic only: Math.random is fine here.
import { drawSprite, drawShadow } from '../core/render.js';
import { assets } from '../core/assets.js';
import { speechBubble } from './hub_ui.js';
import { HERO_H } from './hub_npc.js';
import { CAMP_SPOTS } from '../data/explore_npcs.js';
import { expStoryOf } from '../game/exp_story.js';

const SPEED = 70, NEAR = 130, FIG_H = HERO_H * 1.02;
const LINES = {
  yanbo: ['เกลือดีๆ ไหมพ่อหนุ่ม!', 'ลิงพวกนั้นไม่กล้ามาขโมยของที่นี่หรอก ฮ่าๆ', 'ค่ายนี้คึกคักดีจริง', 'เดินทางไกลอย่าลืมพกเกลือนะ!'],
  huntress: ['ป่าสงบแล้ว แต่ข้ายังต้องคอยดูอยู่', 'ธนูของพ่อ ข้าดูแลมันทุกวัน', 'ถ้าเจอรอยเท้าแปลกๆ บอกข้านะ', 'ค่ายนี้อบอุ่นดี เหมือนบ้านเลย'],
  heshui: ['อามิตาภพุทธ...', 'สายน้ำไม่เคยหยุดไหล คนเราก็เช่นกัน', 'ขอให้โยมเดินทางปลอดภัย', 'อาตมาแวะมาดูว่าทุกคนสบายดีไหม'],
};
const GREET = { huntress: 'อ้าว เจ้านั่นเอง ล่าอะไรได้บ้างวันนี้?', yanbo: 'อ้าว! มาซื้อเกลือหรือมาคุยเล่นล่ะ?', heshui: 'โยมมาแล้วหรือ อาตมารอทักทายอยู่พอดี' };

class ExpVisitor {
  constructor(id, i) {
    this.id = id; this.isPlayer = false; this.sitting = false;
    const s = CAMP_SPOTS[(i * 3 + 1) % CAMP_SPOTS.length];
    this.x = s.x; this.y = s.y; this.tx = s.x; this.ty = s.y;
    this.facing = Math.random() < 0.5 ? -1 : 1; this.wait = 1 + Math.random() * 3; this.walkT = 0; this.moving = false;
    this.bubble = null; this.lineCd = 5 + Math.random() * 8; this.greetCd = 0;
  }
  say(text, dur = 3) { this.bubble = { text, t: 0, dur }; }
  update(dt, hub) {
    this.lineCd -= dt; this.greetCd -= dt;
    if (this.bubble) { this.bubble.t += dt; if (this.bubble.t > this.bubble.dur) this.bubble = null; }
    const pl = hub.player, near = pl && Math.hypot(pl.x - this.x, (pl.y - this.y) * 1.6) < NEAR;
    if (near) {   // the player walked up: stop, face them, greet (once in a while)
      this.moving = false; this.facing = pl.x < this.x ? -1 : 1;
      if (this.greetCd <= 0) { this.say(GREET[this.id], 3.2); this.greetCd = 12; }
      return;
    }
    if (this.wait > 0) { this.wait -= dt; this.moving = false; if (this.wait <= 0) this.pickTarget(); }
    else {
      const dx = this.tx - this.x, dy = this.ty - this.y, d = Math.hypot(dx, dy);
      if (d < 6) { this.wait = 3 + Math.random() * 6; this.moving = false; }
      else { const k = Math.min(1, (SPEED * dt) / d); this.x += dx * k; this.y += dy * k; this.facing = dx < 0 ? -1 : 1; this.moving = true; this.walkT += dt; }
    }
    if (this.lineCd <= 0 && !this.bubble) { const L = LINES[this.id]; this.say(L[Math.floor(Math.random() * L.length)], 3); this.lineCd = 10 + Math.random() * 12; }
  }
  pickTarget() { const s = CAMP_SPOTS[Math.floor(Math.random() * CAMP_SPOTS.length)]; this.tx = s.x + (Math.random() - 0.5) * 60; this.ty = s.y + (Math.random() - 0.5) * 20; }
  draw(ctx, t) {
    const walk = `npcs/exp_${this.id}_walk_${Math.floor(this.walkT * 10) % 7}`;
    const spr = this.moving && assets.has(walk) ? walk : `npcs/exp_${this.id}_0`;
    if (!assets.has(spr)) return;
    drawShadow(ctx, this.x, this.y, 30);
    drawSprite(ctx, spr, this.x, this.y, { h: FIG_H, flip: this.facing < 0, sy: this.moving ? 1 : 1 + Math.sin(t * 2.3 + this.x) * 0.012 });
  }
  drawBubble(ctx) {
    const b = this.bubble;
    if (b) speechBubble(ctx, b.text, this.x, this.y - FIG_H - 14, { size: 20, maxW: 280, pop: Math.max(0.2, Math.min(1, b.t / 0.15)), alpha: Math.min(1, (b.dur - b.t) / 0.3) });
  }
}

/** Called once when the hub starts: the met townsfolk join hub.actors. */
export function addExpVisitors(hub, p) {
  hub._expVisitors = expStoryOf(p).townsfolk.filter((id) => LINES[id]).map((id, i) => new ExpVisitor(id, i));
  if (Array.isArray(hub.actors)) hub.actors.push(...hub._expVisitors);
}
export function updateExpVisitors(hub, dt) { for (const v of hub._expVisitors || []) v.update(dt, hub); }
