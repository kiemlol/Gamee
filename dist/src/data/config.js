// Shared tunables (GDD numbers). Pure data — import freely.

// V4.3 party size: ONE source of truth. Everything that used to say "4 heroes" (lobby columns, colours, run slots,
// quickStart, monster count / boss HP / capture speed tables, HUD panels, votes, results, rest seats...) derives from
// MAX_PARTY. Raise or lower it here (1..16); slots past the 8 hand-picked colours get generated hues.
/** TEST MODE (2026-10-16, user request "unlock everything to test"): every hero is playable for every adventurer
 *  (Battle Pass + Explore heroes). Set false to restore the normal unlock rules; saved unlocks are untouched. */
export const TEST_UNLOCK_ALL_HEROES = false;
/** TEST GRANT (user 2026-10-21 "add Lu Bu to test"): heroes given ONCE to every local adventurer when the save loads
 *  (game/profile.js applyTestGrants: grantHero = owned + a Common starter weapon), remembered in profile.testGranted so a
 *  hero is never granted twice; nothing is ever taken away. Players without it still buy the hero in MyBook. Empty the
 *  list to stop granting (already granted heroes stay owned). */
export const TEST_GRANT_HEROES = [];   // was ['lubu'] - Lu Bu is out of the game for now (data/heroes.js DISABLED_HEROES)
/** TEST LOAN (user 2026-10-31: "แจกตัวละครที่ทำวันนี้ให้ผู้เล่นทุกคนทดสอบ แล้วค่อยเอาคืนทีหลัง"): lent to every adventurer for
 *  testing; set to [] to take them back. ให้ยืมทดสอบ - ลบรายชื่อออก (หรือใส่ []) = เอาคืนจากผู้เล่นทุกคนตอนโหลดเซฟครั้งถัดไป.
 *  game/profile.js applyTestLoans: a hero the adventurer did NOT own is granted (grantHero) and remembered in profile.testLoaned;
 *  an id dropped from this list is taken back (owned list, army / camp / PvP / WB picks, prison guards, selected hero) - its
 *  gear goes back to the bag. Heroes the player owned before, or got for real while loaned (story join, MyBook...), are kept. */
export const TEST_LOAN_HEROES = [];   // loan ENDED (user 2026-10-31 "เลิกแจกตัวละครที่ทำทั้งหมดวันนี้"): was the 20 heroes of 2026-10-31; each profile gives back its p.testLoaned heroes on next load
/** GIFT LETTER (user 2026-10-31: "แจกขุนพล SSR ของวันนี้ในเมล ... เฉพาะนักผจญภัยที่สร้างวันนี้หรือก่อนหน้า"): the mail gift
 *  'gift_ssr_20261031' (game/mail.js GIFT_LETTERS: the 20 SSR generals in one letter) goes only to adventurers whose
 *  profile.createdAt is on / before this moment - end of 2026-10-31 Thailand time (UTC+7). Adventurers made later never get it.
 *  Old saves that had no createdAt are marked createdAtLegacy (game/profile.js fixProfile) and count as old = eligible. */
export const GIFT_SSR_CUTOFF = '2026-10-31T23:59:59+07:00';
export const MAX_PARTY = 15;   // MYTEAM army (user 2026-10-24: "ยกเลิกที่ลงได้ 8 ตัว ... ลงได้ 9 หรือมากสุด 15 ตัว"): 3 armies x 5 seats (was 8)
/** Panels in the top-left HUD stack (H1..H4); party members past this go in a row along the bottom of the screen. */
export const HUD_STACK_N = 4;
// H1 red, H2 blue, H3 green, H4 yellow, H5 orange, H6 pink, H7 purple, H8 dark blue
const BASE_COLORS = ['#ff4d4d', '#3fa9ff', '#4ee36a', '#ffd23f', '#ff8c2a', '#ff6fb5', '#a066ff', '#2b4cc8'];
const BASE_DARK = ['#8a1c1c', '#14508c', '#1d7a33', '#94700c', '#8a420c', '#8c2458', '#4a2490', '#121f5c'];
const BASE_LIGHT = ['#ff9a8a', '#9fd4ff', '#a8f5b4', '#ffe88a', '#ffc28a', '#ffb3d8', '#cfb0ff', '#8fa6ff'];
/** Generated colour for slot i >= 8 (golden-angle hues), l = lightness 0..1. */
function genColor(i, l) {
  const h = ((i * 137.508) % 360) / 360, s = 0.75;
  const f = (n) => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
  return '#' + [f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, '0')).join('');
}
const colorList = (base, l) => Array.from({ length: Math.max(MAX_PARTY, base.length) }, (_, i) => base[i] || genColor(i, l));
export const PLAYER_COLORS = colorList(BASE_COLORS, 0.6);
export const PLAYER_DARK = colorList(BASE_DARK, 0.25);
export const PLAYER_LIGHT = colorList(BASE_LIGHT, 0.8);
/** Colour of party slot / colour index i (wraps, never undefined). */
export const partyColor = (i) => PLAYER_COLORS[(((i | 0) % PLAYER_COLORS.length) + PLAYER_COLORS.length) % PLAYER_COLORS.length];
export const partyDark = (i) => PLAYER_DARK[(((i | 0) % PLAYER_DARK.length) + PLAYER_DARK.length) % PLAYER_DARK.length];
export const partyLight = (i) => PLAYER_LIGHT[(((i | 0) % PLAYER_LIGHT.length) + PLAYER_LIGHT.length) % PLAYER_LIGHT.length];
/** Most humans that can join at once (kb1, kb2 + 4 gamepads); the other seats are CPU allies. */
export const MAX_HUMANS = 6;
/** Game rules / developer feature switches (user 2026-10-20). A LIVE object: the Balance Editor ("ปรับแต่ง", Rules tab ->
 *  balance_overrides.json `rules`) patches it at page load (data/overrides.js), so read it through partyBase() /
 *  autoplayEnabled(), never copy the numbers at import time. Edit the defaults here.
 *   partyBase: heroes an adventurer may take into LOADOUTS, the adventurer included (user 2026-10-20: "เริ่มต้นมา จะให้ผู้เล่น
 *     พาขุนพลเข้า loadouts ได้มากสุดแค่ 3 ตัวเท่านั้น รวมผู้เล่น ตัวที่ 4 ถึง 8 ต้องใช้ค่า LDS"): each whole point of the
 *     adventurer's LDS opens one more party column, up to MAX_PARTY (game/profile.js partySlots, scenes/lobby.js partyCap).
 *   autoplay: the AUTO adventure feature (game/autoplay.js, Premium members only). false = gone everywhere (no button, Z does
 *     nothing, never runs). A developer switch, NOT a player option (user 2026-10-20).
 *   dropRate: multiplier on ITEM drops in Adventure runs (user 2026-10-20: "ของดรอปในโหมด adventure ลดลงครึ่งนึง ใส่ไปในกฎ"):
 *     won-room loot (chance to drop anything, treasure chests too; the 3-per-act / 9-per-run caps scale too: items.lootCaps), the boss Blacksmith scrolls, Heat Gauntlet bonus loot and
 *     Balance-Editor monster drop lists. Not Sun / Star / Silver Tokens, EXP, Battle Pass XP, quests, the victory potion;
 *     not Explore / PvP / Training. Read through adventureDropRate() (items.runDropRate(run) adds the mode check). */
/** ARMY LINE BUFFS (user 2026-10-30: "ทัพหน้าได้ พลังกันกายภาพและเวท 10% ทัพกลางได้ โจมตีกายภาพและเวท 10% ทัพหลังได้ Critical+10"), fixed per line:
 *  front def = +10% Armor and M.Def (combat.js), mid atk = +10% physical and magic damage (combat.js), back crit = +10 Critical (0.1 chance). */
export const LINE_BUFF = { front: { def: 0.1 }, mid: { atk: 0.1 }, back: { crit: 0.1 } };
export const GAME_RULES = { eventDropRate: 0.5,   // event loot x this (Panda + Qilin events; user 2026-11-01: "ดันอีเว้นปรับของดรอปลงครึ่งนึง เยอะไป"), the boss part always drops
  heroEarnPerDay: 5, itemEarnScale: 0.2,   // new generals a day outside gacha + letters; x the daily item allowance (server/online.mjs ledger)
  maxAdventurers: 1,   // characters a player may create (user 2026-11-05: "สร้างได้แค่ตัวเดียวก่อน ปิดเอาไว้"); ones made before stay
  fightBudgetScale: 1, staminaGiftPerDay: 60, expEarnPerDay: 3000,   // rewards a ticket pays for (x), Stamina a day outside the clock (premium, potions), EXP a day outside fights
  goldEarnPerDay: 20000, silverEarnPerDay: 5000,   // the same for Gold and Silver Tokens
  starEarnPerDay: 30,   // Star Tokens a day an account may earn outside letters (server/online.mjs wallet)
  huntDaily: 3, huntDailyPremium: 5,   // hunts from the Hunt Book, per boss per day
  huntPartChance: 0.15, huntPartPity: 20,   // parts easier (user 2026-11-07 "ปรับให้ชิ้นส่วนบอสทั้ง 4 อันดรอปง่ายขึ้นหน่อย"): was 0.06 / 40
  huntRelicChance: 0.01, huntRelicPity: 300, huntPetChance: 0.01, huntPetPity: 300, relicSkillCd: 30, petSkillCd: 30, petSkillDmg: 30, huntPartCost: 10, huntBuffMul: 1,   // HUNT BOOK (game/hunt_book.js); the two chances also x runDropRate
  tigerEventOn: false, tigerEventDay: -1, tigerEventHour: 16, tigerEventMinute: 0, tigerEventMins: 1440,   // TIGER EVENT schedule (game/qilin_event.js)
  weakPointDmg: 1.3, weakPointBreak: 0.1, weakPointStun: 2.5, weakPointOpen: 0.25,   // the event bosses' glowing weak point (game/boss_weak.js)
  bossRageDmg: 2, bossRageTough: 1.5,   // every boss that enrages: hits this much harder, takes hits divided by this (game/boss_rage.js, user 2026-11-05)
  eventBossHpMul: 2, eventBossDmgMul: 2,   // event bosses, on top of each level's bossHpK / bossDmgK (game/march.js); Hunt Book fights are not events
  huntBossDmgMul: 1.3,   // every beast boss hits this much harder (user 2026-11-02: "ปรับให้บอสทุกตัวตีแรงขึ้นอีก"; game/march.js)
  eventAllDate: 20261101, eventAllHour: 15, eventAllDays: 1,   // (user 2026-11-04: "เอา icon อีเว้นบอส ปิดไปก่อน": this window is in the past, so every event stays closed until the date is changed; it was 20261103 / 15 / 7)  ALL EVENTS WINDOW (game/qilin_event.js): every event open from this date + hour for this many days, then all closed; days 0 = each event's own schedule
  jellyEventOn: true, jellyEventDay: -1, jellyEventHour: 22, jellyEventMinute: 0, jellyEventMins: 1440,   // JELLY EVENT schedule (game/qilin_event.js)
  villageEventOn: false, villageEventDay: -1, villageEventHour: 17, villageEventMinute: 0, villageEventMins: 1440,   // VILLAGE GATE EVENT schedule (game/qilin_event.js)
  traitRerollStars: 50,   // one re-roll of a former job / personality on the hero page (mtw/hero_sheet.js rerollTrait)
  premiumStars: 100, premiumDays: 30, premiumBuffsPerDay: 3, premiumBuffHours: 3, premiumBuffMain: 10, premiumRefillsPerDay: 2, premiumRefillStamina: 20, premiumRefillAt: 20,   // PREMIUM ACCOUNT (game/premium.js, user 2026-11-04)
  sightingClueMin: 3, sightingClueMax: 8, miniNewChance: 0.6, miniT1Hp: 0.7, miniT1Dmg: 0.7, miniHpBase: 0.2, miniHpTierUp: 1.35, miniHpPerLv: 0.1, miniHpPerHero: 0.5, miniDmgBase: 0.048, miniDmgTierUp: 1.3, miniDmgPerLv: 0.06, miniDmgPerHero: 0.08, miniHitLow: 0.35, miniHitFull: 15,   // the 24 minibosses (game/mini_hunt.js); HP x2 and damage x4 since user 2026-11-05
  newsGacha: true, newsBoss: true, newsRank: true,   // WORLD CHAT news lines (user 2026-11-06; server/online.mjs news)
  sightingStage: 5, sightingOn: true, sightingMins: 60, sightingFirstMin: 1, sightingFirstMax: 10, sightingGapMin: 30, sightingGapMax: 90,   // RANDOM EVENTS per player (game/monster_sighting.js)
  whaleEventOn: true, whaleEventDay: -1, whaleEventHour: 10, whaleEventMinute: 0, whaleEventMins: 1440,   // WHALE EVENT schedule (game/qilin_event.js)
  fishEventOn: true, fishEventDay: -1, fishEventHour: 14, fishEventMinute: 0, fishEventMins: 1440,   // FISH EVENT schedule (game/qilin_event.js)
  monkeyEventOn: true, monkeyEventDay: -1, monkeyEventHour: 9, monkeyEventMinute: 0, monkeyEventMins: 1440,   // MONKEY EVENT schedule (game/qilin_event.js)
  dragonEventOn: true, dragonEventDay: -1, dragonEventHour: 18, dragonEventMinute: 0, dragonEventMins: 1440,   // DRAGON EVENT schedule
  pandaEventOn: true, pandaEventDay: -1, pandaEventHour: 12, pandaEventMinute: 0, pandaEventMins: 1440,   // PANDA EVENT schedule (game/qilin_event.js)
  qilinEventOn: true, qilinEventDay: -1, qilinEventHour: 20, qilinEventMinute: 0, qilinEventMins: 1440,   // QILIN RAID EVENT schedule (game/qilin_event.js)
  partyBase: 9, autoplay: true, dropRate: 0.5, storyDropRate: 0.5, storySilverRate: 0.5, jobChangeCost: 50, jobChangeFreeLv: 20,
  gachaPrice1: 100, gachaPrice10: 900, gachaPity: 80,   // GENERAL GACHA (game/gacha.js, user 2026-10-31: 1 pull 100 / 10 pulls 900 Star Tokens; SSR pity)
  gachaMisaDisc1: 1, gachaMisaDisc2: 2, gachaMisaDisc3: 3, gachaMisaDisc4: 5, gachaMisaFreeLv: 0,   // Misa's bond: pull price -% per friendship Lv 1..4; Lv >= gachaMisaFreeLv = one free x1 a day (0 = off)
  duelHpMul: 1.2, duelDodge: 0.45, duelTime: 180,   // duelTime: duel clock in s (march_duel.js; time up -> lower HP% loses, tie -> less damage loses)
    // duelDodge: the champion's chance to dodge a wind-up (march_duel.js duelBrain)   // duel champion HP x (was 3.5; user 2026-10-29: "การดวล ปรับเลือดตัวที่ดวลลง ทำไมเลือดเยอะขนาดนั้น")
  stageHeal: 1, healOrbChance: 0.15, healOrbHp: 20, healOrbEliteHp: 50,   // battle heal (user 2026-10-29): stage clear heals x max HP; kills drop green heal orbs
  coinHeadsChance: 0.5, coinHeadsDealMin: 4, coinHeadsDealMax: 6, coinHeadsPicks: 2, coinTailsRed: 2, coinTailsBlessWeight: 1,
  coinBossHeadsChance: 0.5, coinBossRed: 6, coinBossBless: 2, coinBossHeadsPicks: 1, coinBossTailsBlessWeight: 1, coinReflipMax: 1,
  // WAR MAP capture points + villages (user 2026-10-31, game/war_points.js + game/villages.js; หลังบ้าน Rules tab 'War map towers' / 'Villages')
  wpGuardPower: 1.25, wpGuardHp: 3, wpGuardDmg: 1.2, wpMilitia: 0.6, wpStamina: 5, wpClaimHours: 6, wpClaimCap: 4, wpShieldMin: 60, wpRaidHours: 12, wpRaidChance: 0.3,
  wpVillageGuard: 0.85, wpvStamina: 5, wpvClaimHours: 6, wpvClaimCap: 4,   // the 2 world-map villages (capture points that drop food, user 2026-11-01)
  vSilver: 30, vGoodwill: 10, vGiftMats: 2, vDeliverN: 3 };
/** STORYBOOK BLESSING coin flip (scenes/blessing.js, game/run.js rollCoinBlessing; user 2026-10-21): HEADS (chance
 *  coinHeadsChance) deals a random coinHeadsDealMin..coinHeadsDealMax blessing cards (seeded, user 2026-10-21: 4-6) and a
 *  roulette picks coinHeadsPicks of them; TAILS deals one blessing
 *  in the middle with coinTailsRed red curse cards around it and picks ONE (the blessing weighs coinTailsBlessWeight,
 *  each red card 1 -> default 1/3 each). A TAILS coin spends a Re-flip (run.rerolls) to flip again automatically.
 *  BOSS deck (after an act boss, instead of the old ECLIPSE BARGAIN, user 2026-10-21): coinBossRed red + coinBossBless
 *  blessing cards; HEADS (coinBossHeadsChance) picks coinBossHeadsPicks of the blessings only, TAILS picks ONE of all the
 *  cards (each blessing weighs coinBossTailsBlessWeight, each red card 1).
 *  coinReflipMax: most Re-flips a party may hold at once (user 2026-10-21: "จาก 4 ให้เหลือแค่ 1"); extra ones (Fortune
 *  shrine) wait as run.reflipRefills and top the Re-flip back up after one is spent (game/run.js addReflips). */
export const coinRules = () => {
  const n = (v, lo, hi, d) => { v = +v; return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
  const a = Math.round(n(GAME_RULES.coinHeadsDealMin, 1, 8, 4)), b = Math.round(n(GAME_RULES.coinHeadsDealMax, 1, 8, 6));
  const dealMin = Math.min(a, b), dealMax = Math.max(a, b);
  return { headsChance: n(GAME_RULES.coinHeadsChance, 0, 1, 0.5), dealMin, dealMax, picks: Math.min(dealMin, Math.round(n(GAME_RULES.coinHeadsPicks, 1, 4, 2))),
    red: Math.round(n(GAME_RULES.coinTailsRed, 0, 4, 2)), blessWeight: n(GAME_RULES.coinTailsBlessWeight, 0, 10, 1),
    boss: (() => { const bless = Math.round(n(GAME_RULES.coinBossBless, 1, 4, 2));
      return { headsChance: n(GAME_RULES.coinBossHeadsChance, 0, 1, 0.5), red: Math.round(n(GAME_RULES.coinBossRed, 0, 8, 6)), bless,
        picks: Math.min(bless, Math.round(n(GAME_RULES.coinBossHeadsPicks, 1, 4, 1))), blessWeight: n(GAME_RULES.coinBossTailsBlessWeight, 0, 10, 1) }; })(),
    reflipMax: Math.round(n(GAME_RULES.coinReflipMax, 0, 9, 1)) };
};
/** CHANGE JOB price in Star Tokens (0..9999, GAME_RULES.jobChangeCost; game/job_change.js, user 2026-10-21). */
/** FREE CHANGE JOB below this main-hero level (user 2026-11-01: "ถ้าตัวละครหลักผู้เล่นยังไม่ถึง 20 สามารถเปลี่ยนอาชีพได้ฟรี"); 0 = never free. */
export const jobChangeFreeLv = () => { const v = Math.floor(+GAME_RULES.jobChangeFreeLv); return Number.isFinite(v) ? Math.max(0, Math.min(999, v)) : 20; };
export const jobChangeCost = () => { const v = Math.floor(+GAME_RULES.jobChangeCost); return Number.isFinite(v) ? Math.max(0, Math.min(9999, v)) : 50; };
/** GENERAL GACHA prices in Star Tokens + the SSR pity count (GAME_RULES.gachaPrice1 / gachaPrice10 / gachaPity; game/gacha.js, หลังบ้าน Rules tab). */
export const gachaRules = () => { const n = (v, lo, hi, d) => { v = Math.floor(+v); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
  return { price1: n(GAME_RULES.gachaPrice1, 0, 99999, 100), price10: n(GAME_RULES.gachaPrice10, 0, 99999, 900), pity: n(GAME_RULES.gachaPity, 1, 999, 80),
    // Misa's bond discount (user 2026-10-31: "เมื่อความสัมพันเพิ่มจะได้ลดราคาตั๋วกาชาลง"): % off per friendship level 0..4, + the free daily x1 level
    misaDisc: [0, n(GAME_RULES.gachaMisaDisc1, 0, 90, 1), n(GAME_RULES.gachaMisaDisc2, 0, 90, 2), n(GAME_RULES.gachaMisaDisc3, 0, 90, 3), n(GAME_RULES.gachaMisaDisc4, 0, 90, 5)],
    freeLv: n(GAME_RULES.gachaMisaFreeLv, 0, 4, 0) }; };
/** STORY mode replay drop multiplier (0..2, GAME_RULES.storyDropRate; docs/design/story_territory_worldboss.md §2.6): scales
 *  the material drop chances of a replayed (already cleared) story stage only - never first-clear rewards, tokens or EXP. */
/** STORY (the war-map march / Chapter stages) Silver Token multiplier (0..2, GAME_RULES.storySilverRate; user 2026-11-01:
 *  "ปรับการดรอป silver จากการเล่นเนื้อเรื่องลง 50%"): the Silver Tokens dropped by foes in a story battle and the stage-end Silver. */
export const storySilverRate = () => { const v = +GAME_RULES.storySilverRate; return Number.isFinite(v) ? Math.max(0, Math.min(2, v)) : 0.5; };
export const storyDropRate = () => { const v = +GAME_RULES.storyDropRate; return Number.isFinite(v) ? Math.max(0, Math.min(2, v)) : 0.5; };
/** Adventure item drop multiplier (0..2, GAME_RULES.dropRate; 1 = the V10 loot rules unchanged). */
export const adventureDropRate = () => { const v = +GAME_RULES.dropRate; return Number.isFinite(v) ? Math.max(0, Math.min(2, v)) : 1; };
/** Base party size (1..MAX_PARTY) before LDS: GAME_RULES.partyBase. */
export const partyBase = () => Math.max(1, Math.min(MAX_PARTY, Math.floor(+GAME_RULES.partyBase) || 1));
/** Is the AUTO adventure feature switched on (GAME_RULES.autoplay)? */
export const autoplayEnabled = () => GAME_RULES.autoplay !== false;

// §7 difficulty
export const DIFFICULTY = {
  normal: { id: 'normal', name: 'Normal', hp: 1.0, dmg: 1.0, cycle: 75, startCurses: 0, feathers: 1.0 },
  hard: { id: 'hard', name: 'Hard', hp: 1.35, dmg: 1.2, cycle: 60, startCurses: 1, feathers: 1.5 },
  extreme: { id: 'extreme', name: 'Extreme', hp: 1.7, dmg: 1.45, cycle: 50, startCurses: 2, feathers: 2.0 },
};
export const DIFFICULTY_ORDER = ['normal', 'hard', 'extreme'];

// §4.5 act multipliers (index = act 0..2)
export const ACT_MULT = { hp: [1.0, 1.6, 2.4], dmg: [1.0, 1.3, 1.6] };
// §7 / §4.6 party-size scaling. 1..4 heroes = the hand-tuned tables; every hero past 4 adds PARTY_SCALE.* (V4.3).
export const PARTY_SCALE = {
  count: [0.45, 0.7, 1.0, 1.2], countPer: 0.25,    // monster count multiplier (spawner waves + budget; x2.2 with 8)
  bossHp: [0.5, 0.78, 1.0, 1.2], bossHpPer: 0.25,  // boss HP multiplier (x2.2 with 8)
  eliteHpPer: 0.15,                                // elite HP +15 % per hero past 4 (elites are tuned for 3-4 heroes)
  alivePer: 2,                                     // hard cap on monsters alive (spawner MAX_ALIVE 56) +2 per hero past 4
  pray: [1.4, 1.1, 0.9, 0.75], prayPer: -0.05, prayMin: 0.5,   // seconds to capture a flag with n capturers
};
const partyTable = (base, per, min = -Infinity) => (n) => {
  const k = Math.max(1, Math.round(n) || 1);
  return k <= base.length ? base[k - 1] : Math.max(min, base[base.length - 1] + per * (k - base.length));
};
/** Monster count multiplier for n heroes. */
export const partyCountMul = partyTable(PARTY_SCALE.count, PARTY_SCALE.countPer);
/** Boss HP multiplier for n heroes. */
export const bossHpMul = partyTable(PARTY_SCALE.bossHp, PARTY_SCALE.bossHpPer);
/** Seconds to capture a flag with n heroes holding Interact. */
export const prayTimeFor = partyTable(PARTY_SCALE.pray, PARTY_SCALE.prayPer, PARTY_SCALE.prayMin);
// legacy tables (index = players-1), now MAX_PARTY long
export const PLAYER_COUNT_MULT = Array.from({ length: MAX_PARTY }, (_, i) => +partyCountMul(i + 1).toFixed(2));
export const BOSS_HP_MULT = Array.from({ length: MAX_PARTY }, (_, i) => +bossHpMul(i + 1).toFixed(2));

// §4.1 capture flags (V2: the Light Altars became flags — GDD_V2 §2) / courage (sanity)
export const ALTAR = {
  baseRadius: 380,      // zone radius of a captured flag (full at once; flags give NO light since V2.1)
  minPower: 0.35,       // (V1, unused by flags)
  minRadius: 150,       // (V1, unused by flags)
  prayRange: 130,       // hold Interact within this range to capture / restore Hold
  prayTime: Array.from({ length: MAX_PARTY }, (_, i) => +prayTimeFor(i + 1).toFixed(2)), // seconds with 1..MAX_PARTY capturers (prayTimeFor)
  contestRange: 130,    // an enemy this close pauses the capture ("CONTESTED")
  holdRange: 150,       // monsters this close (and no hero) corrupt a captured flag
  holdDrain: 12,        // Hold lost per second per corrupting monster
  holdDrainMax: 30,     // ... capped
  holdRestore: 55,      // Hold restored per second per hero holding Interact
  holdRegen: 6,         // Hold regained per second while heroes guard it and no monster is near
  decayProgress: 0.35,  // capture progress lost per second when nobody is capturing
  bodyR: 30,            // stone base collision radius
  lightColor: '#ffc870',
};
export const FLAG = ALTAR;
// V2.1 flag types (GDD_V2 §2): fixed per flag, rolled at room build. Effects apply to heroes inside a captured zone.
export const FLAG_ZONE = {
  types: ['green', 'blue', 'red', 'yellow'],
  healPct: 0.01, healEvery: 3,     // GREEN: +1 % max HP every 3 s
  cdMul: 0.7,                      // BLUE: skill / dash cooldowns x0.7 (cooldowns tick 1/0.7 faster)
  redDmg: 1.25,                    // RED: +25 % damage for ranged / magic heroes (attackType != 'melee')
  spiritHp: 0.6, spiritActHp: [1, 1.35, 1.75],   // YELLOW: spirit ally HP = hero base HP x 0.6 x act
};
export const FLAG_COLORS = ['red', 'blue', 'green', 'yellow'];   // props/flag_<name> by player colour index
export const SANITY = {
  max: 100, inLight: 12, outLight: -7, dread: 40,
  nightDrain: -6,       // V2 Courage: drains only at Night / Blood Moon / Eclipse outside flag zones
  dayRegen: 5,          // V2 Courage: regenerates outside flag zones by day / dusk / dawn
  fearHpPerSec: 0.03,   // fraction of max HP per second at 0 courage
  radianceDmg: 1.15, radianceSpeed: 1.10, dreadDmg: 0.85,   // (Rally removed in V2.1 — flag types replace it) / Dread
  lightThreshold: 0.35, // world.isInLight
};
export const COURAGE = SANITY;

// V2 day / night cycle (GDD_V2 §3). grade = multiply tint {color, strength} + screen lift + tinted vignette + sky glow.
// Gameplay keys (missing = 1 / false): heroSpeed, enemySpeed, enemyDmg, enemyHp, featherMul, expMul, drain, wisps.
export const DAYNIGHT = {
  start: { day: 35, dusk: 25, night: 30, bloodmoon: 10 },   // Act 1 rolls Night instead of Blood Moon; rift = eclipse
  fade: 3,              // grade cross-fade (s)
  startOffset: 0.35,    // a room starts up to this fraction into its phase
  bossHpMul: 0.5,       // bosses get half of the Blood Moon HP bonus
  rank: { day: 0, dawn: 0, dusk: 1, night: 2, eclipse: 3, bloodmoon: 4 },
  phases: {
    day: { id: 'day', name: 'Day', icon: 'icons/time_day', dur: 50, next: 'dusk', color: '#ffe2b0', strength: 0, lift: '#fff0d0', liftA: 0.07, vig: 0, sky: '#fff1c8', skyA: 0.16,
      heroSpeed: 1.05, motes: ['#fff1a8', '#ffe07a', '#ffffff'], banner: null, sfx: ['holy', 1.2] },
    dusk: { id: 'dusk', name: 'Dusk', icon: 'icons/time_dusk', dur: 40, next: 'night', color: '#ff9a5c', strength: 0.28, lift: '#40140a', liftA: 0.05, vig: 0.24, sky: '#ffb070', skyA: 0.16,
      enemySpeed: 1.10, featherMul: 1.1, motes: ['#ffcf8a', '#ffb070', '#ffe3b0'], banner: 'THE SUN SETS', bannerColor: '#ffb070', sfx: ['lute', 0.8] },
    night: { id: 'night', name: 'Night', icon: 'icons/time_night', dur: 60, next: 'dawn', color: '#3a4a9a', strength: 0.48, lift: '#1a2a66', liftA: 0.14, vig: 0.2, sky: '#9fb6ff', skyA: 0.12,
      enemyDmg: 1.15, expMul: 1.25, drain: true, wisps: 1, night: true, motes: ['#d8ff8a', '#f2ff9a', '#b4ffb0'], firefly: true, banner: 'NIGHT FALLS', bannerColor: '#9fb6ff', sfx: ['curse', 0.7] },
    dawn: { id: 'dawn', name: 'Dawn', icon: 'icons/time_dusk', dur: 6, next: 'day', color: '#ffb2a0', strength: 0.18, lift: '#ffd8b0', liftA: 0.07, vig: 0.1, sky: '#ffd0a0', skyA: 0.2,
      heroSpeed: 1.05, motes: ['#ffd8b0', '#fff1a8'], banner: 'DAWN BREAKS', bannerColor: '#ffd27a', sfx: ['blessing', 1.1] },
    bloodmoon: { id: 'bloodmoon', name: 'Blood Moon', icon: 'icons/time_bloodmoon', dur: 0, next: null, color: '#a01c2c', strength: 0.5, lift: '#4a0814', liftA: 0.12, vig: 0.28, sky: '#ff5a5a', skyA: 0.14,
      enemyHp: 1.25, enemyDmg: 1.2, enemySpeed: 1.10, featherMul: 2, expMul: 2, drain: true, wisps: 1.5, night: true, motes: ['#ff3a3a', '#ff6a4a', '#c01830'], embers: true,
      banner: 'BLOOD MOON RISES!', bannerColor: '#ff4a5a', sfx: ['boss_roar', 0.6] },
    eclipse: { id: 'eclipse', name: 'Eclipse', icon: 'icons/time_night', dur: 0, next: null, color: '#3a1f6a', strength: 0.55, lift: '#1e0e44', liftA: 0.14, vig: 0.26, sky: '#c8a0ff', skyA: 0.1,
      enemyDmg: 1.15, expMul: 1.25, drain: true, wisps: 1.3, night: true, motes: ['#c8a0ff', '#8a6aff', '#e6d2ff'], banner: 'THE ECLIPSE', bannerColor: '#c8a0ff', sfx: ['thunder', 0.45] },
  },
  dawnHeal: 0.10,       // fraction of max HP healed when dawn breaks (+ Courage refills)
};
// V2 profile level perk — REMOVED in V3 (hero stats replace it); kept exported (0) for old readers
export const LEVEL_PERK = { per: 0, cap: 0 };
// V3 stats & combat (GDD_V3 §2-§3, §6; formulas in src/game/stats.js + combat.js, docs/ARCH.md §9)
/** REAL HERO NUMBERS (user 2026-10-25: "เปลี่ยนสูตรให้ดาเมจที่ตีออกใช้ตัวเลข Damage หน้าฮีโร่ตรงๆ ... ใช้ค่าพลังความเป็นจริงของฮีโร่
 *  แล้วค่อยไปปรับในด่านเอาอีกที"). A hero with a stat sheet (database generals, main jobs) hits for its hero-page Damage (M.Dmg for
 *  magic) x the skill's % (skill base / basic-attack base) - enemy armour (game/combat.js). Every enemy has ENEMY_SCALE x its HP,
 *  armour and heals, and every other hit on an enemy (old heroes, pets, procs) is x ENEMY_SCALE, so the fights keep their length.
 *  This is the ONE knob for the stages (with each stage's power, game/chapter1.js). */
/** THE USER'S BATTLE FORMULA (test, 2026-10-25: "ทดลองเอาใส่เกมและใช้ฐานข้อมูลเดิมของผม"), with the original HeroID numbers:
 *    hit   = round((max(0, Damage x skill% - Armor) + random rand[0]..rand[1]) x multiplier)   (magic: M.Dmg vs M.Def)
 *    crit  = Critical - target Lucky (%), x critMult;  physical: Hit >= Flee -> sure, else max(hitFloor, 100 - (Flee + Miss - Hit)) %
 *    order = Critical -> Block -> Hit/Miss -> damage (a crit skips Block / Miss)
 *  Enemies have no sheet: HP x enemyHp, damage x enemyDmg, armour (data/defense.js) x enemyArmor, Hit by tier. These are the
 *  knobs for the stages (with each stage's power, game/chapter1.js). Old heroes without a sheet keep the old rules. */
export const MTW_FORMULA = { rand: [1, 50], critMult: 1.5, hitFloor: 10, enemyHp: 15, enemyDmg: 25, enemyArmor: 20,
  // enemies have no sheet: their Hit / Flee / Miss / Critical / Lucky / Block / Counter by tier (game/mtw_hit.js)
  enemy: { normal: { Hit: 20, Flee: 5, Miss: 0, Critical: 2, Lucky: 0, Block: 0, Counter: 0 },
    elite: { Hit: 40, Flee: 15, Miss: 0, Critical: 5, Lucky: 5, Block: 5, Counter: 5 },
    boss: { Hit: 60, Flee: 20, Miss: 0, Critical: 8, Lucky: 10, Block: 8, Counter: 8 } },
  dotPct: 0.5, dotBoss: 0.2,
  // STATUS EFFECTS (user's EFFECT sheet 2026-10-25): each hit adds +1 level (max maxLvl) and restarts the dur s timer; every number
  // x the level. hp = % of max HP lost over the dur s (bosses x dotBoss); stun = s of stun per hit; the rest lower those stats.
  // user 2026-10-26: "ทุกสถานะ เป็น หน่วย ไม่ใช่ %" -> every damage-over-time effect is flat HP points (x the level, over dur s), never % of max HP.
  // user 2026-10-26: effects stack up to level 100; flat = HP lost PER SECOND x level (burn Lv1 = -8 HP/s, Block -2; Lv10 = -80 HP/s, Block -20).
  // user 2026-10-26: an effect lasts 10 s; every new hit restarts the 10 s and adds +1 level.
  effects: { dur: 10, maxLvl: 100, list: {
    stun:      { stun: 1 },
    freeze:    { stun: 1, flat: 50, flatTotal: true },   // flat = HP points (not %) lost over the dur s, x the level (user 2026-10-25: "แช่แข็งเสียเลือด 50 หน่วยเท่านั้น")
    bleed:     { flat: 10, Damage: 3, 'M.Dmg': 3 },
    poison:    { flat: 5, Flee: 3 },
    burn:      { flat: 8, Block: 2 },
    paralysis: { flat: 3, Speed: 3 },
    wet:       { flat: 3, Lucky: 3, Counter: 3, Spell: 3 },
    cold:      { flat: 3, Armor: 3, 'M.Def': 3 },
    blind:     { flat: 3, Hit: 3 },
    fear:      { flat: 10, Critical: 2 } } } };   // damage over time: flat HP points x the level over dur s (user 2026-10-26)
export const ENEMY_SCALE = MTW_FORMULA.enemyHp;   // enemy HP / heals x this; every non-sheet hit on an enemy too
export const V3 = {
  powerExp: 1,            // hero hit = base x ((power - monster DEF) / power1) ^ powerExp  (1 = literal linear; user chose literal)
  defRampLevels: 29,      // monster DEF/MDEF = table x act x min(1, (partyLevel - 1) / defRampLevels)
  lvlHp: 0.04,            // monster HP x (1 + lvlHp * (L - 1)), L = party average hero level
  lvlAtk: 1.2,            // monster attack + lvlAtk * (L - 1), x the monster's act / difficulty damage multiplier
  growthFull: 2.0,        // a hero gets the full monster level bonus once its max HP is +200 % over level 1 (less below)
  defEff: 1,              // hero DEF / M.DEF above its level-1 value blocks defEff damage per point (1 = literal; user chose literal)
  minHit: [1, 5],         // DEF >= raw -> random 1..5
  luckyCap: 1.0,          // max lucky-dodge chance (LUCKY 100 = 100 %)
  luckyMagic: 0.5,       // dodge chance multiplier vs MAGIC hits (user 2026-11-01: "Lucky จะหลบเวทได้ 50% เท่านั้น")
  luckyHalf: 1.0,         // dodge chance multiplier vs ranged / skill / magic hits (user 2026-10-31: same as melee - LUCKY 100 = 100 % dodge on every hit type; was 0.5)
  summonReturnHp: 0.5,    // a fallen summon comes back at 50 % HP next room
  summonColor: '#3ad6c8', // teal SUMMON tag / HUD bar
};
// §4.2 health / revive
export const REVIVE = { range: 90, time: 3.0, hpFrac: 0.35, roomWinHpFrac: 0.25, lowHpBubble: 0.3, lowHpCooldown: 12 };
// §4.3 combat
export const COMBAT = {
  critChance: 0.05, critMult: 2,
  // ult charge (user 2026-10-28, plan B: "ชาร์จตามเวลาที่สู้ +5/วิ บวกจากดาเมจ 0.002 ต่อดาเมจ ให้เต็มราว 12–20 วิ"): with the DB-row
  // damage (hundreds-thousands a hit) 0.1 per dmg filled the bar in 0.5-8 s. Now +ultPerFightSec while fighting (a foe within
  // fightRange px, or he hit / was hit in the last fightWindow s; game/player.js) + ultPerDamage per dmg dealt -> full in ~11-20 s.
  ultPerDamage: 0.002,  // +2 per 1000 dmg (was 0.1)
  ultPerFightSec: 5, fightWindow: 3, fightRange: 600,
  ultPerKill: 0.5, ultPerPray: 5, ultMax: 100,   // kill 3 -> 0.5 (2026-10-28): with fast DB-row kills +3 alone filled the bar in ~6 s
  knockDecay: 12,       // knockback velocity decay rate (1/s); displacement ~ force px
  hitstopHeavy: 0.06, hitstopLight: 0.035,
  dotTick: 0.5,
};
export const DASH = { dur: 0.18, speed: 720, cd: 1.1 };
export const AUTO_AIM = { cone: (70 * Math.PI) / 180, range: 700 };
// phone / tablet lock-on (game/player.js updateAim): lock the nearest foe within `range`, keep it until `keep` px, fire by itself within the basic range (at most fireMax)
export const TOUCH_LOCK = { range: 620, keep: 900, fireMax: 640 };

// Hero traits (§4.4) — applied centrally in combat.js / modifiers
export const TRAITS = {
  bram: { id: 'stalwart', name: 'Stalwart', desc: '-15% damage taken', takenMul: 0.85 },
  mira: { id: 'kindling', name: 'Kindling', desc: 'Burning enemies take +15% damage', vsBurning: 1.15 },
  fen: { id: 'swift', name: 'Swift', desc: '+10% move speed', speedMul: 1.1 },
  rosa: { id: 'faithful', name: 'Faithful', desc: 'Captures flags and revives 40% faster', prayMul: 1.4, reviveMul: 1.4 },
  yuki: { id: 'cold_blood', name: 'Cold Blood', desc: 'Chilled enemies take +15% damage', vsChilled: 1.15 },
  gus: { id: 'morale', name: 'Morale', desc: 'Allies within 300 px deal +5% damage', auraRange: 300, auraDmg: 1.05 },
  // V2 heroes (GDD_V2 §1) — numbers for whoever applies them (combat / abilities)
  brakka: { id: 'bloodlust', name: 'Bloodlust', desc: '+1% damage for every 4% HP missing (max +25%)', perMissing: 0.04, dmgPer: 0.01, max: 0.25 },
  sera: { id: 'blazing_heart', name: 'Blazing Heart', desc: 'Her burns deal +30%; immune to chill and slow', burnMul: 1.3, chillImmune: true },
  garrick: { id: 'steady_aim', name: 'Steady Aim', desc: 'After standing still 0.5 s the next shot deals +20% and has +20% crit', still: 0.5, dmgMul: 1.2, crit: 0.2 },
};

// Rooms / map
export const NODE_TYPES = ['battle', 'survive', 'altar', 'elite', 'event', 'rest', 'treasure', 'boss'];
export const MAP_WEIGHTS = { battle: 40, survive: 15, altar: 15, elite: 10, event: 10, rest: 5, treasure: 5 };
export const MAP_COLUMNS = 6;
export const FEATHERS = { battle: 3, survive: 4, altar: 4, elite: 6, boss: 15, event: 5, treasure: 0, rest: 0 };
export const QUEST_HEADINGS = {
  battle: 'Eliminate the Monster', survive: 'Survival', altar: 'Flag Capture', elite: 'Defeat the Mighty Monster',
  boss: 'Defeat the Boss', treasure: 'Treasure', event: 'Nightmare', rest: 'Campfire',
};
export const ROOM = {
  battleWaves: 3, surviveTime: [45, 60], altarCount: 3, waveGap: 2.0,
  spawnMinDist: 300, portalTime: 0.6, winDelay: 2.6, loseDelay: 3.0,
};
export const CURSE_TIMER = 12;          // §6 Eclipse Bargain (curse vote) seconds
export const CURSE_FEATHERS = 5;
export const REROLLS_PER_ACT = 1;

// §9 the camp SHRINE (scenes/grace.js, rules in game/shrine.js).
// The Shrine book has GRACE_PAGES pages of GRACE_MAX levels each. save.grace[id] is the line's TOTAL level (page 1 =
// Lv1-5, page 2 = Lv6-10, ...; a line that starts on page s uses Lv1-5 on page s). save.gracePages = pages unlocked.
//   perPage[p-1] = gain per level while the level sits on page p (softer on later pages); start = first page of the line.
//   per = the page-1 value (old saves / docs).
export const GRACE = {
  grace_vitality: { name: 'Vitality', desc: '+1% max HP', per: 0.01, perPage: [0.01, 0.01, 0.01, 0.01, 0.01], start: 1, icon: 'icons/shrine_vitality' },
  grace_might: { name: 'Might', desc: '+1% damage', per: 0.01, perPage: [0.01, 0.01, 0.01, 0.01, 0.01], start: 1, icon: 'icons/shrine_might' },
  grace_glow: { name: 'Iron Skin', desc: '+1% DEF', per: 0.01, perPage: [0.01, 0.01, 0.01, 0.01, 0.01], start: 1, icon: 'icons/shrine_iron_skin' },   // id kept for saves: was Inner Glow until 2026-11-04
  grace_resolve: { name: 'Spirit Ward', desc: '+1% M.DEF', per: 0.01, perPage: [0.01, 0.01, 0.01, 0.01, 0.01], start: 1, icon: 'icons/shrine_spirit_ward' },   // id kept for saves: was Resolve until 2026-11-04
  grace_bond: { name: 'Bond', desc: '+5% revive speed', per: 0.05, perPage: [0.05, 0.05, 0.05, 0.05, 0.05], start: 1, icon: 'icons/shrine_bond' },
  grace_fortune: { name: 'Fortune', desc: '+1 reroll (Lv1-2), +5% Silver Tokens', per: 0.05, perPage: [0.05, 0.05, 0.05, 0.05, 0.05], start: 1, icon: 'icons/shrine_fortune' },
  // new lines: one opens on each later page and keeps growing on the pages after it
  grace_precision: { name: 'Precision', desc: '+1% critical chance', per: 0.01, perPage: [0, 0.01, 0.01, 0.01, 0.01], start: 2, icon: 'icons/shrine_precision' },
  grace_slayer: { name: 'Slayer', desc: '+3% damage to elites and bosses', per: 0.03, perPage: [0, 0, 0.03, 0.03, 0.03], start: 3, icon: 'icons/shrine_slayer' },
  grace_guardian: { name: 'Guardian', desc: '+1.5% HP per stage', per: 0.015, perPage: [0, 0, 0, 0.015, 0.015], start: 4, icon: 'icons/shrine_guardian' },   // user 2026-11-04: stage clear heals up to 15% max HP at the full 10 levels
  grace_haste: { name: 'Haste', desc: '-2% skill cooldown', per: 0.02, perPage: [0, 0, 0, 0, 0.02], start: 5, icon: 'icons/shrine_haste' },
};
export const GRACE_ORDER = ['grace_vitality', 'grace_might', 'grace_glow', 'grace_resolve', 'grace_bond', 'grace_fortune', 'grace_precision', 'grace_slayer', 'grace_guardian', 'grace_haste'];
export const GRACE_COST = [10, 20, 35, 55, 80];   // page 1 level costs (= GRACE_PAGE_COST[0])
export const GRACE_MAX = 5;                         // levels per page
export const GRACE_PAGES = 5;
// (user 2026-11-04: page 2-5 level prices x5, "เช่น 50*5=250"; page 1 unchanged. Unlocks 1500 / 5000 / 10000 / 25000.)
export const GRACE_PAGE_COST = [GRACE_COST, [250, 300, 350, 425, 500], [450, 525, 600, 700, 800], [650, 750, 875, 1000, 1150], [900, 1050, 1200, 1375, 1575]];
export const GRACE_UNLOCK = [0, 1500, 5000, 10000, 25000];   // one-time Silver Token price to open page p (index p-1)
export const GRACE_PAGE_NAMES = ['Dawn', 'Silver Moon', 'Starfall', 'Eclipse', 'Radiance'];
export const GRACE_FORTUNE_REROLLS = [1, 2, 10, 20];       // Fortune levels that each give +1 reroll per act

// Rendering
export const AMBIENT = { forest: 0.80, castle: 0.84, rift: 0.88, camp: 0.55, boss: 0.86 };
export const DARK_COLOR = '#0b0717';
export const SIZES = { hero: 110, monster: [90, 130], elite: 180, boss: [300, 380] };
export const WORLD_SCALE = 1.5; // bg (1536x1024) -> world px (2304x1536)

// Title attract loop (cycles every 3.6 s): Samkok Monster (user 2026-11-01: old "world of books" lines rewritten).
// Thai text: i18n/th_ui.js.
export const TAGLINES = [
  'THE HAN DYNASTY IS FALLING', 'THREE KINGDOMS HEROES VS MONSTERS', 'THE YELLOW TURBANS RISE AGAIN',
  'THE DEAD ARE WALKING', 'QILIN ON THE HILLS, DRAGONS IN THE CLOUDS', 'WATCH OUT FOR THE PANDAS',
  'RECRUIT LEGENDARY GENERALS', 'LEAD YOUR ARMY TO VICTORY', 'WHO WILL UNITE THE LAND?',
];

// V4.2 HUD: the top-left sun/moon dial and the bottom-left phase bar (+ room depth) are not drawn (their day/night
// logic still runs); the phase pill + flag pips sit bottom-right above the feathers. Set true to bring them back.
export const HUD_SHOW_DIAL = false;
export const HUD_SHOW_PHASEBAR = false;
// V5.1 HUD: the left blessing / curse counter tiles under the TAB journal icon are not drawn (counts still tracked).
export const HUD_SHOW_RUNCOUNTS = false;
// Mission modes (src/game/modes/, data/modes.js): master switch in code. false = no mode rooms ever (Options toggles
// are ignored); true = Options > Mission Modes decides (settings.modes / settings.modeOff). See docs/ARCH.md.
export const MODES_ENABLED = true;
// EXPLORE clean-up (user 2026-10-30: "มาแก้ระบบสำรวจกัน เริ่มจาก เอาเนื้อเรื่องเก่าๆออกก่อน และตัว npc ที่พบเจอ เอาออกทั้งหมด"):
// the old TK4 Explore story (main story, Hero Tales, story battles, cutscenes, Story tab) and every NPC met on trips
// (encounters, Bonds tab, befriended NPCs living in the camp and their perks) are off. Data files stay for now.
export const EXPLORE_STORY = false;
export const EXPLORE_TEST_PARTIES = 0;   // OFF again 2026-11-06 (user: "ปรับให้การสำรวจเป็นแบบเดิม ให้เป็น 1 ช่องแบบเดิม"): 1 party, more from Margaret. TEST (user 2026-10-30: "ปลดทีมสำรวจให้ 3 ทีมก่อน ต่อยปิดทีหลัง"): at least this many Explore parties; 0 = off (Margaret's levels only)
export const EXPLORE_STORY_V2 = true;   // the Explore story 'ลมสงบแห่งดินแดนซากุระ' (data/exp_story.js, game/exp_story.js)
export const EXPLORE_NPCS = false;
// Explore trips never touch the old game (user 2026-10-30: "ระบบสำรวจ มีการยึดธง ... ไม่เคยสั่ง แถมเอาตัวมอนเตอร์เกมเก่ามาอีก",
// "บอกแล้วว่าไม่ยุ่งกับเกมเก่า"): no trip battles (old monsters, flag-capture rooms), no old wearables / Star Tokens in trip loot.
// The only Explore fights are the dungeons (Zombie Mine / Waterfall Cave, game/exp_dungeon.js).
export const EXPLORE_TRIP_FIGHTS = true;   // back on 2026-10-30 ("จุดอื่นๆมันก็ควรมีการสู้นะ"): the SENT party fights, new monsters only (data/expeditions_mtw.js MTW_FOES), no flags, no old loot
/** The 20 SSR generals of the 2026-10-31 gift letter (game/mail.js); the server lets each in once. */
export const GIFT_SSR_HEROES = ['guanyinping', 'huangyueying', 'zhurong', 'zhenji', 'caiwenji', 'daqiao', 'xiaoqiao', 'sunshangxiang', 'lulingqi', 'diaochan',
  'ladymi', 'wuguotai', 'dufuren', 'bianshi', 'caifuren', 'xingcai', 'zhangshiping', 'simahui', 'huatuo', 'cuizhouping'];
