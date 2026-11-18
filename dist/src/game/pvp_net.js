// PVP LOCKSTEP (user 2026-10-20: live PvP = each player steers their own lead hero). Both clients run the same
// deterministic fight (game/pvp.js); the only thing they exchange is one input frame per 60 Hz tick per side
// (game/pvp_input.js). Transport: plain HTTP to this game's own LAN server (server/online.mjs POST /api/pvp/input - no
// WebSocket in the zero-dependency server): a request carries my unsent frames {from, frames} and how many of the
// opponent's I already have {have}; the reply returns the server's count of mine {mine} and the opponent's frames from
// `have` on. When the reply would be empty the server holds it up to ~200 ms (long poll), so a stalled client gets the
// frames the moment they arrive. One request in flight at a time, at most every SEND_MS (sooner while stalled).
// Input delay: a tick's local frame is sampled INPUT_DELAY ticks before it runs (both logs start with that many neutral
// frames), so the opponent's frame for a tick normally arrives before it is needed; when it has not, the fight waits
// (stall: "Waiting for opponent..." after STALL_SHOW s). The relay also counts as the match heartbeat; a side that sends
// nothing for 10 s while the other keeps sending loses by 'left' (server/online.mjs INPUT_STALL_MS).
import { NEUTRAL, FRAME_RE } from './pvp_input.js';

export const INPUT_DELAY = 6;      // ticks (100 ms at 60 Hz)
export const SEND_MS = 50;         // batch: about 3 ticks per request
export const STALL_SHOW = 0.25;    // s of waiting before the indicator shows
export const STALL_LONG = 10;      // s: the server ends the match for the silent side (forfeit by 'left')
export const MAX_BATCH = 600;      // frames per request (server cap)
// SMOOTHER LIVE PVP (user 2026-11-10: "pvp กับผู้เล่นคนอื่นแล้วกระตุก"): 100 ms was less than the frames' real trip, so the fight kept stopping to wait.
// 1. While the live line is up frames leave every LIVE_SEND_MS without waiting for the last answer, and the server pushes them on to the opponent at once ({t:'pvpf'}, no polling).
// 2. The input delay follows this match's net: both sides report their ping (a slow 90th percentile) and compute the same delay; up at once, down slowly. Only the moment a frame is sampled changes, so the two logs stay the same on both clients.
export const LIVE_SEND_MS = 33, MAX_DELAY = 20;
const TICK_MS = 1000 / 60, SAFETY_MS = 15, MAX_OUT = 20, RTT_KEEP = 64, TUNE_MS = 250, DOWN_AFTER_MS = 5000, DOWN_EVERY_MS = 1500;

export class Lockstep {
  /** opts {match: {id, token}, post(body) -> Promise<{ok, data}>, delay (fixed; left out = follows the net), clock() ms, live() = the push line is up} */
  constructor(opts) {
    this.match = opts.match; this.post = opts.post;
    this.auto = opts.delay == null;
    this.delay = opts.delay != null ? opts.delay : INPUT_DELAY;
    this.clock = opts.clock || (() => Date.now());
    this.live = opts.live || null;
    this.mine = []; this.opp = [];
    for (let i = 0; i < this.delay; i++) this.mine.push(NEUTRAL);   // my first `delay` ticks are neutral (the opponent's prefix arrives from them)
    this.acked = 0; this.sentTo = 0; this.outs = 0; this.inflight = false; this.lastSend = -1e9; this.retryAt = 0;
    this.errors = 0; this.sent = 0; this.closed = false; this.status = 'pending';
    this.hold = false;   // tests: true = keep my frames back (a late sender)
    this.rtts = []; this.spike = 0; this.stallAt = 0; this.oppLag = 0; this.tuneAt = 0; this.raisedAt = -1e9; this.loweredAt = -1e9;
  }
  /** Is the opponent's frame for this tick here? */
  has(tick) { return this.opp.length > tick; }
  /** Opponent frames available past `tick`. */
  ahead(tick) { return this.opp.length - tick; }
  /** Opponent frames that came in (a reply, or a push). Anything already here is skipped; a gap waits for the next reply. */
  receive(from, list, lag) {
    if (Number.isFinite(lag)) this.oppLag = lag;
    if (!Array.isArray(list) || !(from <= this.opp.length)) return;
    for (let i = this.opp.length - from; i < list.length; i++) this.opp.push(FRAME_RE.test(list[i]) ? list[i] : NEUTRAL);
  }
  /** My ping: a slow one of the last ~2 s, or more right after the fight had to stop and wait. */
  lagNow() {
    if (!this.rtts.length) return Math.round(this.spike);
    const s = this.rtts.slice().sort((a, b) => a - b);
    return Math.round(Math.max(s[Math.floor((s.length - 1) * 0.9)], this.spike));
  }
  addRtt(ms) { this.rtts.push(ms); if (this.rtts.length > RTT_KEEP) this.rtts.shift(); }
  /** How long the fight stood still is a sign the delay is too short. */
  trackStall(stalled, t) {
    if (stalled && !this.stallAt) this.stallAt = t;
    else if (!stalled && this.stallAt) { this.spike = Math.max(this.spike, this.lagNow() + t - this.stallAt); this.stallAt = 0; }
  }
  tune(t) {
    if (!this.auto || t < this.tuneAt) return;
    this.tuneAt = t + TUNE_MS; this.spike *= 0.85;
    const me = this.lagNow(); if (!me) return;
    const need = Math.max(INPUT_DELAY, Math.min(MAX_DELAY, Math.ceil((me / 2 + (this.oppLag || me) / 2 + LIVE_SEND_MS + SAFETY_MS) / TICK_MS)));
    if (need > this.delay) { this.delay = need; this.raisedAt = t; }
    else if (need < this.delay && t - this.raisedAt > DOWN_AFTER_MS && t - this.loweredAt > DOWN_EVERY_MS) { this.delay--; this.loweredAt = t; }
  }
  gotReply(d, from) {
    if (Number.isFinite(d.mine)) { this.acked = Math.max(this.acked, Math.min(this.mine.length, d.mine)); if (d.mine < from) this.sentTo = this.acked; }   // refused as a gap: send again from what it has
    this.receive(d.from, d.opp, d.lag);
    if (d.status) this.status = d.status;   // 'done': keep pulling - a client a few ticks behind still needs the last frames
  }
  /** Live line: every LIVE_SEND_MS, no waiting for the last answer. */
  pumpLive(t) {
    if (t - this.lastSend < LIVE_SEND_MS || this.outs >= MAX_OUT) return null;
    if (this.sentTo >= this.mine.length && t - this.lastSend < 300) return null;   // nothing new: a slow keep-alive is enough
    const from = this.sentTo, frames = this.mine.slice(from, from + MAX_BATCH);
    this.sentTo = from + frames.length; this.outs++; this.lastSend = t; this.sent++;
    const body = { id: this.match.id, token: this.match.token, from, frames, have: this.opp.length, wait: 0, lag: this.lagNow() };
    const failed = () => { this.errors++; this.retryAt = this.clock() + 200; this.sentTo = this.acked; };
    return Promise.resolve().then(() => this.post(body)).then((r) => {
      this.outs--;
      if (!r || !r.ok || !r.data) { failed(); return r; }
      this.errors = 0; this.addRtt(this.clock() - t); this.gotReply(r.data, from);
      return r;
    }, () => { this.outs--; failed(); return null; });
  }
  /** Send / receive when due. urgent = we are stalled (ask now, let the server long-poll). */
  pump(urgent = false) {
    if (this.closed || this.hold) return null;
    const t = this.clock();
    this.trackStall(urgent, t); this.tune(t);
    if (t < this.retryAt) return null;
    if (this.live && this.live()) return this.pumpLive(t);
    if (this.inflight || this.outs) return null;
    const unsent = this.mine.length - this.acked;
    if (!urgent && t - this.lastSend < SEND_MS) return null;
    if (!urgent && unsent <= 0 && t - this.lastSend < SEND_MS * 4) return null;   // idle: a slow poll is enough
    this.inflight = true; this.lastSend = t;
    const from = this.acked, frames = this.mine.slice(from, from + MAX_BATCH), have = this.opp.length, wait = urgent || unsent <= 0 ? 1 : 0;
    const body = { id: this.match.id, token: this.match.token, from, frames, have, wait, lag: this.lagNow() };
    this.sent++;
    return Promise.resolve().then(() => this.post(body)).then((r) => {
      this.inflight = false;
      const d = r && r.data;
      if (!r || !r.ok || !d) { this.errors++; this.retryAt = this.clock() + 200; return r; }
      this.errors = 0; if (!wait) this.addRtt(this.clock() - t);
      this.gotReply(d, from); this.sentTo = this.acked;
      return r;
    }, (e) => { this.inflight = false; this.errors++; this.retryAt = this.clock() + 200; return null; });
  }
  /** Everything I sampled has reached the server. */
  flushed() { return this.acked >= this.mine.length; }
}
