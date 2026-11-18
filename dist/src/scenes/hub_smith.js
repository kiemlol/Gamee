// Camp BLACKSMITH (Bruno): stands where the bottom-left lantern post used to be, idles with his hammer and small anvil
// (props/npc_smith_0..3: idle, idle 2, hammer up, strike), greets the hero in speech bubbles (Thai via i18n
// src/i18n/th_forge.js) and opens the forge overlay (scenes/forge.js: Upgrade / Options / Fusion / Exchange) from
// station 'smith' (walk near + E, click him, or key U). Used by hub_layout.js (PROPS draw hook drawSmith, SMITH_STATION)
// and hub.js (smithHubUpdate / smithHubRender). Cosmetic only: Math.random is fine here.
import { drawSprite, drawShadow, text, roundRect } from '../core/render.js';
import { assets } from '../core/assets.js';
import { EYE_K } from '../data/eyes.js';
import { say as sayTr } from '../core/i18n.js';
import { speechBubble } from './hub_ui.js';

export const SMITH_NAME = 'Bruno';
/** Eye-line size rule (tools/eyes.py MANUAL 'props/npc_smith_0' = (156, 112) -> k 0.954): same formula as Margaret. */
// (2026-10-21 user: moved 80 px left, from 560, toward a smithy backdrop; the big weapon rack was then removed as too big)
export const SMITH = { x: 480, y: 906, h: Math.round(150 * 108 / 110 * (EYE_K['props/npc_smith'] || 0.954)), r: 34 };
export const SMITH_STATION = { x: 588, y: 900, label: 'Blacksmith', icon: 'sword', key: 'U' };
/** Coal brazier (props/smith_brazier, small decor #2 of docs/smith_backdrops/small): just BEHIND Bruno (feet 24 px higher, so he
 * draws in front), snug behind his body and shifted slightly RIGHT so it peeks out on his right (user 2026-10-21); small warm coal light at evening / night. */
export const SMITH_BRAZIER = { x: SMITH.x + 55, y: SMITH.y - 24, h: 72, r: 26 };
const SPR = 'props/npc_smith_';

// spoken lines (speechcheck --static reads every *LINES* constant; Thai in src/i18n/th_forge.js)
const GREET_LINES = [
  'Welcome to my forge! Need something sharper?',
  'Bruno the blacksmith, at your service!',
  'Hammer, anvil and a warm fire. What else does a smith need?',
  'Bring me ore and I will make your gear shine!',
];
const IDLE_LINES = [
  'Emberstone for weapons, Elustone for armor. Easy to remember!',
  'Up to +4 is safe. After that... bring an Anti-Break Scroll.',
  'A little Sun Ore and your gear gets brand new powers.',
  'Three old pieces in the fire, one new piece out. That is Fusion!',
  'Got too much iron ore? I trade it for Sun Ore.',
  'Clang! Clang! Ah, the music of the forge.',
  'Bosses sometimes drop scrolls. Bring them to me!',
];
export const SMITH_RESULT_LINES = {
  success: ['Ha! A perfect strike!', 'Look at it shine!', 'That is my best work yet!'],
  kept: ['Phew! The scroll saved it. Try again?', 'Close one! Your gear is safe.'],
  destroyed: ['Oh no... it broke. I am so sorry!', 'Crack! The metal was not ready...'],
  options: ['New powers sealed in!', 'The runes are glowing!'],
  fusion: ['Out of the fire comes something new!', 'Three became one!'],
  exchange: ['A fair trade!', 'Here you go, fresh from the forge!'],
};

const S = { t: 0, bubble: null, greetCd: 1.5, lineCd: 6, hammer: 0, hammerCd: 3, near: false, nameA: 0 };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
/** Speech bubble for Bruno (English source line; drawn through i18n.say). */
export function smithSay(line, dur = 3.2) { S.bubble = { text: line, t: 0, dur }; S.hammer = 0.9; }
/** One of SMITH_RESULT_LINES[kind]. */
export function smithReact(kind) { const L = SMITH_RESULT_LINES[kind]; if (L) smithSay(pick(L), 2.8); }

/** PROPS draw hook: Bruno with his anvil (idle bob; hammer swings now and then). */
export function drawSmith(ctx, p, t) {
  drawShadow(ctx, p.x, p.y, 58, 14, 0.34);
  const swing = S.hammer > 0 ? (S.hammer > 0.45 ? 2 : 3) : (Math.sin(t * 1.3) > 0.6 ? 1 : 0);
  const id = SPR + swing;
  if (!assets.has(id)) {   // stand-in until the art exists
    ctx.save(); ctx.fillStyle = '#7a4a24'; ctx.strokeStyle = '#1a0d06'; ctx.lineWidth = 4;
    roundRect(ctx, p.x - 26, p.y - 96, 52, 96, 14); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(p.x, p.y - 116, 28, 0, Math.PI * 2); ctx.fillStyle = '#f2c8a0'; ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#4a4a54'; roundRect(ctx, p.x + 26, p.y - 34, 50, 30, 6); ctx.fill(); ctx.stroke();
    ctx.restore();
    return;
  }
  const sy = 1 + (0.5 + 0.5 * Math.sin(t * 2.1)) * 0.018;
  drawSprite(ctx, id, p.x, p.y, { h: p.h || SMITH.h, sy });
}

/** Called from HubScene.update. */
export function smithHubUpdate(hub, dt) {
  const P = hub.player;
  if (!P) return;
  if (!hub._smithInit) {   // shots / quick start: ?spot=smith puts the hero next to Bruno
    hub._smithInit = true;
    if (hub.params && hub.params.spot === 'smith') { P.x = SMITH_STATION.x + 30; P.y = SMITH_STATION.y; P.facing = -1; }
  }
  S.t += dt; S.greetCd -= dt; S.lineCd -= dt; S.hammerCd -= dt;
  S.hammer = Math.max(0, S.hammer - dt);
  if (S.bubble) { S.bubble.t += dt; if (S.bubble.t >= S.bubble.dur) S.bubble = null; }
  if (S.hammerCd <= 0) { S.hammerCd = 4 + Math.random() * 5; if (!S.hammer) S.hammer = 0.9; }
  const d = Math.hypot(P.x - SMITH.x, P.y - SMITH.y);
  S.near = d < 260;
  S.nameA += ((S.near || (hub.hover && hub.hover.station === 'smith') ? 1 : 0) - S.nameA) * Math.min(1, dt * 6);
  if (S.near && S.greetCd <= 0 && !S.bubble) {
    S.greetCd = 18 + Math.random() * 8;
    smithSay(pick(GREET_LINES));
  } else if (S.near && S.lineCd <= 0 && !S.bubble && Math.random() < dt * 0.4) {
    S.lineCd = 9 + Math.random() * 6;
    smithSay(pick(IDLE_LINES), 3.6);
  }
}

/** Called from HubScene.render (world UI pass): name tag or speech bubble over Bruno. */
export function smithHubRender(ctx, hub) {
  const p = hub.profile;
  if (!p) return;
  const top = SMITH.y - SMITH.h - 14;
  if (S.bubble) {
    const b = S.bubble, pop = Math.min(1, b.t / 0.15) * (b.t < 0.15 ? 1.08 : 1);
    const str = sayTr(String(b.text));
    speechBubble(ctx, str, SMITH.x, top, { size: 21, maxW: 300, pop: Math.max(0.2, pop), alpha: Math.min(1, (b.dur - b.t) / 0.3), fill: '#fff4e6', border: '#4a2410' });
  } else if (S.nameA > 0.02 && hub.near !== 'smith') {
    text(ctx, SMITH_NAME, SMITH.x, top - 6, { size: 22, font: 'body', weight: 800, color: '#ffe0c0', stroke: '#2a1206', sw: 5, alpha: S.nameA });
  }
}
