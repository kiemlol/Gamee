// ZHANG BAO (C059, Shu - Zhang Fei's son; id zhangbao2, class spearman, code SP; MyTeam Warlords 2026-10-26). Art = c037_wenchou #2
// (assets/src/c059_zhangbao/install_zb2_hero.py). The id is zhangbao2: 'zhangbao' is the Yellow Turban C090.
// User kit: "สกิล บัฟหมู่เพิ่มพลังโจมตี,ความเร็วในการโจมตี +25% อัลติ แยกร่างออก อีก 3 ร่าง ร่างเงาจะเดินเข้าโจมตี".
//   basic             guanyu_basic (spear sweep), his own basic stats
//   zhangbao2_skill   War Cry      he and every ally within r for `dur` s: +`atk` (25%) PHYSICAL damage (combat.js _zb2Atk) and +`aspd`
//                                  (25%) attack speed (buffs.aspd)
//   zhangbao2_ult     Shadow Legion  `count` (3) shadow copies of him (ShadowTwin from abilities_yanliang.js, dark violet look) split off
//                                  for `dur` s: each runs to the nearest foe and stabs it on its own (dmg, a proc hit in his name)
import { spawnEffect } from './entity.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel } from './abilities_fx.js';
import { ShadowTwin } from './abilities_yanliang.js';

const SQ = 0.5, WHITE = '#ffffff', RED = '#ff3a2a', GOLD = "#ffd25a";
const SHADOW = { c: '#6a3aff', c2: '#c8ffd8' };
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
function buff(p, key, v, t) { const B = p.buffs && p.buffs[key]; if (!B) return; B.v = Math.max(B.t > 0 ? B.v : 0, v); B.t = Math.max(B.t, t); }
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

export const ABILITIES_ZHANGBAO2 = {
  zhangbao2_skill: { cast(world, p) {
    const b = S(p).skill, until = world.time + b.dur;
    const team = world.players.filter((q) => !gone(q) && (q.team || 'player') === (p.team || 'player') && Math.hypot(q.x - p.x, q.y - p.y) <= b.r);
    for (const q of team) {
      q._zb2Atk = b.atk; q._zb2AtkUntil = until; buff(q, 'aspd', b.aspd, b.dur);
      floatLabel(world, q, `ATK +${Math.round(b.atk * 100)}%  ASPD +${Math.round(b.aspd * 100)}%`, GOLD);
      spawnEffect(world, { x: q.x, y: q.y, life: b.dur, sortBias: -2, update(e) { if (gone(q) || !(q._zb2AtkUntil > world.time)) e.t = e.life; e.x = q.x; e.y = q.y; },
        ground(e, ctx, w) {   // a red-gold war ring under every buffed ally
          const k = Math.min(1, e.t * 5, (q._zb2AtkUntil - w.time) * 3), T = (w && w.time) || e.t;
          ctx.save(); ctx.translate(q.x, q.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = rgba(RED, 0.75 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 46 + 3 * Math.sin(T * 7), 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = rgba(GOLD, 0.6 * k); ctx.setLineDash([10, 8]); ctx.lineDashOffset = -T * 40; ctx.beginPath(); ctx.arc(0, 0, 36, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
          ctx.restore();
        }, render(e, ctx, w) { const k = Math.min(1, e.t * 5, (q._zb2AtkUntil - w.time) * 3); ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, q.x, q.y - (q.height || 100) * 0.5, (q.height || 100) * 0.8, RED, 0.22 * k); ctx.restore(); } });
    }
    shout(p, 'warcry', 1, 1.8, true); floatLabel(world, p, 'WAR CRY', RED);
    p.poseF = 3; p.poseT = 0.4;
    world.fx.ring(p.x, p.y, 20, b.r, RED, 0.5, 10); world.fx.ring(p.x, p.y, 10, b.r * 0.6, GOLD, 0.4, 6); world.shake(4, 0.2);
    world.particles.burst('spark', p.x, p.y - 50, 20, { colors: [WHITE, GOLD, RED], speed: 1.8 });
    sfx(world, 'boss_roar', p.x, { pitch: 1.3, vol: 0.5 }); sfx(world, 'blessing', p.x, { pitch: 1.1, vol: 0.4 });
    return team;
  } },

  zhangbao2_ult: { cast(world, p) {
    const b = S(p).ult;
    for (const t of p._zb2Shadows || []) if (!t.dead) t.dead = true;
    const shadows = [];
    for (let i = 0; i < b.count; i++) {
      const tw = new ShadowTwin(p, b, SHADOW);
      const a = Math.PI * (0.6 + 0.4 * i), r = 60;
      tw.x = p.x + Math.cos(a) * r * (p.facing || 1); tw.y = p.y + Math.sin(a) * r * 0.6; tw.cd = 0.25 + i * 0.12;
      world.add(tw); shadows.push(tw);
      world.particles.burst('smoke', tw.x, tw.y - 40, 8, { r: 24 });
    }
    p._zb2Shadows = shadows;
    floatLabel(world, p, 'SHADOW LEGION', SHADOW.c2); shout(p, 'legion', 1, 1.6, true);
    world.fx.ring(p.x, p.y, 10, 150, SHADOW.c, 0.4, 8); world.fx.flashScreen('#1a0a2a', 0.25, 0.25);
    sfx(world, 'portal', p.x, { pitch: 0.8, vol: 0.5 }); sfx(world, 'curse', p.x, { pitch: 1.2, vol: 0.35 });
    return shadows;
  } },
};

