// PREMIUM ACCOUNT (user 2026-11-04: "ทำระบบ พีเมี่ยม ... ซื้อบัญชีพีเมี่ยมรายเดือน จะมารับบัปพลังจาก npc ตัวนี้ได้ก่อนไปสู้ ... รับได้ วันละ 3 ครั้ง ครั้งนึงจะอยู่ 3 ชั่วโมง และกดรับการเติมพลังงานได้ 2 ครั้ง stanamina+20 AT+20").
// Jinli the fish seller (scenes/hub_premium.js) gives both. Save: profile.premium {until, buffUntil, day, buffs, refills}. Numbers: GAME_RULES premium* (หลังบ้าน group "Premium"). The buff = every main stat of every general + premiumBuffMain, counted like spent points (mtw/hero_sheet.js sheetStats). Not in PvP (user: "ใช้ใน pvp ไม่ได้"): the team upload runs inside withoutPremium and the server drops the field. World Boss yes (user: "ให้ใช้ได้"): build.premiumMain, kept by cleanBuild with opts.premium.
// Pure: no profile / inventory imports here, the paying actions are in game/premium_act.js.
import { GAME_RULES } from '../data/config.js';

const R = (k, d) => (GAME_RULES[k] == null ? d : GAME_RULES[k]);
export const premiumPrice = () => R('premiumStars', 100);
export const premiumDays = () => R('premiumDays', 30);
export const premiumBuffsPerDay = () => R('premiumBuffsPerDay', 3);
export const premiumBuffHours = () => R('premiumBuffHours', 3);
export const premiumBuffMain = () => R('premiumBuffMain', 10);
export const premiumRefillsPerDay = () => R('premiumRefillsPerDay', 2);
export const premiumRefillStamina = () => R('premiumRefillStamina', 20);
export const premiumRefillAt = () => R('premiumRefillAt', 20);
const dayKey = (now) => { const d = new Date(now); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

/** The save record, with today's counters reset on a new day. */
export function premiumOf(p, now = Date.now()) {
  const P = p.premium && typeof p.premium === 'object' ? p.premium : (p.premium = {});
  P.until = +P.until || 0; P.buffUntil = +P.buffUntil || 0;
  const k = dayKey(now);
  if (P.day !== k) { P.day = k; P.buffs = 0; P.refills = 0; }
  P.buffs = Math.max(0, Math.floor(+P.buffs || 0)); P.refills = Math.max(0, Math.floor(+P.refills || 0));
  return P;
}
export const isPremium = (p, now = Date.now()) => !!p && +(p.premium && p.premium.until) > now;
export const premiumLeftMs = (p, now = Date.now()) => Math.max(0, (+(p && p.premium && p.premium.until) || 0) - now);
export const buffLeftMs = (p, now = Date.now()) => Math.max(0, (+(p && p.premium && p.premium.buffUntil) || 0) - now);
export const buffsLeft = (p, now = Date.now()) => Math.max(0, premiumBuffsPerDay() - premiumOf(p, now).buffs);
export const refillsLeft = (p, now = Date.now()) => Math.max(0, premiumRefillsPerDay() - premiumOf(p, now).refills);

/** Take the buff. -> {ok, msg} */
export function takeBuff(p, now = Date.now()) {
  if (!isPremium(p, now)) return { ok: false, msg: 'ต้องเป็นบัญชีพรีเมียมก่อน' };
  if (buffLeftMs(p, now) > 0) return { ok: false, msg: 'พรยังอยู่ รอให้หมดก่อนค่อยรับใหม่' };
  if (buffsLeft(p, now) <= 0) return { ok: false, msg: 'วันนี้รับพรครบแล้ว' };
  const P = premiumOf(p, now); P.buffs++; P.buffUntil = now + premiumBuffHours() * 3600000;
  return { ok: true };
}
let off = 0;
/** Runs fn with the buff switched off (the PvP team upload). */
export function withoutPremium(fn) { off++; try { return fn(); } finally { off--; } }
/** What the buff adds to each main stat right now. */
/** Jinli's buff as an icon for the boost rows (user 2026-11-06: "ให้มี icon บอกด้วยว่าบัฟอยู่ ให้เหมือนกดใช้ยาบัฟ"): [] when it is not on. */
export const premiumBuffIcons = (p, now = Date.now()) => (buffLeftMs(p, now) > 0 ? [{ id: 'premium', name: 'Premium buff', icon: 'ui/premium_buff', color: '#ffd23f', short: `+${premiumBuffMain()} main stats` }] : []);
export const premiumMainBonus = (p, now = Date.now()) => (!off && buffLeftMs(p, now) > 0 ? premiumBuffMain() : 0);
