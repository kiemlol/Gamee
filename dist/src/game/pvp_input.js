// PVP MANUAL INPUT FRAMES (user 2026-10-20: "ระบบ pvp ผู้เล่นต้องเล่นเองสิ ไม่ใช่ ออโต้สู้"). In a PvP fight each human steers
// their own LEAD hero (team[0]); the rest of the team stays CPU. The fight stays a pure function of (seed, teams,
// input frames, engine version): one compact frame per fixed 60 Hz tick per manual side, applied to the hero through
// input.override (game/pvp.js) - the very same frames on every client, in replays too. Pure module (no browser
// deps): server/online.mjs imports it to check / pack the relayed frames.
// Frame = 3 or 5 chars of the URL-safe base64 alphabet:
//   [0] move  0 none | 1..24 half-stick direction (15 deg steps, 0 = +x) | 25..48 full direction
//   [1] held  bits attack 1 · skill 2 · ult 4 · dash 8 · interact 16
//   [2] pressed this tick (same bits; a tap shorter than a frame still counts)
//   [3] aim angle (64 steps)  [4] aim distance / 24 px (1..63 = exact point, the mouse) | 0 = stick direction (auto-target cone)
//   [last, optional: frames of 4 or 6 chars] battle ORDER given this tick: 1..4 = F1..F4 (game/command.js COMMANDS) - PvP F1-F4 (2026-10-29)
// No [3][4] = auto aim (nearest foe in the facing cone). Pause / emotes never travel (pause is local: game/pvp.js).
// Logs are run-length packed for replays / reports: "AAA*120,ZAB,ZAA*31,..." (frame, optional *count).
export const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export const NEUTRAL = 'AAA';
export const MOVE_DIRS = 24, AIM_DIRS = 64, AIM_STEP = 24;
export const FRAME_RE = /^[A-Za-z0-9_-]{3}(?:[A-Za-z0-9_-]{2})?[A-Za-z0-9_-]?$/;
const RUN_RE = /^([A-Za-z0-9_-]{3}(?:[A-Za-z0-9_-]{2})?[A-Za-z0-9_-]?)(?:\*(\d{1,6}))?$/;
const BTN = ['attack', 'skill', 'ult', 'dash', 'interact'];
const IDX = {};
for (let i = 0; i < B64.length; i++) IDX[B64[i]] = i;
const TAU = Math.PI * 2;
const wrap = (a) => ((a % TAU) + TAU) % TAU;

/** Raw input pieces -> frame string. mx/my stick (-1..1), held/pressed {attack, skill, ...}, aim null | {ang, dist (px, 0 = stick)}. */
export function encodeFrame(mx, my, held = {}, pressed = {}, aim = null, cmd = 0) {
  let mv = 0;
  const mag = Math.hypot(mx || 0, my || 0);
  if (mag >= 0.2) mv = 1 + (Math.round(wrap(Math.atan2(my, mx)) / (TAU / MOVE_DIRS)) % MOVE_DIRS) + (mag >= 0.6 ? MOVE_DIRS : 0);
  let h = 0, p = 0;
  BTN.forEach((k, i) => { if (held[k]) h |= 1 << i; if (pressed[k]) p |= 1 << i; });
  let s = B64[mv] + B64[h] + B64[p];
  if (aim && Number.isFinite(aim.ang)) {
    const a = Math.round(wrap(aim.ang) / (TAU / AIM_DIRS)) % AIM_DIRS;
    const d = aim.dist > 0 ? Math.max(1, Math.min(63, Math.round(aim.dist / AIM_STEP))) : 0;
    s += B64[a] + B64[d];
  }
  if (cmd >= 1 && cmd <= 4) s += B64[cmd];   // a battle order (F1..F4) this tick
  return s;
}

/** Frame string -> PlayerInput fields (merged over input.js zeroInput by input.override). Bad / missing = neutral. */
export function decodeFrame(f) {
  const s = { mx: 0, my: 0, ax: 0, ay: 0, aimActive: false, aimMouse: false, aimDist: undefined };
  for (const k of BTN) { s[k] = false; s[k + 'P'] = false; }
  s.pause = false; s.pauseP = false; s.cmd = 0;
  if (typeof f !== 'string' || !FRAME_RE.test(f)) return s;
  const mv = IDX[f[0]], h = IDX[f[1]], p = IDX[f[2]];
  if (mv > 0 && mv <= MOVE_DIRS * 2) {
    const full = mv > MOVE_DIRS, a = ((mv - 1) % MOVE_DIRS) * (TAU / MOVE_DIRS), m = full ? 1 : 0.5;
    s.mx = Math.cos(a) * m; s.my = Math.sin(a) * m;
  }
  BTN.forEach((k, i) => { s[k] = !!(h & (1 << i)); s[k + 'P'] = !!(p & (1 << i)); });
  if (f.length === 4 || f.length === 6) { const c = IDX[f[f.length - 1]]; s.cmd = c >= 1 && c <= 4 ? c : 0; }
  if (f.length >= 5) {
    const a = IDX[f[3]] * (TAU / AIM_DIRS), d = IDX[f[4]];
    s.ax = Math.cos(a); s.ay = Math.sin(a); s.aimActive = true;
    if (d > 0) s.aimDist = d * AIM_STEP;
  }
  return s;
}

/** Frames -> run-length packed string. */
export function packLog(frames) {
  const out = [];
  let prev = null, n = 0;
  const flush = () => { if (prev != null) out.push(n > 1 ? `${prev}*${n}` : prev); };
  for (const f of frames || []) {
    const v = FRAME_RE.test(f) ? f : NEUTRAL;
    if (v === prev) n++;
    else { flush(); prev = v; n = 1; }
  }
  flush();
  return out.join(',');
}
/** Packed string -> frames (null when malformed or longer than maxTicks). */
export function unpackLog(str, maxTicks = 20000) {
  if (typeof str !== 'string') return null;
  if (!str) return [];
  const out = [];
  for (const part of str.split(',')) {
    const m = RUN_RE.exec(part);
    if (!m) return null;
    const n = m[2] ? +m[2] : 1;
    if (n < 1 || out.length + n > maxTicks) return null;
    for (let i = 0; i < n; i++) out.push(m[1]);
  }
  return out;
}
/** Is this a well-formed packed log (cheap server check)? */
export const validLog = (str, maxTicks = 20000) => typeof str === 'string' && str.length <= maxTicks * 6 && unpackLog(str, maxTicks) !== null;
