// WORLD CLOCK (user 2026-10-24: "ระบบกลางวันกลางคืน ไม่ให้กดได้เอง มันจะมีเวลาของมัน เช่น กลางวัน 40 นาที กลางคืน 20 นาที
// แล้วก็ใช้ระบบนี้ร่วมกับเกม ในmap ต่างๆ"). One real-time clock for the whole game, read from Date.now() so every player sees the
// same hour: a 60-minute day = dawn 3 min -> day 34 min -> dusk 3 min (40 min of daylight) -> night 20 min.
// Readers: scenes/warmap.js (map painting, lanterns, clock pill, the battle's time of day -> game/march.js MARCH_TIME),
// scenes/hub.js (the camp's light follows the clock). Pure functions, node-safe (tests may pass `now`).
export const CYCLE_MS = 60 * 60 * 1000;
/** Phase marks (fraction of the cycle): dawn [0, DAY0), day [DAY0, DUSK0), dusk [DUSK0, NIGHT0), night [NIGHT0, 1). */
export const DAY0 = 3 / 60, DUSK0 = 37 / 60, NIGHT0 = 40 / 60;
export const TIME_TH = { dawn: 'รุ่งเช้า', day: 'กลางวัน', dusk: 'ยามเย็น', night: 'กลางคืน' };

/** ?clock=<minutes> (testing) shifts the whole game's clock in this browser. */
const OFFSET = (() => { try { const m = +new URLSearchParams(location.search).get('clock'); return Number.isFinite(m) ? m * 60000 : 0; } catch (e) { return 0; } })();
const now0 = () => Date.now() + OFFSET;

const smooth = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

/** 0..1 position in the 60-minute cycle. */
export function clockPhase(now = now0()) { return (((now % CYCLE_MS) + CYCLE_MS) % CYCLE_MS) / CYCLE_MS; }

/** 'dawn' | 'day' | 'dusk' | 'night' for a phase (default: now). */
export function phaseName(ph = clockPhase()) { return ph < DAY0 ? 'dawn' : ph < DUSK0 ? 'day' : ph < NIGHT0 ? 'dusk' : 'night'; }
export function timeOfDay(now = now0()) { return phaseName(clockPhase(now)); }

/** 0 = full day .. 1 = full night: rises through dusk, falls through dawn. */
export function nightAmount(ph = clockPhase()) { return ph < DAY0 ? 1 - smooth(0, DAY0, ph) : smooth(DUSK0, NIGHT0, ph); }

/** 0..1 warm tint strength (peaks in the middle of dusk / dawn). */
export function twilightAmount(ph = clockPhase()) {
  const bell = (a, b) => (ph >= a && ph < b ? Math.sin(((ph - a) / (b - a)) * Math.PI) : 0);
  return Math.max(bell(0, DAY0), bell(DUSK0, NIGHT0));
}

/** The next change of phase: {name, ms} (ms until it starts). */
export function nextPhase(now = now0()) {
  const ph = clockPhase(now), marks = [[DAY0, 'day'], [DUSK0, 'dusk'], [NIGHT0, 'night'], [1, 'dawn']];
  const [at, name] = marks.find(([m]) => ph < m);
  return { name, ms: Math.max(0, Math.round((at - ph) * CYCLE_MS)) };
}

/** mm:ss (or h:mm:ss) countdown text. */
export function fmtClock(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000)), m = Math.floor(s / 60), r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}
