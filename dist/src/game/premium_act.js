// PREMIUM: the actions that touch the wallet and the energy bars (rules + save: game/premium.js).
import { addStamina, spendStars } from './profile.js';
import { addAt } from './atpower.js';
import { premiumOf, premiumPrice, premiumDays, isPremium, refillsLeft, premiumRefillStamina, premiumRefillAt } from './premium.js';

/** Buy or extend one month with Star Tokens: a month still running is added to. -> {ok, msg} */
export function buyPremium(p, now = Date.now()) {
  const price = premiumPrice();
  if ((+p.stars || 0) < price) return { ok: false, msg: `Star Token ไม่พอ ต้องใช้ ${price}` };
  spendStars(p, price);
  const P = premiumOf(p, now);
  P.until = Math.max(P.until, now) + premiumDays() * 86400000;
  return { ok: true };
}
/** Stamina + ATpower refill. -> {ok, msg} */
export function takeRefill(p, now = Date.now()) {
  if (!isPremium(p, now)) return { ok: false, msg: 'ต้องเป็นบัญชีพรีเมียมก่อน' };
  if (refillsLeft(p, now) <= 0) return { ok: false, msg: 'วันนี้รับเติมพลังครบแล้ว' };
  premiumOf(p, now).refills++;
  addStamina(p, premiumRefillStamina()); addAt(p, premiumRefillAt());
  return { ok: true };
}
