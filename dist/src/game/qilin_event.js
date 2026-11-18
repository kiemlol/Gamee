// QILIN RAID EVENT (user 2026-11-01: "ออกแบบระบบ ทำ icon ให้เลือก 5 แบบ เป็น event เมื่อถึงวันเวลาที่กำหนด อีเว้นจะเด้งขึ้นมาที่ผู้เล่นทุกคน
// เมื่อกดเข้าไปจะเจอกับกองทัพศัตรูเช่น สู้กับกิเลน ทดลองทำเลย สู้เสีย stamina ปกติ -1").
// The schedule is set in หลังบ้าน (Rules tab, group 'Qilin Raid event': data/config.js GAME_RULES qilinEvent*), the same clock for every
// player: day (-1 = every day, 0 = Sunday .. 6 = Saturday) + hour:minute (local time) + length in minutes. While it is open:
//   - the camp shows the event icon (hub_topicons.js 'qevent') with a countdown, and pops up the raid notice once per window (hub.js);
//   - "เข้าสู้" = the army fights a qilin army (march.js levels qe<n>: the qilin-hunt waves + a baby-qilin boss), Stamina -1 like any
//     battle (profile.js stampRun), the loot goes into the save (qilin_hunt.js installQilinDrops 'qilin', profile.huntBags.qilin).
// ?qevent=1 forces the event open (test), ?qevent=0 closed.
import { GAME_RULES } from '../data/config.js';
import { rng } from '../core/math.js';
// march.js / profile.js are loaded only when the fight starts (startQilinEvent): this file is imported by the camp UI very early,
// and a static import of march.js there made a circular import that stopped the game from booting.

// PANDA EVENT (user 2026-11-01): the same system, its own schedule (GAME_RULES pandaEvent*), levels pe<n>, ?pevent=1 forces it (test).
export const EVENTS = {
  qilin: { id: 'qilin', rule: 'qilinEvent', param: 'qevent', seen: 'qeSeen', hour: 20, title: 'กองทัพกิเลนบุก!', text: 'ฝูงกิเลนบุกเข้ามาแล้ว! ยกทัพออกไปต้านไว้ ล่าชิ้นส่วนกิเลนและสมบัติ', icon: 'icons/hub/qevent_v1', glow: '#ff5a2a', levels: /^qe\d+$/, fallback: 'qe1' },
  tiger: { id: 'tiger', rule: 'tigerEvent', param: 'tevent', seen: 'teSeen', hour: 16, title: 'กองทัพเสือบุก!', text: 'ไป๋หู่ขุนพลเสือขาวนำฝูงเสือลงจากภูเขา! ยกทัพออกไปสู้ เก็บวัตถุดิบทำชุดพยัคฆ์', icon: 'icons/hub/tevent_v1', glow: '#ff9a3a', levels: /^te\d+$/, fallback: 'te17' },
  fish: { id: 'fish', rule: 'fishEvent', param: 'fevent', seen: 'feSeen', hour: 14, title: 'กองทัพปลาบุก!', text: 'จักรพรรดินีปลาคาร์ปบัวนำฝูงปลาลอยน้ำมา ระวังคุกน้ำ โดนขังแล้วขยับไม่ได้นานมาก! ยกทัพออกไปสู้ เก็บไข่มุกน้ำตก', icon: 'icons/hub/fevent_v1', glow: '#6fd8ff', levels: /^fe\d+$/, fallback: 'fe17' },
  whale: { id: 'whale', rule: 'whaleEvent', param: 'wevent', seen: 'weSeen', hour: 10, title: 'กองทัพวาฬเมฆบุก!', text: 'วาฬเมฆนิมบูโลพาฝูงสัตว์พายุลอยลงจากฟ้า ระวังสายฟ้าฟาดและคลื่นยักษ์! ยกทัพออกไปสู้ เก็บขนนกพายุ', icon: 'icons/hub/wevent_v1', glow: '#ffe07a', levels: /^we\d+$/, fallback: 'we17' },
  jelly: { id: 'jelly', rule: 'jellyEvent', param: 'jevent', seen: 'jeSeen', hour: 22, title: 'กองทัพทะเลดาวบุก!', text: 'ราชินีแมงกะพรุนดาวลูเมดูซ่าพาฝูงสัตว์ทะเลดาวลอยมา ระวังดาวตกและซูเปอร์โนวา! ยกทัพออกไปสู้ ศึกนี้โหดมาก', icon: 'icons/hub/jevent_v1', glow: '#b98aff', levels: /^je\d+$/, fallback: 'je17' },
  monkey: { id: 'monkey', rule: 'monkeyEvent', param: 'mevent', seen: 'meSeen', hour: 9, title: 'กองทัพลิงบุก!', text: 'ฝูงลิงถ้ำน้ำตกบุกลงมา ไม่รู้ว่าจ่าฝูงตัวไหนนำทัพ! ยกทัพออกไปสู้ เก็บวัตถุดิบจากถ้ำน้ำตก', icon: 'icons/hub/mevent_v1', glow: '#ffc83a', levels: /^me\d+$/, fallback: 'me26' },
  dragon: { id: 'dragon', rule: 'dragonEvent', param: 'devent', seen: 'deSeen', hour: 18, title: 'กองทัพมังกรบุก!', text: 'มังกรห้าสีเหาะลงมาพร้อมกองทัพ! ยกทัพออกไปสู้ ระวังนะ ศึกนี้หนักกว่าอีเว้นอื่น', icon: 'icons/hub/devent_v1', glow: '#5ae0a0', levels: /^dh_/, fallback: 'dh_dr_boss' },
  village: { id: 'village', rule: 'villageEvent', param: 'vevent', seen: 'veSeen', hour: 17, title: 'โจรบุกหมู่บ้าน!', text: 'เด็กชาวบ้านวิ่งมาขอความช่วยเหลือ! จะช่วยหรือไม่ ท่านเป็นคนตัดสิน', icon: 'icons/hub/vevent_v1', glow: '#ffb04a', levels: /^ve\d+$/, fallback: 've26' },
  panda: { id: 'panda', rule: 'pandaEvent', param: 'pevent', seen: 'peSeen', hour: 12, title: 'กองทัพแพนด้าลงเขา!', text: 'ปรมาจารย์แพนด้าพาฝูงลงจากเขาง้อไบ๊! ยกทัพออกไปสู้ เก็บวัตถุดิบทำชุดปรมาจารย์แพนด้า', icon: 'icons/hub/pevent_v1', glow: '#7ae05a', levels: /^pe\d+$/, fallback: 'pe17' },
};
export const EVENT_IDS = Object.keys(EVENTS).filter((k) => k !== 'village' && k !== 'tiger');   // tiger: taken out (user 2026-11-05: "เอาอีเว้นเสือออกเลย"), ?tevent=1 still opens it for work;   // the village event is parked (user 2026-11-03: "เอาระบบนี้ออกก่อน ยังไม่ใช้ในเกม ต้องปรับแก้"): no popup, no icon; ?vevent=1 still opens it for work
const FORCE_START = Date.now() - 60000;
const R = (k, d) => (GAME_RULES[k] == null ? d : GAME_RULES[k]);
/** -> { active, start, end, next } (ms timestamps). next = the next opening when closed. */
export function eventState(kind, now = Date.now(), params = null) {
  const E = EVENTS[kind], force = params && params[E.param], K = E.rule;
  const day = R(K + 'Day', -1), hh = R(K + 'Hour', E.hour), mm = R(K + 'Minute', 0), len = Math.max(1, R(K + 'Mins', 60)) * 60000;
  if (force === '1' || force === 1) { const s = FORCE_START; return { active: true, start: s, end: s + len, next: s }; }   // one fixed test opening per page load (a moving start re-opened the popup every second)
  if (!R(K + 'On', true) || force === '0' || force === 0) return { active: false, start: 0, end: 0, next: 0 };
  // ALL EVENTS WINDOW (user 2026-11-03: "เปิดอีเว้นทุกตัวให้หน่อย ตั้งไว้ 7 วันเลย"): one opening for every event, then all close. GAME_RULES.eventAllDays 0 = off, the normal schedules below.
  const wd = R('eventAllDays', 0);
  if (wd > 0) {
    const dd = R('eventAllDate', 0), ws = new Date(Math.floor(dd / 10000), Math.floor(dd / 100) % 100 - 1, dd % 100, R('eventAllHour', 0)).getTime(), we = ws + wd * 86400000;
    if (now >= ws && now < we) return { active: true, start: ws, end: we, next: ws };
    if (now >= we) return { active: false, start: 0, end: 0, next: 0 };
  }
  const base = new Date(now); base.setHours(hh, mm, 0, 0);
  for (let k = -7; k <= 7; k++) {   // the opening around now (yesterday's may still run past midnight)
    const s = new Date(base.getTime()); s.setDate(base.getDate() + k);
    if (day >= 0 && s.getDay() !== day) continue;
    const st = s.getTime();
    if (now >= st && now < st + len) return { active: true, start: st, end: st + len, next: st };
    if (st > now) return { active: false, start: 0, end: 0, next: st };
  }
  return { active: false, start: 0, end: 0, next: 0 };
}
export const qeState = (now = Date.now(), params = null) => eventState('qilin', now, params);
export function fmtLeft(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`;
}
/** The popup shows once per opening (per profile, kept in the save). */
export function popupDue(kind, p, st) { return !!(p && st.active && (p[EVENTS[kind].seen] || 0) !== st.start); }
export function popupSeen(kind, game, p, st) { if (p) { p[EVENTS[kind].seen] = st.start; if (game.persist) game.persist(); } }

/** Start the event fight with the camp army. -> null on success, else a Thai message to show. */
export async function startEvent(kind, game, from = 'hub') {
  const { MARCH_LEVELS, armyParty, startMarch, BT_POOL } = await import('./march.js');
  const { activeProfile, canAdventure, staminaNextMs } = await import('./profile.js');
  const E = EVENTS[kind], st = eventState(kind, Date.now(), game.params);
  if (!st.active) return 'อีเวนต์ปิดแล้ว';
  const p = activeProfile(game);
  if (p && !canAdventure(game, p)) {
    const s = Math.ceil(staminaNextMs(p) / 1000);
    return `Stamina หมด · +1 ใน ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }
  const players = armyParty(game);
  if (!players.length) return 'ยังไม่มีทัพ';
  const ids = Object.keys(MARCH_LEVELS).filter((k) => E.levels.test(k) && (kind !== 'qilin' || BT_POOL.includes(+k.slice(2))));
  game.lobby = players; game.lobbySummons = []; game.lobbyFrom = from;
  startMarch(game, players, ids.length ? rng.pick(ids) : E.fallback, 'day');
  if (game.run) game.run.eventKind = kind;
  return null;
}
/** The camp's start button: the village event opens its story first (scenes/villagestory.js, the same checks), the others go straight to the fight. */
export async function startEventStory(kind, game, from = 'hub') {
  if (kind !== 'village') return startEvent(kind, game, from);
  const { armyParty } = await import('./march.js');
  const { activeProfile, canAdventure, staminaNextMs } = await import('./profile.js');
  if (!eventState(kind, Date.now(), game.params).active) return 'อีเวนต์ปิดแล้ว';
  const p = activeProfile(game);
  if (p && !canAdventure(game, p)) { const s = Math.ceil(staminaNextMs(p) / 1000); return `Stamina หมด · +1 ใน ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
  if (!armyParty(game).length) return 'ยังไม่มีทัพ';
  game.goto('villagestory', { from }, 'fade');
  return null;
}
/** A hunt started from the Hunt Book (same Stamina and army checks as an event). -> an error text or null */
export async function startHunt(level, game, from = 'hub') {
  const { MARCH_LEVELS, armyParty, startMarch, nhRandom } = await import('./march.js');
  const { activeProfile, canAdventure, staminaNextMs } = await import('./profile.js');
  const p = activeProfile(game);
  level = nhRandom(level);
  if (!MARCH_LEVELS[level]) return 'ไม่พบด่านนี้';
  if (p && !canAdventure(game, p)) { const s = Math.ceil(staminaNextMs(p) / 1000); return `Stamina หมด · +1 ใน ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
  const players = armyParty(game);
  if (!players.length) return 'ยังไม่มีทัพ';
  game.lobby = players; game.lobbySummons = []; game.lobbyFrom = from;
  startMarch(game, players, level, 'day');
  if (game.run) game.run.eventKind = 'hunt';   // AUTO stops after this one fight (game/autoplay.js)
  return null;
}
export const startQilinEvent = (game, from) => startEvent('qilin', game, from);
