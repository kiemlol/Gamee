// Arena scenery props (Room agent helper): depth-sorted sprites with light, embers, gentle sway, floating bob,
// and see-through fading when a hero walks behind a big prop (trees, pillars) so the action stays readable.
import { Prop } from './entity.js';
import { drawSprite, drawShadow, spriteSize } from '../core/render.js';
import { assets } from '../core/assets.js';

export class ArenaProp extends Prop {
  /** o: Prop options + {float: bool (bobbing in the void), fadeable: bool, oyK: light height as a fraction of h} */
  constructor(o = {}) {
    super(o);
    this.float = !!o.float;
    this.fadeable = o.fadeable != null ? !!o.fadeable : this.h >= 200;
    this.fade = 1;
    this.halfW = 0;
    this.phase = (o.x || 0) * 0.013 + (o.y || 0) * 0.007;
    this.sortBias = o.sortBias || 0;
    this.hasArt = assets.has(this.sprite);
  }
  update(dt, world) {
    super.update(dt, world);
    if (!this.fadeable || !this.hasArt) return;
    if (!this.halfW) this.halfW = Math.max(30, spriteSize(this.sprite, this.h).w * 0.42);
    let behind = false;
    const top = this.y - this.h * 0.92;
    for (const p of world.players) {
      if (p.dead) continue;
      if (p.y < this.y - 6 && p.y > top && Math.abs(p.x - this.x) < this.halfW) { behind = true; break; }
    }
    if (!behind) {
      for (const e of world.enemies) {
        if (!e.elite && !e.boss) continue;
        if (e.y < this.y - 6 && e.y > top && Math.abs(e.x - this.x) < this.halfW) { behind = true; break; }
      }
    }
    const target = behind ? 0.42 : 1;
    this.fade += (target - this.fade) * Math.min(1, dt * 8);
  }
  render(ctx, world) {
    if (!this.hasArt) return;
    const bob = this.float ? Math.sin(this.age * 1.3 + this.phase) * 9 : 0;
    if (this.shadow && this.layer === 'actor') {
      if (this.float) drawShadow(ctx, this.x, this.y + 30, this.h * 0.2, this.h * 0.06, 0.18);
      else drawShadow(ctx, this.x, this.y, Math.max(18, this.h * 0.2), Math.max(7, this.h * 0.065), 0.32);
    }
    const rot = this.sway ? Math.sin(this.age * 1.1 + this.phase) * this.sway : 0;
    drawSprite(ctx, this.sprite, this.x, this.y + bob, { h: this.h, flip: this.flip, alpha: this.alpha * this.fade, rot, zoom: world ? world.camera.zoom : 1 });
  }
}
