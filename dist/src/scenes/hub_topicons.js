// Camp UI v2 (user 2026-10-19): the top-right ICON CLUSTER of the camp, icons only (no pill frames), art
// assets/img/icons/hub/*_v1.png (from assets/src/icons_v1) / the Options medallion (data/hub_icons.js):
//   row 1:            [Market M] [Options O]          (Options sits where the old "Camp Theme" pill was)
//   row 2:  [Mail]    [Daily]    [Battle Pass V]       (Battle Pass under Options: level pill + red count)
// Hover = a little pop + glow + a tooltip with the key chip under the cluster; red dots: Battle Pass rewards ready,
// Daily Reward not claimed today, unread / unclaimed mail. Used by scenes/hub.js (topIconAt + drawTopIcons).
import { sightActive, sightComing } from '../game/monster_sighting.js';
import { sightRow } from '../game/mini_hunt.js';
import { text, glow, roundRect, measure, bake } from '../core/render.js';
import { icon, drawKeys, keysWidth } from './screens_ui.js';
import { newDot } from './hub_ui.js';
import { hubIcon } from '../data/hub_icons.js';
import { bpProgress, countClaimable } from '../data/battlepass.js';
import { canClaimDaily } from '../game/daily.js';
import { unreadCount, unclaimedCount } from '../game/mail.js';
import { eventState, fmtLeft } from '../game/qilin_event.js';
import { hbOf } from '../game/hunt_book.js';
import { accountLevel } from '../game/online.js';

export const TOP_ICON_R = 40;          // icon radius (80 px icons)
const C1 = 1850, C2 = C1 - 96, C3 = C2 - 96, ROW1 = 142, ROW2 = 238, ROW3 = 334;
/** id = the hub.activate() action. */
export const TOP_ICONS = [
  { id: 'store', label: 'Star Treasury', key: null, icon: 'icons/hub/shop_1', cx: C3, cy: ROW1 },   // THE STORE, left of the Market (scenes/hub_store.js); old icon, user's pick 2 of docs/store_ui/old_icons.png
  { id: 'market', label: 'Market', key: 'M', icon: 'icons/hub/market_v1', cx: C2, cy: ROW1 },
  { id: 'options', label: 'Options', key: 'O', icon: null, cx: C1, cy: ROW1 },
  { id: 'mail', label: 'Mailbox', key: null, icon: 'icons/hub/mail_v1', cx: C3, cy: ROW2 },
  { id: 'daily', label: 'Daily Reward', key: null, icon: 'icons/hub/daily_v1', cx: C2, cy: ROW2 },
  { id: 'battlepass', label: 'Battle Pass', key: 'V', icon: 'icons/hub/battlepass_v1', cx: C1, cy: ROW2 },
  // gacha summon (user 2026-10-31 "ทำ icon สุ่มกาชาขึ้นขวามือ ด้านล่างต่อจาก battle pass", picked design 2 of assets/src/gacha_icon)
  { id: 'gacha', label: 'Hero', key: null, icon: 'icons/hub/gacha_v1', cx: C1, cy: ROW3 },
  // WORLD CHAT (user 2026-11-06: "ทำ icon แชทโลก ให้ icon อยู่ ข้างๆ icon สุ่มกาชา", picked design 1 of assets/src/chat_icon): opens game/world_chat.js
  // no red count on it (user 2026-11-06: no chat notifications)
  // user 2026-11-09 "ซ่อนระบบแชทก่อน gm เท่านั้นถึงเห็น": gmOnly (server side: CHAT_GM_ONLY in server/online.mjs)
  { id: 'chat', label: 'แชทโลก', key: null, icon: 'icons/hub/chat_v1', cx: C2, cy: ROW3, gmOnly: true },
  // QILIN RAID EVENT (game/qilin_event.js): only while the raid is open, with the time left under it
  { id: 'sevent', label: 'พบอสูร!', key: null, icon: 'icons/hub/sevent_tiger', cx: C1, cy: ROW3, live: 'sighting' },   // MONSTER SIGHTED (game/monster_sighting.js): first in the column
  { id: 'scome', label: 'อสูรกำลังจะมา', key: null, icon: 'icons/hub/sight_coming', cx: C1, cy: ROW3, live: 'coming' },   // the next MONSTER SIGHTED: counts down until it comes (assets/src/sight_coming)
  { id: 'qevent', label: 'Qilin Raid', key: null, icon: 'icons/hub/qevent_v1', cx: C1, cy: ROW3, live: 'qilin' },
  { id: 'fevent', label: 'Water Army', key: null, icon: 'icons/hub/fevent_v1', cx: C1, cy: ROW3, live: 'fish' },
  { id: 'vevent', label: 'Village Defense', key: null, icon: 'icons/hub/vevent_v1', cx: C1, cy: ROW3, live: 'village' },
  { id: 'wevent', label: 'Storm Army', key: null, icon: 'icons/hub/wevent_v1', cx: C1, cy: ROW3, live: 'whale' },
  { id: 'jevent', label: 'Starry Sea Army', key: null, icon: 'icons/hub/jevent_v1', cx: C1, cy: ROW3, live: 'jelly' },
  { id: 'tevent', label: 'Tiger Army', key: null, icon: 'icons/hub/tevent_v1', cx: C1, cy: ROW3, live: 'tiger' },
  { id: 'mevent', label: 'Monkey Army', key: null, icon: 'icons/hub/mevent_v1', cx: C1, cy: ROW3, live: 'monkey' },
  { id: 'devent', label: 'Dragon Army', key: null, icon: 'icons/hub/devent_v1', cx: C1, cy: ROW3, live: 'dragon' },
  { id: 'pevent', label: 'Panda Army', key: null, icon: 'icons/hub/pevent_v1', cx: C1, cy: ROW3, live: 'panda' },
];
let QE_PARAMS = null;
/** hub.js passes game.params (?qevent=1 test) */
export function setQeParams(p) { QE_PARAMS = p; }
let SIGHT_P = null;   // the camp's profile, set by drawTopIcons; read fresh, so a closed sighting's icon can never be clicked
const shownRaw = (b) => !b.live || (b.live === 'sighting' ? !!sightActive(SIGHT_P) : b.live === 'coming' ? !!sightComing(SIGHT_P) : eventState(b.live, Date.now(), QE_PARAMS).active);
// (memo for a quarter second: the event clocks were read for every icon several times a frame - draw, hover, layout; 2026-11-08 slow tablet)
const SHOWN = new Map(); let shownAt = -1e9;
let GM_ON = false;   // set by drawTopIcons, so a hidden icon can never be clicked
const shown = (b) => {
  if (b.gmOnly) return GM_ON;
  if (!b.live) return true;
  const n = typeof performance !== 'undefined' ? performance.now() : 0;
  if (n - shownAt > 250) { SHOWN.clear(); shownAt = n; }
  let v = SHOWN.get(b); if (v === undefined) { v = shownRaw(b); SHOWN.set(b, v); }
  return v;
};
/** The open events stand in one long column under the gacha icon (user 2026-11-01: "icon อีเว้นให้มาอยู่ใต้กาชา วางเรียงยาวลงมา"). */
function layoutLive() { const L = TOP_ICONS.filter((b) => b.live && shown(b)), gap = L.length > 5 ? 100 : 112; L.forEach((b, i) => { b.cx = i < 6 ? C1 : C2; b.cy = ROW3 + gap * ((i < 6 ? i : i - 6) + 1); }); }   // 6+ open events: closer, from the 7th a second column, so they stay above the bottom bar
export const TOP_TIP_Y = ROW2 + TOP_ICON_R + 50;   // tooltips sit under the cluster
export function topIconRect(b) { const r = b.r || TOP_ICON_R; return { x: b.cx - r, y: b.cy - r, w: r * 2, h: r * 2 }; }
/** Bounding box of the whole cluster (+ BP level pill / tooltip line excluded). */
export function topClusterRect() {
  const rs = TOP_ICONS.map(topIconRect);
  const x = Math.min(...rs.map((r) => r.x)), y = Math.min(...rs.map((r) => r.y));
  return { x, y, w: Math.max(...rs.map((r) => r.x + r.w)) - x, h: Math.max(...rs.map((r) => r.y + r.h)) - y + 16 };
}
/** id of the icon under (x, y) or null (round hit area). */
export function topIconAt(x, y) {
  layoutLive();
  for (const b of TOP_ICONS) if (shown(b) && Math.hypot(x - b.cx, y - b.cy) <= (b.r || TOP_ICON_R) + 4) return b.id;
  return null;
}
/** Red-dot counts per icon for a profile. */
let badgeMemo = null, badgeAt = -1e9, badgeP = null;
export function topBadges(p, now = Date.now()) {
  const n = typeof performance !== 'undefined' ? performance.now() : 0;
  if (badgeMemo && badgeP === p && n - badgeAt < 500) return badgeMemo;   // (half a second: it was counted every frame)
  badgeP = p; badgeAt = n;
  return (badgeMemo = topBadgesRaw(p, now));
}
function topBadgesRaw(p, now) {
  let bp = 0;
  try { bp = countClaimable(p); } catch (e) { /* */ }
  return { battlepass: bp, daily: canClaimDaily(p, now) ? 1 : 0, mail: Math.max(unreadCount(p), unclaimedCount(p)), market: 0, options: 0, gacha: 0, chat: 0, huntbook: p ? hbOf(p).fresh : 0 };
}

/** Draw the cluster. s = the hub scene (profile, hover {top}, t, bpFlash). */
export function drawTopIcons(ctx, s) {
  SIGHT_P = s.profile;
  GM_ON = accountLevel(s.game) === 'gm';
  layoutLive();
  const t = s.t, p = s.profile, hov = s.hover && s.hover.top, badges = topBadges(p);
  for (const b of TOP_ICONS) {
    if (!shown(b)) continue;
    const hot = hov === b.id;
    const sn = b.live === 'sighting' && sightActive(SIGHT_P);   // this monster's own face
    const id = b.id === 'options' ? hubIcon('options') : (sn && (sightRow(SIGHT_P, sn) || {}).icon) || b.icon;
    ctx.save();
    ctx.translate(b.cx, b.cy);
    const k = hot ? 1.1 + Math.sin(t * 8) * 0.015 : 1;
    ctx.scale(k, k);
    if (hot) glow(ctx, 0, 0, TOP_ICON_R * 2, '#ffd23f', 0.4);
    if (b.id === 'battlepass' && ((s.bpFlash || 0) > 0 || badges.battlepass)) glow(ctx, 0, 0, TOP_ICON_R * 1.9, '#c890ff', 0.22 + Math.sin(t * 4) * 0.08);
    if (b.id === 'daily' && badges.daily) glow(ctx, 0, 0, TOP_ICON_R * 1.9, '#ffb84a', 0.2 + Math.sin(t * 4) * 0.08);
    // soft drop shadow so the round icons sit on the painted camp (baked with the icon: once per icon, then a blit)
    const R = b.r || TOP_ICON_R, ir = Math.max(R, TOP_ICON_R);
    bake(ctx, 'ti:' + b.id, id + '|' + R + '|' + (hot ? 1 : 0), -ir, -ir, ir * 2, ir * 2 + 6, (ctx) => {
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(2, TOP_ICON_R * 0.86, TOP_ICON_R * 0.8, TOP_ICON_R * 0.22, 0, 0, Math.PI * 2); ctx.fill();
      icon(ctx, id, 0, 0, R * 2, b.id === 'options' ? 'sun' : 'star', '#ffd23f');
    }, 12);
    ctx.restore();
    if (b.id === 'huntbook') {
      const w = measure(ctx, b.label, 20, 'body', 800) + 22, y = b.cy + b.r + 2;
      ctx.fillStyle = '#5a1008'; roundRect(ctx, b.cx - w / 2, y - 14, w, 28, 14); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#f0cf85'; ctx.stroke();
      text(ctx, b.label, b.cx, y, { size: 20, font: 'body', weight: 800, color: '#fbf0d6', stroke: '#1a0a04', sw: 3 });
      if (badges.huntbook) newDot(ctx, b.cx + b.r * 0.72, b.cy - b.r * 0.72, badges.huntbook, t, 13);
    }
    if (b.live) {
      glow(ctx, b.cx, b.cy, TOP_ICON_R * 2, b.live === 'panda' ? '#7ae05a' : b.live === 'tiger' ? '#ffb04a' : '#ff6a3a', 0.25 + Math.sin(t * 5) * 0.1);
      const st = b.live === 'sighting' ? sightActive(SIGHT_P) : b.live === 'coming' ? null : eventState(b.live, Date.now(), QE_PARAMS), lv = fmtLeft((b.live === 'coming' ? sightComing(SIGHT_P) : st.end) - Date.now()), w = measure(ctx, lv, 18, 'display') + 18, y = b.cy + TOP_ICON_R - 2;
      ctx.fillStyle = '#5a1008'; roundRect(ctx, b.cx - w / 2, y - 12, w, 24, 12); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#ffb070'; ctx.stroke();
      text(ctx, lv, b.cx, y + 1, { size: 18, color: '#ffe27a', stroke: '#1a0a04', sw: 3 });
    }
    if (b.id === 'battlepass') {
      const lv = `Lv ${bpProgress(p).level}`, w = measure(ctx, lv, 18, 'display') + 18, y = b.cy + TOP_ICON_R - 2;
      ctx.fillStyle = '#2a1250'; roundRect(ctx, b.cx - w / 2, y - 12, w, 24, 12); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#d8b4ff'; ctx.stroke();
      text(ctx, lv, b.cx, y + 1, { size: 18, color: '#ffe27a', stroke: '#1a0a24', sw: 3 });
    }
    if (badges[b.id] && b.id !== 'huntbook') {
      if (b.id === 'daily') { newDot(ctx, b.cx + TOP_ICON_R * 0.72, b.cy - TOP_ICON_R * 0.72, '!', t, 13); }
      else newDot(ctx, b.cx + TOP_ICON_R * 0.72, b.cy - TOP_ICON_R * 0.72, badges[b.id], t, 13);
    }
    if (b.key) drawKeys(ctx, [b.key], b.cx - TOP_ICON_R - 6, b.cy - TOP_ICON_R + 2, 17);
  }
  if (hov) {
    const b = TOP_ICONS.find((x) => x.id === hov);
    if (b) tooltip(ctx, b, badges);
  }
}
const TIPS = {
  market: 'Buy and sell with other adventurers',
  options: 'Settings, controls and language',
  mail: 'Letters and gifts',
  daily: 'One gift every day',
  battlepass: 'Season rewards',
  gacha: 'Summon heroes and generals',
  chat: 'คุยกับผู้เล่นทุกคน · ข่าวกาชา บอส และอันดับ 1',
  qevent: 'The qilin army attacks! Fight it (Stamina -1)',
  huntbook: 'บอสทุกตัวที่ล่าได้ ชิ้นส่วน ไอเทมพิเศษ และบัฟถาวร',
  fevent: 'The koi empress and her water army attack! Beware the water prison (Stamina -1)',
  vevent: 'A village child begs for help against the bandits. Will you help? (Stamina -1 if you fight)',
  wevent: 'The cloud whale and its storm army attack! Beware the lightning and the great waves (Stamina -1)',
  jevent: 'The star jelly queen and her starry sea army attack! Beware the falling stars and the supernova (Stamina -1)',
  scome: 'เมื่อถึงเวลา อสูรจะปรากฏตัวและขึ้นหน้าต่างแจ้งเอง',
  sevent: 'อสูรจะหนีไปเมื่อหมดเวลา หรือเมื่อถูกปราบ (ใช้ Stamina 1)',
  tevent: 'The tiger army attacks! Fight it (Stamina -1)',
  mevent: 'The monkey army attacks! Fight it (Stamina -1)',
  devent: 'The dragon army attacks! A hard fight (Stamina -1)',
  pevent: 'The panda army comes down the mountain! Fight it (Stamina -1)',
};
function tooltip(ctx, b, badges) {
  const title = b.label, sub = b.id === 'daily' && badges.daily ? 'Ready to claim!' : b.id === 'mail' && badges.mail ? `${badges.mail} new` : TIPS[b.id];
  const tw = measure(ctx, title, 24, 'body', 900), sw = measure(ctx, sub, 18, 'body', 700);
  const kw = b.key ? keysWidth(ctx, [b.key], 20) + 10 : 0;
  const w = Math.max(tw + kw, sw) + 32, h = 64;
  const x = Math.min(1910 - w, Math.max(10, b.cx - w / 2)), y = Math.max(TOP_TIP_Y, b.cy + TOP_ICON_R + 50) - h / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(16,8,6,0.88)'; roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffd23f'; ctx.stroke();
  // little arrow up to the icon
  ctx.fillStyle = 'rgba(16,8,6,0.88)'; ctx.beginPath(); ctx.moveTo(b.cx - 9, y); ctx.lineTo(b.cx, y - 10); ctx.lineTo(b.cx + 9, y); ctx.closePath(); ctx.fill();
  if (b.key) drawKeys(ctx, [b.key], x + 16, y + 22, 20);
  text(ctx, title, x + 16 + kw, y + 22, { size: 24, font: 'body', weight: 900, color: '#fff3c4', sw: 0, align: 'left' });
  text(ctx, sub, x + 16, y + 46, { size: 18, font: 'body', weight: 700, color: '#e6d4ab', sw: 0, align: 'left' });
  ctx.restore();
}
