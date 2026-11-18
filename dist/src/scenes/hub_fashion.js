// Camp FASHION SHOP station (COSTUMES, user 2026-10-20; data/costumes.js, game/costumes.js): Pip the Stylist (user pick
// #5: fluffy blond stylist boy with a hand mirror and a red cape on a hanger) stands at the top of the camp, up-left of
// Misa's book pile. E near him, a click on him or key R opens the Fashion Shop overlay (scenes/fashion.js: Shop +
// Wardrobe); F (pad X) next to him opens his friendship panel (scenes/town_bond.js, npc 'pip').
// Pip idles with his mirror, presents the red cape with a wink after a purchase, waves at the hero, greets / chatters in
// speech bubbles (Thai via src/i18n/th_costumes.js). Art props/npc_pip_0..2 (idle, presenting, waving), eye-line sized
// like Misa (tools/eyes.py MANUAL props/npc_pip_0). Used by hub_layout.js (PROPS draw hook drawPip, FASHION_STATION) and
// hub.js (fashionHubUpdate / fashionHubRender / hitPip). Cosmetic only: Math.random is fine here.
import { misaSay, misaWave, misaReact, misaFace, MISA_POS } from './hub_mybook.js';   // the Pip + Misa chat
import { drawSprite, drawShadow, text, roundRect } from '../core/render.js';
import { assets } from '../core/assets.js';
import { EYE_K } from '../data/eyes.js';
import { say as sayTr } from '../core/i18n.js';
import { speechBubble } from './hub_ui.js';
import { PIP, PIP_ART, PIP_GREET_LINES, PIP_FRIEND_LINES, PIP_IDLE_LINES, pipPerkOf } from '../data/costumes.js';

PIP_ART.has = (id) => assets.has(id);

/** Pip's feet (top of the camp, up-left of the book pile; clear of the blue flag, the lamp post and Misa). */
export const PIP_POS = { x: 1540, y: 446, r: 16 };   // (2026-10-21 user: moved right from 1478, 452; room behind him for a shop backdrop)
/** Eye-line rule: same formula as Misa / the camp heroes (hero h = 150 x 108 x EYE_K / 110). */
export const pipH = () => Math.round(150 * 108 / 110 * (EYE_K[PIP_ART.sprite()] || 1));
/** Where the hero stands to talk to him (inside the walkable ellipse, in front of his feet). */
export const FASHION_STATION = { x: 1462, y: 522, label: 'Fashion', icon: 'star', key: 'R' };   // left of his feet (he turns to the hero)

const S = { t: 0, bubble: null, greetCd: 1.5, lineCd: 9, wave: 0, present: 0, near: false, nameA: 0, facing: 1 };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export function pipSay(line, dur = 3.2) { S.bubble = { text: line, t: 0, dur }; }
/** After a purchase / equip in the Fashion Shop: presents the red cape (wink) + a line. */
export function pipReact(line) { S.present = 1.8; if (line) pipSay(line, 3); }
export function pipWave(line) { S.wave = 1.2; if (line) pipSay(line, 2.8); }

function frameOf(pose) { return pose === 'wave' ? 2 : pose === 'present' ? 1 : 0; }
/** PROPS draw hook: Pip (idle bob; waves / presents the cape now and then). */
export function drawPip(ctx, p, t) {
  const h = pipH();
  drawShadow(ctx, p.x, p.y, 30, 10, 0.34);
  const pose = S.wave > 0 ? 'wave' : S.present > 0 ? 'present' : 'idle';
  const base = PIP_ART.sprite(), id = base + '_' + frameOf(pose);
  const sy = 1 + (0.5 + 0.5 * Math.sin(t * 2.6 + 1)) * 0.02;
  if (assets.has(id)) drawSprite(ctx, id, p.x, p.y, { h, flip: S.facing < 0, sy });
  else if (assets.has(base + '_0')) drawSprite(ctx, base + '_0', p.x, p.y, { h, flip: S.facing < 0, sy });
  else {   // no art at all (tools without assets)
    ctx.save(); ctx.fillStyle = '#6a7a2a'; ctx.strokeStyle = '#1a0d06'; ctx.lineWidth = 4;
    roundRect(ctx, p.x - 22, p.y - 80, 44, 80, 14); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(p.x, p.y - 100, 26, 0, Math.PI * 2); ctx.fillStyle = '#f2c8a0'; ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

/** Called from HubScene.update. */
// PIP + MISA CHAT (user 2026-10-30: "pip misa ให้พูดคุยบ้าง หันหน้าทำท่าทางบ้าง"): when nobody is visiting them, every ~14-24 s the two
// neighbours turn to each other and trade a few lines with gestures (P = Pip, M = Misa; 'w' wave, 'p' present, '' talk)
const DUO = [
  [['P', 'มิสะ บัญชีวันนี้เป็นไงบ้าง', 'w'], ['M', 'ขาดไปสามเหรียญ... ใครยืมไปไม่คืนอีกแล้ว', 'p'], ['P', 'ไม่ใช่ข้านะ! ข้าแค่ซื้อผ้าไหมนิดเดียว', '']],
  [['M', 'พิป ชุดใหม่ที่เจ้าตัดเมื่อวานขายได้กี่ชุด', ''], ['P', 'สองชุด! แต่ฮูทติว่าสีไม่เข้ากับขน', 'p'], ['M', 'นกฮูกของเจ้าเรื่องมากกว่าลูกค้าอีก', 'w']],
  [['P', 'คืนนี้ดาวสวยนะ ซีร่าว่าจะมีลมแรง', ''], ['M', 'งั้นข้าจะเก็บหนังสือเข้าที่ก่อนพายุมา', 'p'], ['P', 'ข้าช่วยถือนะ แต่ห้ามให้ฮูทนั่งบนกองหนังสืออีก', 'w']],
  [['M', 'เนโกะขึ้นราคายาอีกแล้ว ข้าจดไว้แล้วนะ', 'p'], ['P', 'ฮ่าๆ เจ้าจดทุกอย่างจริงๆ', 'w'], ['M', 'ตัวเลขไม่เคยโกหก แต่คนน่ะชอบโกหก', '']],
  [['P', 'ถ้าข้าออกรบ ข้าจะใส่ชุดไหนดี', 'p'], ['M', 'ชุดที่วิ่งหนีได้เร็วที่สุด', ''], ['P', 'ใจร้ายจัง! แต่... ก็จริง', 'w']],
];
const D = { cd: 10, conv: null, i: 0, t: 0 };
function duoChat(hub, dt, misaTalks) {
  const busy = S.near || hub.near === 'mybook' || hub.near === 'fashion';
  if (busy) { D.conv = null; D.cd = Math.max(D.cd, 6); return; }
  if (!D.conv) {
    D.cd -= dt;
    if (D.cd > 0 || S.bubble || misaTalks) return;
    D.conv = DUO[Math.floor(Math.random() * DUO.length)]; D.i = 0; D.t = 0;
  }
  D.t -= dt;
  if (D.t > 0) return;
  if (D.i >= D.conv.length) { D.conv = null; D.cd = 14 + Math.random() * 10; return; }
  const [who, line, g] = D.conv[D.i++];
  D.t = 3.1;
  if (Math.abs(MISA_POS.x - PIP_POS.x) < 200) { S.glance = 1; S.glanceT = 4; misaFace(-1, 4); }   // they face each other when they stand side by side (Misa moved away in the castle camp)
  if (who === 'P') { if (g === 'w') pipWave(line); else if (g === 'p') pipReact(line); else pipSay(line, 3); }
  else { if (g === 'w') misaWave(line); else if (g === 'p') misaReact(line); else misaSay(line, 3); }
}

export function fashionHubUpdate(hub, dt) {
  const P = hub.player;
  if (!P) return;
  if (!hub._fashionInit) {   // shots / quick start: ?spot=fashion puts the hero in front of Pip
    hub._fashionInit = true;
    if (hub.params && hub.params.spot === 'fashion') { P.x = FASHION_STATION.x - 24; P.y = FASHION_STATION.y + 6; P.facing = 1; }
  }
  S.t += dt; S.greetCd -= dt; S.lineCd -= dt;
  S.wave = Math.max(0, S.wave - dt); S.present = Math.max(0, S.present - dt);
  if (S.bubble) { S.bubble.t += dt; if (S.bubble.t >= S.bubble.dur) S.bubble = null; }
  hub._pipTalking = !!S.bubble;   // Misa (next to him) waits while he talks
  const misaTalks = !!hub._misaTalking || hub.near === 'mybook';
  const d = Math.hypot(P.x - PIP_POS.x, P.y - PIP_POS.y);
  S.near = d < 240;
  S.facing = S.near ? (P.x >= PIP_POS.x ? 1 : -1) : 1;   // idle: turned toward the book pile / Misa
  if (!S.near) {   // glances around now and then, with a small gesture
    S.glanceT = (S.glanceT || 0) - dt;
    if (S.glanceT <= 0) { S.glanceT = 3 + Math.random() * 5; S.glance = Math.random() < 0.35 ? -1 : 1; if (Math.random() < 0.25) S.present = 1.2; }
    S.facing = S.glance || 1;
  }
  duoChat(hub, dt, misaTalks);
  S.nameA += ((S.near || (hub.hover && hub.hover.station === 'fashion') ? 1 : 0) - S.nameA) * Math.min(1, dt * 6);
  const name = (hub.profile && hub.profile.name) || 'friend';
  if (S.near && S.greetCd <= 0 && !S.bubble && !misaTalks) {
    S.greetCd = 20 + Math.random() * 8;
    pipWave(pick(pipPerkOf(hub.profile).lv >= 3 ? PIP_FRIEND_LINES : PIP_GREET_LINES).replace(/\{name\}/g, name));
  } else if (S.lineCd <= 0 && !S.bubble && !misaTalks && Math.random() < dt * (S.near ? 0.35 : 0.06)) {
    S.lineCd = 12 + Math.random() * 8;
    pipSay(pick(PIP_IDLE_LINES), 3.6);
  }
}
/** Called from HubScene.render (world UI pass): name tag or speech bubble over Pip. */
export function fashionHubRender(ctx, hub) {
  if (!hub.profile) return;
  const top = PIP_POS.y - pipH() - 14;   // (bubble centred left of him + maxW 260: clear of the top-right mail icon at his new spot)
  if (S.bubble) {
    const b = S.bubble, pop = Math.min(1, b.t / 0.15) * (b.t < 0.15 ? 1.08 : 1);
    speechBubble(ctx, sayTr(String(b.text)), PIP_POS.x - 64, top, { size: 21, maxW: 260, pop: Math.max(0.2, pop), alpha: Math.min(1, (b.dur - b.t) / 0.3), fill: '#fff4ec', border: '#6a1a10' });
  } else if (S.nameA > 0.02 && hub.near !== 'fashion') {
    text(ctx, PIP.name, PIP_POS.x, top - 6, { size: 22, font: 'body', weight: 800, color: '#ffe0d0', stroke: '#3a0a06', sw: 5, alpha: S.nameA });
  }
}
/** Is (x, y) on Pip (mouse pick)? */
export function hitPip(x, y) { return Math.abs(x - PIP_POS.x) < 42 && y > PIP_POS.y - pipH() && y < PIP_POS.y + 8; }
/** Tests: current speech bubble text (or null). */
export const pipBubble = () => (S.bubble ? S.bubble.text : null);
