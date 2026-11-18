// PANDA BOSS CLONES (user 2026-11-03: "ให้บอสแพนด้ามีสกิลแยกร่างออกมาอีก 3 ร่างช่วยกันสู้กับผู้เล่น"): Bamboro splits off 3 tinted copies (data/enemies.js ev_panda_clone) that fight with his moves, event fights only.
// A copy has its own small HP bar, pays no loot and dies with him; the next split comes only when all the copies are down. Must NOT import enemy.js.
import { kill } from './combat.js';
import { sfx } from './enemy_ai.js';
import { chargeAura, bloom } from './bosses_v4_fx.js';
import { castAura, pillar } from './boss_sig_fx.js';
import { calmDmgMul } from './boss_rage.js';

export const CLONE = { id: 'ev_panda_clone', n: 3, hp: 0.1, dmg: 0.5, first: 12, cd: 25, color: '#9ae08a', spots: [[-260, -60], [260, -60], [0, 110]] };

export const pandaClones = (w) => w.enemies.filter((q) => q.def && q.def.id === CLONE.id && !q.dead && !q._killed);

/** The boss's move: a cast, then the copies step out around him. */
export function pandaSplit(w, e, t) {
  e.mem.cloneCd = CLONE.cd;
  e.faceTo(t);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 60, 'แยกร่างเงาไผ่!', CLONE.color);
  sfx(w, 'boss_roar', e.x, { vol: 0.7, pitch: 1.3 });
  castAura(w, e, 0.8, CLONE.color);
  e.startAction({ windup: 0.8, pose: 2, light: CLONE.color, active: 0.2, recover: 0.4,
    windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, CLONE.color, 'magic'); },
    strike(w2, en) {
      bloom(w2, en.x, en.chestY(), 300, CLONE.color, 18);
      const b = w2.arena && w2.arena.bounds;
      CLONE.spots.slice(0, CLONE.n).forEach(([dx, dy], i) => {
        const x = b ? Math.max(b.x + 40, Math.min(b.x + b.w - 40, en.x + dx)) : en.x + dx, y = b ? Math.max(b.y + 20, Math.min(b.y + b.h - 20, en.y + dy)) : en.y + dy;
        const c = w2.spawnEnemy(CLONE.id, x, y, { boss: true, portal: false }); if (!c) return;
        c.maxHp = c.hp = Math.max(1, Math.round(en.maxHp * CLONE.hp));
        c.dmgMul = calmDmgMul(en) * CLONE.dmg;   // a copy enrages by itself at its own half HP
        c.introDone = true;   // no boss card for a copy
        c.facing = en.facing; c.atkCd = 1 + i * 0.6;
        pillar(w2, x, y, 110, CLONE.color, 0.8);
        w2.particles.burst('dust', x, y - 40, 18, { r: 90 });
      });
      sfx(w2, 'portal', en.x, { vol: 0.6, pitch: 1.2 });
    } });
}
/** Bamboro is down: every copy goes with him, so the stage can end. */
export function pandaClonesVanish(w) { for (const c of pandaClones(w)) kill(w, c, null); }
