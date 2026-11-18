// A paid action: asks the server first, then runs here with the server's dice (rules: game/acts_table.js). With no server (tools, dev rooms, the demo scenes) it simply runs here. A scene writes  act(g, 'shop.buy', {...}, (r) => { ...what it did with the result... }).
import { ACTS } from './acts_table.js';
import { activeProfile } from './profile.js';
import { rng } from '../core/math.js';

let link = null, busy = false;
/** game/cloud_save.js: {on(), ask(game, name, args, pid) -> Promise<{tape} | {error}>, done(game)} */
export function setActLink(L) { link = L; }
/** One run of an act. With a tape the dice are the server's: every random number inside comes from it, in the same order as on the server. */
export function runAct(game, p, name, args, tape, now) {
  if (!tape) return ACTS[name](game, p, args, undefined, now == null ? Date.now() : now);
  const real = Math.random, keep = rng.state, realNow = Date.now; let i = 0;
  if (now != null) Date.now = () => now;   // the same clock as the server's run
  Math.random = () => (i < tape.r.length ? tape.r[i++] : real());
  rng.state = tape.seed;
  try { return ACTS[name](game, p, args, Math.random, now); } finally { Math.random = real; rng.state = keep; Date.now = realNow; }
}
export function act(game, name, args, done) {
  const p = activeProfile(game);
  if (!link || !link.on()) { done(runAct(game, p, name, args)); return; }
  if (busy) return;   // the last press is still on its way
  busy = true;
  const a = Object.assign({}, args), now = Date.now();
  link.ask(game, name, a, p.id, now).then((r) => {
    busy = false;
    if (r.tape) { const out = runAct(game, p, name, a, r.tape, r.now); if (game.persist) game.persist(); link.done(game); done(out); }
    else { link.done(game); done({ ok: false, reason: 'server', msg: r.error || 'ต่อเซิร์ฟเวอร์ไม่ได้ ลองอีกครั้ง' }); }
  }).catch((e) => { busy = false; link.done(game); console.warn('[act]', name, e); done({ ok: false, reason: 'server', msg: 'ทำรายการไม่สำเร็จ' }); });
}
