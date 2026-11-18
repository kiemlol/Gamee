// Procedural WebAudio: every SFX and 7 music loops are synthesized (no audio files; all music is our own).
// SFX are pre-rendered once into small AudioBuffers with an OfflineAudioContext (layered noise/oscillator voices,
// several random variants per sound, baked reverb tail) so runtime playback is one buffer source each; until the
// bank is ready (or without OfflineAudioContext) they are synthesized live. Music: per-mood step sequencer with
// hand-written chord progressions + melodies, smooth cross-fades, ducking under big hits, optional muffle (pause).
// Never throws; a no-op in Node/headless (sim) because no AudioContext is ever created there.
import { isHeadless } from './env.js';

let ac = null, master = null, comp = null, sfxBus = null, musicBus = null, musicFilter = null, duckNode = null;
let sfxVerb = null, musicVerb = null, noiseBuf = null, impulse = null;
const vols = { master: 0.8, music: 0.6, sfx: 0.8 };
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const rnd = Math.random;
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

// ---- synthesis target (live context or an offline render context) ----
let C = null, DEST = null, VERB = null, LIVE = false, OFF = 0;
function target(ctx, dest, verb, off = 0) { C = ctx; DEST = dest; VERB = verb; LIVE = !!ctx && ctx === ac; OFF = off; }
// separate voice budgets so a busy music bar never blocks gameplay SFX (and vice versa)
let voices = 0, musVoices = 0, MUS = false;
const MAX_VOICES = 44, MAX_MUSIC_VOICES = 150;
const endSfx = () => { voices--; }, endMus = () => { musVoices--; };
function track(src) {
  if (!LIVE) return;
  if (MUS) { musVoices++; src.onended = endMus; } else { voices++; src.onended = endSfx; }
}

function route(g, o) {
  g.connect(o.out || DEST);
  if (o.rev && VERB) { const s = C.createGain(); s.gain.value = o.rev; g.connect(s); s.connect(VERB); }
}

/** Oscillator voice. o: {type,f,f2,glide,curve,dur,vol,attack,sustain,release,when,lp,lp2,bp,hp,q,detune,vib,vibRate,rev,out} */
function tone(o) {
  const t0 = C.currentTime + OFF + (o.when || 0);
  const dur = o.dur || 0.2, vol = o.vol == null ? 0.3 : o.vol, attack = o.attack || 0.004;
  const osc = C.createOscillator();
  osc.type = o.type || 'sine';
  osc.frequency.setValueAtTime(Math.max(20, o.f || 440), t0);
  if (o.f2) {
    const te = t0 + (o.glide || dur);
    if (o.curve === 'lin') osc.frequency.linearRampToValueAtTime(Math.max(20, o.f2), te);
    else osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), te);
  }
  if (o.detune) osc.detune.value = o.detune;
  if (o.vib) {
    const l = C.createOscillator(), lg = C.createGain();
    l.frequency.value = o.vibRate || 6; lg.gain.value = o.vib;
    l.connect(lg); lg.connect(osc.frequency); l.start(t0); l.stop(t0 + dur + 0.1);
  }
  const g = C.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + attack);
  if (o.sustain) {
    const rel = Math.min(dur * 0.6, o.release || 0.12);
    g.gain.setValueAtTime(vol, t0 + Math.max(attack + 0.005, dur - rel));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  } else g.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(attack + 0.01, dur));
  let node = osc;
  if (o.lp || o.bp || o.hp) {
    const fl = C.createBiquadFilter();
    fl.type = o.lp ? 'lowpass' : o.bp ? 'bandpass' : 'highpass';
    fl.frequency.setValueAtTime(o.lp || o.bp || o.hp, t0);
    if (o.lp2) fl.frequency.exponentialRampToValueAtTime(Math.max(40, o.lp2), t0 + dur);
    fl.Q.value = o.q || 0.8;
    osc.connect(fl); node = fl;
  }
  node.connect(g); route(g, o);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
  track(osc);
}

/** Filtered noise burst. o: {type,f,f2,glide,q,dur,vol,attack,when,rate,rev,out} */
function noise(o) {
  const t0 = C.currentTime + OFF + (o.when || 0), dur = o.dur || 0.2;
  const src = C.createBufferSource();
  src.buffer = noiseBuf;
  src.playbackRate.value = o.rate || (0.85 + rnd() * 0.3);
  const fl = C.createBiquadFilter(); fl.type = o.type || 'bandpass'; fl.Q.value = o.q || 0.9;
  fl.frequency.setValueAtTime(o.f || 1000, t0);
  if (o.f2) fl.frequency.exponentialRampToValueAtTime(Math.max(30, o.f2), t0 + (o.glide || dur));
  const g = C.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(o.vol == null ? 0.3 : o.vol, t0 + (o.attack || 0.003));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(fl); fl.connect(g); route(g, o);
  const maxOff = Math.max(0, 2.4 - dur - 0.1);
  src.start(t0, rnd() * Math.min(1, maxOff)); src.stop(t0 + dur + 0.05);
  track(src);
}
const chord = (fs, o) => { for (let i = 0; i < fs.length; i++) tone(Object.assign({}, o, { f: fs[i], when: (o.when || 0) + i * (o.strum || 0) })); };

// Critical-badge hit sound (developer choice, not a player option): 'crit_puk' or one of crit_h01..crit_h20.
// Preview all candidates at http://localhost:5173/sfxpick.html
export const CRIT_SFX = 'crit_h12';
// per-sound loudness trims for the crit_hNN candidates (normalized to a similar peak)
const HG = { crit_h01: 0.88, crit_h02: 0.97, crit_h03: 0.8, crit_h04: 0.95, crit_h05: 0.82, crit_h06: 0.79, crit_h07: 0.96, crit_h08: 1.05, crit_h09: 0.87, crit_h10: 0.84, crit_h11: 0.88, crit_h12: 0.88, crit_h13: 0.97, crit_h14: 1.04, crit_h15: 0.85, crit_h16: 0.83, crit_h17: 0.91, crit_h18: 1.01, crit_h19: 0.95, crit_h20: 0.69 };
// ---- SFX library: fn(p = pitch mul, v = vol mul, k = variant index) ----
const SFX = {
  ui_move: (p, v) => { tone({ type: 'triangle', f: 1250 * p, f2: 950 * p, dur: 0.045, vol: 0.09 * v }); noise({ type: 'bandpass', f: 3200 * p, q: 3, dur: 0.03, vol: 0.05 * v }); },
  ui_confirm: (p, v) => {
    tone({ type: 'triangle', f: 784 * p, dur: 0.1, vol: 0.16 * v });
    tone({ type: 'triangle', f: 1175 * p, dur: 0.22, vol: 0.16 * v, when: 0.065, rev: 0.25 });
    tone({ type: 'sine', f: 2350 * p, dur: 0.18, vol: 0.04 * v, when: 0.065, rev: 0.3 });
  },
  ui_back: (p, v) => { tone({ type: 'triangle', f: 620 * p, f2: 410 * p, dur: 0.13, vol: 0.15 * v }); noise({ type: 'lowpass', f: 1400, dur: 0.06, vol: 0.05 * v }); },
  ui_card: (p, v) => {
    noise({ type: 'bandpass', f: 1200 * p, f2: 5200 * p, q: 0.9, dur: 0.18, vol: 0.24 * v });
    noise({ type: 'highpass', f: 4000, dur: 0.025, vol: 0.08 * v, when: 0.11 });
    tone({ type: 'sine', f: 1568 * p, dur: 0.25, vol: 0.05 * v, when: 0.12, rev: 0.35 });
  },
  slash: (p, v, k) => {
    const f = 900 + (k || 0) * 160;
    noise({ type: 'bandpass', f: f * p, f2: 4600 * p, q: 1.3, dur: 0.15, vol: 0.34 * v, attack: 0.012 });
    noise({ type: 'highpass', f: 5200, dur: 0.08, vol: 0.08 * v, when: 0.03 });
    tone({ type: 'sine', f: 420 * p, f2: 140 * p, dur: 0.12, vol: 0.07 * v });
  },
  hit: (p, v) => {
    tone({ type: 'sine', f: 230 * p, f2: 52 * p, dur: 0.12, vol: 0.5 * v });
    tone({ type: 'square', f: 150 * p, f2: 70 * p, dur: 0.05, vol: 0.07 * v, lp: 900 });
    noise({ type: 'lowpass', f: 2600 * p, f2: 600, dur: 0.06, vol: 0.32 * v });
    noise({ type: 'highpass', f: 3800, dur: 0.012, vol: 0.12 * v });
  },
  hit_heavy: (p, v) => {
    tone({ type: 'sine', f: 160 * p, f2: 34 * p, dur: 0.3, vol: 0.62 * v });
    tone({ type: 'sawtooth', f: 95 * p, f2: 40 * p, dur: 0.14, vol: 0.09 * v, lp: 520 });
    noise({ type: 'lowpass', f: 1500 * p, f2: 180, dur: 0.24, vol: 0.42 * v });
    noise({ type: 'highpass', f: 3000, dur: 0.018, vol: 0.16 * v });
    noise({ type: 'bandpass', f: 380, q: 2, dur: 0.18, vol: 0.12 * v, when: 0.02, rev: 0.2 });
  },
  crit: (p, v) => {
    SFX.hit(p, v * 0.9);
    tone({ type: 'triangle', f: 2100 * p, dur: 0.3, vol: 0.09 * v, rev: 0.35 });
    tone({ type: 'triangle', f: 2680 * p, dur: 0.24, vol: 0.06 * v, rev: 0.35 });
    tone({ type: 'sine', f: 1400 * p, f2: 3000 * p, dur: 0.09, vol: 0.06 * v });
    noise({ type: 'highpass', f: 6500, dur: 0.07, vol: 0.12 * v });
  },
  crit_puk: (p, v, k) => {   // basic-attack Critical badge: punchy double thump-pop "puk-puk" (dry, short, low-mid)
    for (let i = 0; i < 2; i++) {
      const w = i * 0.072, q = p * (i ? 1.12 + (k || 0) * 0.03 : 1), g = v * (i ? 0.85 : 1);
      tone({ type: 'sine', f: 330 * q, f2: 82 * q, glide: 0.07, dur: 0.1, vol: 0.85 * g, when: w });
      tone({ type: 'square', f: 190 * q, f2: 105 * q, dur: 0.035, vol: 0.11 * g, lp: 1300, when: w });
      tone({ type: 'triangle', f: 1050 * q, f2: 520 * q, dur: 0.03, vol: 0.12 * g, when: w });
      noise({ type: 'lowpass', f: 2600 * q, f2: 500, dur: 0.045, vol: 0.45 * g, when: w });
      noise({ type: 'highpass', f: 4200, dur: 0.01, vol: 0.16 * g, when: w });
    }
  },
  // ---- 20 heavy-hit candidates for the Critical badge (pick one via CRIT_SFX above; listen at /sfxpick.html) ----
  crit_h01: (p, v) => {   // Body Punch: deep round sine punch + soft leather slap
    v *= HG.crit_h01;
    tone({ type: 'sine', f: 190 * p, f2: 46 * p, glide: 0.11, dur: 0.24, vol: 0.95 * v });
    tone({ type: 'triangle', f: 120 * p, f2: 60 * p, dur: 0.1, vol: 0.25 * v });
    noise({ type: 'lowpass', f: 1800 * p, f2: 300, dur: 0.07, vol: 0.5 * v });
    noise({ type: 'bandpass', f: 900 * p, q: 1.2, dur: 0.03, vol: 0.3 * v });
  },
  crit_h02: (p, v) => {   // Meaty Crunch: thud + gritty mid crunch
    v *= HG.crit_h02;
    tone({ type: 'sine', f: 150 * p, f2: 40 * p, dur: 0.26, vol: 0.85 * v });
    noise({ type: 'bandpass', f: 1400 * p, f2: 500 * p, q: 1.6, dur: 0.12, vol: 0.55 * v, when: 0.008 });
    noise({ type: 'bandpass', f: 2600 * p, q: 4, dur: 0.05, vol: 0.3 * v, when: 0.02 });
    noise({ type: 'bandpass', f: 1900 * p, q: 4, dur: 0.04, vol: 0.25 * v, when: 0.045 });
    tone({ type: 'square', f: 110 * p, f2: 55 * p, dur: 0.07, vol: 0.1 * v, lp: 800 });
  },
  crit_h03: (p, v) => {   // Cleave Bass: fast blade swish into a heavy bass chop
    v *= HG.crit_h03;
    noise({ type: 'bandpass', f: 2200 * p, f2: 6000 * p, q: 1.4, dur: 0.06, vol: 0.35 * v, attack: 0.02 });
    tone({ type: 'sine', f: 140 * p, f2: 36 * p, dur: 0.3, vol: 0.95 * v, when: 0.04 });
    tone({ type: 'sawtooth', f: 85 * p, f2: 40 * p, dur: 0.16, vol: 0.12 * v, lp: 600, when: 0.04 });
    noise({ type: 'lowpass', f: 2400 * p, f2: 250, dur: 0.12, vol: 0.45 * v, when: 0.04 });
    noise({ type: 'highpass', f: 5000, dur: 0.02, vol: 0.2 * v, when: 0.04 });
  },
  crit_h04: (p, v) => {   // Hammer Anvil: metallic ring partials over a thump
    v *= HG.crit_h04;
    tone({ type: 'sine', f: 120 * p, f2: 45 * p, dur: 0.2, vol: 0.75 * v });
    tone({ type: 'sine', f: 1220 * p, dur: 0.4, vol: 0.18 * v });
    tone({ type: 'sine', f: 1890 * p, dur: 0.32, vol: 0.12 * v });
    tone({ type: 'sine', f: 2770 * p, dur: 0.25, vol: 0.09 * v });
    tone({ type: 'triangle', f: 3560 * p, dur: 0.16, vol: 0.06 * v });
    noise({ type: 'highpass', f: 3500, dur: 0.02, vol: 0.4 * v });
    noise({ type: 'lowpass', f: 1200, dur: 0.05, vol: 0.3 * v });
  },
  crit_h05: (p, v) => {   // Bone Crack: dry snap clicks + short low knock
    v *= HG.crit_h05;
    noise({ type: 'highpass', f: 2500, dur: 0.012, vol: 0.6 * v });
    noise({ type: 'bandpass', f: 3200 * p, q: 6, dur: 0.02, vol: 0.5 * v, when: 0.012 });
    noise({ type: 'bandpass', f: 2100 * p, q: 6, dur: 0.02, vol: 0.45 * v, when: 0.026 });
    noise({ type: 'bandpass', f: 4200 * p, q: 6, dur: 0.015, vol: 0.35 * v, when: 0.038 });
    tone({ type: 'sine', f: 260 * p, f2: 70 * p, glide: 0.06, dur: 0.14, vol: 0.8 * v });
    tone({ type: 'square', f: 400 * p, f2: 180 * p, dur: 0.03, vol: 0.08 * v, lp: 2000 });
  },
  crit_h06: (p, v) => {   // Explosive Pop: bright pop + short boom burst
    v *= HG.crit_h06;
    tone({ type: 'sine', f: 520 * p, f2: 60 * p, glide: 0.05, dur: 0.18, vol: 0.9 * v });
    noise({ type: 'lowpass', f: 5000 * p, f2: 200, dur: 0.22, vol: 0.6 * v });
    noise({ type: 'bandpass', f: 600, q: 1, dur: 0.3, vol: 0.25 * v, when: 0.01, rev: 0.15 });
    tone({ type: 'sine', f: 70 * p, f2: 35, dur: 0.32, vol: 0.5 * v, when: 0.01 });
  },
  crit_h07: (p, v) => {   // Heavy Puk-Puk: the current double hit, deeper and fatter
    v *= HG.crit_h07;
    for (let i = 0; i < 2; i++) {
      const w = i * 0.085, q = p * (i ? 1.1 : 1), g = v * (i ? 0.9 : 1);
      tone({ type: 'sine', f: 240 * q, f2: 52 * q, glide: 0.08, dur: 0.15, vol: 0.95 * g, when: w });
      tone({ type: 'square', f: 140 * q, f2: 70 * q, dur: 0.05, vol: 0.12 * g, lp: 900, when: w });
      noise({ type: 'lowpass', f: 2000 * q, f2: 300, dur: 0.06, vol: 0.5 * g, when: w });
      noise({ type: 'highpass', f: 4000, dur: 0.01, vol: 0.18 * g, when: w });
    }
  },
  crit_h08: (p, v) => {   // Triple Thump: three rapid descending body hits
    v *= HG.crit_h08;
    for (let i = 0; i < 3; i++) {
      const w = i * 0.055, q = p * (1 - i * 0.08), g = v * (i === 2 ? 1 : 0.8);
      tone({ type: 'sine', f: 210 * q, f2: 48 * q, glide: 0.06, dur: i === 2 ? 0.2 : 0.08, vol: 0.9 * g, when: w });
      noise({ type: 'lowpass', f: 1600 * q, f2: 300, dur: 0.04, vol: 0.45 * g, when: w });
    }
  },
  crit_h09: (p, v) => {   // Clang Boom: steel clang over a deep boom
    v *= HG.crit_h09;
    tone({ type: 'sine', f: 90 * p, f2: 32, dur: 0.4, vol: 0.85 * v });
    tone({ type: 'square', f: 640 * p, f2: 600 * p, dur: 0.22, vol: 0.06 * v, bp: 1800, q: 3 });
    tone({ type: 'sine', f: 1560 * p, dur: 0.3, vol: 0.14 * v });
    tone({ type: 'sine', f: 2340 * p, dur: 0.22, vol: 0.1 * v });
    noise({ type: 'bandpass', f: 3000 * p, q: 2, dur: 0.05, vol: 0.4 * v });
    noise({ type: 'lowpass', f: 900, f2: 120, dur: 0.3, vol: 0.3 * v });
  },
  crit_h10: (p, v) => {   // Kick Smash: big kick drum + snare-ish smack
    v *= HG.crit_h10;
    tone({ type: 'sine', f: 170 * p, f2: 44, glide: 0.08, dur: 0.3, vol: 1.0 * v });
    noise({ type: 'lowpass', f: 2500, dur: 0.02, vol: 0.4 * v });
    noise({ type: 'bandpass', f: 1800 * p, q: 0.8, dur: 0.15, vol: 0.4 * v, when: 0.005 });
    tone({ type: 'triangle', f: 240 * p, f2: 180 * p, dur: 0.08, vol: 0.2 * v, when: 0.005 });
  },
  crit_h11: (p, v) => {   // Earth Stomp: low rumble thud + dirt scatter
    v *= HG.crit_h11;
    tone({ type: 'sine', f: 80 * p, f2: 30, dur: 0.42, vol: 1.0 * v });
    tone({ type: 'triangle', f: 130 * p, f2: 50, dur: 0.18, vol: 0.3 * v });
    noise({ type: 'lowpass', f: 700, f2: 90, dur: 0.38, vol: 0.55 * v });
    noise({ type: 'bandpass', f: 2200, q: 1.2, dur: 0.1, vol: 0.12 * v, when: 0.04 });
    noise({ type: 'bandpass', f: 3400, q: 1.5, dur: 0.08, vol: 0.08 * v, when: 0.09 });
  },
  crit_h12: (p, v) => {   // Glass Crack: thud with shattering high shards
    v *= HG.crit_h12;
    tone({ type: 'sine', f: 180 * p, f2: 50 * p, dur: 0.18, vol: 0.8 * v });
    noise({ type: 'highpass', f: 5000, dur: 0.15, vol: 0.3 * v });
    tone({ type: 'sine', f: 3950 * p, dur: 0.12, vol: 0.07 * v, when: 0.01 });
    tone({ type: 'sine', f: 5230 * p, dur: 0.1, vol: 0.06 * v, when: 0.03 });
    tone({ type: 'sine', f: 4480 * p, dur: 0.14, vol: 0.06 * v, when: 0.055 });
    noise({ type: 'bandpass', f: 6500, q: 5, dur: 0.03, vol: 0.35 * v, when: 0.02 });
    noise({ type: 'bandpass', f: 7600, q: 5, dur: 0.03, vol: 0.3 * v, when: 0.06 });
  },
  crit_h13: (p, v) => {   // Whip Thud: whip crack snap then a body thud
    v *= HG.crit_h13;
    noise({ type: 'bandpass', f: 1500 * p, f2: 7000 * p, q: 2, dur: 0.05, vol: 0.3 * v, attack: 0.03 });
    noise({ type: 'highpass', f: 3000, dur: 0.012, vol: 0.7 * v, when: 0.045 });
    tone({ type: 'sine', f: 200 * p, f2: 45 * p, dur: 0.22, vol: 0.9 * v, when: 0.05 });
    noise({ type: 'lowpass', f: 1400, f2: 250, dur: 0.06, vol: 0.4 * v, when: 0.05 });
  },
  crit_h14: (p, v) => {   // Gong Slam: short inharmonic gong strike + low thump
    v *= HG.crit_h14;
    tone({ type: 'sine', f: 110 * p, f2: 50, dur: 0.22, vol: 0.7 * v });
    const fs = [196, 287, 413, 540, 702];
    for (let i = 0; i < fs.length; i++) tone({ type: 'sine', f: fs[i] * p, f2: fs[i] * p * 0.985, dur: 0.42 - i * 0.04, vol: (0.2 - i * 0.03) * v, rev: 0.15 });
    noise({ type: 'bandpass', f: 1200, q: 1, dur: 0.04, vol: 0.3 * v });
  },
  crit_h15: (p, v) => {   // Fist on Armor: hollow metal plate dunk
    v *= HG.crit_h15;
    tone({ type: 'sine', f: 170 * p, f2: 70 * p, dur: 0.16, vol: 0.8 * v });
    tone({ type: 'square', f: 420 * p, f2: 390 * p, dur: 0.14, vol: 0.12 * v, bp: 900, q: 6 });
    tone({ type: 'sine', f: 860 * p, dur: 0.2, vol: 0.12 * v });
    noise({ type: 'bandpass', f: 1100 * p, q: 5, dur: 0.12, vol: 0.4 * v });
    noise({ type: 'highpass', f: 3800, dur: 0.015, vol: 0.3 * v });
  },
  crit_h16: (p, v) => {   // Gritty Slam: dirty saw/square slam (intentionally crunchy)
    v *= HG.crit_h16;
    tone({ type: 'sawtooth', f: 110 * p, f2: 38 * p, dur: 0.26, vol: 0.4 * v, lp: 1600, lp2: 300 });
    tone({ type: 'square', f: 75 * p, f2: 35 * p, dur: 0.24, vol: 0.3 * v, lp: 900 });
    tone({ type: 'sine', f: 140 * p, f2: 40 * p, dur: 0.24, vol: 0.7 * v });
    noise({ type: 'bandpass', f: 1600 * p, q: 0.7, dur: 0.14, vol: 0.5 * v });
  },
  crit_h17: (p, v) => {   // Sub Boom Snap: sharp snap on top of a sub-bass boom
    v *= HG.crit_h17;
    noise({ type: 'highpass', f: 4500, dur: 0.01, vol: 0.8 * v });
    tone({ type: 'triangle', f: 1800 * p, f2: 600 * p, dur: 0.02, vol: 0.3 * v });
    tone({ type: 'sine', f: 95 * p, f2: 28, glide: 0.2, dur: 0.44, vol: 1.0 * v, when: 0.005 });
    noise({ type: 'lowpass', f: 300, f2: 60, dur: 0.3, vol: 0.4 * v });
  },
  crit_h18: (p, v) => {   // Wooden Bash: knocky resonant wood club
    v *= HG.crit_h18;
    tone({ type: 'sine', f: 140 * p, f2: 60 * p, dur: 0.16, vol: 0.75 * v });
    tone({ type: 'triangle', f: 520 * p, f2: 470 * p, dur: 0.12, vol: 0.35 * v });
    tone({ type: 'sine', f: 1180 * p, dur: 0.06, vol: 0.18 * v });
    noise({ type: 'bandpass', f: 800 * p, q: 3, dur: 0.07, vol: 0.5 * v });
    noise({ type: 'bandpass', f: 2000 * p, q: 2, dur: 0.02, vol: 0.3 * v });
  },
  crit_h19: (p, v) => {   // Magic Impact: heavy thud + rising arcane shimmer
    v *= HG.crit_h19;
    tone({ type: 'sine', f: 170 * p, f2: 42 * p, dur: 0.26, vol: 0.9 * v });
    noise({ type: 'lowpass', f: 2000, f2: 250, dur: 0.08, vol: 0.4 * v });
    tone({ type: 'triangle', f: 880 * p, f2: 1760 * p, dur: 0.25, vol: 0.1 * v, when: 0.02, rev: 0.3 });
    tone({ type: 'sine', f: 1320 * p, f2: 2640 * p, dur: 0.22, vol: 0.08 * v, when: 0.04, vib: 40, vibRate: 22 });
    noise({ type: 'bandpass', f: 5000, f2: 9000, q: 3, dur: 0.2, vol: 0.12 * v, when: 0.02 });
  },
  crit_h20: (p, v) => {   // Anime DOON: huge pitched-down "doon" with noise tail
    v *= HG.crit_h20;
    tone({ type: 'sine', f: 280 * p, f2: 38, glide: 0.16, dur: 0.44, vol: 1.0 * v });
    tone({ type: 'triangle', f: 140 * p, f2: 30, glide: 0.2, dur: 0.38, vol: 0.35 * v });
    tone({ type: 'sawtooth', f: 70 * p, f2: 35, dur: 0.3, vol: 0.12 * v, lp: 400 });
    noise({ type: 'lowpass', f: 3500, f2: 120, dur: 0.4, vol: 0.5 * v });
    noise({ type: 'highpass', f: 3000, dur: 0.015, vol: 0.4 * v });
  },
  arrow: (p, v, k) => {
    tone({ type: 'triangle', f: (520 + (k || 0) * 40) * p, f2: 360 * p, dur: 0.11, vol: 0.1 * v, lp: 2200 });
    noise({ type: 'bandpass', f: 2900 * p, f2: 1300 * p, q: 2.2, dur: 0.11, vol: 0.18 * v });
  },
  fire: (p, v) => {
    noise({ type: 'lowpass', f: 380 * p, f2: 1900 * p, glide: 0.1, q: 1.4, dur: 0.42, vol: 0.36 * v, attack: 0.02 });
    tone({ type: 'sawtooth', f: 115 * p, f2: 68 * p, dur: 0.32, vol: 0.07 * v, lp: 420 });
    for (let i = 0; i < 4; i++) noise({ type: 'highpass', f: 2500 + rnd() * 2000, dur: 0.014, vol: 0.09 * v, when: 0.05 + rnd() * 0.3 });
  },
  explosion: (p, v) => {
    tone({ type: 'sine', f: 120 * p, f2: 28, dur: 0.9, vol: 0.75 * v });
    noise({ type: 'lowpass', f: 2400 * p, f2: 70, q: 0.7, dur: 1.1, vol: 0.6 * v, rev: 0.3 });
    noise({ type: 'highpass', f: 2600, dur: 0.05, vol: 0.32 * v });
    tone({ type: 'sawtooth', f: 70 * p, f2: 32, dur: 0.4, vol: 0.12 * v, lp: 300 });
    for (let i = 0; i < 5; i++) noise({ type: 'bandpass', f: 1200 + rnd() * 2400, q: 2, dur: 0.03, vol: 0.06 * v, when: 0.14 + rnd() * 0.45 });
  },
  ice: (p, v) => {
    [2093, 2637, 3136, 3951].forEach((f, i) => tone({ type: 'triangle', f: f * p * (1 + (rnd() - 0.5) * 0.02), dur: 0.22, vol: 0.06 * v, when: i * 0.022, rev: 0.4 }));
    noise({ type: 'highpass', f: 7000, dur: 0.16, vol: 0.14 * v });
    tone({ type: 'sine', f: 4186 * p, dur: 0.35, vol: 0.025 * v, when: 0.05, rev: 0.5 });
    noise({ type: 'bandpass', f: 1800, q: 4, dur: 0.05, vol: 0.12 * v });
  },
  holy: (p, v) => {
    [523, 659, 784, 1046].forEach((f, i) => tone({ type: 'sine', f: f * p, dur: 0.85, vol: 0.06 * v, attack: 0.05, when: i * 0.02, vib: 3, vibRate: 5, rev: 0.55 }));
    tone({ type: 'triangle', f: 2093 * p, dur: 0.5, vol: 0.025 * v, attack: 0.08, rev: 0.6 });
    noise({ type: 'highpass', f: 9000, dur: 0.6, vol: 0.04 * v, attack: 0.15 });
  },
  heal: (p, v) => {
    [659, 784, 988, 1318].forEach((f, i) => { tone({ type: 'sine', f: f * p, dur: 0.3, vol: 0.09 * v, when: i * 0.05, rev: 0.45 }); tone({ type: 'sine', f: f * 2.01 * p, dur: 0.12, vol: 0.02 * v, when: i * 0.05 }); });
    noise({ type: 'highpass', f: 8000, dur: 0.3, vol: 0.03 * v, attack: 0.05 });
  },
  lute: (p, v, k) => {
    const notes = [392, 440, 494, 587, 659];
    const f = notes[(k || 0) % notes.length] * p;
    tone({ type: 'triangle', f, dur: 0.45, vol: 0.15 * v, attack: 0.002, rev: 0.35 });
    tone({ type: 'square', f, dur: 0.18, vol: 0.05 * v, lp: 3000, lp2: 500, attack: 0.002 });
    tone({ type: 'sine', f: f * 2, dur: 0.2, vol: 0.04 * v });
    noise({ type: 'bandpass', f: 3000, q: 2, dur: 0.012, vol: 0.05 * v });
  },
  shield: (p, v) => {
    tone({ type: 'square', f: 310 * p, dur: 0.25, vol: 0.07 * v, lp: 2400 });
    tone({ type: 'square', f: 467 * p, dur: 0.2, vol: 0.05 * v, lp: 2400 });
    tone({ type: 'triangle', f: 1250 * p, dur: 0.5, vol: 0.06 * v, rev: 0.4 });
    noise({ type: 'bandpass', f: 3200 * p, q: 3, dur: 0.16, vol: 0.2 * v });
  },
  dash: (p, v) => {
    noise({ type: 'bandpass', f: 380 * p, f2: 2600 * p, q: 1.2, dur: 0.19, vol: 0.26 * v, attack: 0.02 });
    tone({ type: 'sine', f: 220 * p, f2: 120 * p, dur: 0.12, vol: 0.06 * v });
  },
  pray: (p, v) => {
    tone({ type: 'sine', f: 440 * p, f2: 660 * p, dur: 0.55, vol: 0.07 * v, attack: 0.12, curve: 'lin', vib: 4, rev: 0.45 });
    tone({ type: 'sine', f: 1320 * p, dur: 0.45, vol: 0.025 * v, attack: 0.15, rev: 0.55 });
    noise({ type: 'highpass', f: 8500, dur: 0.4, vol: 0.02 * v, attack: 0.1 });
  },
  pray_done: (p, v) => {
    [784, 988, 1175, 1568, 2093].forEach((f, i) => tone({ type: 'sine', f: f * p, dur: 1.2, vol: 0.08 * v, when: i * 0.06, rev: 0.6 }));
    [392, 494, 587].forEach((f) => tone({ type: 'triangle', f: f * p, dur: 1.3, vol: 0.06 * v, attack: 0.04, rev: 0.5 }));
    tone({ type: 'sine', f: 196 * p, dur: 1.2, vol: 0.12 * v });
    noise({ type: 'highpass', f: 7000, dur: 0.9, vol: 0.05 * v, attack: 0.2 });
  },
  revive: (p, v) => {
    [392, 523, 659, 784, 1046].forEach((f, i) => tone({ type: 'triangle', f: f * p, dur: 0.35, vol: 0.09 * v, when: i * 0.06, rev: 0.45 }));
    noise({ type: 'bandpass', f: 600, f2: 4000, q: 1, dur: 0.4, vol: 0.08 * v, attack: 0.1 });
    tone({ type: 'sine', f: 2093 * p, dur: 0.6, vol: 0.04 * v, when: 0.3, rev: 0.6 });
  },
  downed: (p, v) => {
    tone({ type: 'triangle', f: 440 * p, f2: 196 * p, dur: 0.6, vol: 0.16 * v });
    tone({ type: 'triangle', f: 330 * p, f2: 147 * p, dur: 0.7, vol: 0.1 * v, when: 0.12, rev: 0.3 });
    tone({ type: 'sine', f: 120 * p, f2: 50, dur: 0.3, vol: 0.3 * v });
    noise({ type: 'lowpass', f: 500, dur: 0.2, vol: 0.18 * v });
  },
  pickup: (p, v) => {
    tone({ type: 'square', f: 988 * p, dur: 0.07, vol: 0.06 * v, lp: 4000 });
    tone({ type: 'square', f: 1319 * p, dur: 0.22, vol: 0.06 * v, lp: 4000, when: 0.06, rev: 0.3 });
    tone({ type: 'sine', f: 2637 * p, dur: 0.18, vol: 0.03 * v, when: 0.06 });
  },
  enemy_die: (p, v, k) => {
    noise({ type: 'lowpass', f: 1600 * p, f2: 180, dur: 0.26, vol: 0.3 * v });
    tone({ type: 'sine', f: (300 + (k || 0) * 30) * p, f2: 65 * p, dur: 0.2, vol: 0.24 * v });
    tone({ type: 'triangle', f: 1760 * p, dur: 0.14, vol: 0.03 * v, when: 0.04, rev: 0.3 });
    noise({ type: 'bandpass', f: 700, q: 1.5, dur: 0.12, vol: 0.1 * v, when: 0.05 });
  },
  boss_roar: (p, v) => {
    tone({ type: 'sawtooth', f: 96 * p, f2: 56 * p, dur: 1.5, vol: 0.32 * v, lp: 760, vib: 7, vibRate: 11, attack: 0.08, sustain: true, release: 0.5, rev: 0.35 });
    tone({ type: 'sawtooth', f: 141 * p, f2: 79 * p, dur: 1.3, vol: 0.15 * v, lp: 950, vib: 9, vibRate: 7, attack: 0.1, sustain: true, release: 0.5 });
    tone({ type: 'sine', f: 48 * p, dur: 1.4, vol: 0.4 * v, attack: 0.05 });
    noise({ type: 'lowpass', f: 520, dur: 1.3, vol: 0.28 * v, attack: 0.1 });
    noise({ type: 'bandpass', f: 900, f2: 400, q: 3, dur: 1.2, vol: 0.12 * v, attack: 0.15 });
  },
  boss_hit: (p, v) => {
    tone({ type: 'sine', f: 120 * p, f2: 38, dur: 0.3, vol: 0.5 * v });
    tone({ type: 'square', f: 240 * p, f2: 160 * p, dur: 0.12, vol: 0.06 * v, lp: 1500 });
    tone({ type: 'triangle', f: 620 * p, dur: 0.35, vol: 0.05 * v, rev: 0.3 });
    noise({ type: 'bandpass', f: 900 * p, q: 1.5, dur: 0.16, vol: 0.24 * v });
  },
  laser: (p, v) => {
    tone({ type: 'sawtooth', f: 260 * p, f2: 1300 * p, glide: 0.08, dur: 0.08, vol: 0.05 * v, lp: 3000 });
    tone({ type: 'sawtooth', f: 1300 * p, f2: 240 * p, dur: 0.5, vol: 0.09 * v, lp: 3200, vib: 30, vibRate: 40, when: 0.06 });
    tone({ type: 'square', f: 110 * p, dur: 0.45, vol: 0.05 * v, lp: 800, when: 0.06 });
    noise({ type: 'highpass', f: 5000, dur: 0.45, vol: 0.06 * v, when: 0.06 });
  },
  thunder: (p, v) => {
    noise({ type: 'highpass', f: 2400, dur: 0.12, vol: 0.45 * v });
    noise({ type: 'bandpass', f: 3500, q: 0.6, dur: 0.06, vol: 0.3 * v, when: 0.05 });
    noise({ type: 'lowpass', f: 700 * p, f2: 55, dur: 1.6, vol: 0.5 * v, when: 0.04, rev: 0.45 });
    tone({ type: 'sine', f: 60 * p, f2: 30, dur: 1.0, vol: 0.35 * v, when: 0.03 });
  },
  portal: (p, v) => {
    tone({ type: 'sine', f: 180 * p, f2: 540 * p, dur: 0.6, vol: 0.1 * v, vib: 40, vibRate: 12, attack: 0.05, rev: 0.35 });
    noise({ type: 'bandpass', f: 400 * p, f2: 1700 * p, q: 3, dur: 0.55, vol: 0.09 * v, attack: 0.05 });
    tone({ type: 'sine', f: 70 * p, dur: 0.6, vol: 0.12 * v, attack: 0.08 });
  },
  curse: (p, v) => {
    tone({ type: 'sawtooth', f: 110 * p, dur: 1.0, vol: 0.12 * v, lp: 800, attack: 0.25, sustain: true, release: 0.4, rev: 0.45 });
    tone({ type: 'sawtooth', f: 116.5 * p, dur: 1.0, vol: 0.12 * v, lp: 800, attack: 0.25, sustain: true, release: 0.4 });
    tone({ type: 'sine', f: 55 * p, dur: 1.1, vol: 0.22 * v, attack: 0.1 });
    tone({ type: 'triangle', f: 1661 * p, f2: 1568 * p, dur: 0.9, vol: 0.03 * v, attack: 0.3, rev: 0.6 });
    noise({ type: 'bandpass', f: 300, f2: 1200, q: 4, dur: 0.9, vol: 0.06 * v, attack: 0.4 });
  },
  blessing: (p, v) => {
    [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => tone({ type: 'sine', f: f * p, dur: 0.9, vol: 0.07 * v, when: i * 0.06, attack: 0.01, rev: 0.6 }));
    [262, 330, 392].forEach((f) => tone({ type: 'triangle', f: f * p, dur: 1.2, vol: 0.05 * v, attack: 0.15, vib: 3, rev: 0.5 }));
    noise({ type: 'highpass', f: 7500, dur: 0.8, vol: 0.05 * v, attack: 0.25 });
  },
  level_up: (p, v) => {
    [523, 659, 784, 1046, 1318].forEach((f, i) => tone({ type: 'square', f: f * p, dur: 0.12, vol: 0.05 * v, lp: 3600, when: i * 0.065, rev: 0.3 }));
    chord([1046 * p, 1318 * p, 1568 * p], { type: 'triangle', dur: 0.6, vol: 0.05 * v, when: 0.33, rev: 0.5 });
  },
  // ---- modern prologue (scenes/intro_modern.js): keyboard click, PC hum, mouse zap, suction whoosh, wake chime
  im_click: (p, v, k) => { noise({ type: 'bandpass', f: (3600 + (k || 0) * 500) * p, q: 2.5, dur: 0.025, vol: 0.12 * v }); tone({ type: 'square', f: 1900 * p, f2: 1200 * p, dur: 0.018, vol: 0.025 * v, lp: 4000 }); },
  im_hum: (p, v) => { tone({ type: 'sawtooth', f: 60 * p, dur: 2.5, vol: 0.035 * v, lp: 260, attack: 0.45, sustain: true, release: 0.45 }); tone({ type: 'sine', f: 120 * p, dur: 2.5, vol: 0.03 * v, attack: 0.45, sustain: true, release: 0.45 }); noise({ type: 'lowpass', f: 900, dur: 2.5, vol: 0.02 * v, attack: 0.5 }); },   // 2.5 s, re-triggered every 2 s = seamless bed
  im_zap: (p, v) => {
    noise({ type: 'highpass', f: 3000, dur: 0.35, vol: 0.55 * v });
    tone({ type: 'sawtooth', f: 2200 * p, f2: 140 * p, dur: 0.45, vol: 0.16 * v, vib: 400, vibRate: 70, lp: 6000 });
    tone({ type: 'square', f: 90 * p, dur: 0.5, vol: 0.08 * v, vib: 30, vibRate: 50, lp: 900 });
    noise({ type: 'bandpass', f: 1800, q: 0.7, dur: 0.12, vol: 0.3 * v, when: 0.12 });
  },
  im_whoosh: (p, v) => { noise({ type: 'bandpass', f: 300 * p, f2: 4200 * p, q: 1.4, dur: 1.4, vol: 0.32 * v, attack: 0.5, rev: 0.4 }); tone({ type: 'sine', f: 90 * p, f2: 420 * p, dur: 1.4, vol: 0.12 * v, attack: 0.4 }); },
  im_night: (p, v) => {   // night room: soft AC / room tone + a few distant cricket chirps
    noise({ type: 'lowpass', f: 520, dur: 2.4, vol: 0.06 * v, attack: 0.7 });
    for (let i = 0; i < 3; i++) { const w = 0.25 + i * 0.7 + rnd() * 0.3; for (let k = 0; k < 3; k++) tone({ type: 'sine', f: (4300 + rnd() * 300) * p, dur: 0.035, vol: 0.022 * v, when: w + k * 0.06, attack: 0.008 }); }
  },
  im_yawn: (p, v) => {   // soft breathy yawn (no voice): rising then falling airy noise + a low hum
    noise({ type: 'bandpass', f: 520 * p, f2: 900 * p, glide: 0.5, q: 2.2, dur: 0.6, vol: 0.12 * v, attack: 0.25 });
    noise({ type: 'bandpass', f: 900 * p, f2: 280 * p, q: 2, dur: 0.9, vol: 0.1 * v, attack: 0.05, when: 0.5 });
    tone({ type: 'triangle', f: 230 * p, f2: 150 * p, dur: 1.2, vol: 0.035 * v, attack: 0.3, lp: 900, when: 0.15 });
  },
  im_tick: (p, v) => { noise({ type: 'bandpass', f: 2600 * p, q: 6, dur: 0.03, vol: 0.18 * v }); tone({ type: 'triangle', f: 1350 * p, dur: 0.04, vol: 0.03 * v }); },
  im_tock: (p, v) => { noise({ type: 'bandpass', f: 1700 * p, q: 6, dur: 0.035, vol: 0.18 * v }); tone({ type: 'triangle', f: 950 * p, dur: 0.05, vol: 0.03 * v }); },
  im_crackle: (p, v) => {   // electric crackle: a rattle of tiny snaps
    for (let i = 0; i < 9; i++) noise({ type: 'highpass', f: (2500 + rnd() * 3500) * p, dur: 0.012 + rnd() * 0.02, vol: (0.12 + rnd() * 0.15) * v, when: rnd() * 0.45 });
    tone({ type: 'sawtooth', f: 120 * p, dur: 0.45, vol: 0.025 * v, lp: 1400, vib: 25, vibRate: 35 });
  },
  im_static: (p, v) => {   // screen glitch / TV static burst with a 50 Hz buzz
    noise({ type: 'bandpass', f: 3000 * p, q: 0.4, dur: 0.85, vol: 0.12 * v, attack: 0.01 });
    for (let i = 0; i < 5; i++) noise({ type: 'highpass', f: 1800, dur: 0.05, vol: 0.12 * v, when: rnd() * 0.75 });
    tone({ type: 'square', f: 50 * p, dur: 0.85, vol: 0.03 * v, lp: 700, sustain: true, release: 0.2 });
    tone({ type: 'sine', f: 7800 * p, f2: 6200 * p, dur: 0.6, vol: 0.012 * v });
  },
  im_swell: (p, v) => {   // power swell (charge build-up / monitor surge)
    tone({ type: 'sawtooth', f: 90 * p, f2: 380 * p, dur: 1.6, vol: 0.05 * v, lp: 900, lp2: 3200, attack: 1.1, sustain: true, release: 0.3, curve: 'lin' });
    tone({ type: 'sine', f: 180 * p, f2: 760 * p, dur: 1.6, vol: 0.05 * v, attack: 1.0, sustain: true, release: 0.3, curve: 'lin' });
    noise({ type: 'bandpass', f: 400 * p, f2: 3000 * p, q: 1.5, dur: 1.6, vol: 0.06 * v, attack: 1.2 });
  },
  im_wind: (p, v) => {   // rushing air while falling
    noise({ type: 'bandpass', f: 380 * p, f2: 900 * p, q: 0.8, dur: 1.5, vol: 0.28 * v, attack: 0.45, glide: 1.4 });
    noise({ type: 'lowpass', f: 300 * p, dur: 1.5, vol: 0.16 * v, attack: 0.5 });
  },
  im_flutter: (p, v) => {   // pages flapping past
    for (let i = 0; i < 4; i++) noise({ type: 'bandpass', f: (1300 + rnd() * 900) * p, q: 1.2, dur: 0.05 + rnd() * 0.03, vol: (0.16 + rnd() * 0.1) * v, when: i * 0.07 + rnd() * 0.02 });
  },
  im_sparkle: (p, v) => { for (let i = 0; i < 7; i++) tone({ type: 'sine', f: (1800 + rnd() * 2600) * p, dur: 0.35, vol: 0.035 * v, when: i * 0.07 + rnd() * 0.03, rev: 0.6 }); },
  im_thud: (p, v) => { tone({ type: 'sine', f: 110 * p, f2: 42, dur: 0.32, vol: 0.4 * v, glide: 0.12 }); noise({ type: 'lowpass', f: 700, f2: 120, dur: 0.3, vol: 0.18 * v }); },
  im_fanfare: (p, v) => {   // short warm welcome fanfare
    [523, 659, 784].forEach((f, i) => tone({ type: 'square', f: f * p, dur: 0.16, vol: 0.04 * v, lp: 2600, when: i * 0.11, rev: 0.3 }));
    chord([523 * p, 659 * p, 784 * p, 1046 * p], { type: 'sawtooth', dur: 1.1, vol: 0.025 * v, lp: 2200, attack: 0.04, sustain: true, release: 0.5, when: 0.36, rev: 0.5 });
    chord([1046 * p, 1318 * p, 1568 * p], { type: 'triangle', dur: 1.0, vol: 0.03 * v, when: 0.36, rev: 0.5 });
  },
  im_chime: (p, v) => { [784, 988, 1175, 1568, 1976].forEach((f, i) => tone({ type: 'sine', f: f * p, dur: 1.4, vol: 0.06 * v, when: i * 0.09, rev: 0.7 })); },
  step: (p, v, k) => { noise({ type: 'lowpass', f: (380 + (k || 0) * 60) * p, dur: 0.06, vol: 0.09 * v }); noise({ type: 'bandpass', f: 2200, q: 2, dur: 0.015, vol: 0.02 * v }); },
  // ---- Blacksmith forge (scenes/forge.js result popup), all procedural
  forge_anvil: (p, v) => {   // hammer on anvil: metallic ping + thud
    chord([1180 * p, 1770 * p, 2630 * p], { type: 'triangle', dur: 0.35, vol: 0.05 * v, rev: 0.25 });
    noise({ type: 'bandpass', f: 3200 * p, q: 3, dur: 0.05, vol: 0.18 * v });
    tone({ type: 'sine', f: 140 * p, f2: 70, dur: 0.12, glide: 0.08, vol: 0.35 * v });
  },
  forge_success: (p, v) => {   // bright chime
    [784, 988, 1175, 1568].forEach((f, i) => tone({ type: 'triangle', f: f * p, dur: 0.28, vol: 0.07 * v, when: i * 0.06, rev: 0.45 }));
    chord([1568 * p, 1976 * p, 2349 * p], { type: 'sine', dur: 0.9, vol: 0.05 * v, when: 0.26, rev: 0.6 });
  },
  forge_fanfare: (p, v) => {   // +7..+10 success: short brass fanfare on top of the chime
    [523, 659, 784, 1046].forEach((f, i) => tone({ type: 'sawtooth', f: f * p, dur: i === 3 ? 0.55 : 0.12, vol: 0.05 * v, lp: 2600, when: i * 0.11, rev: 0.35 }));
    chord([1046 * p, 1318 * p, 1568 * p, 2093 * p], { type: 'square', dur: 0.8, vol: 0.035 * v, lp: 3200, when: 0.44, rev: 0.55 });
    noise({ type: 'highpass', f: 6000, dur: 0.5, vol: 0.06 * v, when: 0.44, rev: 0.4 });
  },
  forge_clang: (p, v) => {   // failed but protected: soft dull clang
    chord([392 * p, 587 * p, 880 * p], { type: 'triangle', dur: 0.5, vol: 0.06 * v, lp: 1800, rev: 0.35 });
    tone({ type: 'sine', f: 220 * p, f2: 180 * p, dur: 0.3, glide: 0.25, vol: 0.12 * v });
  },
  forge_shatter: (p, v) => {   // item destroyed: crash + falling shards
    noise({ type: 'lowpass', f: 900 * p, dur: 0.35, vol: 0.45 * v });
    tone({ type: 'sine', f: 120 * p, f2: 40, dur: 0.4, glide: 0.3, vol: 0.5 * v });
    for (let i = 0; i < 7; i++) tone({ type: 'triangle', f: (2400 + ((i * 733) % 1900)) * p, dur: 0.07, vol: 0.05 * v, when: 0.05 + i * 0.045, rev: 0.3 });
    noise({ type: 'highpass', f: 4500, dur: 0.45, vol: 0.12 * v, when: 0.03 });
  },
};
// drum kit for the music (pre-rendered with the SFX bank)
const DRUMS = {
  _kick: (p, v) => { tone({ type: 'sine', f: 150 * p, f2: 42, dur: 0.24, glide: 0.09, vol: 0.9 * v }); noise({ type: 'lowpass', f: 1800, dur: 0.02, vol: 0.18 * v }); },
  _snare: (p, v) => { noise({ type: 'bandpass', f: 1900 * p, q: 0.7, dur: 0.17, vol: 0.42 * v }); tone({ type: 'triangle', f: 210 * p, f2: 150 * p, dur: 0.09, vol: 0.25 * v }); noise({ type: 'highpass', f: 5000, dur: 0.1, vol: 0.12 * v }); },
  _clap: (p, v) => { for (let i = 0; i < 3; i++) noise({ type: 'bandpass', f: 1400 * p, q: 1.2, dur: 0.05 + i * 0.04, vol: 0.28 * v, when: i * 0.011, rev: 0.2 }); },
  _hat: (p, v) => noise({ type: 'highpass', f: 7600 * p, dur: 0.04, vol: 0.16 * v }),
  _ohat: (p, v) => noise({ type: 'highpass', f: 7000 * p, dur: 0.24, vol: 0.13 * v }),
  _shaker: (p, v) => noise({ type: 'bandpass', f: 6200 * p, q: 1.4, dur: 0.07, vol: 0.12 * v, attack: 0.02 }),
  _tom: (p, v) => { tone({ type: 'sine', f: 190 * p, f2: 90 * p, dur: 0.32, vol: 0.55 * v }); noise({ type: 'lowpass', f: 900, dur: 0.05, vol: 0.12 * v }); },
  _timp: (p, v) => { tone({ type: 'sine', f: 98 * p, f2: 84 * p, dur: 0.9, vol: 0.5 * v }); tone({ type: 'sine', f: 196 * p, dur: 0.3, vol: 0.1 * v }); noise({ type: 'lowpass', f: 600, dur: 0.08, vol: 0.18 * v, rev: 0.3 }); },
  _crash: (p, v) => { noise({ type: 'highpass', f: 4200 * p, dur: 1.4, vol: 0.2 * v, rev: 0.35 }); noise({ type: 'bandpass', f: 6500, q: 0.8, dur: 0.5, vol: 0.12 * v }); },
  _boom: (p, v) => { tone({ type: 'sine', f: 62 * p, f2: 30, dur: 1.2, vol: 0.85 * v }); noise({ type: 'lowpass', f: 400, f2: 60, dur: 1.0, vol: 0.3 * v, rev: 0.4 }); },
};
const ALL = Object.assign({}, SFX, DRUMS);
const VARIANTS = { im_click: 3, hit: 3, slash: 3, enemy_die: 3, step: 3, arrow: 3, ui_move: 2, lute: 5, crit: 2, crit_puk: 2, hit_heavy: 2, fire: 2, explosion: 2, ice: 2, boss_hit: 2, _snare: 2, _hat: 2, _shaker: 2 };
const LEN = { im_night: 2.6, im_yawn: 1.6, im_crackle: 0.6, im_static: 1.0, im_swell: 1.8, im_wind: 1.7, im_sparkle: 1.2, im_thud: 0.5, im_fanfare: 2.0, im_hum: 2.7, im_whoosh: 1.6, im_chime: 2.0, im_zap: 0.7, explosion: 1.9, boss_roar: 2.2, thunder: 2.2, pray_done: 2.0, blessing: 2.0, curse: 1.9, holy: 1.5, level_up: 1.4, revive: 1.4,
  downed: 1.3, portal: 1.2, laser: 1.0, ui_card: 0.9, ice: 1.0, heal: 0.9, pray: 1.1, lute: 0.9, shield: 1.0, crit: 0.8, crit_puk: 0.4, crit_h01: 0.5, crit_h02: 0.5, crit_h03: 0.5, crit_h04: 0.5, crit_h05: 0.5, crit_h06: 0.5, crit_h07: 0.5, crit_h08: 0.5, crit_h09: 0.5, crit_h10: 0.5, crit_h11: 0.5, crit_h12: 0.5, crit_h13: 0.5, crit_h14: 0.5, crit_h15: 0.5, crit_h16: 0.5, crit_h17: 0.5, crit_h18: 0.5, crit_h19: 0.5, crit_h20: 0.5, _crash: 2.0, _boom: 1.8, _timp: 1.4 };
const PITCH_VAR = { im_hum: 0, im_night: 0.02, hit: 0.07, slash: 0.08, enemy_die: 0.1, step: 0.12, arrow: 0.06, hit_heavy: 0.05, crit: 0.04, crit_puk: 0.05, crit_h01: 0.05, crit_h02: 0.05, crit_h03: 0.05, crit_h04: 0.05, crit_h05: 0.05, crit_h06: 0.05, crit_h07: 0.05, crit_h08: 0.05, crit_h09: 0.05, crit_h10: 0.05, crit_h11: 0.05, crit_h12: 0.05, crit_h13: 0.05, crit_h14: 0.05, crit_h15: 0.05, crit_h16: 0.05, crit_h17: 0.05, crit_h18: 0.05, crit_h19: 0.05, crit_h20: 0.05, ui_move: 0.02, ui_confirm: 0, ui_back: 0, lute: 0, pickup: 0.03 };
const COOLDOWN = { im_click: 0.02, hit: 0.035, step: 0.07, enemy_die: 0.045, ui_move: 0.025, explosion: 0.06, boss_roar: 0.6, thunder: 0.08, slash: 0.03, arrow: 0.03, crit: 0.05, crit_puk: 0.125, crit_h01: 0.125, crit_h02: 0.125, crit_h03: 0.125, crit_h04: 0.125, crit_h05: 0.125, crit_h06: 0.125, crit_h07: 0.125, crit_h08: 0.125, crit_h09: 0.125, crit_h10: 0.125, crit_h11: 0.125, crit_h12: 0.125, crit_h13: 0.125, crit_h14: 0.125, crit_h15: 0.125, crit_h16: 0.125, crit_h17: 0.125, crit_h18: 0.125, crit_h19: 0.125, crit_h20: 0.125 };   // crit_puk: max ~8 / s
const DUCK = { boss_roar: 0.45, explosion: 0.7, thunder: 0.65, pray_done: 0.6, blessing: 0.6, curse: 0.6, level_up: 0.7, downed: 0.7 };
const BANK = new Map();
let bankState = 0; // 0 none, 1 building, 2 ready

function fadeTail(buf) {
  try {
    const d = buf.getChannelData(0), n = Math.min(d.length, Math.floor(buf.sampleRate * 0.08));
    for (let i = 0; i < n; i++) d[d.length - 1 - i] *= i / n;
  } catch (e) { /* */ }
}
async function buildBank() {
  const OAC = (typeof window !== 'undefined') && (window.OfflineAudioContext || window.webkitOfflineAudioContext);
  if (!OAC || bankState) return;
  bankState = 1;
  const sr = ac.sampleRate;
  // drums first (music needs them right away), then the most frequent sounds
  const order = Object.keys(DRUMS).concat(['hit', 'slash', 'enemy_die', 'ui_move', 'ui_confirm', 'ui_back', 'step', 'dash'], Object.keys(SFX));
  const done = new Set();
  for (const name of order) {
    if (done.has(name)) continue;
    done.add(name);
    const n = VARIANTS[name] || 1, len = LEN[name] || 0.75;
    const arr = [];
    for (let k = 0; k < n; k++) {
      try {
        const oc = new OAC(1, Math.ceil(sr * len), sr);
        let verb = null;
        if (impulse) {
          const cv = oc.createConvolver(); cv.buffer = impulse;
          const wet = oc.createGain(); wet.gain.value = 0.32; cv.connect(wet); wet.connect(oc.destination); verb = cv;
        }
        target(oc, oc.destination, verb);
        ALL[name](1 + (k - (n - 1) / 2) * 0.03, 1, k);
        target(null, null, null);
        const buf = await oc.startRendering();
        fadeTail(buf);
        arr.push(buf);
      } catch (e) { target(null, null, null); report(e); }
    }
    if (arr.length) BANK.set(name, arr);
    await new Promise((r) => setTimeout(r, 0));
  }
  bankState = 2;
}

/** Play a sound by name into `out` at context time `at` (bank buffer when ready, live synthesis otherwise). */
function play(name, vol, rate, pan, out, at = 0, verb = null) {
  const bank = BANK.get(name);
  if (bank) {
    const src = ac.createBufferSource();
    src.buffer = bank[(rnd() * bank.length) | 0];
    src.playbackRate.value = Math.max(0.25, rate);
    const g = ac.createGain(); g.gain.value = vol;
    src.connect(g);
    if (pan && ac.createStereoPanner) { const pn = ac.createStereoPanner(); pn.pan.value = pan; g.connect(pn); pn.connect(out); }
    else g.connect(out);
    src.start(Math.max(ac.currentTime, at));
    if (MUS) { musVoices++; src.onended = endMus; } else { voices++; src.onended = endSfx; }
    return;
  }
  const fn = ALL[name];
  if (!fn) return;
  const g = ac.createGain(); g.gain.value = vol;
  if (pan && ac.createStereoPanner) { const pn = ac.createStereoPanner(); pn.pan.value = pan; g.connect(pn); pn.connect(out); }
  else g.connect(out);
  // live synthesis: save the caller's synth target (music steps call this mid-step), render, restore
  const sC = C, sD = DEST, sV = VERB, sO = OFF;
  target(ac, g, verb, Math.max(0, at - ac.currentTime));
  try { fn(rate, 1, (rnd() * (VARIANTS[name] || 1)) | 0); } finally { target(sC, sD, sV, sO); }
}

let duckUntil = 0;
function duck(amount, dur) {
  if (!duckNode) return;
  const t = ac.currentTime;
  try {
    duckNode.gain.cancelScheduledValues(t);
    duckNode.gain.setTargetAtTime(amount, t, 0.03);
    duckUntil = Math.max(duckUntil, t + dur);
    duckNode.gain.setTargetAtTime(1, duckUntil, 0.35);
  } catch (e) { /* */ }
}

// ---------------------------------------------------------------- music
const QUAL = { M: [0, 4, 7, 12], m: [0, 3, 7, 12], M7: [0, 4, 7, 11], m7: [0, 3, 7, 10] };
// melodies: 8 bars x 8 eighths, semitones above the melody base; -2 = hold, -1 = rest
const R_ = -1, H_ = -2;
const MEL = {
  title: [[7, H_, H_, 12, H_, H_, 16, H_], [14, H_, H_, 11, H_, H_, 7, H_], [9, H_, 12, 16, H_, 14, 12, H_], [9, H_, H_, H_, 7, H_, 5, H_],
    [4, H_, 7, 12, H_, 11, 12, 14], [14, H_, H_, H_, 11, H_, 7, H_], [9, H_, 12, H_, 17, H_, 16, 14], [14, H_, H_, H_, H_, H_, R_, R_]],
  map: [[0, H_, 4, 7, H_, 4, 2, 0], [2, H_, 5, 9, H_, 7, 5, H_], [4, H_, 7, 12, H_, H_, 9, 7], [7, H_, H_, H_, R_, R_, R_, R_],
    [9, H_, 12, 9, 7, H_, 4, H_], [5, H_, 9, 5, 2, H_, R_, R_], [4, 7, 11, H_, 9, H_, 7, H_], [12, H_, H_, H_, R_, R_, R_, R_]],
  battle: [[12, H_, H_, 10, 12, H_, 15, H_], [15, H_, 14, 12, 10, H_, 8, H_], [10, H_, 12, 14, 15, H_, 14, H_], [14, H_, H_, H_, 11, H_, 7, H_],
    [12, H_, 15, H_, 19, H_, 17, 15], [17, H_, 15, 14, 12, H_, R_, R_], [10, H_, 12, H_, 15, H_, 14, 12], [14, H_, H_, H_, 11, H_, R_, R_]],
  boss: [[12, H_, 13, 12, H_, 10, 7, H_], [13, H_, H_, H_, 12, H_, 8, H_], [7, H_, 8, 7, 5, H_, 3, H_], [14, H_, 12, H_, 10, H_, R_, R_],
    [12, H_, 15, H_, 19, H_, 15, H_], [20, H_, H_, 17, H_, 13, H_, H_], [22, H_, 19, H_, 15, H_, 14, H_], [13, H_, H_, H_, 12, H_, R_, R_]],
  calm: [[7, H_, H_, H_, 4, H_, 7, H_], [9, H_, H_, H_, 7, H_, 4, H_], [5, H_, H_, 4, 2, H_, 0, H_], [2, H_, H_, H_, H_, H_, R_, R_],
    [4, H_, 7, H_, 12, H_, 11, H_], [9, H_, H_, H_, 7, H_, R_, R_], [9, H_, 7, H_, 5, H_, 2, H_], [11, H_, H_, H_, H_, H_, R_, R_]],
  // NEW 2026-10-22 (our own, written for the game): "Sakura Afternoon" - farm / Sakura camp, lazy pentatonic tune
  sakura: [[12, H_, 9, 7, H_, 4, 7, H_], [9, H_, H_, 7, 4, H_, 2, H_], [5, H_, 9, 12, H_, 9, 7, H_], [7, H_, H_, H_, R_, R_, 4, 2],
    [4, H_, 7, 9, H_, 12, 14, H_], [16, H_, 14, 12, H_, 11, H_, H_], [9, H_, 12, H_, 9, 7, 5, H_], [7, H_, H_, H_, H_, H_, R_, R_]],
  // NEW 2026-10-22: "Lantern Night" - slow lo-fi evening tune (electric piano, soft beat, vinyl crackle)
  // NEW 2026-10-22: "Spring Road" - bright walking tune (strummed lute, flute / bell lead, light drums)
  road: [[4, H_, 7, 9, H_, 7, 4, H_], [2, H_, 4, 7, H_, H_, R_, 2], [0, H_, 4, 7, 9, H_, 12, H_], [11, H_, 9, H_, 7, H_, R_, R_],
    [9, H_, 12, 14, H_, 12, 9, H_], [7, H_, 9, 12, H_, H_, 9, 7], [5, H_, 7, 9, H_, 7, 5, 4], [2, H_, H_, H_, 4, H_, 7, H_]],
  // NEW 2026-10-22: "Moon Garden" - slow music-box lullaby (celesta melody over soft harp and pad)
  moon: [[12, H_, H_, 16, H_, H_, 19, H_], [17, H_, H_, H_, 16, H_, 14, H_], [12, H_, H_, 14, H_, 16, H_, H_], [11, H_, H_, H_, R_, R_, R_, R_],
    [9, H_, H_, 12, H_, H_, 16, H_], [14, H_, H_, 12, H_, H_, 11, H_], [9, H_, 11, H_, 12, H_, 14, H_], [12, H_, H_, H_, H_, H_, R_, R_]],
  lantern: [[R_, R_, 5, H_, 4, 2, H_, H_], [7, H_, H_, H_, R_, 5, 4, H_], [4, H_, 7, H_, 11, H_, 9, H_], [7, H_, H_, H_, R_, R_, R_, R_],
    [9, H_, 7, 5, H_, 4, H_, H_], [7, H_, H_, 4, 2, H_, H_, H_], [5, H_, 4, H_, 2, H_, 0, H_], [2, H_, H_, H_, R_, R_, R_, R_]],
};
const SONGS = {
  title: { bpm: 96, key: 48, prog: [[0, 'M'], [7, 'M'], [9, 'm'], [5, 'M'], [0, 'M'], [7, 'M'], [5, 'M'], [7, 'M']], mel: 60 },
  map: { bpm: 100, key: 53, swing: 0.13, prog: [[0, 'M'], [5, 'M'], [0, 'M'], [7, 'M'], [9, 'm'], [5, 'M'], [7, 'M'], [0, 'M']], mel: 65 },
  battle: { bpm: 132, key: 50, prog: [[0, 'm'], [8, 'M'], [10, 'M'], [7, 'M'], [0, 'm'], [8, 'M'], [5, 'm'], [7, 'M']], mel: 62 },
  boss: { bpm: 148, key: 40, prog: [[0, 'm'], [1, 'M'], [0, 'm'], [10, 'M'], [0, 'm'], [1, 'M'], [3, 'M'], [1, 'M']], mel: 64 },
  calm: { bpm: 70, key: 43, prog: [[0, 'M'], [9, 'm'], [5, 'M'], [7, 'M'], [0, 'M'], [9, 'm'], [2, 'm'], [7, 'M']], mel: 67 },
  sakura: { bpm: 84, key: 50, swing: 0.1, prog: [[0, 'M'], [9, 'm'], [5, 'M'], [7, 'M'], [0, 'M'], [4, 'm'], [5, 'M'], [7, 'M']], mel: 62 },
  road: { bpm: 104, key: 55, swing: 0.08, prog: [[0, 'M'], [7, 'M'], [9, 'm'], [5, 'M'], [0, 'M'], [5, 'M'], [2, 'm'], [7, 'M']], mel: 67 },
  moon: { bpm: 66, key: 41, prog: [[0, 'M7'], [9, 'm7'], [5, 'M7'], [7, 'M'], [0, 'M7'], [4, 'm7'], [5, 'M7'], [7, 'M']], mel: 65 },
  lantern: { bpm: 72, key: 45, swing: 0.18, prog: [[2, 'm7'], [7, 'M'], [0, 'M7'], [9, 'm7'], [5, 'M7'], [4, 'm7'], [2, 'm7'], [7, 'M']], mel: 69 },
};

// instruments (live voices into the track bus)
function pad(midis, when, dur, vol, lp) {
  for (const m of midis) {
    const f = mtof(m);
    tone({ type: 'sawtooth', f, detune: -7, dur, vol, attack: Math.min(0.6, dur * 0.3), sustain: true, release: dur * 0.35, lp, when, rev: 0.35 });
    tone({ type: 'sawtooth', f, detune: 7, dur, vol, attack: Math.min(0.6, dur * 0.3), sustain: true, release: dur * 0.35, lp, when });
  }
}
function pluck(m, when, vol, decay = 0.6, bright = 2600) {
  const f = mtof(m);
  tone({ type: 'triangle', f, dur: decay, vol, attack: 0.002, when, rev: 0.3 });
  tone({ type: 'square', f, dur: decay * 0.35, vol: vol * 0.28, lp: bright, lp2: 400, attack: 0.002, when });
}
function bass(m, when, dur, vol, kind = 'tri') {
  const f = mtof(m);
  if (kind === 'saw') tone({ type: 'sawtooth', f, dur, vol, lp: 650, lp2: 260, q: 3, attack: 0.004, when });
  else tone({ type: 'triangle', f, dur, vol, attack: 0.006, sustain: true, release: dur * 0.4, when });
  tone({ type: 'sine', f: f / 2, dur, vol: vol * 0.6, attack: 0.006, sustain: true, release: dur * 0.4, when });
}
function lead(m, when, dur, vol, kind) {
  const f = mtof(m);
  if (kind === 'horn') {
    tone({ type: 'sawtooth', f, dur, vol, attack: 0.05, sustain: true, release: 0.12, lp: 1700, vib: 3.5, vibRate: 5.2, when, rev: 0.3 });
    tone({ type: 'triangle', f: f / 2, dur, vol: vol * 0.5, attack: 0.05, sustain: true, release: 0.12, when });
  } else if (kind === 'bell') {
    tone({ type: 'sine', f, dur: Math.max(0.6, dur), vol, attack: 0.003, when, rev: 0.45 });
    tone({ type: 'sine', f: f * 2.76, dur: 0.25, vol: vol * 0.25, attack: 0.002, when });
  } else { // flute
    tone({ type: 'sine', f, dur, vol, attack: 0.07, sustain: true, release: 0.15, vib: 4.5, vibRate: 5.4, when, rev: 0.4 });
    tone({ type: 'triangle', f: f * 2, dur, vol: vol * 0.12, attack: 0.08, sustain: true, release: 0.15, when });
    noise({ type: 'bandpass', f: f * 2, q: 6, dur: Math.min(0.25, dur), vol: vol * 0.25, attack: 0.04, when });
  }
}

/** Soft electric piano chord (Lantern Night): sine + octave shimmer, slow decay. */
function epiano(midis, when, dur, vol) {
  midis.forEach((m, i) => {
    const f = mtof(m), w = when + i * 0.012;
    tone({ type: 'sine', f, dur, vol, attack: 0.008, when: w, rev: 0.45 });
    tone({ type: 'triangle', f: f * 2, dur: dur * 0.35, vol: vol * 0.18, attack: 0.004, lp: 2600, when: w });
  });
}

function scheduleStep(T, time) {
  const S = T.song, s = T.step, spb = 60 / S.bpm, st = spb / 4;
  const bar = Math.floor(s / 16), pos = s % 16, pb = bar % 8, pass = Math.floor(bar / 8);
  const [root, q] = S.prog[pb];
  const ch = QUAL[q];
  let w = time - ac.currentTime;
  if (S.swing && pos % 2 === 1) w += S.swing * st;
  w = Math.max(0, w);
  const key = S.key, out = T.gain;
  const D = (n, vol, rate = 1) => play(n, vol, rate, 0, out, ac.currentTime + w, musicVerb);
  // all live voices below are scheduled relative to this step's time (OFF = w)
  target(ac, out, musicVerb, w);
  MUS = true;
  const melody = (base, kind, vol) => {
    if (pos % 2) return;
    const row = MEL[T.name][pb], e = pos / 2, n = row[e];
    if (n < 0) return;
    let len = 1; while (e + len < 8 && row[e + len] === H_) len++;
    lead(base + n, 0, len * st * 2 * 0.95, vol, kind);
  };
  switch (T.name) {
    case 'title': {
      if (pos === 0) { pad([key + 12 + root + ch[0], key + 12 + root + ch[1], key + 12 + root + ch[2]], 0, spb * 4, 0.022, 1500); bass(key - 12 + root, 0, spb * 1.9, 0.13); }
      if (pos === 8) bass(key - 12 + root + (pb % 2 ? 7 : 12), 0, spb * 1.9, 0.11);
      if (pos % 2 === 0) { const arp = [0, 1, 2, 3, 2, 1, 2, 1]; pluck(key + 24 + root + ch[arp[pos / 2]], 0, 0.04, 0.5); }
      melody(S.mel, pass % 2 ? 'horn' : 'flute', pass % 2 ? 0.05 : 0.06);
      if (pos === 0 || (pass % 2 && pos === 8)) D('_timp', 0.5, root === 0 ? 1 : 1.12);
      if (pass % 2) { if (pos === 4 || pos === 12) D('_snare', 0.22); if (pos % 2 === 0) D('_shaker', 0.35); }
      else if (pos % 4 === 2) D('_shaker', 0.3);
      if (pb === 7 && pos >= 12) D('_snare', 0.12 + (pos - 12) * 0.05);
      break;
    }
    case 'map': {
      const strum = { 0: 1, 4: 1, 6: -1, 10: -1, 12: 1, 14: -1 }[pos];
      if (strum) {
        const tones = [key + root + ch[0], key + root + ch[1] + 12, key + root + ch[2], key + root + 12];
        tones.sort((a, b) => a - b);
        for (let i = 0; i < 4; i++) pluck(tones[strum > 0 ? i : 3 - i] + 12, i * 0.014, pos === 0 ? 0.032 : 0.022, 0.45, 2200);
      }
      if (pos === 0) bass(key - 12 + root, 0, spb * 1.5, 0.13);
      if (pos === 8) bass(key - 12 + root + 7, 0, spb * 1.5, 0.1);
      if (pos === 0) pad([key + 12 + root + ch[0], key + 12 + root + ch[1], key + 12 + root + ch[2]], 0, spb * 4, 0.012, 1100);
      melody(S.mel, pass % 2 ? 'flute' : 'bell', pass % 2 ? 0.055 : 0.045);
      if (pos % 2 === 0) D('_shaker', pos % 4 === 0 ? 0.28 : 0.18);
      if (pos === 0 || pos === 8) D('_kick', 0.32);
      if (pos === 12 && pass % 2) D('_clap', 0.12);
      break;
    }
    case 'battle': {
      if ([0, 7, 8, 14].includes(pos)) D('_kick', pos === 0 ? 0.85 : 0.7);
      if (pos === 4 || pos === 12) D('_snare', 0.45);
      D(pos === 14 ? '_ohat' : '_hat', pos % 2 ? 0.16 : pos % 4 === 0 ? 0.3 : 0.24);
      if (bar % 4 === 3 && pos >= 12) D('_tom', 0.4, 1.3 - (pos - 12) * 0.12);
      if (pb === 0 && pos === 0) D('_crash', 0.4);
      if (pos % 2 === 0) { const b = [0, 0, 12, 0, 0, 12, 0, 7][pos / 2]; bass(key - 12 + root + b, 0, st * 1.7, 0.1, 'saw'); }
      { const seq = [0, 2, 3, 2, 1, 2, 3, 2]; tone({ type: 'square', f: mtof(key + 12 + root + ch[seq[pos % 8]]), dur: st * 0.7, vol: 0.022, lp: 1800, attack: 0.003 }); }
      if (pos === 0) { for (let i = 0; i < 3; i++) tone({ type: 'sawtooth', f: mtof(key + 12 + root + ch[i]), dur: spb * 0.7, vol: 0.03, lp: 1500, lp2: 600, attack: 0.01 }); }
      if (pass % 2) melody(S.mel, 'horn', 0.045);
      else if (pos === 0) pad([key + 24 + root + ch[0], key + 24 + root + ch[1], key + 24 + root + ch[2]], 0, spb * 4, 0.012, 1600);
      break;
    }
    case 'boss': {
      if (pos % 2 === 0 || pos === 15) D('_kick', pos % 4 === 0 ? 0.85 : 0.6);
      if (pos === 4 || pos === 12) { D('_snare', 0.48); D('_clap', 0.25); }
      D('_hat', pos % 2 ? 0.14 : 0.26);
      if (bar % 2 === 1 && pos >= 12) D('_tom', 0.45, 1.35 - (pos - 12) * 0.14);
      if (bar % 4 === 0 && pos === 0) { D('_boom', 0.55); D('_crash', 0.4); }
      { const b = [0, 0, 12, 0, 0, 0, 1, 0, 0, 0, 12, 0, 3, 0, 1, 0][pos]; bass(key + root + b, 0, st * 0.9, 0.085, 'saw'); }
      if (pos === 0) pad([key + 24 + root + ch[0], key + 24 + root + ch[1], key + 24 + root + ch[2], key + 36 + root], 0, spb * 4, 0.018, 1200);
      melody(S.mel, 'horn', 0.048);
      if (pass % 2 && pos % 2 === 1) tone({ type: 'sawtooth', f: mtof(key + 36 + root + ch[(pos >> 1) % 3]), dur: st * 0.6, vol: 0.012, lp: 2400, attack: 0.002 });
      break;
    }
    case 'calm': {
      if (pos % 2 === 0) {
        const e = pos / 2;
        const pat = [0, 1, 2, 3, 1, 2, 3, 2];
        const m = e === 0 || e === 4 ? key + root + (e === 4 && pb % 2 ? 7 : 0) : key + 12 + root + ch[pat[e]];
        pluck(m, 0, e === 0 ? 0.05 : 0.036, 1.2, 1800);
      }
      if (pos === 0) pad([key + 12 + root + ch[0], key + 12 + root + ch[1], key + 12 + root + ch[2]], 0, spb * 4, 0.01, 900);
      if (pass % 2) melody(S.mel, 'flute', 0.045);
      // campfire ambience: crackles + distant crickets
      if (rnd() < 0.4) noise({ type: 'highpass', f: 2000 + rnd() * 3000, dur: 0.01 + rnd() * 0.015, vol: 0.02 + rnd() * 0.04, when: rnd() * st });
      if (pos === 0 && rnd() < 0.5) for (let i = 0; i < 3; i++) tone({ type: 'sine', f: 4300 + rnd() * 300, dur: 0.03, vol: 0.006, when: i * 0.06 + rnd() * 0.02, attack: 0.005 });
      break;
    }
    case 'sakura': {   // koto-like plucked arpeggio, warm pad, bell / flute tune, light shaker + soft kick
      if (pos % 2 === 0) {
        const e = pos / 2, pat = [0, 2, 1, 3, 2, 1, 3, 2];
        pluck(key + 12 + root + ch[pat[e]] + (e === 3 || e === 6 ? 12 : 0), 0, e === 0 ? 0.042 : 0.03, 0.7, 3200);
      }
      if (pos === 0) { pad([key + root + ch[0], key + root + ch[1] + 12, key + root + ch[2]], 0, spb * 4, 0.009, 1000); bass(key - 12 + root, 0, spb * 1.8, 0.11); }
      if (pos === 8) bass(key - 12 + root + 7, 0, spb * 1.6, 0.08);
      melody(S.mel, pass % 2 ? 'flute' : 'bell', pass % 2 ? 0.05 : 0.048);
      if (pos % 4 === 2) D('_shaker', 0.2);
      if (pos === 0) D('_kick', 0.22);
      if (pass % 2 && pos === 12) D('_clap', 0.07);
      if (pb === 7 && pos === 14) tone({ type: 'sine', f: mtof(key + 36), dur: 1.4, vol: 0.02, when: 0, rev: 0.6 });   // little chime at the turn
      break;
    }
    case 'road': {   // strummed lute on the off-beats, walking bass, flute / bell lead, light kick + shaker + rim
      const strum = { 0: 1, 3: -1, 6: 1, 8: 1, 11: -1, 14: 1 }[pos];
      if (strum) {
        const tn = [key + root + ch[0], key + root + ch[1], key + root + ch[2], key + root + 12].sort((a, b) => a - b);
        for (let i = 0; i < 4; i++) pluck(tn[strum > 0 ? i : 3 - i] + 12, i * 0.012, pos === 0 ? 0.03 : 0.022, 0.4, 2600);
      }
      if (pos % 4 === 0) bass(key - 12 + root + [0, 7, 12, 7][pos / 4], 0, spb * 0.9, 0.11);
      melody(S.mel, pass % 2 ? 'bell' : 'flute', pass % 2 ? 0.045 : 0.052);
      if (pos === 0 || pos === 8) D('_kick', 0.32);
      if (pos === 4 || pos === 12) D('_clap', 0.09);
      if (pos % 2 === 0) D('_shaker', pos % 4 === 0 ? 0.24 : 0.16);
      if (pb === 7 && pos >= 12) D('_tom', 0.18, 1.2 - (pos - 12) * 0.08);
      break;
    }
    case 'moon': {   // music box: celesta tune, slow harp arpeggio, soft pad, no drums
      if (pos % 4 === 0) { const a = [0, 1, 2, 3][pos / 4]; pluck(key + 12 + root + ch[a], 0, 0.03, 1.6, 1500); }
      if (pos === 0) { pad([key + root + ch[0], key + root + ch[1] + 12, key + root + ch[2] + 12], 0, spb * 4, 0.01, 800); bass(key - 12 + root, 0, spb * 3.6, 0.09); }
      melody(S.mel + 12, 'bell', pass % 2 ? 0.05 : 0.042);
      if (pass % 2 && pos === 8) tone({ type: 'sine', f: mtof(key + 24 + root + ch[2]), dur: spb * 2, vol: 0.012, attack: 0.3, sustain: true, release: 0.8, rev: 0.6 });
      break;
    }
    case 'lantern': {   // lo-fi: lazy e-piano chords, round bass, quiet boom-bap, vinyl crackle, sparse bell tune
      if (pos === 0 || pos === 7) epiano([key + root + ch[0], key + root + ch[1], key + root + ch[2], key + root + ch[3]].map((m) => m + 12), 0, spb * (pos ? 2.2 : 1.6), pos ? 0.022 : 0.03);
      if (pos === 0) bass(key - 24 + root, 0, spb * 1.4, 0.12);
      if (pos === 10) bass(key - 24 + root + (pb % 2 ? 7 : 12), 0, spb * 0.9, 0.09);
      if (pos === 0 || pos === 9) D('_kick', pos ? 0.3 : 0.38);
      if (pos === 4 || pos === 12) D('_snare', 0.13);
      if (pos % 2 === 0) D('_hat', pos % 4 === 0 ? 0.09 : 0.06);
      melody(S.mel, 'bell', pass % 2 ? 0.04 : 0.032);
      if (rnd() < 0.5) noise({ type: 'highpass', f: 3500 + rnd() * 3000, dur: 0.006 + rnd() * 0.01, vol: 0.01 + rnd() * 0.02, when: rnd() * st });   // vinyl crackle
      break;
    }
    default: break;
  }
  MUS = false;
  target(null, null, null);
}

/** User 2026-10-22: "เลิกใช้เพลงเก่าก่อน ใช้แต่เพลงใหม่ 2 เพลง" - every old song is replaced by one of the two new ones:
 *  menus + camp -> Moon Garden, map / travel -> Spring Road, battles -> Sakura Afternoon, title / lobby / bosses -> Lantern Night. Empty this table to bring
 *  the old songs back. */
export const MUSIC_SWAP = { calm: 'moon', map: 'road', battle: 'sakura', title: 'lantern', boss: 'lantern' };   // + menus Moon Garden, map / travel Spring Road

let cur = null;
const fading = [];
let schedTimer = null, wantMusic = null;

function newTrack(name) {
  const song = SONGS[name];
  if (!song) return null;
  const g = ac.createGain();
  const t = ac.currentTime;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(1, t + 1.6);
  g.connect(musicBus);
  return { name, song, gain: g, step: 0, next: t + 0.1, stopAt: Infinity };
}
function fadeOut(T, sec = 1.6) {
  const t = ac.currentTime;
  try {
    T.gain.gain.cancelScheduledValues(t);
    T.gain.gain.setValueAtTime(Math.max(0.0001, T.gain.gain.value), t);
    T.gain.gain.linearRampToValueAtTime(0.0001, t + sec);
  } catch (e) { /* */ }
  T.stopAt = t + sec + 0.05;
  fading.push(T);
}
function runTrack(T, ahead) {
  let guard = 0;
  const st = 60 / T.song.bpm / 4;
  if (T.next < ac.currentTime - 0.5) T.next = ac.currentTime + 0.05; // after tab sleep
  while (T.next < ahead && T.next < T.stopAt && guard++ < 24) {
    if (musVoices < MAX_MUSIC_VOICES) { try { scheduleStep(T, T.next); } catch (e) { MUS = false; target(null, null, null); report(e); } }
    T.next += st;
    T.step++;
  }
}
function scheduler() {
  if (!ac || ac.state !== 'running') return;
  try {
    const ahead = ac.currentTime + 0.2;
    if (cur) runTrack(cur, ahead);
    for (let i = fading.length - 1; i >= 0; i--) {
      const T = fading[i];
      if (ac.currentTime > T.stopAt + 0.4) { try { T.gain.disconnect(); } catch (e) { /* */ } fading.splice(i, 1); }
      else runTrack(T, ahead);
    }
  } catch (e) { target(null, null, null); report(e); }
}

function makeNoise() {
  const len = Math.floor(ac.sampleRate * 2.4);
  const b = ac.createBuffer(1, len, ac.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = rnd() * 2 - 1;
  return b;
}
function makeImpulse(sec = 1.8, decay = 3.2) {
  const len = Math.floor(ac.sampleRate * sec);
  const b = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (rnd() * 2 - 1) * Math.pow(1 - i / len, decay) * (i < 200 ? i / 200 : 1);
  }
  return b;
}

const recent = new Map(); // name -> {t, n}
function report(e) { if (audio.debug) console.error('[audio]', e); }

export const audio = {
  get ready() { return !!ac; },
  get context() { return ac; },
  get bankReady() { return bankState === 2; },
  unlock() {
    if (isHeadless && !globalThis.__AUDIO_SHIM__) return;   // (tools/webaudio_shim.mjs renders the real mix headless for videos)
    try {
      if (!ac) {
        const AC = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);
        if (!AC) return;
        ac = new AC();
        comp = ac.createDynamicsCompressor();
        comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.18;
        master = ac.createGain(); master.connect(comp); comp.connect(ac.destination);
        sfxBus = ac.createGain(); sfxBus.connect(master);
        duckNode = ac.createGain(); duckNode.connect(master);
        musicFilter = ac.createBiquadFilter(); musicFilter.type = 'lowpass'; musicFilter.frequency.value = 20000; musicFilter.Q.value = 0.5;
        musicFilter.connect(duckNode);
        musicBus = ac.createGain(); musicBus.connect(musicFilter);
        noiseBuf = makeNoise();
        try {
          impulse = makeImpulse();
          const r1 = ac.createConvolver(); r1.buffer = impulse; sfxVerb = ac.createGain(); sfxVerb.gain.value = 0.45;
          sfxVerb.connect(r1); r1.connect(sfxBus);
          const r2 = ac.createConvolver(); r2.buffer = impulse; musicVerb = ac.createGain(); musicVerb.gain.value = 0.55;
          musicVerb.connect(r2); r2.connect(musicBus);
        } catch (e) { sfxVerb = null; musicVerb = null; impulse = null; }
        this.setVolumes(vols);
        schedTimer = globalThis.__AUDIO_SHIM__ ? null : setInterval(scheduler, 50);   // shim: the caller ticks audio._tick()
        buildBank().catch(() => { bankState = 0; });
        if (wantMusic) { const w = wantMusic; wantMusic = null; this.music(w); }
      }
      if (ac.state === 'suspended') ac.resume();
    } catch (e) { /* ignore */ }
  },
  /** Play a procedural sound. Rate-limited per name, pitch-varied, never throws. */
  sfx(name, { vol = 1, pitch = 1, pan = 0, duck: duckOpt } = {}) {
    if (!ac || ac.state !== 'running') return;
    try {
      if (!ALL[name] || name[0] === '_') return;
      const t = ac.currentTime;
      let r = recent.get(name);
      if (!r) { r = { t: -1, n: 0 }; recent.set(name, r); }
      if (t - r.t < (COOLDOWN[name] || 0.03)) return;
      if (voices > MAX_VOICES) return;
      r.n = t - r.t < 0.25 ? r.n + 1 : 0;
      r.t = t;
      const pv = PITCH_VAR[name] != null ? PITCH_VAR[name] : 0.04;
      const rate = pitch * (1 + (rnd() - 0.5) * 2 * pv);
      const v = Math.max(0, vol) / (1 + 0.25 * Math.min(r.n, 6));
      play(name, v, rate, Math.max(-1, Math.min(1, pan || 0)), sfxBus, 0, sfxVerb);
      // opts.duck: false = never duck the music (frequent hero sounds), number = custom duck level
      if (duckOpt !== false && (DUCK[name] || typeof duckOpt === 'number')) duck(typeof duckOpt === 'number' ? duckOpt : DUCK[name], name === 'boss_roar' && duckOpt == null ? 1.4 : 0.35);
    } catch (e) { target(null, null, null); report(e); }
  },
  /** 'title' | 'map' | 'battle' | 'boss' | 'calm' | 'sakura' | 'lantern' | 'road' | 'moon' | null — smooth cross-fade. */
  music(name) {
    if (name && MUSIC_SWAP[name]) name = MUSIC_SWAP[name];   // new songs replace old ones (user 2026-10-22)
    if (!ac) { wantMusic = name; return; }
    try {
      if (cur && cur.name === name) return;
      if (!cur && !name) return;
      for (let i = fading.length - 1; i >= 0; i--) {
        // resuming a track that is still fading out: bring it back instead of restarting
        if (fading[i].name === name) {
          const T = fading.splice(i, 1)[0];
          if (cur) fadeOut(cur);
          const t = ac.currentTime;
          T.gain.gain.cancelScheduledValues(t); T.gain.gain.setValueAtTime(Math.max(0.0001, T.gain.gain.value), t); T.gain.gain.linearRampToValueAtTime(1, t + 1.2);
          T.stopAt = Infinity; cur = T;
          return;
        }
      }
      if (cur) fadeOut(cur);
      cur = name ? newTrack(name) : null;
    } catch (e) { /* ignore */ }
  },
  get currentMusic() { return cur ? cur.name : wantMusic; },
  setVolumes({ master: m, music: mu, sfx: s } = {}) {
    if (m != null) vols.master = clamp01(+m || 0);
    if (mu != null) vols.music = clamp01(+mu || 0);
    if (s != null) vols.sfx = clamp01(+s || 0);
    if (!ac) return;
    try {
      const t = ac.currentTime;
      master.gain.setTargetAtTime(vols.master, t, 0.03);
      musicBus.gain.setTargetAtTime(vols.music * 0.5, t, 0.05);
      sfxBus.gain.setTargetAtTime(vols.sfx, t, 0.03);
    } catch (e) { /* ignore */ }
  },
  get volumes() { return Object.assign({}, vols); },
  /** Muffle the music (pause menus / overlays). */
  muffle(on = true) {
    if (!musicFilter) return;
    try { musicFilter.frequency.setTargetAtTime(on ? 850 : 20000, ac.currentTime, on ? 0.08 : 0.2); } catch (e) { /* */ }
  },
  /** Briefly lower the music (0..1 gain) for dramatic moments. */
  duck(amount = 0.5, dur = 0.5) { if (ac) duck(clamp01(amount), dur); },
  /** Pan helper: world x relative to the camera center -> -1..1 */
  panFor(x, camX, halfW = 960) { return Math.max(-0.8, Math.min(0.8, (x - camX) / halfW * 0.8)); },
  suspend() { try { if (ac && ac.state === 'running') ac.suspend(); } catch (e) { /* */ } },
  resume() { try { if (ac && ac.state === 'suspended') ac.resume(); } catch (e) { /* */ } },
  /** Dev tool: render one sound dry into a fresh AudioBuffer (needs unlock first). Used by /sfxpick.html for peak/RMS. */
  async renderOffline(name, k = 0) {
    const OAC = (typeof window !== 'undefined') && (window.OfflineAudioContext || window.webkitOfflineAudioContext);
    if (!OAC || !ac || !ALL[name]) return null;
    const sr = ac.sampleRate, oc = new OAC(1, Math.ceil(sr * (LEN[name] || 0.75)), sr);
    target(oc, oc.destination, null);
    try { ALL[name](1, 1, k); } finally { target(null, null, null); }
    return oc.startRendering();
  },
  names: Object.keys(SFX),
  debug: false,
  get voiceCount() { return voices + musVoices; },
  _tick: scheduler,
};
