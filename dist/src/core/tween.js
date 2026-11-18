// Tiny tween runner. add({from,to,dur,ease,onUpdate,onDone,delay}) -> tween handle.

export class Tweens {
  constructor() { this.list = []; }
  add({ from = 0, to = 1, dur = 0.3, ease = null, onUpdate = null, onDone = null, delay = 0 } = {}) {
    const tw = { from, to, dur: Math.max(1e-4, dur), ease, onUpdate, onDone, delay, t: 0, done: false, value: from,
      cancel() { tw.done = true; } };
    this.list.push(tw);
    return tw;
  }
  /** Convenience: run fn after `delay` seconds. */
  wait(delay, fn) { return this.add({ dur: 1e-4, delay, onDone: fn }); }
  update(dt) {
    const l = this.list;
    for (let i = 0; i < l.length; i++) {
      const tw = l[i];
      if (tw.done) continue;
      if (tw.delay > 0) { tw.delay -= dt; if (tw.delay > 0) continue; }
      tw.t += dt;
      let k = Math.min(1, tw.t / tw.dur);
      const e = tw.ease ? tw.ease(k) : k;
      tw.value = tw.from + (tw.to - tw.from) * e;
      if (tw.onUpdate) tw.onUpdate(tw.value, k);
      if (k >= 1) { tw.done = true; if (tw.onDone) tw.onDone(); }
    }
    if (l.length > 32) { let j = 0; for (let i = 0; i < l.length; i++) if (!l[i].done) l[j++] = l[i]; l.length = j; }
    else if (l.length && l.every((t) => t.done)) l.length = 0;
  }
  clear() { this.list.length = 0; }
  get active() { return this.list.some((t) => !t.done); }
}
