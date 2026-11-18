// Balance overrides (dev Balance Editor, editor.html): the SCHEMA + validator shared by the game (applies the file),
// the editor page (live checks) and server.js (POST /api/dev/overrides refuses anything this rejects).
// Pure + Node-safe: no imports. The catalog of editable ids / base values is passed in (buildCatalog).
//
// File shape (src/data/balance_overrides.json):
//   { version: 1, savedAt?: ISO string,
//     monsters: { <id>: patch },   normal / elite monsters, summoned minions and Explore story monsters
//     bosses:   { <id>: patch },   biome bosses + Explore story bosses
//     heroes:   { <id>: patch + primary?: {str, agi, int, luk} },
//     shops:    { supplies | specials | daily | star: [{ item, price, weight? (daily), n? (star) }] }   full shop list
//     drops:    { <monster or boss id>: [{ item, chance (0-100 %), min, max }] } }   the monster's FULL drop list
//               (its default list as edited: rows kept / changed / added / removed; [] = drops nothing)
//     books:    { <MyBook book id>: { title, sub, blurb, art (art set id), currency, unlock: null | {cost, currency},
//                 heroes: [{ id, price, currency? }] } }   a book's FULL record (data/mybook.js), stored when edited
//     pets:     { <pet id>: { stats?: { <stat>: number } (the pet's FULL bonus list, {} = no bonus),
//                 price?: Gold Token price in Neko's Buy tab (0 = not sold there) } }   (Star Tab copies: shops.star 'pet:<id>')
//     battlepass: { days?: season length in days (0 = never ends), start?: 'YYYY-MM-DD' first day of season `season`,
//                 season?: number of the season that starts on `start`, xpPerLevel?, premiumPrice? (Star Tokens),
//                 levels?: { <1-100>: { free?: [reward], premium?: [reward] } } }   a level's FULL list per edited track
//               reward = { id, n } (stack item / gold_coin / star_token) | { gear: <equipment base> | 'class' } | { pet }
//                        | { hero } | { theme }   ([] = that cell gives nothing)
//     rules:    { <rule id (RULES)>: { value } }   game rules / developer feature switches (data/config.js GAME_RULES,
//               user 2026-10-20): partyBase (LOADOUTS heroes before LDS), autoplay (AUTO adventure feature ON / OFF),
//               dropRate (Adventure item drop multiplier 0-2, step 0.05; default 0.5 = half)
//               coinHeadsChance / coinHeadsDealMin / coinHeadsDealMax / coinHeadsPicks / coinTailsRed / coinTailsBlessWeight / coinBoss* / coinReflipMax (STORYBOOK BLESSING coin flip)
//     boxes:    { <box item id (items.BOX_IDS)>: { key?: <key item id> | null (no key), groups?: [group] } }
//               key = the item one open uses up; groups = the box's FULL table (items.js BOX TABLES), stored when edited:
//               group = { label?, chance 0-100, mode 'all' | 'pick', rolls? [a, b] (pick), entries: [entry] }
//               entry = { item, n: [a, b], step? } | { gear: 'common'|'rare'|'mythic', slot?, n? } | { mats: [a, b], act?, minRarity? }
//                       | { none: true }   + w (pick weight) | p (all-mode chance %)
//     story:    { <stage id (s1..s11)>: { hpMul?, dmgMul?, count? (monster count x), stamina?, time?, stars?: [{ v }] (the 2
//                 extra star thresholds), waves?: [{ <monster id>: n }], firstReward?: { items: [{ id, n }], exp, bp } } }
//               STORY mode Chapters 1-3 (data/story_ch1.js / story_ch2.js / story_ch3.js, ids s1..s30; hpMul / dmgMul 0.1-100); rewards never hold Stamina items; 'moon' = Silver Tokens
//     costumes: { <hero:skin (data/costumes.js costumeList)>: { price?, currency? 'sun'|'star'|'moon', onSale?, bondOnly?,
//                 order?, isNew? } }   the Fashion Shop rules of a costume (Balance Editor Costumes tab; onSale false =
//                 removed from the shop, bondOnly = Pip Friendship Lv 4 exclusive); applied into data/costumes.js COSTUME_CONFIG
//     keys:     { <new key id>: { name, nameTh?, rarity, icon (an existing stack item whose icon it uses), color? } }
//               NEW key items registered as real consumables (use 'key') at load; shops / drops / BP / boxes may list them
//     items:    { <item id (data/items.js EQUIPMENT / CONSUMABLES / MATERIALS)>: patch }   Balance Editor Items tab
//               every item:  name?, nameTh?, desc?, descTh?, rarity?, icon? (another item id), color?, price? (sell value),
//                            sellable?, tradable?, marketValue?
//               stack items: stack? (stack cap), stamina? (extra Stamina restore, user 2026-10-21; 0 = none = default),
//                            effects? [use effect] (ITEM_USE_EFFECTS; replaces the item's own `use`)
//               materials:   biomes?, noRoll?, dropWeight?   consumables: amount? / atpower? / exp? / cost?, roomWeight?
//               equipment:   lv?, slot?, type?, stats? | main? / extra? (Mythic ranges), effects? [passive effect]
//                            (GEAR_EFFECTS), upPer? / maxPlus? / oreCost? (forge), dropWeight?
//     worldboss: { enabled?, schedule?: {day 0-6 (0 = Sunday), hour, minute, epoch 'YYYY-MM-DD'}, order?: [beast ids],
//                 pool?, hunt?, room?, perBoss?: {<beast>: {hpScale?, dmgScale?, enrageAt?, enrageDmg?, enrageSpeed?, par?}},
//                 grades?, anti?, rewards?: {hunt, kill, killLv2, killLv4: [{id, n}], grade: {B, A, S, SS: [...]},
//                 milestones: [{at, items}]}, announce?: {speed, passes, windowMin, types: {spawn|kill|ending|preview: {on, en, th}}} }
//               WORLD BOSS (back office World Boss tab; data/world_boss.js WB_DEFAULTS / WB_LIMITS; reward id 'trophy' =
//               the week's trophy material). Any item may be a reward (the admin's choice); the defaults hold no Stamina item.
//     boardRewards: { <board id (data/board_rewards.js BOARDS)>: { enabled?, period?, bands?: [{from, to, items: [{id, n}]}],
//                 participation?: {items, min} } }   rank-band rewards of each ranked board (Board Rewards tab)
// A patch mirrors the base definition: only fields that exist in the base with the same type can be set (numbers,
// number arrays of the same length, a few text fields), nested objects (boss `attacks`, hero `stats`) recurse.
// Anything else is reported in `errors` and left out of `clean`: the game ignores it, the server refuses to save it.

export const SCALE_STATS = ['STR', 'AGI', 'INT', 'DEX', 'LUK', 'DEF', 'HP', 'SPD'];   // skill power scaling (same list as game/combat.js)
export const OVERRIDES_VERSION = 1;
export const SECTIONS = ['monsters', 'bosses', 'heroes', 'drops', 'shops', 'books', 'rules', 'pets', 'battlepass', 'boxes', 'keys', 'story', 'costumes', 'items', 'worldboss', 'boardRewards', 'crafts'];
import { cleanSheetStats } from './sheet_stats.js';
import { isHuntKey, cleanHunt, recipeMatIds } from './hunt_catalog.js';   // back office: Yellow Turban / Qilin / Explore gear (user 2026-11-01)
import { CRAFT_SET_IDS, CRAFT_LIMITS, CRAFT_FIELDS, CRAFT_GEAR } from './craft_extra.js';   // crafts section: Bruno's Craft recipes (Balance Editor Craft tab)
import { WB_DEFAULTS, WB_LIMITS, WB_CALENDAR, WB_GRADES, WB_TROPHY_ID, WB_ANNOUNCE_TYPES } from './world_boss.js';   // WORLD BOSS tab (pure, no imports)
import { BOARDS, BOARD_LIMITS, bandsError } from './board_rewards.js';   // Board Rewards tab (pure, no imports)
/** Game rules the editor may change (data/config.js GAME_RULES keys; user 2026-10-20). kind 'int' (min..max) | 'bool' |
 *  'num' (decimal min..max on a `step` grid). */
export const RULES = {
  eventDropRate: { kind: 'num', min: 0, max: 2, step: 0.05, name: 'Event drop rate', group: 'Panda event', desc: 'Loot of the Panda and Qilin events x this: materials, ready-made pieces and tokens. The boss part (Bamboo Heart / qilin part) always drops.' },
  huntPartChance: { kind: 'num', min: 0, max: 1, step: 0.05, name: 'Part chance per boss kill', group: 'Hunt Book', desc: 'Chance a book boss drops a trophy part, then x the Adventure drop rate.' },
  huntPartPity: { kind: 'int', min: 1, max: 500, name: 'Part guaranteed every N kills', group: 'Hunt Book', desc: 'Kills without a part until a missing part is guaranteed.' },
  huntRelicChance: { kind: 'num', min: 0, max: 1, step: 0.01, name: 'Relic chance per boss kill', group: 'Hunt Book', desc: 'Chance a book boss drops its relic (never crafted), then x the Adventure drop rate.' },
  huntRelicPity: { kind: 'int', min: 1, max: 2000, name: 'Relic guaranteed every N kills', group: 'Hunt Book', desc: 'Kills without the relic until it is guaranteed.' },
  petSkillCd: { kind: 'num', min: 1, max: 600, step: 1, name: 'Boss pet skill: seconds between casts', group: 'Pets', desc: 'A pet dropped by a boss casts its one boss move this often. Ready at the start of each fight.' },
  relicSkillCd: { kind: 'num', min: 5, max: 300, step: 1, name: 'Relic skill cooldown (s)', group: 'Pets', desc: 'A worn Hunt Book miniboss relic casts its boss move by itself every this many seconds (ready at the fight start). Damage = the hero Damage / M.Dmg + Pet skill damage.' },
  petSkillDmg: { kind: 'num', min: 0, max: 9999, step: 1, name: 'Boss pet skill: damage per hit', group: 'Pets', desc: 'Each hit = the hero page Damage (or M.Dmg) of the hero who brings the pet + this number.' },
  huntPetChance: { kind: 'num', min: 0, max: 1, step: 0.01, name: 'Pet chance per boss kill', group: 'Hunt Book', desc: 'Chance one of the 24 new bosses drops its pet, then x the Adventure drop rate.' },
  huntPetPity: { kind: 'int', min: 1, max: 2000, name: 'Pet guaranteed every N kills', group: 'Hunt Book', desc: 'Kills without the pet until it is guaranteed.' },
  maxAdventurers: { kind: 'int', min: 1, max: 1, name: 'Characters a player may create', group: 'Accounts', desc: 'One character per account (user 2026-11-06: "สร้างตัวละครได้แค่ตัวเดียวต่อไอดีเท่านั้น"). Characters made before stay.' },
  heroEarnPerDay: { kind: 'int', min: 0, max: 200, name: 'New generals a day outside gacha + letters', group: 'Anti-cheat', desc: 'Story recruits, captives and the like. More than this in a day are taken out of the save.' },
  itemEarnScale: { kind: 'number', min: 0, max: 100, step: 0.5, name: 'Daily item allowance x', group: 'Anti-cheat', desc: 'Multiplies how many items and pieces a day the server lets into a save, outside letters.' },
  fightBudgetScale: { kind: 'number', min: 0, max: 100, step: 0.5, name: 'Rewards a fight ticket pays for x', group: 'Anti-cheat', desc: 'Each ticket (1 Stamina) lets 500 Gold, 400 Silver, 4000 EXP and some items into a save. This multiplies that.' },
  staminaGiftPerDay: { kind: 'int', min: 0, max: 999, name: 'Stamina a day outside the clock', group: 'Anti-cheat', desc: 'Premium refills, potions and the like.' },
  expEarnPerDay: { kind: 'int', min: 0, max: 999999, name: 'EXP a day outside fights', group: 'Anti-cheat', desc: 'More than this without a ticket is cut.' },
  goldEarnPerDay: { kind: 'int', min: 0, max: 9999999, name: 'Gold Tokens a day outside letters', group: 'Anti-cheat', desc: 'More Gold than this in a day, not from a letter or a refund, is cut by the server and counted on the Accounts tab.' },
  silverEarnPerDay: { kind: 'int', min: 0, max: 9999999, name: 'Silver Tokens a day', group: 'Anti-cheat', desc: 'More Silver than this in a day, not from a refund, is cut by the server and counted on the Accounts tab.' },
  starEarnPerDay: { kind: 'int', min: 0, max: 9999, name: 'Star Tokens a day outside letters', group: 'Anti-cheat', desc: 'More Star Tokens than this in a day, not from a letter, are cut by the server and counted on the Accounts tab.' },
  huntDaily: { kind: 'int', min: 0, max: 99, name: 'Hunts a day per boss', group: 'Hunt Book', desc: 'How many times a normal account may press HUNT in the book for one boss each day.' },
  huntDailyPremium: { kind: 'int', min: 0, max: 99, name: 'Hunts a day per boss (Premium)', group: 'Hunt Book', desc: 'The same for a Premium account.' },
  huntPartCost: { kind: 'int', min: 1, max: 100, name: 'Hunt Marks per bought part', group: 'Hunt Book', desc: 'A part you already own turns into 1 Hunt Mark. This many marks buy a missing part in the book.' },
  huntBuffMul: { kind: 'num', min: 0, max: 5, step: 0.1, name: 'Hunt Book buff x', group: 'Hunt Book', desc: 'Multiplies every permanent buff of the book: parts, full sets and hunter ranks.' },
  weakPointDmg: { kind: 'num', min: 1, max: 5, step: 0.05, name: 'Weak point damage x', group: 'All events', desc: 'Damage of a hit from the side where the event boss glows.' },
  weakPointBreak: { kind: 'num', min: 0.01, max: 0.5, step: 0.01, name: 'Weak point break', group: 'All events', desc: 'Damage on the weak point that breaks it, as a share of the boss max HP. 0.1 = 10%.' },
  weakPointStun: { kind: 'num', min: 0, max: 10, step: 0.5, name: 'Weak point stagger s', group: 'All events', desc: 'Seconds the boss staggers when its weak point breaks.' },
  weakPointOpen: { kind: 'num', min: 0, max: 2, step: 0.05, name: 'Weak point open +', group: 'All events', desc: 'Extra damage on the boss for 5 seconds after a break. 0.25 = +25%.' },
  bossRageDmg: { kind: 'num', min: 1, max: 5, step: 0.05, name: 'Enraged boss damage x', group: 'Boss rage', desc: 'Every boss that enrages hits this much harder from then on (2 = 100% harder). A World Boss room may set a higher number in its own tab.' },
  bossRageTough: { kind: 'num', min: 1, max: 5, step: 0.05, name: 'Enraged boss toughness x', group: 'Boss rage', desc: 'Every boss that enrages takes hits divided by this from then on (1.5 = 50% tougher: its HP lasts 1.5 times as long).' },
  eventBossHpMul: { kind: 'num', min: 0.5, max: 5, step: 0.05, name: 'Event boss HP x', group: 'All events', desc: 'HP of the boss in every timed event. Hunt Book, story and Explore bosses are not changed. 1 = as designed.' },
  eventBossDmgMul: { kind: 'num', min: 0.5, max: 5, step: 0.05, name: 'Event boss damage x', group: 'All events', desc: 'Damage of the boss in every timed event. Hunt Book, story and Explore bosses are not changed. 1 = as designed.' },
  huntBossDmgMul: { kind: 'num', min: 0.5, max: 5, step: 0.05, name: 'Beast boss damage x', group: 'Hunt Book', desc: 'Every beast boss (tiger, panda, boar, monkey, qilin, dragon, koi) hits this much harder. 1 = as designed.' },
  eventAllDate: { kind: 'int', min: 20200101, max: 20991231, name: 'All events: start date', group: 'All events', desc: 'YYYYMMDD. Every event opens from this date + the hour below for the days below, one countdown, then all close.' },
  eventAllHour: { kind: 'int', min: 0, max: 23, name: 'All events: start hour', group: 'All events', desc: 'Hour it opens (0-23, the local clock of each player).' },
  eventAllDays: { kind: 'int', min: 0, max: 60, name: 'All events: days', group: 'All events', desc: '0 = OFF, each event follows its own schedule again.' },
  jellyEventOn: { kind: 'bool', name: 'Jelly event ON', group: 'Jelly event', desc: 'ON = the star jelly queen and her starry sea army come at the time below. OFF = no event.' },
  jellyEventDay: { kind: 'int', min: -1, max: 6, name: 'Jelly event day', group: 'Jelly event', desc: '-1 = every day, 0 = Sunday, 1 = Monday ... 6 = Saturday.' },
  jellyEventHour: { kind: 'int', min: 0, max: 23, name: 'Jelly event start hour', group: 'Jelly event', desc: 'Hour it opens (0-23, the local clock of each player).' },
  jellyEventMinute: { kind: 'int', min: 0, max: 59, name: 'Jelly event start minute', group: 'Jelly event', desc: 'Minute it opens.' },
  jellyEventMins: { kind: 'int', min: 5, max: 1440, name: 'Jelly event length (minutes)', group: 'Jelly event', desc: 'How long it stays open after it starts.' },
  villageEventOn: { kind: 'bool', name: 'Village event ON', group: 'Village event', desc: 'ON = bandits attack the village at the time below, the player chooses what to do. OFF = no event.' },
  villageEventDay: { kind: 'int', min: -1, max: 6, name: 'Village event day', group: 'Village event', desc: '-1 = every day, 0 = Sunday, 1 = Monday ... 6 = Saturday.' },
  villageEventHour: { kind: 'int', min: 0, max: 23, name: 'Village event start hour', group: 'Village event', desc: 'Hour it opens (0-23, the local clock of each player).' },
  villageEventMinute: { kind: 'int', min: 0, max: 59, name: 'Village event start minute', group: 'Village event', desc: 'Minute it opens.' },
  villageEventMins: { kind: 'int', min: 5, max: 1440, name: 'Village event length (minutes)', group: 'Village event', desc: 'How long it stays open after it starts.' },
  premiumStars: { kind: 'int', min: 0, max: 100000, name: 'Price (Star Tokens)', group: 'Premium', desc: 'One month of Premium at Jinli.' },
  premiumDays: { kind: 'int', min: 1, max: 365, name: 'Days per purchase', group: 'Premium', desc: 'Buying again adds to the time left.' },
  premiumBuffsPerDay: { kind: 'int', min: 0, max: 20, name: 'Buffs per day', group: 'Premium', desc: 'How many times a day the buff can be taken.' },
  premiumBuffHours: { kind: 'num', min: 0.5, max: 24, step: 0.5, name: 'Buff hours', group: 'Premium', desc: 'How long one buff lasts.' },
  premiumBuffMain: { kind: 'int', min: 0, max: 200, name: 'Buff: main stats +', group: 'Premium', desc: 'Added to every main stat (HP STR DEF AGI DEX INT LUK SPD) of every general. Never in PvP.' },
  premiumRefillsPerDay: { kind: 'int', min: 0, max: 20, name: 'Refills per day', group: 'Premium', desc: 'How many times a day the refill can be taken.' },
  premiumRefillStamina: { kind: 'int', min: 0, max: 99, name: 'Refill: Stamina', group: 'Premium', desc: 'Stamina per refill.' },
  premiumRefillAt: { kind: 'int', min: 0, max: 99, name: 'Refill: ATpower', group: 'Premium', desc: 'ATpower per refill.' },
  sightingClueMin: { kind: 'int', min: 0, max: 240, name: 'Next quest step: at least (minutes)', group: 'Miniboss strength', desc: 'The wait between the steps of a quest (clues, items, a guide) before a first meeting.' },
  sightingClueMax: { kind: 'int', min: 0, max: 240, name: 'Next quest step: at most (minutes)', group: 'Miniboss strength', desc: 'The wait between the steps of a quest.' },
  miniNewChance: { kind: 'num', min: 0, max: 1, step: 0.05, name: 'Chance of a new boss', group: 'Miniboss strength', desc: 'When a new boss could start and a met one could come back too: the chance of a new quest.' },
  miniT1Hp: { kind: 'num', min: 0.1, max: 2, step: 0.05, name: 'Tier 1: HP x', group: 'Miniboss strength', desc: 'Only the first tier of minibosses.' },
  miniT1Dmg: { kind: 'num', min: 0.1, max: 2, step: 0.05, name: 'Tier 1: damage x', group: 'Miniboss strength', desc: 'Only the first tier of minibosses.' },
  miniHpBase: { kind: 'num', min: 0.001, max: 5, step: 0.005, name: 'HP: tier 1, level 1, 3 heroes', group: 'Miniboss strength', desc: 'x the HP of the boss in its data.' },
  miniHpTierUp: { kind: 'num', min: 1, max: 3, step: 0.05, name: 'HP: x per tier', group: 'Miniboss strength', desc: 'Each tier above the first multiplies HP by this.' },
  miniHpPerLv: { kind: 'num', min: 0, max: 1, step: 0.01, name: 'HP: + per main character level', group: 'Miniboss strength', desc: '0.1 = +10% of the level 1 HP for each level.' },
  miniHpPerHero: { kind: 'num', min: 0, max: 2, step: 0.01, name: 'HP: + per hero past 3', group: 'Miniboss strength', desc: '3 heroes or fewer: no change. 0.5 = +50% for each hero more.' },
  miniDmgBase: { kind: 'num', min: 0.001, max: 5, step: 0.001, name: 'Damage: tier 1, level 1, 3 heroes', group: 'Miniboss strength', desc: 'x the damage of the boss in its data.' },
  miniHitLow: { kind: 'num', min: 0.05, max: 1, step: 0.05, name: 'Final hit x at level 1', group: 'Miniboss strength', desc: 'Softens every hit on a low level player: this at level 1, rising to x1 at the level below.' },
  miniHitFull: { kind: 'int', min: 2, max: 99, name: 'Full hits from level', group: 'Miniboss strength', desc: 'From this main character level the hits are not softened.' },
  miniDmgTierUp: { kind: 'num', min: 1, max: 3, step: 0.05, name: 'Damage: x per tier', group: 'Miniboss strength', desc: 'Each tier above the first multiplies damage by this.' },
  miniDmgPerLv: { kind: 'num', min: 0, max: 1, step: 0.01, name: 'Damage: + per main character level', group: 'Miniboss strength', desc: '0.06 = +6% of the level 1 damage for each level.' },
  miniDmgPerHero: { kind: 'num', min: 0, max: 2, step: 0.01, name: 'Damage: + per hero past 3', group: 'Miniboss strength', desc: '3 heroes or fewer: no change. 0.08 = +8% for each hero more.' },
  traitRerollStars: { kind: 'int', min: 0, max: 100000, name: 'Trait re-roll (Star Tokens)', group: 'Premium', desc: 'One re-roll of a former job or personality on the hero page.' },
  sightingStage: { kind: 'int', min: 0, max: 20, name: 'Opens after story stage', group: 'Monster sighted', desc: 'No random event or miniboss pops up until the player has won this story stage.' },
  newsGacha: { kind: 'bool', name: 'News: gacha SSR / SS', group: 'World chat', desc: 'ON = an SSR pull shows in the world chat + the scrolling marquee, an SS pull in the chat. OFF = no gacha news.' },
  newsBoss: { kind: 'bool', name: 'News: boss down', group: 'World chat', desc: 'ON = a player beating a Hunt Book boss shows in the chat + the marquee. OFF = none.' },
  newsRank: { kind: 'bool', name: 'News: new Arena #1', group: 'World chat', desc: 'ON = a new player at the top of the Star Score board shows in the chat + the marquee (bots never). OFF = none.' },
  sightingOn: { kind: 'bool', name: 'Monster sighted ON', group: 'Monster sighted', desc: 'ON = a monster pops up for each player now and then. OFF = none.' },
  sightingMins: { kind: 'int', min: 1, max: 1440, name: 'Stays open (minutes)', group: 'Monster sighted', desc: 'It leaves after this long, or as soon as it is beaten.' },
  sightingFirstMin: { kind: 'int', min: 0, max: 1440, name: 'First one after story stage: at least (minutes)', group: 'Monster sighted', desc: 'The wait before the first sighting after the story stage is won.' },
  sightingFirstMax: { kind: 'int', min: 0, max: 1440, name: 'First one after story stage: at most (minutes)', group: 'Monster sighted', desc: 'The wait before the first sighting after the story stage is won.' },
  sightingGapMin: { kind: 'int', min: 1, max: 1440, name: 'Next one: at least (minutes)', group: 'Monster sighted', desc: 'The wait before the next sighting is random between these two.' },
  sightingGapMax: { kind: 'int', min: 1, max: 1440, name: 'Next one: at most (minutes)', group: 'Monster sighted', desc: 'The wait before the next sighting is random between these two.' },
  whaleEventOn: { kind: 'bool', name: 'Whale event ON', group: 'Whale event', desc: 'ON = the cloud whale and its storm army come at the time below. OFF = no event.' },
  whaleEventDay: { kind: 'int', min: -1, max: 6, name: 'Whale event day', group: 'Whale event', desc: '-1 = every day, 0 = Sunday, 1 = Monday ... 6 = Saturday.' },
  whaleEventHour: { kind: 'int', min: 0, max: 23, name: 'Whale event start hour', group: 'Whale event', desc: 'Hour it opens (0-23, the local clock of each player).' },
  whaleEventMinute: { kind: 'int', min: 0, max: 59, name: 'Whale event start minute', group: 'Whale event', desc: 'Minute it opens.' },
  whaleEventMins: { kind: 'int', min: 5, max: 1440, name: 'Whale event length (minutes)', group: 'Whale event', desc: 'How long it stays open after it starts.' },
  fishEventOn: { kind: 'bool', name: 'Fish event ON', group: 'Fish event', desc: 'ON = the koi empress and her water army come at the time below. OFF = no event.' },
  fishEventDay: { kind: 'int', min: -1, max: 6, name: 'Fish event day', group: 'Fish event', desc: '-1 = every day, 0 = Sunday, 1 = Monday ... 6 = Saturday.' },
  fishEventHour: { kind: 'int', min: 0, max: 23, name: 'Fish event start hour', group: 'Fish event', desc: 'Hour it opens (0-23, the local clock of each player).' },
  fishEventMinute: { kind: 'int', min: 0, max: 59, name: 'Fish event start minute', group: 'Fish event', desc: 'Minute it opens.' },
  fishEventMins: { kind: 'int', min: 5, max: 1440, name: 'Fish event length (minutes)', group: 'Fish event', desc: 'How long it stays open after it starts.' },
  tigerEventOn: { kind: 'bool', name: 'Tiger event ON', group: 'Tiger event', desc: 'ON = the tiger army comes at the time below: every player gets the popup in camp and can fight it (Stamina -1, loot into the save). OFF = no event.' },
  tigerEventDay: { kind: 'int', min: -1, max: 6, name: 'Tiger event day', group: 'Tiger event', desc: '-1 = every day, 0 = Sunday, 1 = Monday ... 6 = Saturday.' },
  tigerEventHour: { kind: 'int', min: 0, max: 23, name: 'Tiger event start hour', group: 'Tiger event', desc: 'Hour it opens (0-23, the local clock of each player).' },
  tigerEventMinute: { kind: 'int', min: 0, max: 59, name: 'Tiger event start minute', group: 'Tiger event', desc: 'Minute it opens.' },
  tigerEventMins: { kind: 'int', min: 5, max: 1440, name: 'Tiger event length (minutes)', group: 'Tiger event', desc: 'How long it stays open after it starts.' },
  monkeyEventOn: { kind: 'bool', name: 'Monkey event ON', group: 'Monkey event', desc: 'ON = the army comes at the time below: every player gets the popup in camp and can fight it (Stamina -1). OFF = no event.' },
  monkeyEventDay: { kind: 'int', min: -1, max: 6, name: 'Monkey event day', group: 'Monkey event', desc: '-1 = every day, 0 = Sunday, 1 = Monday ... 6 = Saturday.' },
  monkeyEventHour: { kind: 'int', min: 0, max: 23, name: 'Monkey event start hour', group: 'Monkey event', desc: 'Hour it opens (0-23, the local clock of each player).' },
  monkeyEventMinute: { kind: 'int', min: 0, max: 59, name: 'Monkey event start minute', group: 'Monkey event', desc: 'Minute it opens.' },
  monkeyEventMins: { kind: 'int', min: 5, max: 1440, name: 'Monkey event length (minutes)', group: 'Monkey event', desc: 'How long it stays open after it starts.' },
  dragonEventOn: { kind: 'bool', name: 'Dragon event ON', group: 'Dragon event', desc: 'ON = the army comes at the time below: every player gets the popup in camp and can fight it (Stamina -1). OFF = no event.' },
  dragonEventDay: { kind: 'int', min: -1, max: 6, name: 'Dragon event day', group: 'Dragon event', desc: '-1 = every day, 0 = Sunday, 1 = Monday ... 6 = Saturday.' },
  dragonEventHour: { kind: 'int', min: 0, max: 23, name: 'Dragon event start hour', group: 'Dragon event', desc: 'Hour it opens (0-23, the local clock of each player).' },
  dragonEventMinute: { kind: 'int', min: 0, max: 59, name: 'Dragon event start minute', group: 'Dragon event', desc: 'Minute it opens.' },
  dragonEventMins: { kind: 'int', min: 5, max: 1440, name: 'Dragon event length (minutes)', group: 'Dragon event', desc: 'How long it stays open after it starts.' },
  pandaEventOn: { kind: 'bool', name: 'Panda event ON', group: 'Panda event', desc: 'ON = the panda army comes at the time below: every player gets the popup in camp and can fight it (Stamina -1, loot into the save). OFF = no event.' },
  pandaEventDay: { kind: 'int', min: -1, max: 6, name: 'Panda event day', group: 'Panda event', desc: '-1 = every day, 0 = Sunday, 1 = Monday ... 6 = Saturday.' },
  pandaEventHour: { kind: 'int', min: 0, max: 23, name: 'Panda event start hour', group: 'Panda event', desc: 'Hour it opens (0-23, the local clock of each player).' },
  pandaEventMinute: { kind: 'int', min: 0, max: 59, name: 'Panda event start minute', group: 'Panda event', desc: 'Minute it opens.' },
  pandaEventMins: { kind: 'int', min: 5, max: 1440, name: 'Panda event length (minutes)', group: 'Panda event', desc: 'How long it stays open after it starts.' },
  qilinEventOn: { kind: 'bool', name: 'Qilin Raid ON', group: 'Qilin Raid event', desc: 'ON = the qilin army raids at the time below: every player gets the popup in camp and can fight it (Stamina -1, loot into the save). OFF = no raid.' },
  qilinEventDay: { kind: 'int', min: -1, max: 6, name: 'Raid day', group: 'Qilin Raid event', desc: '-1 = every day, 0 = Sunday, 1 = Monday ... 6 = Saturday.' },
  qilinEventHour: { kind: 'int', min: 0, max: 23, name: 'Raid start hour', group: 'Qilin Raid event', desc: 'Hour the raid opens (0-23, the local clock of each player).' },
  qilinEventMinute: { kind: 'int', min: 0, max: 59, name: 'Raid start minute', group: 'Qilin Raid event', desc: 'Minute the raid opens.' },
  qilinEventMins: { kind: 'int', min: 5, max: 1440, name: 'Raid length (minutes)', group: 'Qilin Raid event', desc: 'How long the raid stays open after it starts.' },
  partyBase: { kind: 'int', min: 1, max: 16, name: 'Party size before LDS', group: 'Party',
    desc: 'Heroes an adventurer may take into LOADOUTS, their own hero included. Each whole point of LDS opens one more column, up to MAX_PARTY (8). Real players joining on their own device can always join.' },
  autoplay: { kind: 'bool', name: 'AUTO adventure feature', group: 'Feature switches',
    desc: 'ON = the AUTO button for Premium members (lobby / map / rooms / menus, Z key) works as before. OFF = the feature is gone: no button, Z does nothing. Not a player option.' },
  dropRate: { kind: 'num', min: 0, max: 2, step: 0.05, name: 'Adventure item drop rate', group: 'Loot',
    desc: 'Multiplier on item drops in Adventure runs: the chance a won room drops anything (treasure chests too) and the run loot caps (3 per act / 9 per run, rounded), the boss Blacksmith scrolls, Heat Gauntlet bonus loot and edited monster drop lists. 0.5 = half the items (house rule), 1 = the full V10 loot rules. Sun / Star / Silver Tokens, EXP, Battle Pass XP, quests and the victory potion are not affected; Explore, PvP and Training keep their own rules. The Book and the mission panel show the scaled chances.' },
  duelHpMul: { kind: 'num', min: 0.2, max: 6, step: 0.1, name: 'Duel champion HP (x)', group: 'Battle heal',
    desc: 'HP multiplier of the champion who challenges your army to a 1-on-1 duel between stages (1.2 = default; it was 3.5 before 2026-10-29).' },
  duelDodge: { kind: 'num', min: 0, max: 1, step: 0.05, name: 'Duel champion dodge chance', group: 'Battle heal',
    desc: 'Chance the duel champion hops away when your duelist winds up a skill / ult (or a melee swing in reach). 2.5 s between dodges. It also gets angry below 50% HP and counters after 3 hits in 2 s.' },
  duelTime: { kind: 'num', min: 30, max: 600, step: 10, name: 'Duel time limit (s)', group: 'Battle heal',
    desc: 'When the clock runs out the side with less HP % loses (same HP % -> less damage dealt loses). Our duelist losing costs 1 heart; no hearts left = out at once.' },
  stageHeal: { kind: 'num', min: 0, max: 10, step: 0.1, name: 'Stage clear heal (x hero HP stat)', group: 'Battle heal',
    desc: 'Every stage cleared in a battle (Chapter 1 / war map march) heals each living hero by its HP stat from the hero page (not Max HP) x this number (1 = exactly the HP stat, e.g. Liu Bei HP 24 -> +24). Shown as one green number. Downed heroes get back up instead.' },
  healOrbChance: { kind: 'num', min: 0, max: 1, step: 0.01, name: 'Heal orb drop chance', group: 'Battle heal',
    desc: 'Chance a killed monster drops a glowing green heal orb (0.15 = 15 %). The orb floats to the nearest hero. Not in the World Boss / PvP (fixed, fair fights).' },
  healOrbHp: { kind: 'int', min: 0, max: 500, name: 'Heal orb HP (normal monster)', group: 'Battle heal', desc: 'HP a heal orb from a normal monster restores (default 20).' },
  healOrbEliteHp: { kind: 'int', min: 0, max: 1000, name: 'Heal orb HP (elite / boss)', group: 'Battle heal', desc: 'HP a heal orb from an elite or boss restores (default 50).' },
  storyDropRate: { kind: 'num', min: 0, max: 2, step: 0.05, name: 'Story replay drop rate', group: 'Loot',
    desc: 'STORY mode: multiplier on the material drop chances of a REPLAYED (already cleared) stage (data/story_ch1.js repeatDrops). 0.5 = half (default, like Adventure). First-clear rewards, Sun / Star / Silver Tokens, EXP and Battle Pass XP are never affected. Edit the stages in the Story tab.' },
  storySilverRate: { kind: 'num', min: 0, max: 2, step: 0.05, name: 'Story Silver Token rate', group: 'Loot',
    desc: 'STORY battles (war map / Chapter stages): multiplier on the Silver Tokens foes drop and the Silver banked at the end of the stage. 0.5 = half (default, user 2026-11-01). 1 = the old amount.' },
  coinHeadsChance: { kind: 'num', min: 0, max: 1, step: 0.01, name: 'Blessing coin: HEADS chance', group: 'Blessing coin',
    desc: 'STORYBOOK BLESSING coin flip: chance the coin lands HEADS (0.5 = 50%). HEADS deals blessing cards and picks several of them at random; TAILS deals one blessing between red curse cards and picks ONE card. A TAILS coin spends one Reroll token (campfire / per act) to flip again automatically.' },
  coinHeadsDealMin: { kind: 'int', min: 1, max: 8, name: 'Blessing coin: HEADS cards dealt (min)', group: 'Blessing coin',
    desc: 'A HEADS coin deals a random number of different blessing cards between this and the max (default 4-6, rolled from the run seed). Same pool and rarity weights as before (treasure / elite rooms favor rare cards).' },
  coinHeadsDealMax: { kind: 'int', min: 1, max: 8, name: 'Blessing coin: HEADS cards dealt (max)', group: 'Blessing coin',
    desc: 'Most blessing cards a HEADS coin deals (default 6). Set min = max for a fixed count.' },
  coinHeadsPicks: { kind: 'int', min: 1, max: 4, name: 'Blessing coin: HEADS blessings gained', group: 'Blessing coin',
    desc: 'How many of the dealt cards the roulette picks on HEADS (default 2, never more than the min cards dealt). A blessing the party already has levels up.' },
  coinTailsRed: { kind: 'int', min: 0, max: 4, name: 'Blessing coin: TAILS red cards', group: 'Blessing coin',
    desc: 'Red curse cards dealt around the one blessing on TAILS (default 2: one left, one right = 3 cards). 0 = TAILS always gives the blessing.' },
  coinTailsBlessWeight: { kind: 'num', min: 0, max: 10, step: 0.1, name: 'Blessing coin: TAILS blessing weight', group: 'Blessing coin',
    desc: 'Pick weight of the middle blessing on TAILS; each red card weighs 1. Default 1 = every card 1/3 with 2 red cards. 2 = blessing 50%, 0 = always a curse.' },
  coinBossHeadsChance: { kind: 'num', min: 0, max: 1, step: 0.01, name: 'Boss coin: HEADS chance', group: 'Blessing coin',
    desc: 'After an act boss the party flips the BOSS coin (it replaced the old Eclipse Bargain curse vote). Chance it lands HEADS (0.5 = 50%). HEADS: the roulette picks only among the blessing cards. TAILS: it picks ONE of all the cards (most are red curses). A picked curse still pays the Challenge Silver Tokens.' },
  coinBossRed: { kind: 'int', min: 0, max: 8, name: 'Boss coin: red cards', group: 'Blessing coin',
    desc: 'Red curse cards in the boss deck (default 6).' },
  coinBossBless: { kind: 'int', min: 1, max: 4, name: 'Boss coin: blessing cards', group: 'Blessing coin',
    desc: 'Blessing cards in the boss deck (default 2), dealt in the middle of the red cards.' },
  coinBossHeadsPicks: { kind: 'int', min: 1, max: 4, name: 'Boss coin: HEADS blessings gained', group: 'Blessing coin',
    desc: 'Blessings the roulette picks on a boss HEADS (default 1, never more than the blessing cards).' },
  coinBossTailsBlessWeight: { kind: 'num', min: 0, max: 10, step: 0.1, name: 'Boss coin: TAILS blessing weight', group: 'Blessing coin',
    desc: 'Pick weight of each blessing card on a boss TAILS; each red card weighs 1. Default 1 = every card equal (2 in 8 = 25% blessing). 0 = TAILS is always a curse.' },
  coinReflipMax: { kind: 'int', min: 0, max: 9, name: 'Blessing coin: Re-flips held (max)', group: 'Blessing coin',
    desc: 'Most Re-flips (a TAILS coin flips again on its own) the party can hold at once (default 1). The per-act refill only tops up to this; the campfire Re-flip card is locked while full; extra Fortune-shrine Re-flips wait as spare refills that top it back up after one is spent. 0 = no Re-flips.' },
  gachaPrice1: { kind: 'int', min: 0, max: 99999, name: 'Gacha: 1 pull price (Star Tokens)', group: 'Gacha',
    desc: 'Star Tokens for ONE pull of the general gacha (MyBook of Misa -> อัญเชิญขุนพล). Default 100. 0 = free (results are still kept).' },
  gachaPrice10: { kind: 'int', min: 0, max: 99999, name: 'Gacha: 10 pulls price (Star Tokens)', group: 'Gacha',
    desc: 'Star Tokens for a 10-pull (always holds at least one SS or better). Default 900.' },
  gachaPity: { kind: 'int', min: 1, max: 999, name: 'Gacha: SSR pity (pulls)', group: 'Gacha',
    desc: 'Pulls without an SSR before the next pull is an SSR general for sure (saved per adventurer). Default 80.' },
  gachaMisaDisc1: { kind: 'int', min: 0, max: 90, name: 'Gacha: Misa friendship Lv 1 discount (%)', group: 'Gacha',
    desc: 'Percent off the x1 / x10 Star Token price while Misa (the summon keeper) is at friendship Lv 1. Default 5. Rounded to whole tokens.' },
  gachaMisaDisc2: { kind: 'int', min: 0, max: 90, name: 'Gacha: Misa friendship Lv 2 discount (%)', group: 'Gacha',
    desc: 'Percent off the x1 / x10 Star Token price while Misa (the summon keeper) is at friendship Lv 2. Default 10. Rounded to whole tokens.' },
  gachaMisaDisc3: { kind: 'int', min: 0, max: 90, name: 'Gacha: Misa friendship Lv 3 discount (%)', group: 'Gacha',
    desc: 'Percent off the x1 / x10 Star Token price while Misa (the summon keeper) is at friendship Lv 3. Default 15. Rounded to whole tokens.' },
  gachaMisaDisc4: { kind: 'int', min: 0, max: 90, name: 'Gacha: Misa friendship Lv 4 discount (%)', group: 'Gacha',
    desc: 'Percent off the x1 / x10 Star Token price while Misa (the summon keeper) is at friendship Lv 4. Default 20. Rounded to whole tokens.' },
  gachaMisaFreeLv: { kind: 'int', min: 0, max: 4, name: 'Gacha: Misa free daily x1 from friendship Lv', group: 'Gacha',
    desc: 'From this Misa friendship level on, the first x1 pull of each day is free (default 4 = max friendship). 0 = never.' },
  // WAR MAP capture points (user 2026-10-31: "วง ส้ม วง เขียว ... กองทัพบอทเฝ้า 9 ตัว ... stamina+5 ทุกๆ 6 ชั่วโมง ... เวลาตั้งตัว 1 ชั่วโมง"; game/war_points.js)
  wpGuardPower: { kind: 'num', min: 0.5, max: 5, step: 0.05, name: 'Tower guard power (x last Yellow Turban stage)', group: 'War map towers',
    desc: 'The 9 Yellow Turban bots guarding a watchtower (หอสัญญาณ) fight at the power of Chapter 1 stage 20 (Zhang Jiao) x this. 1.25 = a quarter stronger. Also scales a stationed player army.' },
  wpGuardHp: { kind: 'num', min: 1, max: 20, step: 0.5, name: 'Tower guard HP (x a stage-20 foe)', group: 'War map towers',
    desc: 'Extra HP of every tower guard on top of the power above (they are only 9, so each one is a hardened veteran). Default 3.' },
  wpGuardDmg: { kind: 'num', min: 0.5, max: 10, step: 0.1, name: 'Tower guard damage (x a stage-20 foe)', group: 'War map towers',
    desc: 'Extra damage of every tower guard on top of the power above. Default 1.2.' },
  wpMilitia: { kind: 'num', min: 0.1, max: 2, step: 0.05, name: 'Empty garrison strength (x guard)', group: 'War map towers',
    desc: 'A tower whose owner stationed nobody is held by 9 local militia (Yellow Turban bots) at this share of the guard strength. Default 0.6.' },
  wpStamina: { kind: 'int', min: 0, max: 20, name: 'Tower food: Stamina per claim', group: 'War map towers',
    desc: 'Stamina the owner gets per claim period (the food of the tower, the กดรับ button). Default 5. The only Stamina source of the towers.' },
  wpClaimHours: { kind: 'num', min: 0.5, max: 48, step: 0.5, name: 'Tower food: hours per claim', group: 'War map towers',
    desc: 'Hours for one portion of food (Stamina) to be ready. Default 6.' },
  wpClaimCap: { kind: 'int', min: 1, max: 12, name: 'Tower food: portions kept (max)', group: 'War map towers',
    desc: 'Portions that pile up while the owner does not claim; past this the food stops piling up. Default 4 (= 24 h with 6 h portions).' },
  wpShieldMin: { kind: 'int', min: 0, max: 1440, name: 'Tower shield after capture (minutes)', group: 'War map towers',
    desc: 'After a tower changes hands nobody can attack it for this long (time to station a new army). Default 60.' },
  wpRaidHours: { kind: 'num', min: 1, max: 72, step: 1, name: 'Offline play: rival raid every (hours)', group: 'War map towers',
    desc: 'OFFLINE only (no server / not logged in): every this many hours after the shield a rival lord may attack a tower you hold. Online the attackers are real players.' },
  wpRaidChance: { kind: 'num', min: 0, max: 1, step: 0.05, name: 'Offline play: rival raid win chance', group: 'War map towers',
    desc: 'OFFLINE only: chance a rival raid takes the tower (each stationed general lowers it a little, an empty garrison raises it). Default 0.3.' },
  wpVillageGuard: { kind: 'num', min: 0.2, max: 2, step: 0.05, name: 'World village guard (x tower guard)', group: 'War map towers',
    desc: 'The 2 world-map villages (หมู่บ้านกังหันน้ำ / หมู่บ้านนาริมน้ำ) are capture points like the towers; their 9 Yellow Turban guards fight at this share of the tower guard power. Default 0.85 (a little weaker).' },
  wpvStamina: { kind: 'int', min: 0, max: 20, name: 'World village food: Stamina per claim', group: 'War map towers',
    desc: 'Stamina the owner of a world-map village gets per portion of food (รับของ). Default 5.' },
  wpvClaimHours: { kind: 'num', min: 0.5, max: 48, step: 0.5, name: 'World village food: hours per claim', group: 'War map towers',
    desc: 'Hours for one portion of village food. Default 6.' },
  wpvClaimCap: { kind: 'int', min: 1, max: 12, name: 'World village food: portions kept (max)', group: 'War map towers',
    desc: 'Portions of village food that pile up while the owner does not claim. Default 4.' },
  // VILLAGES (user 2026-10-31: "ส่วนที่วงที่เป็นหมู่บ้าน ลองไปคิดระบบหน่อย"; game/villages.js)
  vSilver: { kind: 'int', min: 0, max: 9999, name: 'Village request: Silver Tokens', group: 'Villages',
    desc: 'Silver Tokens paid for each finished village request (deliver goods / clear the bandits). Goodwill Lv 3+ pays 20 % more. Default 30.' },
  vGoodwill: { kind: 'int', min: 0, max: 100, name: 'Village request: goodwill', group: 'Villages',
    desc: 'Goodwill points per finished request (levels at 30 / 80 / 150 / 250). Default 10.' },
  vGiftMats: { kind: 'int', min: 0, max: 20, name: 'Village daily gift: materials', group: 'Villages',
    desc: 'Materials in the daily gift of a goodwill Lv 2 village (Lv 3: +1, Lv 4-5: +2). Never Stamina, never Star Tokens. Default 2.' },
  vDeliverN: { kind: 'int', min: 1, max: 20, name: 'Village request: goods to deliver', group: 'Villages',
    desc: 'How many of the asked material a delivery request needs. Default 3.' },
  jobChangeCost: { kind: 'int', min: 0, max: 9999, name: 'Change Job price (Star Tokens)', group: 'Jobs',
    desc: 'Star Tokens an adventurer pays to change their MAIN JOB (Bruno at the forge, or the Change Job button in the Fashion Shop of Pip). The level and EXP move to the new job hero; every AP and SK point is refunded to spend again; gear the new class cannot wear goes back to the bag; costumes stay owned. 0 = free.' },
  jobChangeFreeLv: { kind: 'int', min: 0, max: 999, name: 'Change Job free below level', group: 'Jobs',
    desc: 'While the main job hero is BELOW this level, changing job is free (no Star Tokens). From this level on the normal price applies. Default 20; 0 = never free.' },
};
/** Neko's shop lists (data/shop.js) the editor can change: id -> {name, cur 'gold' | 'star', weight?, qty?}.
 *  A list is stored only when it differs from the default; it is the shop's FULL list (order kept, [] = empty). */
export const SHOPS = {
  supplies: { name: 'Neko: Supplies (always in stock)', cur: 'gold' },
  specials: { name: 'Neko: Daily Specials (2 per day from this pool)', cur: 'gold' },
  daily: { name: 'Neko: Daily Stock (6 cards per day, 1-5 each, weighted)', cur: 'gold', weight: true },
  star: { name: 'Neko: Star Tab', cur: 'star', qty: true },
};
export const MAX_SHOP_ROWS = 60;
export const MAX_PRICE = { gold: 9999999, star: 99999 };
/** Star Tab rows that are not bag items: the stamina refill and one copy of a pet ('pet:<id>'). */
export const STAMINA_REFILL = 'stamina_refill';
export const MAX_DROP_ROWS = 24;
/** MyBook (data/mybook.js): currencies a book / hero may use, text limits, heroes per book, price cap. */
export const BOOK_CURRENCIES = ['moon', 'star'];
export const BOOK_TEXT = { title: 60, sub: 60, blurb: 300 };
export const MAX_BOOK_HEROES = 60;   // user 2026-10-21: one book may sell many heroes (MyBook pages its cards, 12 per page)
export const MAX_BOOK_PRICE = 99999;
export const MAX_QTY = 99;
/** Pets (data/pets.js stats -> hero page sheet stats via PET_STAT_INFO; game/stats.js computeStats + profile.battleSheet): bonus keys, limits, Sun price cap. */
export const PET_STAT_KEYS = ['hp', 'atk', 'matk', 'def', 'mdef', 'hit', 'flee', 'block', 'counter', 'spd', 'aspd', 'lucky', 'crit', 'str', 'agi', 'int', 'luk', 'lds', 'summons'];   // = data/pets.js PET_STAT_INFO keys (hit..counter: 2026-11-01)
export const PET_STAT_MAX = 9999;
export const PET_SUMMONS_MAX = 5;
export const MAX_PET_PRICE = 9999999;
/** Battle Pass (data/battlepass.js): season / XP / price ranges, rewards per cell, quantity caps (currency vs items). */
export const BP_LIMITS = { days: [0, 365], season: [1, 9999], xpPerLevel: [100, 100000], premiumPrice: [1, 99999], rewards: 6, qty: 999, currencyQty: 999999 };
/** COSTUMES (data/costumes.js): Fashion Shop currencies, price cap, sort order range. */
export const COSTUME_CURRENCIES = ['sun', 'star', 'moon'];
export const COSTUME_LIMITS = { price: [0, 99999], order: [0, 99999] };
export const COSTUME_FIELDS = ['price', 'currency', 'onSale', 'bondOnly', 'order', 'isNew'];
/** House rule (user): no item that restores Stamina is offered in shops / the pass without asking the user first. */
export function restoresStamina(d) { return !!d && (d.use === 'stamina' || +d.stamina > 0); }
export const MAX_ABS = 1e6;
/** Boxes tab (items.js BOX TABLES): limits of an edited table + new key items. */
export const BOX_LIMITS = { groups: 8, entries: 80, rolls: 20, qty: 999, currencyQty: 999999, gearQty: 10, mats: 50, weight: 100000, label: 40, keys: 20, keyName: 40 };
export const BOX_GEAR_TIERS = ['common', 'rare', 'mythic'];
export const BOX_SLOTS = ['weapon', 'armor', 'cloak', 'ring', 'accessory', 'gem'];
export const BOX_MAT_RARITIES = ['common', 'rare', 'epic', 'legendary'];
export const BOX_STEPS = [1, 5, 10, 50, 100];
export const BOX_CURRENCY = ['gold_coin', 'star_token'];
export const KEY_RARITIES = ['common', 'rare', 'epic', 'legendary'];

/** ITEMS tab (data/items.js): editable fields per item kind + limits. */
export const ITEM_TEXT = { name: 40, desc: 300 };
export const ITEM_TEXT_TH = { nameTh: 40, descTh: 300 };
export const ITEM_RARITIES = ['common', 'rare', 'epic', 'legendary', 'mythic'];
/** Stats an equipment piece may carry (game/stats.js computeStats KEYS). aspd = seconds FASTER, stored negative. */
export const GEAR_STAT_KEYS = ['hp', 'atk', 'matk', 'def', 'mdef', 'spd', 'aspd', 'lucky', 'str', 'agi', 'int', 'luk', 'crit', 'lds'];
export const GEAR_SLOTS = ['weapon', 'armor', 'cloak', 'ring', 'accessory', 'gem'];
/** Gear types a piece of each slot may take (data/items.js GEAR_TYPES; cloak / ring / accessory / gem keep their own). */
export const GEAR_SLOT_TYPES = { weapon: ['sword', 'axe', 'bow', 'gun', 'dagger', 'staff', 'spear', 'mace', 'lute', 'tome'], armor: ['leather', 'plate', 'robe'],
  cloak: ['cloak'], ring: ['ring'], accessory: ['accessory'], gem: ['gem'] };
/** Arena biomes a material may be found in (data/biomes.js FIGHT_BIOMES; random rolls weigh the room's biome x3). */
export const MATERIAL_BIOMES = ['forest', 'castle', 'snow', 'desert', 'volcano', 'mire', 'sky', 'crystal', 'rift'];
/** Legacy consumable effect numbers (only the ones the item already has; the `use` decides what they do). */
export const ITEM_EFFECT_KEYS = ['amount', 'atpower', 'exp', 'cost'];
export const ITEM_LIMITS = { price: [0, 9999999], amount: [1, 999999], atpower: [0, 99], exp: [0, 999999], cost: [1, 999], roomWeight: [0, 100],
  lv: [1, 30], stat: 99999, crit: 1, aspd: 1, lds: 10, stats: 14, stack: [1, 999], dropWeight: [0, 100], marketValue: [0, 9999999],
  stamina: [0, 999], upPer: [0, 1], maxPlus: [0, 12], oreCost: [1, 99], effects: 8 };
/** Next-adventure boosts (data/items.js RUN_BOOSTS; phoenix = revive once). */
export const ITEM_BOOSTS = ['might', 'guard', 'swift', 'luck', 'wisdom', 'phoenix', 'coin', 'return', 'lantern'];
/** Stats a 'buff' effect may raise for the next adventure(s) (game/profile.js BUFF_STATS; crit = fraction, aspd = s). */
export const ITEM_BUFF_STATS = ['hp', 'atk', 'matk', 'def', 'mdef', 'spd', 'aspd', 'lucky', 'str', 'agi', 'int', 'luk', 'crit'];
/**
 * USE effects of a consumable / usable material (game/inventory.js runEffects). Every field is a whole number unless said:
 *   atpower {n} ATpower · stamina {n} Stamina (user 2026-10-21: allowed, only when set in the editor) · exp {n} hero EXP ·
 *   treat {n} hero EXP (needs a pet) · party {n} EXP to every hero · levelup {} · sk {n} · apReset {} · bpxp {n} ·
 *   stars {n} Star Tokens · feathers {n} Silver Tokens · gold {n: [min, max]} Gold Tokens · give {item, n} an item ·
 *   fuse {n} use n of this stack for 1 Star Token · boost {boost} next-adventure boost · buff {stat, v?, pct?, runs}
 *   stat bonus for the next `runs` adventures · box {box} open a box table · rename {}
 */
export const ITEM_USE_EFFECTS = {
  atpower: { n: [1, 99] }, stamina: { n: [1, 999] }, exp: { n: [1, 999999] }, treat: { n: [1, 999999] }, party: { n: [1, 999999] }, levelup: {}, sk: { n: [1, 99] },
  apReset: {}, bpxp: { n: [1, 999999] }, stars: { n: [1, 9999] }, feathers: { n: [1, 99999] }, gold: { pair: [0, 9999999] }, give: { item: true, n: [1, 999] },
  fuse: { n: [1, 999] }, boost: { boost: true }, buff: { stat: true, v: [-9999, 9999], pct: [0, 500], runs: [1, 10] }, box: { box: true }, rename: {},
};
/** Effects that act on the selected hero (the bag asks for a hero). */
export const HERO_EFFECTS = ['exp', 'treat', 'levelup', 'sk', 'apReset'];
/** PASSIVE effects of an equipment piece (game/stats.js computeStats, combat.js): crit (% points crit chance),
 *  monster / boss / human (% more damage), lifesteal (% of damage dealt healed), thorns (% of damage taken reflected),
 *  pct {stat} (+% of the final hp / atk / matk / def / mdef / spd). */
export const GEAR_EFFECTS = { crit: [0, 100], monster: [0, 500], boss: [0, 500], human: [0, 500], lifesteal: [0, 100], thorns: [0, 500], pct: [-90, 500] };
export const GEAR_PCT_STATS = ['hp', 'atk', 'matk', 'def', 'mdef', 'spd'];
/** Stat value bounds: crit = fraction (0.05 = 5 %), aspd = seconds faster (stored <= 0), lds = LDS points. */
export function gearStatError(k, v) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 'number expected';
  if (k === 'aspd') return v > 0 || v < -ITEM_LIMITS.aspd ? `-${ITEM_LIMITS.aspd}..0 expected (seconds faster, negative)` : null;
  const max = k === 'crit' ? ITEM_LIMITS.crit : k === 'lds' ? ITEM_LIMITS.lds : ITEM_LIMITS.stat;
  return v < 0 || v > max ? `0-${max} expected` : null;
}
/** Item kind for the editor / schema: 'equipment' | 'consumable' | 'material' | null. */
export function itemKindOf(d) { return d && (d.kind === 'equipment' || d.kind === 'consumable' || d.kind === 'material') && !d.customKey ? d.kind : null; }
/** The effect list an item has by default (from its `use`; the editor starts from it). [] = no editable effect. */
export function defaultEffectsOf(d) {
  if (!d) return [];
  if (Array.isArray(d.effects)) return d.effects.map((e) => Object.assign({}, e));
  const u = d.use, n = d.amount;
  if (['atpower', 'stamina', 'exp', 'treat', 'party', 'sk', 'bpxp', 'stars', 'feathers'].includes(u) && typeof n === 'number') return [{ type: u, n }];
  if (u === 'levelup' || u === 'apReset' || u === 'rename') return [{ type: u }];
  if (u === 'snack') return [].concat(d.atpower > 0 ? [{ type: 'atpower', n: d.atpower }] : [], d.exp > 0 ? [{ type: 'exp', n: d.exp }] : []);
  if (u === 'box' || u === 'gold' || u === 'petEgg') return [{ type: 'box', box: d.id }];
  if (u === 'shard') return [{ type: 'fuse', n: d.cost || 10 }];
  if (u === 'boost') return [{ type: 'boost', boost: d.boost }];
  return [];
}

/** Text fields that may be renamed: field -> max length. */
export const MONSTER_TEXT = { name: 60, subtitle: 80 };
export const HERO_TEXT = { name: 40, title: 60, role: 60, desc: 600, basicName: 60, basicDesc: 600, skillName: 60, skillDesc: 600, ultName: 60, ultDesc: 600 };
export const TRAIT_TEXT = { name: 60, desc: 400 };
/** Top-level hero numbers that may be changed (the rest are art / layout numbers). */
export const HERO_NUMBERS = ['hp', 'speed', 'skillCd'];
/** Nested hero objects whose numbers may be changed. */
export const HERO_NESTED = ['stats', 'trait', 'pip'];
export const PRIMARY_KEYS = ['str', 'agi', 'int', 'luk'];
/** Thai texts of a hero (registered into the Thai dictionary for the English text): field -> max length. */
export const HERO_TEXT_TH = { nameTh: 40, titleTh: 60, descTh: 600, basicNameTh: 60, basicDescTh: 600, skillNameTh: 60, skillDescTh: 600,
  ultNameTh: 60, ultDescTh: 600, traitNameTh: 60, traitDescTh: 400 };
/** Kit tunables (data/kit_tuning): hero.tune[slot][key], bounds from the table meta. */
export const TUNE_SLOTS = ['basic', 'skill', 'ult', 'trait', 'companion'];
/** Monster fields that are never editable (identity / wiring). */
const MONSTER_LOCKED = new Set(['id', 'boss', 'elite', 'explore', 'minion', 'standIn', 'vol']);
const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MIN_ONE = new Set(['hp']);

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/** Is `v` an acceptable replacement for the base number `b` (field `k`)? -> error text or null. */
export function numberError(k, b, v) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 'not a number';
  if (Math.abs(v) > MAX_ABS) return 'out of range';
  if (b >= 0 && v < 0) return 'must be >= 0';
  if (MIN_ONE.has(k) && v < 1) return 'must be >= 1';
  return null;
}

function cleanNumbers(base, patch, path, errs, depth, textRules) {
  const out = {};
  if (!isObj(patch)) { errs.push(`${path}: object expected`); return out; }
  for (const k of Object.keys(patch)) {
    const p = `${path}.${k}`, v = patch[k];
    if (BAD_KEYS.has(k)) { errs.push(`${p}: forbidden key`); continue; }
    if (!own(base, k)) { errs.push(`${p}: unknown field`); continue; }
    const b = base[k];
    if (typeof b === 'number') {
      const e = numberError(k, b, v);
      if (e) errs.push(`${p}: ${e}`); else out[k] = v;
    } else if (typeof b === 'string') {
      const max = textRules && depth === 0 ? textRules[k] : 0;
      if (!max) { errs.push(`${p}: text field not editable`); continue; }
      if (typeof v !== 'string') { errs.push(`${p}: text expected`); continue; }
      const s = v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
      if (!s) errs.push(`${p}: empty text`);
      else if (s.length > max) errs.push(`${p}: longer than ${max}`);
      else out[k] = s;
    } else if (Array.isArray(b)) {
      if (!b.length || !b.every((x) => typeof x === 'number')) { errs.push(`${p}: list not editable`); continue; }
      if (!Array.isArray(v) || v.length !== b.length) { errs.push(`${p}: list of ${b.length} numbers expected`); continue; }
      const bad = v.map((x, i) => numberError(k, b[i], x)).find(Boolean);
      if (bad) errs.push(`${p}: ${bad}`); else out[k] = v.slice();
    } else if (isObj(b)) {
      if (depth >= 4) { errs.push(`${p}: too deep`); continue; }
      const sub = cleanNumbers(b, v, p, errs, depth + 1, null);
      if (Object.keys(sub).length) out[k] = sub;
    } else errs.push(`${p}: not editable`);
  }
  return out;
}

/** Clean one monster / boss patch against its base def. */
export function cleanMonster(base, patch, path, errs) {
  if (!isObj(patch)) { errs.push(`${path}: object expected`); return {}; }
  const pre = {};
  for (const k of Object.keys(patch)) {
    if (MONSTER_LOCKED.has(k)) errs.push(`${path}.${k}: not editable`); else pre[k] = patch[k];
  }
  return cleanNumbers(base, pre, path, errs, 0, MONSTER_TEXT);
}

/** Clean one hero patch against its base def (+ primary stats). */
export function cleanHero(base, patch, path, errs, tuneMeta = null) {
  const out = {};
  if (!isObj(patch)) { errs.push(`${path}: object expected`); return out; }
  for (const k of Object.keys(patch)) {
    const p = `${path}.${k}`, v = patch[k];
    if (BAD_KEYS.has(k)) { errs.push(`${p}: forbidden key`); continue; }
    if (k === 'primary') {
      if (!isObj(v)) { errs.push(`${p}: object expected`); continue; }
      const pr = {};
      for (const s of Object.keys(v)) {
        const x = v[s];
        if (!PRIMARY_KEYS.includes(s)) errs.push(`${p}.${s}: unknown stat`);
        else if (!Number.isInteger(x) || x < 0 || x > 99) errs.push(`${p}.${s}: whole number 0-99 expected`);
        else pr[s] = x;
      }
      if (Object.keys(pr).length) out.primary = pr;
    } else if (k === 'scale') {   // skill power scaling: { basic|skill|ult: { STR|AGI|INT|DEX|LUK|DEF|HP|SPD: % per point | { mode: 'pct'|'flat', v } } } (game/combat.js scaleParts)
      if (!isObj(v)) { errs.push(`${p}: object expected`); continue; }
      const sc = {};
      for (const slot of Object.keys(v)) {
        if (!['basic', 'skill', 'ult'].includes(slot) || !isObj(v[slot])) { errs.push(`${p}.${slot}: basic / skill / ult expected`); continue; }
        for (const st of Object.keys(v[slot])) {
          const x = v[slot][st];
          const mode = isObj(x) ? x.mode : 'pct', n = isObj(x) ? x.v : x;
          if (!SCALE_STATS.includes(st)) errs.push(`${p}.${slot}.${st}: unknown stat`);
          else if (mode !== 'pct' && mode !== 'flat') errs.push(`${p}.${slot}.${st}.mode: 'pct' or 'flat' expected`);
          else if (typeof n !== 'number' || !Number.isFinite(n) || (mode === 'pct' ? n < -100 || n > 100 : n < -1000 || n > 1000)) errs.push(`${p}.${slot}.${st}: ${mode === 'pct' ? '-100..100 (% per point)' : '-1000..1000 (damage per point)'} expected`);
          else (sc[slot] || (sc[slot] = {}))[st] = isObj(x) ? { mode, v: n } : n;
        }
      }
      if (Object.keys(sc).length) out.scale = sc;
    } else if (k === 'tune') {
      if (!isObj(v)) { errs.push(`${p}: object expected`); continue; }
      const tu = {};
      for (const slot of Object.keys(v)) {
        const M = tuneMeta && own(tuneMeta, slot) ? tuneMeta[slot] : null;
        if (!M || !isObj(v[slot])) { errs.push(`${p}.${slot}: unknown kit slot`); continue; }
        for (const key of Object.keys(v[slot])) {
          const d = own(M, key) ? M[key] : null, x = v[slot][key];
          if (!d) { errs.push(`${p}.${slot}.${key}: unknown tunable`); continue; }
          if (typeof x !== 'number' || !Number.isFinite(x) || x < d.min || x > d.max) { errs.push(`${p}.${slot}.${key}: ${d.min}-${d.max} expected`); continue; }
          (tu[slot] || (tu[slot] = {}))[key] = x;
        }
      }
      if (Object.keys(tu).length) out.tune = tu;
    } else if (own(HERO_TEXT_TH, k)) {
      const t = typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim() : '';
      if (!t || t.length > HERO_TEXT_TH[k]) errs.push(`${p}: text of 1-${HERO_TEXT_TH[k]} characters expected`);
      else out[k] = t;
    } else if (own(HERO_TEXT, k)) {
      const sub = cleanNumbers(base, { [k]: v }, path, errs, 0, HERO_TEXT);
      if (own(sub, k)) out[k] = sub[k];
    } else if (HERO_NUMBERS.includes(k)) {
      if (!own(base, k) || typeof base[k] !== 'number') { errs.push(`${p}: unknown field`); continue; }
      const e = numberError(k, base[k], v);
      if (e) errs.push(`${p}: ${e}`); else out[k] = v;
    } else if (HERO_NESTED.includes(k)) {
      if (!isObj(base[k])) { errs.push(`${p}: unknown field`); continue; }
      // trait: name / desc are text (depth-0 rules of cleanNumbers on the trait object), the rest numbers
      const sub = cleanNumbers(base[k], v, p, errs, k === 'trait' ? 0 : 1, k === 'trait' ? TRAIT_TEXT : null);
      if (Object.keys(sub).length) out[k] = sub;
    } else errs.push(`${p}: not editable`);
  }
  return out;
}

/** Clean a drop list. items: Set / object of valid item ids. */
export function cleanDrops(rows, items, path, errs) {
  const out = [];
  if (!Array.isArray(rows)) { errs.push(`${path}: list expected`); return out; }
  if (rows.length > MAX_DROP_ROWS) errs.push(`${path}: more than ${MAX_DROP_ROWS} rows (extra rows ignored)`);
  const has = (id) => (items instanceof Set ? items.has(id) : !!items && own(items, id));
  rows.slice(0, MAX_DROP_ROWS).forEach((r, i) => {
    const p = `${path}[${i}]`;
    if (!isObj(r)) { errs.push(`${p}: object expected`); return; }
    const extra = Object.keys(r).filter((k) => !['item', 'chance', 'min', 'max'].includes(k));
    if (extra.length) errs.push(`${p}: unknown field ${extra.join(', ')}`);
    if (typeof r.item !== 'string' || !has(r.item)) { errs.push(`${p}.item: unknown item ${JSON.stringify(r.item)}`); return; }
    const c = r.chance;
    if (typeof c !== 'number' || !Number.isFinite(c) || c < 0 || c > 100) { errs.push(`${p}.chance: 0-100 expected`); return; }
    const min = r.min == null ? 1 : r.min, max = r.max == null ? min : r.max;
    if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max > MAX_QTY || min > max) { errs.push(`${p}: quantity must be whole numbers 1-${MAX_QTY}, min <= max`); return; }
    out.push({ item: r.item, chance: Math.round(c * 1e4) / 1e4, min, max });
  });
  return out;
}

/**
 * Clean one MyBook book record (full record; text fields optional = keep the default). catalog.books: default records,
 * catalog.bookHeroes: hero ids a book may sell (no main-job heroes). -> clean record (any bad field is an error).
 */
export function cleanBook(id, b, catalog, path, errs) {
  const out = {};
  if (!isObj(b)) { errs.push(`${path}: object expected`); return out; }
  const extra = Object.keys(b).filter((k) => !['title', 'sub', 'blurb', 'currency', 'unlock', 'heroes', 'art'].includes(k));
  if (extra.length) errs.push(`${path}: unknown field ${extra.join(', ')}`);
  for (const k of Object.keys(BOOK_TEXT)) {
    if (b[k] == null) continue;
    const t = typeof b[k] === 'string' ? b[k].replace(/[\u0000-\u001f\u007f]/g, ' ').trim() : '';
    if (!t || t.length > BOOK_TEXT[k]) errs.push(`${path}.${k}: text of 1-${BOOK_TEXT[k]} characters expected`); else out[k] = t;
  }
  if (b.art != null) { const arts = catalog.bookArts || new Set(); if (typeof b.art !== 'string' || !arts.has(b.art)) errs.push(`${path}.art: unknown art set ${JSON.stringify(b.art)}`); else out.art = b.art; }
  if (b.currency != null) { if (!BOOK_CURRENCIES.includes(b.currency)) errs.push(`${path}.currency: ${BOOK_CURRENCIES.join(' | ')} expected`); else out.currency = b.currency; }
  if (b.unlock !== undefined) {
    if (b.unlock === null) out.unlock = null;
    else if (!isObj(b.unlock)) errs.push(`${path}.unlock: null (free) or {cost, currency} expected`);
    else {
      const c = b.unlock.cost, cu = b.unlock.currency == null ? 'moon' : b.unlock.currency;
      if (!Number.isInteger(c) || c < 0 || c > MAX_BOOK_PRICE) errs.push(`${path}.unlock.cost: whole number 0-${MAX_BOOK_PRICE} expected`);
      else if (!BOOK_CURRENCIES.includes(cu)) errs.push(`${path}.unlock.currency: ${BOOK_CURRENCIES.join(' | ')} expected`);
      else out.unlock = { cost: c, currency: cu };
    }
  }
  if (b.heroes != null) {
    if (!Array.isArray(b.heroes)) errs.push(`${path}.heroes: list expected`);
    else {
      if (b.heroes.length > MAX_BOOK_HEROES) errs.push(`${path}.heroes: more than ${MAX_BOOK_HEROES} heroes`);
      const seen = new Set(), rows = [];
      const ok = (hid) => !!catalog.bookHeroes && (catalog.bookHeroes instanceof Set ? catalog.bookHeroes.has(hid) : own(catalog.bookHeroes, hid));
      b.heroes.slice(0, MAX_BOOK_HEROES).forEach((r, i) => {
        const p = `${path}.heroes[${i}]`;
        if (!isObj(r)) { errs.push(`${p}: object expected`); return; }
        const ex = Object.keys(r).filter((k) => !['id', 'price', 'currency', 'added'].includes(k));   // added: shipped-row date (data/mybook.js), ignored
        if (ex.length) { errs.push(`${p}: unknown field ${ex.join(', ')}`); return; }
        if (typeof r.id !== 'string' || !ok(r.id)) { errs.push(`${p}.id: unknown hero ${JSON.stringify(r.id)}`); return; }
        if (seen.has(r.id)) { errs.push(`${p}.id: listed twice`); return; }
        if (!Number.isInteger(r.price) || r.price < 1 || r.price > MAX_BOOK_PRICE) { errs.push(`${p}.price: whole number 1-${MAX_BOOK_PRICE} expected`); return; }
        if (r.currency != null && !BOOK_CURRENCIES.includes(r.currency)) { errs.push(`${p}.currency: ${BOOK_CURRENCIES.join(' | ')} expected`); return; }
        seen.add(r.id);
        rows.push(r.currency != null ? { id: r.id, price: r.price, currency: r.currency } : { id: r.id, price: r.price });
      });
      out.heroes = rows;
    }
  }
  return out;
}

/** Clean one Craft recipe {set, item, n, need: [[id, n]], on}. Materials: stack items (catalog.keyItems = materials + consumables);
 *  the made item: a stack item or set gear (craft_extra.js CRAFT_GEAR; never the old equipment). */
export function cleanCraft(id, rec, catalog, path, errs) {
  if (!isObj(rec)) { errs.push(`${path}: object expected`); return null; }
  const extra = Object.keys(rec).filter((k) => !CRAFT_FIELDS.includes(k));
  if (extra.length) { errs.push(`${path}: unknown field ${extra.join(', ')}`); return null; }
  const items = catalog.keyItems || new Set(), L = CRAFT_LIMITS, int = (v, [a, b]) => Number.isInteger(v) && v >= a && v <= b;
  if (!CRAFT_SET_IDS.includes(rec.set)) { errs.push(`${path}.set: ${CRAFT_SET_IDS.join(' | ')} expected`); return null; }
  if (typeof rec.item !== 'string' || !(items.has(rec.item) || Object.prototype.hasOwnProperty.call(CRAFT_GEAR, rec.item))) { errs.push(`${path}.item: not craftable ${JSON.stringify(rec.item)}`); return null; }
  const n = rec.n == null ? 1 : rec.n;
  if (!int(n, L.n)) { errs.push(`${path}.n: whole number ${L.n[0]}-${L.n[1]} expected`); return null; }
  if (!Array.isArray(rec.need) || !rec.need.length || rec.need.length > L.need) { errs.push(`${path}.need: 1-${L.need} materials expected`); return null; }
  const need = [], seen = new Set();
  for (const [i, r] of rec.need.entries()) {
    if (!Array.isArray(r) || r.length !== 2 || typeof r[0] !== 'string' || !items.has(r[0])) { errs.push(`${path}.need[${i}]: [knownItemId, count] expected`); return null; }
    if (seen.has(r[0])) { errs.push(`${path}.need[${i}]: ${r[0]} listed twice`); return null; }
    if (!int(r[1], L.count)) { errs.push(`${path}.need[${i}]: count ${L.count[0]}-${L.count[1]} expected`); return null; }
    seen.add(r[0]); need.push([r[0], r[1]]);
  }
  if (rec.on != null && typeof rec.on !== 'boolean') { errs.push(`${path}.on: true / false expected`); return null; }
  return { set: rec.set, item: rec.item, n, need, on: rec.on !== false };
}

/** Clean one costume's shop rules {price?, currency?, onSale?, bondOnly?, order?, isNew?}. catalog.costumes: known keys. */
export function cleanCostume(id, rec, catalog, path, errs) {
  const out = {};
  if (!isObj(rec)) { errs.push(`${path}: object expected`); return out; }
  const extra = Object.keys(rec).filter((k) => !COSTUME_FIELDS.includes(k));
  if (extra.length) errs.push(`${path}: unknown field ${extra.join(', ')}`);
  const L = COSTUME_LIMITS;
  if (rec.price != null) { if (!Number.isInteger(rec.price) || rec.price < L.price[0] || rec.price > L.price[1]) errs.push(`${path}.price: whole number ${L.price[0]}-${L.price[1]} expected`); else out.price = rec.price; }
  if (rec.currency != null) { if (!COSTUME_CURRENCIES.includes(rec.currency)) errs.push(`${path}.currency: ${COSTUME_CURRENCIES.join(' | ')} expected`); else out.currency = rec.currency; }
  if (rec.order != null) { if (!Number.isInteger(rec.order) || rec.order < L.order[0] || rec.order > L.order[1]) errs.push(`${path}.order: whole number ${L.order[0]}-${L.order[1]} expected`); else out.order = rec.order; }
  for (const k of ['onSale', 'bondOnly', 'isNew']) if (rec[k] != null) { if (typeof rec[k] !== 'boolean') errs.push(`${path}.${k}: true / false expected`); else out[k] = rec[k]; }
  return out;
}

/** Clean one shop list. catalog.shopItems: stack items a shop may sell; catalog.starExtras: Star Tab specials. */
export function cleanShop(shop, rows, catalog, path, errs) {
  const S = SHOPS[shop], out = [], seen = new Set();
  if (!Array.isArray(rows)) { errs.push(`${path}: list expected`); return out; }
  if (rows.length > MAX_SHOP_ROWS) errs.push(`${path}: more than ${MAX_SHOP_ROWS} rows (extra rows ignored)`);
  const has = (set, id) => !!set && (set instanceof Set ? set.has(id) : own(set, id));
  rows.slice(0, MAX_SHOP_ROWS).forEach((r, i) => {
    const p = `${path}[${i}]`;
    if (!isObj(r)) { errs.push(`${p}: object expected`); return; }
    const allowed = ['item', 'price'].concat(S.weight ? ['weight'] : [], S.qty ? ['n'] : []);
    const extra = Object.keys(r).filter((k) => !allowed.includes(k));
    if (extra.length) { errs.push(`${p}: unknown field ${extra.join(', ')}`); return; }
    const okItem = typeof r.item === 'string' && (has(catalog.shopItems, r.item) || (shop === 'star' && has(catalog.starExtras, r.item)));
    if (!okItem) { errs.push(`${p}.item: not sold in shops ${JSON.stringify(r.item)}`); return; }
    const key = r.item + (S.qty ? ':' + (r.n || 1) : '');
    if (seen.has(key)) { errs.push(`${p}.item: listed twice`); return; }
    if (!Number.isInteger(r.price) || r.price < 1 || r.price > MAX_PRICE[S.cur]) { errs.push(`${p}.price: whole number 1-${MAX_PRICE[S.cur]} expected`); return; }
    const row = { item: r.item, price: r.price };
    if (S.weight) {
      const w = r.weight == null ? 1 : r.weight;
      if (typeof w !== 'number' || !Number.isFinite(w) || w < 0.01 || w > 100) { errs.push(`${p}.weight: 0.01-100 expected`); return; }
      row.weight = Math.round(w * 1000) / 1000;
    }
    if (S.qty) {
      const n = r.n == null ? 1 : r.n;
      if (!Number.isInteger(n) || n < 1 || n > MAX_QTY) { errs.push(`${p}.n: whole number 1-${MAX_QTY} expected`); return; }
      if ((r.item === STAMINA_REFILL || /^pet:/.test(r.item)) && n !== 1) { errs.push(`${p}.n: must be 1`); return; }
      row.n = n;
    }
    seen.add(key);
    out.push(row);
  });
  return out;
}

/** Clean one pet record {stats?, price?}. catalog.pets: valid pet ids. */
export function cleanPet(id, rec, catalog, path, errs) {
  const out = {};
  if (!isObj(rec)) { errs.push(`${path}: object expected`); return out; }
  const extra = Object.keys(rec).filter((k) => !['stats', 'price'].includes(k));
  if (extra.length) errs.push(`${path}: unknown field ${extra.join(', ')}`);
  if (rec.price != null) {
    if (!Number.isInteger(rec.price) || rec.price < 0 || rec.price > MAX_PET_PRICE) errs.push(`${path}.price: whole number 0-${MAX_PET_PRICE} expected (0 = not sold)`);
    else out.price = rec.price;
  }
  if (rec.stats != null) {
    if (!isObj(rec.stats)) errs.push(`${path}.stats: object expected`);
    else {
      const st = {};
      let bad = false;
      for (const k of Object.keys(rec.stats)) {
        const v = rec.stats[k];
        if (!PET_STAT_KEYS.includes(k)) { errs.push(`${path}.stats.${k}: unknown stat`); bad = true; continue; }
        const max = k === 'summons' ? PET_SUMMONS_MAX : PET_STAT_MAX;
        if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > max || (k === 'summons' && !Number.isInteger(v))) { errs.push(`${path}.stats.${k}: ${k === 'summons' ? 'whole number ' : ''}0-${max} expected`); bad = true; continue; }
        st[k] = Math.round(v * 1000) / 1000;
      }
      if (!bad) out.stats = st;
    }
  }
  return out;
}

/** Clean one Battle Pass reward entry -> entry or null (error pushed). */
export function cleanBpReward(r, catalog, p, errs) {
  const has = (set, id) => !!set && (set instanceof Set ? set.has(id) : own(set, id));
  if (!isObj(r)) { errs.push(`${p}: object expected`); return null; }
  const keys = Object.keys(r);
  const one = (k, ok, what) => {
    if (keys.length !== 1) { errs.push(`${p}: only "${k}" expected`); return null; }
    if (typeof r[k] !== 'string' || !ok(r[k])) { errs.push(`${p}.${k}: unknown ${what} ${JSON.stringify(r[k])}`); return null; }
    return { [k]: r[k] };
  };
  if (own(r, 'gear')) return one('gear', (x) => x === 'class' || has(catalog.gear, x), 'equipment');
  if (own(r, 'pet')) return one('pet', (x) => has(catalog.pets, x), 'pet');
  if (own(r, 'hero')) return one('hero', (x) => has(catalog.heroes, x), 'hero');
  if (own(r, 'theme')) return one('theme', (x) => has(catalog.themes, x), 'camp theme');
  const extra = keys.filter((k) => k !== 'id' && k !== 'n');
  if (extra.length) { errs.push(`${p}: unknown field ${extra.join(', ')}`); return null; }
  if (typeof r.id !== 'string' || !has(catalog.bpItems, r.id)) { errs.push(`${p}.id: not a Battle Pass item ${JSON.stringify(r.id)}`); return null; }
  const cap = has(catalog.bpCurrency, r.id) ? BP_LIMITS.currencyQty : BP_LIMITS.qty, n = r.n == null ? 1 : r.n;
  if (!Number.isInteger(n) || n < 1 || n > cap) { errs.push(`${p}.n: whole number 1-${cap} expected`); return null; }
  return { id: r.id, n };
}

/** Clean the battlepass section (season settings + edited reward cells). Bad fields are left out (and reported). */
export function cleanBattlepass(rec, catalog, path, errs) {
  const out = {};
  if (!isObj(rec)) { errs.push(`${path}: object expected`); return out; }
  const L = BP_LIMITS;
  const extra = Object.keys(rec).filter((k) => !['days', 'start', 'season', 'xpPerLevel', 'premiumPrice', 'levels'].includes(k));
  if (extra.length) errs.push(`${path}: unknown field ${extra.join(', ')}`);
  for (const k of ['days', 'season', 'xpPerLevel', 'premiumPrice']) {
    if (rec[k] == null) continue;
    const [lo, hi] = L[k];
    if (!Number.isInteger(rec[k]) || rec[k] < lo || rec[k] > hi) errs.push(`${path}.${k}: whole number ${lo}-${hi} expected`); else out[k] = rec[k];
  }
  if (rec.start != null) {
    const m = typeof rec.start === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(rec.start);
    const d = m && new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    if (!m || +m[1] < 2000 || +m[1] > 2200 || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) errs.push(`${path}.start: date 'YYYY-MM-DD' expected`);
    else out.start = rec.start;
  }
  if (rec.levels != null) {
    if (!isObj(rec.levels)) errs.push(`${path}.levels: object expected`);
    else {
      const lv = {}, max = catalog.bpLevels || 100;
      for (const k of Object.keys(rec.levels)) {
        const p = `${path}.levels.${k}`, n = Number(k), cell = rec.levels[k];
        if (!/^\d+$/.test(k) || n < 1 || n > max) { errs.push(`${p}: level 1-${max} expected`); continue; }
        if (!isObj(cell)) { errs.push(`${p}: object expected`); continue; }
        const c = {};
        for (const t of Object.keys(cell)) {
          if (t !== 'free' && t !== 'premium') { errs.push(`${p}.${t}: free | premium expected`); continue; }
          const list = cell[t];
          if (!Array.isArray(list)) { errs.push(`${p}.${t}: list expected`); continue; }
          if (list.length > L.rewards) { errs.push(`${p}.${t}: more than ${L.rewards} rewards`); continue; }
          const n0 = errs.length, rows = list.map((r, i) => cleanBpReward(r, catalog, `${p}.${t}[${i}]`, errs));
          if (errs.length === n0) c[t] = rows;   // any bad reward -> that cell keeps its default
        }
        if (Object.keys(c).length) lv[k] = c;
      }
      if (Object.keys(lv).length) out.levels = lv;
    }
  }
  return out;
}

const intPair = (v, lo, hi) => Array.isArray(v) && v.length === 2 && v.every((x) => Number.isInteger(x)) && v[0] >= lo && v[1] <= hi && v[0] <= v[1];
const cleanText = (v) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim() : '');
/** Clean one box table entry -> entry or null (error pushed). mode = the group's mode. */
export function cleanBoxEntry(e, mode, catalog, p, errs) {
  const has = (set, id) => !!set && (set instanceof Set ? set.has(id) : own(set, id));
  if (!isObj(e)) { errs.push(`${p}: object expected`); return null; }
  const kinds = ['item', 'gear', 'mats', 'none'].filter((k) => own(e, k));
  if (kinds.length !== 1) { errs.push(`${p}: exactly one of item / gear / mats / none expected`); return null; }
  const kind = kinds[0];
  const allowed = { item: ['item', 'n', 'step'], gear: ['gear', 'slot', 'n'], mats: ['mats', 'act', 'minRarity'], none: ['none'] }[kind].concat(mode === 'pick' ? ['w'] : ['p']);
  const extra = Object.keys(e).filter((k) => !allowed.includes(k));
  if (extra.length) { errs.push(`${p}: unknown field ${extra.join(', ')}${mode === 'pick' ? ' (pick groups use w)' : ' (all groups use p)'}`); return null; }
  const out = {};
  if (kind === 'none') {
    if (e.none !== true) { errs.push(`${p}.none: true expected`); return null; }
    if (mode !== 'pick') { errs.push(`${p}: "nothing" only fits a pick group`); return null; }
    out.none = true;
  } else if (kind === 'gear') {
    if (!BOX_GEAR_TIERS.includes(e.gear)) { errs.push(`${p}.gear: ${BOX_GEAR_TIERS.join(' | ')} expected`); return null; }
    out.gear = e.gear;
    if (e.slot != null) { if (!BOX_SLOTS.includes(e.slot)) { errs.push(`${p}.slot: ${BOX_SLOTS.join(' | ')} expected`); return null; } out.slot = e.slot; }
    if (e.n != null) { if (!intPair(e.n, 1, BOX_LIMITS.gearQty)) { errs.push(`${p}.n: [min, max] whole numbers 1-${BOX_LIMITS.gearQty} expected`); return null; } out.n = e.n.slice(); }
  } else if (kind === 'mats') {
    if (!intPair(e.mats, 1, BOX_LIMITS.mats)) { errs.push(`${p}.mats: [min, max] whole numbers 1-${BOX_LIMITS.mats} expected`); return null; }
    out.mats = e.mats.slice();
    if (e.act != null) { if (!Number.isInteger(e.act) || e.act < 0 || e.act > 3) { errs.push(`${p}.act: 0-3 expected`); return null; } out.act = e.act; }
    if (e.minRarity != null) { if (!BOX_MAT_RARITIES.includes(e.minRarity)) { errs.push(`${p}.minRarity: ${BOX_MAT_RARITIES.join(' | ')} expected`); return null; } out.minRarity = e.minRarity; }
  } else {
    const id = e.item;
    const pet = typeof id === 'string' && /^pet:/.test(id);
    if (typeof id !== 'string' || !(pet ? has(catalog.pets, id.slice(4)) : has(catalog.boxItems, id))) { errs.push(`${p}.item: not allowed in a box ${JSON.stringify(id)}`); return null; }
    out.item = id;
    const cur = BOX_CURRENCY.includes(id), gear = has(catalog.gear, id);
    const cap = cur ? BOX_LIMITS.currencyQty : gear || pet ? BOX_LIMITS.gearQty : BOX_LIMITS.qty;
    const n = e.n == null ? [1, 1] : e.n;
    if (!intPair(n, 1, cap)) { errs.push(`${p}.n: [min, max] whole numbers 1-${cap} expected`); return null; }
    out.n = n.slice();
    if (e.step != null) {
      if (!cur || !BOX_STEPS.includes(e.step)) { errs.push(`${p}.step: only Sun / Star Tokens, ${BOX_STEPS.join(' | ')}`); return null; }
      if (e.step > 1) out.step = e.step;
    }
  }
  if (mode === 'pick') {
    const w = e.w == null ? 1 : e.w;
    if (typeof w !== 'number' || !Number.isFinite(w) || w <= 0 || w > BOX_LIMITS.weight) { errs.push(`${p}.w: weight > 0 and <= ${BOX_LIMITS.weight} expected`); return null; }
    if (w !== 1) out.w = Math.round(w * 1e4) / 1e4;
  } else if (e.p != null) {
    if (typeof e.p !== 'number' || !Number.isFinite(e.p) || e.p < 0 || e.p > 100) { errs.push(`${p}.p: 0-100 expected`); return null; }
    if (e.p !== 100) out.p = Math.round(e.p * 1e4) / 1e4;
  }
  return out;
}
/** Clean one box record {key?, groups?}. Any bad part -> errors pushed (the caller drops the whole record). */
export function cleanBox(id, rec, catalog, path, errs) {
  const out = {};
  const has = (set, x) => !!set && (set instanceof Set ? set.has(x) : own(set, x));
  if (!isObj(rec)) { errs.push(`${path}: object expected`); return out; }
  const extra = Object.keys(rec).filter((k) => k !== 'key' && k !== 'groups');
  if (extra.length) errs.push(`${path}: unknown field ${extra.join(', ')}`);
  if (own(rec, 'key')) {
    const k = rec.key;
    if (k === null || k === '') out.key = null;
    else if (typeof k !== 'string' || !has(catalog.keyItems, k)) errs.push(`${path}.key: not an item that can be a key ${JSON.stringify(k)}`);
    else if (k === id) errs.push(`${path}.key: a box cannot be its own key`);
    else out.key = k;
  }
  if (rec.groups != null) {
    if (!Array.isArray(rec.groups)) { errs.push(`${path}.groups: list expected`); return out; }
    if (rec.groups.length > BOX_LIMITS.groups) { errs.push(`${path}.groups: more than ${BOX_LIMITS.groups} groups`); return out; }
    const groups = [];
    rec.groups.forEach((g, gi) => {
      const p = `${path}.groups[${gi}]`;
      if (!isObj(g)) { errs.push(`${p}: object expected`); return; }
      const ex = Object.keys(g).filter((k) => !['label', 'chance', 'mode', 'rolls', 'entries'].includes(k));
      if (ex.length) { errs.push(`${p}: unknown field ${ex.join(', ')}`); return; }
      if (g.mode !== 'all' && g.mode !== 'pick') { errs.push(`${p}.mode: all | pick expected`); return; }
      const c = g.chance == null ? 100 : g.chance;
      if (typeof c !== 'number' || !Number.isFinite(c) || c < 0 || c > 100) { errs.push(`${p}.chance: 0-100 expected`); return; }
      const og = { mode: g.mode, chance: Math.round(c * 1e4) / 1e4 };
      if (g.label != null) { const t = cleanText(g.label); if (!t || t.length > BOX_LIMITS.label) { errs.push(`${p}.label: text of 1-${BOX_LIMITS.label} characters expected`); return; } og.label = t; }
      if (g.mode === 'pick') {
        const r = g.rolls == null ? [1, 1] : g.rolls;
        if (!intPair(r, 1, BOX_LIMITS.rolls)) { errs.push(`${p}.rolls: [min, max] whole numbers 1-${BOX_LIMITS.rolls} expected`); return; }
        og.rolls = r.slice();
      } else if (g.rolls != null) { errs.push(`${p}.rolls: only pick groups roll`); return; }
      if (!Array.isArray(g.entries)) { errs.push(`${p}.entries: list expected`); return; }
      if (g.entries.length > BOX_LIMITS.entries) { errs.push(`${p}.entries: more than ${BOX_LIMITS.entries}`); return; }
      og.entries = g.entries.map((e, ei) => cleanBoxEntry(e, g.mode, catalog, `${p}.entries[${ei}]`, errs));
      if (og.entries.some((e) => !e)) return;
      groups.push(og);
    });
    out.groups = groups;
  }
  return out;
}
/** Clean one NEW key item definition. catalog.baseItems = existing item ids (a new id may not reuse one). */
export function cleanKeyDef(id, rec, catalog, path, errs) {
  const out = {};
  const has = (set, x) => !!set && (set instanceof Set ? set.has(x) : own(set, x));
  if (!/^[a-z][a-z0-9_]{2,31}$/.test(id)) { errs.push(`${path}: id must be 3-32 lowercase letters, digits or _ (starting with a letter)`); return out; }
  if (has(catalog.baseItems, id)) { errs.push(`${path}: id already used by another item`); return out; }
  if (!isObj(rec)) { errs.push(`${path}: object expected`); return out; }
  const extra = Object.keys(rec).filter((k) => !['name', 'nameTh', 'rarity', 'icon', 'color'].includes(k));
  if (extra.length) errs.push(`${path}: unknown field ${extra.join(', ')}`);
  const name = cleanText(rec.name);
  if (!name || name.length > BOX_LIMITS.keyName) errs.push(`${path}.name: text of 1-${BOX_LIMITS.keyName} characters expected`); else out.name = name;
  if (rec.nameTh != null) { const t = cleanText(rec.nameTh); if (!t || t.length > BOX_LIMITS.keyName) errs.push(`${path}.nameTh: text of 1-${BOX_LIMITS.keyName} characters expected`); else out.nameTh = t; }
  const r = rec.rarity == null ? 'common' : rec.rarity;
  if (!KEY_RARITIES.includes(r)) errs.push(`${path}.rarity: ${KEY_RARITIES.join(' | ')} expected`); else out.rarity = r;
  if (typeof rec.icon !== 'string' || !has(catalog.iconItems, rec.icon)) errs.push(`${path}.icon: an existing item id expected (its icon is used)`); else out.icon = rec.icon;
  if (rec.color != null) { if (typeof rec.color !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(rec.color)) errs.push(`${path}.color: '#rrggbb' expected`); else out.color = rec.color.toLowerCase(); }
  return out;
}
/** STORY tab limits. */
export const STORY_LIMITS = { mul: [0.1, 100], count: [0.1, 5], stamina: [0, 5], time: [10, 900], waves: 6, perWave: 60, items: 8, qty: 999, currencyQty: 999999, exp: 100000, bp: 100000, star: [0, 100000] };
/** Clean one story stage patch against its default stage (catalog.story[id]). Bad fields are reported and left out. */
export function cleanStory(id, rec, catalog, path, errs) {
  const base = catalog.story && own(catalog.story, id) ? catalog.story[id] : null, out = {}, L = STORY_LIMITS;
  if (!base) { errs.push(`${path}: unknown stage`); return out; }
  if (!isObj(rec)) { errs.push(`${path}: object expected`); return out; }
  const has = (set, x) => !!set && (set instanceof Set ? set.has(x) : own(set, x));
  const extra = Object.keys(rec).filter((k) => !['hpMul', 'dmgMul', 'count', 'stamina', 'time', 'stars', 'waves', 'firstReward'].includes(k));
  if (extra.length) errs.push(`${path}: unknown field ${extra.join(', ')}`);
  const num = (k, lo, hi, int) => {
    if (rec[k] == null) return;
    const v = rec[k];
    if (typeof v !== 'number' || !Number.isFinite(v) || v < lo || v > hi || (int && !Number.isInteger(v))) errs.push(`${path}.${k}: ${int ? 'whole number' : 'number'} ${lo}-${hi} expected`);
    else out[k] = int ? v : Math.round(v * 1000) / 1000;
  };
  num('hpMul', L.mul[0], L.mul[1]); num('dmgMul', L.mul[0], L.mul[1]); num('count', L.count[0], L.count[1]); num('stamina', L.stamina[0], L.stamina[1], true);
  if (rec.time != null) { if (base.time == null) errs.push(`${path}.time: this stage has no timer`); else num('time', L.time[0], L.time[1], true); }
  if (rec.stars != null) {
    const bs = base.stars || [];
    if (!Array.isArray(rec.stars) || rec.stars.length !== bs.length) errs.push(`${path}.stars: list of ${bs.length} expected`);
    else {
      const rows = [];
      let bad = false;
      rec.stars.forEach((r, i) => {
        if (!isObj(r)) { errs.push(`${path}.stars[${i}]: object expected`); bad = true; return; }
        if (bs[i].v == null) { if (r.v != null) { errs.push(`${path}.stars[${i}].v: this star has no number`); bad = true; } rows.push({}); return; }
        if (typeof r.v !== 'number' || !Number.isFinite(r.v) || r.v < L.star[0] || r.v > L.star[1]) { errs.push(`${path}.stars[${i}].v: number ${L.star[0]}-${L.star[1]} expected`); bad = true; return; }
        rows.push({ v: r.v });
      });
      if (!bad) out.stars = rows;
    }
  }
  if (rec.waves != null) {
    if (!Array.isArray(rec.waves) || rec.waves.length < 1 || rec.waves.length > L.waves) errs.push(`${path}.waves: 1-${L.waves} waves expected`);
    else {
      const rows = [];
      let bad = false;
      rec.waves.forEach((w, i) => {
        if (!isObj(w) || !Object.keys(w).length) { errs.push(`${path}.waves[${i}]: { monster: n } expected`); bad = true; return; }
        const row = {};
        for (const m of Object.keys(w)) {
          if (BAD_KEYS.has(m) || !has(catalog.storyMonsters, m)) { errs.push(`${path}.waves[${i}].${m}: unknown monster`); bad = true; continue; }
          if (!Number.isInteger(w[m]) || w[m] < 0 || w[m] > L.perWave) { errs.push(`${path}.waves[${i}].${m}: whole number 0-${L.perWave} expected`); bad = true; continue; }
          row[m] = w[m];
        }
        rows.push(row);
      });
      if (!bad) out.waves = rows;
    }
  }
  if (rec.firstReward != null) {
    const R = rec.firstReward;
    if (!isObj(R)) errs.push(`${path}.firstReward: object expected`);
    else {
      const n0 = errs.length, o = {};
      const ex = Object.keys(R).filter((k) => !['items', 'exp', 'bp'].includes(k));
      if (ex.length) errs.push(`${path}.firstReward: unknown field ${ex.join(', ')}`);
      if (R.items != null) {
        if (!Array.isArray(R.items) || R.items.length > L.items) errs.push(`${path}.firstReward.items: list of at most ${L.items} expected`);
        else o.items = R.items.map((it, i) => {
          const p = `${path}.firstReward.items[${i}]`;
          if (!isObj(it) || typeof it.id !== 'string' || !has(catalog.storyItems, it.id)) { errs.push(`${p}.id: not a story reward item ${JSON.stringify(it && it.id)} (no Stamina items)`); return null; }
          const cap = has(catalog.bpCurrency, it.id) ? L.currencyQty : L.qty;
          if (!Number.isInteger(it.n) || it.n < 1 || it.n > cap) { errs.push(`${p}.n: whole number 1-${cap} expected`); return null; }
          return { id: it.id, n: it.n };
        });
      }
      for (const k of ['exp', 'bp']) if (R[k] != null) { if (!Number.isInteger(R[k]) || R[k] < 0 || R[k] > L[k]) errs.push(`${path}.firstReward.${k}: whole number 0-${L[k]} expected`); else o[k] = R[k]; }
      if (errs.length === n0 && Object.keys(o).length) out.firstReward = o;   // any bad row -> the stage keeps its default rewards
    }
  }
  return out;
}

const has = (set, x) => !!set && (set instanceof Set ? set.has(x) : own(set, x));
/** Clean one effect list (kind 'use' = consumable / material, 'gear' = equipment passives) -> list or null (errors pushed). */
function cleanEffects(list, kind, catalog, p, errs) {
  if (!Array.isArray(list)) { errs.push(`${p}: list expected`); return null; }
  if (list.length > ITEM_LIMITS.effects) { errs.push(`${p}: at most ${ITEM_LIMITS.effects} effects`); return null; }
  const out = [], n0 = errs.length;
  const num = (v, [a, b], int, q) => { if (typeof v !== 'number' || !Number.isFinite(v) || v < a || v > b || (int && !Number.isInteger(v))) { errs.push(`${q}: ${int ? 'whole number' : 'number'} ${a}-${b} expected`); return false; } return true; };
  list.forEach((e, i) => {
    const q = `${p}[${i}]`;
    if (!isObj(e) || typeof e.type !== 'string') { errs.push(`${q}: {type, ...} expected`); return; }
    if (kind === 'gear') {
      const R = own(GEAR_EFFECTS, e.type) ? GEAR_EFFECTS[e.type] : null;
      if (!R) { errs.push(`${q}.type: one of ${Object.keys(GEAR_EFFECTS).join(', ')} expected`); return; }
      const extra = Object.keys(e).filter((k) => !['type', 'v', 'stat'].includes(k) || (k === 'stat' && e.type !== 'pct'));
      if (extra.length) { errs.push(`${q}: unknown field ${extra.join(', ')}`); return; }
      if (e.type === 'pct' && !GEAR_PCT_STATS.includes(e.stat)) { errs.push(`${q}.stat: ${GEAR_PCT_STATS.join(' | ')} expected`); return; }
      if (!num(e.v, R, false, `${q}.v`)) return;
      out.push(e.type === 'pct' ? { type: 'pct', stat: e.stat, v: Math.round(e.v * 1000) / 1000 } : { type: e.type, v: Math.round(e.v * 1000) / 1000 });
      return;
    }
    const R = own(ITEM_USE_EFFECTS, e.type) ? ITEM_USE_EFFECTS[e.type] : null;
    if (!R) { errs.push(`${q}.type: one of ${Object.keys(ITEM_USE_EFFECTS).join(', ')} expected`); return; }
    const allowed = ['type'].concat(R.pair ? ['n'] : Object.keys(R));
    const extra = Object.keys(e).filter((k) => !allowed.includes(k));
    if (extra.length) { errs.push(`${q}: unknown field ${extra.join(', ')}`); return; }
    const r = { type: e.type };
    if (R.pair) {
      const v = e.n;
      if (!intPair(v, R.pair[0], R.pair[1])) { errs.push(`${q}.n: [min, max] whole numbers ${R.pair[0]}-${R.pair[1]} expected`); return; }
      r.n = v.slice();
    } else if (R.n && !R.item) { if (!num(e.n, R.n, true, `${q}.n`)) return; r.n = e.n; }
    if (R.item) {
      if (typeof e.item !== 'string' || !has(catalog.items, e.item)) { errs.push(`${q}.item: unknown item ${JSON.stringify(e.item)}`); return; }
      r.item = e.item;
      const nn = e.n == null ? 1 : e.n;
      if (!num(nn, R.n, true, `${q}.n`)) return;
      r.n = nn;
    }
    if (R.boost) { if (!ITEM_BOOSTS.includes(e.boost)) { errs.push(`${q}.boost: ${ITEM_BOOSTS.join(' | ')} expected`); return; } r.boost = e.boost; }
    if (R.box) { if (typeof e.box !== 'string' || !catalog.boxes || !catalog.boxes.has(e.box)) { errs.push(`${q}.box: unknown box ${JSON.stringify(e.box)}`); return; } r.box = e.box; }
    if (R.stat) {
      if (!ITEM_BUFF_STATS.includes(e.stat)) { errs.push(`${q}.stat: ${ITEM_BUFF_STATS.join(' | ')} expected`); return; }
      r.stat = e.stat;
      const v = e.v == null ? 0 : e.v, pc = e.pct == null ? 0 : e.pct, runs = e.runs == null ? 1 : e.runs;
      if (!num(v, R.v, false, `${q}.v`) || !num(pc, R.pct, false, `${q}.pct`) || !num(runs, R.runs, true, `${q}.runs`)) return;
      if (!v && !pc) { errs.push(`${q}: a buff needs v or pct`); return; }
      if (v) r.v = Math.round(v * 1000) / 1000;
      if (pc) r.pct = Math.round(pc * 100) / 100;
      r.runs = runs;
    }
    out.push(r);
  });
  return errs.length === n0 ? out : null;
}
/** Clean one ITEMS tab patch against the item's default def (catalog.itemDefs[id]). Bad fields are reported and left out. */
export function cleanItem(id, rec, catalog, path, errs) {
  const out = {}, base = catalog.itemDefs && own(catalog.itemDefs, id) ? catalog.itemDefs[id] : null;
  const kind = itemKindOf(base);
  if (!kind) { errs.push(`${path}: unknown item`); return out; }
  if (!isObj(rec)) { errs.push(`${path}: object expected`); return out; }
  const L = ITEM_LIMITS, eq = kind === 'equipment', mythic = eq && !!base.mythic, stack = !eq;
  const intIn = (v, [a, b]) => Number.isInteger(v) && v >= a && v <= b;
  const numIn = (v, [a, b]) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b;
  const only = (k, ok, what) => { if (!ok) errs.push(`${path}.${k}: only ${what}`); return ok; };
  const finalSlot = eq ? (GEAR_SLOTS.includes(rec.slot) ? rec.slot : base.slot) : null;
  for (const k of Object.keys(rec)) {
    const p = `${path}.${k}`, v = rec[k];
    if (BAD_KEYS.has(k)) { errs.push(`${p}: forbidden key`); continue; }
    if (own(ITEM_TEXT, k) || own(ITEM_TEXT_TH, k)) {
      const max = ITEM_TEXT[k] || ITEM_TEXT_TH[k], t = cleanText(v);
      if (!t || t.length > max) errs.push(`${p}: text of 1-${max} characters expected`); else out[k] = t;
    } else if (k === 'rarity') {
      if (!ITEM_RARITIES.includes(v)) errs.push(`${p}: ${ITEM_RARITIES.join(' | ')} expected`); else out.rarity = v;
    } else if (k === 'icon') {
      if (typeof v !== 'string' || !(own(catalog.itemDefs, v) || v === 'gold_coin' || v === 'star_token')) errs.push(`${p}: an existing item id expected`); else out.icon = v;
    } else if (k === 'color') {
      if (typeof v !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(v)) errs.push(`${p}: #rrggbb expected`); else out.color = v.toLowerCase();
    } else if (k === 'price' || k === 'marketValue') {
      if (!intIn(v, L[k === 'price' ? 'price' : 'marketValue'])) errs.push(`${p}: whole number 0-${L.price[1]} expected`); else out[k] = v;
    } else if (k === 'sellable' || k === 'tradable' || k === 'noRoll') {
      if (k === 'noRoll' && !only(k, kind === 'material', 'materials')) continue;
      if (typeof v !== 'boolean') errs.push(`${p}: true / false expected`); else out[k] = v;
    } else if (k === 'stack') {
      if (!only(k, stack, 'stack items (consumables / materials)')) continue;
      if (!intIn(v, L.stack)) errs.push(`${p}: whole number ${L.stack[0]}-${L.stack[1]} expected`); else out.stack = v;
    } else if (k === 'dropWeight') {
      if (!only(k, kind !== 'consumable', 'materials / equipment (consumables: roomWeight)')) continue;
      if (!numIn(v, L.dropWeight)) errs.push(`${p}: ${L.dropWeight[0]}-${L.dropWeight[1]} expected`); else out.dropWeight = Math.round(v * 100) / 100;
    } else if (k === 'stamina') {   // user 2026-10-21: Stamina restore may be set in the editor (0 = none, the default)
      if (!only(k, stack, 'consumables / materials')) continue;
      if (!intIn(v, L.stamina)) errs.push(`${p}: whole number ${L.stamina[0]}-${L.stamina[1]} expected`); else out.stamina = v;
    } else if (k === 'effects') {
      const list = cleanEffects(v, eq ? 'gear' : 'use', catalog, p, errs);
      if (list) out.effects = list;
    } else if (ITEM_EFFECT_KEYS.includes(k)) {
      if (kind !== 'consumable' || typeof base[k] !== 'number') errs.push(`${p}: this item has no ${k} effect`);
      else if (!intIn(v, L[k])) errs.push(`${p}: whole number ${L[k][0]}-${L[k][1]} expected`);
      else out[k] = v;
    } else if (k === 'roomWeight') {
      if (!only(k, kind === 'consumable', 'consumables are in the room drop table')) continue;
      if (!numIn(v, L.roomWeight)) errs.push(`${p}: ${L.roomWeight[0]}-${L.roomWeight[1]} expected`); else out.roomWeight = Math.round(v * 100) / 100;
    } else if (k === 'biomes') {
      if (kind !== 'material') errs.push(`${p}: only materials have biomes`);
      else if (!Array.isArray(v) || v.length > MATERIAL_BIOMES.length || !v.every((b) => MATERIAL_BIOMES.includes(b)) || new Set(v).size !== v.length) errs.push(`${p}: list of distinct biomes (${MATERIAL_BIOMES.join(', ')}) expected`);
      else out.biomes = v.slice();
    } else if (k === 'lv' || k === 'maxPlus' || k === 'oreCost') {
      if (!only(k, eq, 'equipment')) continue;
      if (!intIn(v, L[k])) errs.push(`${p}: whole number ${L[k][0]}-${L[k][1]} expected`); else out[k] = v;
    } else if (k === 'sheetStats') {
      if (!only(k, eq, 'equipment')) continue;
      const st = cleanSheetStats(v, p, errs); if (Object.keys(st).length) out.sheetStats = st;
    } else if (k === 'upPer') {
      if (!only(k, eq, 'equipment')) continue;
      if (!numIn(v, L.upPer)) errs.push(`${p}: 0-1 expected (0.1 = +10% of each stat per + level)`); else out.upPer = Math.round(v * 1000) / 1000;
    } else if (k === 'slot') {
      if (!only(k, eq, 'equipment')) continue;
      if (!GEAR_SLOTS.includes(v)) errs.push(`${p}: ${GEAR_SLOTS.join(' | ')} expected`);
      else {
        out.slot = v;
        const ty = typeof rec.type === 'string' ? rec.type : base.type;
        if (!(GEAR_SLOT_TYPES[v] || []).includes(ty)) {
          if ((GEAR_SLOT_TYPES[v] || []).length === 1) out.type = GEAR_SLOT_TYPES[v][0];   // cloak / ring / accessory / gem: its own type
          else errs.push(`${p}: pick a ${v} type too (${GEAR_SLOT_TYPES[v].join(' | ')})`);
        }
      }
    } else if (k === 'type') {
      const ok = eq && (GEAR_SLOT_TYPES[finalSlot] || []).includes(v);
      if (!ok) errs.push(`${p}: ${eq ? (GEAR_SLOT_TYPES[finalSlot] || []).join(' | ') : 'only equipment has a type'} expected`); else out.type = v;
    } else if (k === 'stats' || k === 'main' || k === 'extra') {
      if (!eq || (k === 'stats') === mythic) { errs.push(`${p}: ${!eq ? 'only equipment has stats' : mythic ? 'Mythic pieces use main / extra roll ranges' : 'fixed pieces use stats'}`); continue; }
      if (!isObj(v)) { errs.push(`${p}: object expected`); continue; }
      const keys = Object.keys(v);
      if (keys.length > L.stats || (k !== 'extra' && !keys.length)) { errs.push(`${p}: ${k === 'extra' ? '0' : '1'}-${L.stats} stats expected`); continue; }
      const st = {};
      let bad = false;
      for (const s of keys) {
        const x = v[s];
        if (!GEAR_STAT_KEYS.includes(s)) { errs.push(`${p}.${s}: unknown stat`); bad = true; continue; }
        if (k === 'stats') { const e = gearStatError(s, x); if (e) { errs.push(`${p}.${s}: ${e}`); bad = true; } else st[s] = Math.round(x * 1000) / 1000; continue; }
        const e = !Array.isArray(x) || x.length !== 2 ? '[min, max] expected' : gearStatError(s, x[0]) || gearStatError(s, x[1]);
        if (e) { errs.push(`${p}.${s}: ${e}`); bad = true; } else st[s] = x.map((n) => Math.round(n * 1000) / 1000);
      }
      if (!bad) out[k] = st;
    } else errs.push(`${p}: unknown field`);
  }
  return out;
}

/** Catalog + the new key items of an overrides object (they may be sold / dropped / given / put in boxes like any item). */
function withNewKeys(catalog, ids) {
  if (!ids.length) return catalog;
  const add = (set) => new Set([...(set || [])].concat(ids));
  return Object.assign({}, catalog, { items: add(catalog.items), shopItems: add(catalog.shopItems), bpItems: add(catalog.bpItems), boxItems: add(catalog.boxItems), keyItems: add(catalog.keyItems) });
}

/**
 * Validate a whole overrides object against a catalog -> {clean, errors[]}. clean only holds valid, non-empty entries
 * (empty patches are dropped; an empty drop list is kept: that monster drops nothing). catalog = buildCatalog(...).
 */
export function validateOverrides(obj, catalog) {
  const errors = [];
  const clean = { version: OVERRIDES_VERSION, monsters: {}, bosses: {}, heroes: {}, drops: {}, shops: {}, books: {}, rules: {}, pets: {}, battlepass: {}, boxes: {}, keys: {}, story: {}, costumes: {}, items: {}, worldboss: {}, boardRewards: {}, crafts: {} };
  if (!isObj(obj)) return { clean, errors: ['root: object expected'] };
  // new key items first: every other section may name them
  if (obj.keys != null) {
    if (!isObj(obj.keys)) errors.push('keys: object expected');
    else {
      const ids = Object.keys(obj.keys);
      if (ids.length > BOX_LIMITS.keys) errors.push(`keys: more than ${BOX_LIMITS.keys} new keys`);
      for (const id of ids.slice(0, BOX_LIMITS.keys)) {
        if (BAD_KEYS.has(id)) { errors.push(`keys.${id}: forbidden key`); continue; }
        const n0 = errors.length, rec = cleanKeyDef(id, obj.keys[id], catalog, `keys.${id}`, errors);
        if (errors.length === n0) clean.keys[id] = rec;
      }
    }
  }
  catalog = withNewKeys(catalog, Object.keys(clean.keys));
  for (const k of Object.keys(obj)) if (!SECTIONS.includes(k) && k !== 'version' && k !== 'savedAt') errors.push(`${k}: unknown section`);
  if (obj.version != null && obj.version !== OVERRIDES_VERSION) errors.push(`version: ${OVERRIDES_VERSION} expected`);
  for (const sec of SECTIONS) {
    const s = obj[sec];
    if (s == null) continue;
    if (!isObj(s)) { errors.push(`${sec}: object expected`); continue; }
    if (sec === 'battlepass') { clean.battlepass = cleanBattlepass(s, catalog, sec, errors); continue; }
    if (sec === 'worldboss') { clean.worldboss = cleanWorldBoss(s, catalog, sec, errors); continue; }
    if (sec === 'boardRewards') { clean.boardRewards = cleanBoardRewards(s, catalog, sec, errors); continue; }
    if (sec === 'keys') continue;   // done above
    for (const id of Object.keys(s)) {
      const p = `${sec}.${id}`;
      if (BAD_KEYS.has(id)) { errors.push(`${p}: forbidden key`); continue; }
      if (sec === 'shops') {
        if (!own(SHOPS, id)) { errors.push(`${p}: unknown shop`); continue; }
        const n0 = errors.length, rows = cleanShop(id, s[id], catalog, p, errors);
        if (Array.isArray(s[id]) && errors.length === n0) clean.shops[id] = rows;   // any bad row -> list ignored
        continue;
      }
      if (sec === 'rules') {   // game rules / feature switches: { value } (user 2026-10-20)
        const R = own(RULES, id) ? RULES[id] : null, e = s[id];
        if (!R) { errors.push(`${p}: unknown rule`); continue; }
        if (!isObj(e) || !own(e, 'value') || Object.keys(e).length !== 1) { errors.push(`${p}: { value } expected`); continue; }
        const v = e.value;
        const okNum = R.kind === 'num' && typeof v === 'number' && Number.isFinite(v) && v >= R.min && v <= R.max
          && Math.abs(v / R.step - Math.round(v / R.step)) < 1e-6;
        if (R.kind === 'bool' ? typeof v !== 'boolean' : R.kind === 'num' ? !okNum : !(Number.isInteger(v) && v >= R.min && v <= R.max)) {
          errors.push(`${p}.value: ${R.kind === 'bool' ? 'true / false' : R.kind === 'num' ? `number ${R.min}-${R.max} in steps of ${R.step}` : `whole number ${R.min}-${R.max}`} expected`); continue;
        }
        clean.rules[id] = { value: v };
        continue;
      }
      if (sec === 'boxes') {
        if (!catalog.boxes || !catalog.boxes.has(id)) { errors.push(`${p}: unknown box`); continue; }
        const n0 = errors.length, rec = cleanBox(id, s[id], catalog, p, errors);
        if (errors.length === n0 && Object.keys(rec).length) clean.boxes[id] = rec;   // any bad part -> the box keeps its defaults
        continue;
      }
      if (sec === 'story') {   // STORY mode stages (Balance Editor Story tab)
        const n0 = errors.length, rec = cleanStory(id, s[id], catalog, p, errors);
        if (errors.length === n0 && Object.keys(rec).length) clean.story[id] = rec;   // any bad field -> the stage keeps its defaults
        continue;
      }
      if (sec === 'crafts') {   // Bruno's Craft recipes (Balance Editor Craft tab)
        if (Object.keys(clean.crafts).length >= CRAFT_LIMITS.recipes) { errors.push(`${p}: more than ${CRAFT_LIMITS.recipes} recipes`); continue; }
        if (!/^[a-z0-9_]{1,40}$/.test(id)) { errors.push(`${p}: recipe id = a-z 0-9 _ (1-40)`); continue; }
        const n0 = errors.length, rec = cleanCraft(id, s[id], catalog, p, errors);
        if (errors.length === n0 && rec) clean.crafts[id] = rec;   // any bad field -> the recipe is left out
        continue;
      }
      if (sec === 'costumes') {   // Fashion Shop rules (Balance Editor Costumes tab)
        if (!catalog.costumes || !catalog.costumes.has(id)) { errors.push(`${p}: unknown costume`); continue; }
        const n0 = errors.length, rec = cleanCostume(id, s[id], catalog, p, errors);
        if (errors.length === n0 && Object.keys(rec).length) clean.costumes[id] = rec;   // any bad field -> the costume keeps its defaults
        continue;
      }
      if (sec === 'items') {   // Balance Editor Items tab
        if (isHuntKey(id)) {   // MTW hunt gear / Qilin materials (data/hunt_catalog.js, user 2026-11-01)
          const n0 = errors.length, rec = cleanHunt(id, s[id], recipeMatIds(catalog.itemDefs), p, errors);
          if (errors.length === n0 && Object.keys(rec).length) clean.items[id] = rec;
          continue;
        }
        const n0 = errors.length, rec = cleanItem(id, s[id], catalog, p, errors);
        if (errors.length === n0 && Object.keys(rec).length) clean.items[id] = rec;   // any bad field -> the item keeps its defaults
        continue;
      }
      if (sec === 'pets') {
        if (!catalog.pets || !catalog.pets.has(id)) { errors.push(`${p}: unknown pet`); continue; }
        const n0 = errors.length, rec = cleanPet(id, s[id], catalog, p, errors);
        if (errors.length === n0 && Object.keys(rec).length) clean.pets[id] = rec;   // any bad field -> the pet keeps its defaults
        continue;
      }
      if (sec === 'books') {
        if (!catalog.books || !own(catalog.books, id)) { errors.push(`${p}: unknown book`); continue; }
        const n0 = errors.length, rec = cleanBook(id, s[id], catalog, p, errors);
        if (errors.length === n0 && Object.keys(rec).length) clean.books[id] = rec;   // any bad field -> the book is ignored
        continue;
      }
      if (sec === 'drops') {
        if (!own(catalog.monsters, id) && !own(catalog.bosses, id)) { errors.push(`${p}: unknown monster / boss`); continue; }
        const n0 = errors.length, rows = cleanDrops(s[id], catalog.items, p, errors);
        if (Array.isArray(s[id]) && errors.length === n0) clean.drops[id] = rows;   // full list ([] = drops nothing); any bad row -> list ignored
        continue;
      }
      const base = catalog[sec] && own(catalog[sec], id) ? catalog[sec][id] : null;
      if (!base) { errors.push(`${p}: unknown ${sec === 'heroes' ? 'hero' : sec === 'bosses' ? 'boss' : 'monster'} id`); continue; }
      const patch = sec === 'heroes' ? cleanHero(base, s[id], p, errors, catalog.tune && catalog.tune[id]) : cleanMonster(base, s[id], p, errors);
      if (Object.keys(patch).length) clean[sec][id] = patch;
    }
  }
  return { clean, errors };
}

// ------------------------------------------------------------------ WORLD BOSS + Board Rewards (user 2026-10-21)
const CURRENCY_IDS = new Set(['gold_coin', 'star_token']);
/** Reward rows [{id, n}] (any game item, Sun / Star Tokens; wb = 'trophy' allowed) -> clean rows | null (errors pushed). */
export function cleanRewardRows(list, catalog, p, errs, opts = {}) {
  if (!Array.isArray(list)) { errs.push(`${p}: list expected`); return null; }
  const max = opts.max || WB_LIMITS.rewardRows;
  if (list.length > max) { errs.push(`${p}: at most ${max} rewards`); return null; }
  const out = [], n0 = errs.length, items = catalog.rewardItems || catalog.baseItems || catalog.items;
  list.forEach((r, i) => {
    const q = `${p}[${i}]`;
    if (!isObj(r) || Object.keys(r).some((k) => k !== 'id' && k !== 'n')) { errs.push(`${q}: {id, n} expected`); return; }
    const okId = typeof r.id === 'string' && ((opts.trophy && r.id === WB_TROPHY_ID) || (items && (items instanceof Set ? items.has(r.id) : own(items, r.id))));
    if (!okId) { errs.push(`${q}.id: unknown item ${JSON.stringify(r.id)}`); return; }
    const cap = CURRENCY_IDS.has(r.id) ? WB_LIMITS.currencyQty : WB_LIMITS.qty;
    if (!Number.isInteger(r.n) || r.n < 1 || r.n > cap) { errs.push(`${q}.n: whole number 1-${cap} expected`); return; }
    out.push({ id: r.id, n: r.n });
  });
  return errs.length === n0 ? out : null;
}
const numIn = (v, [lo, hi], int = false) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi && (!int || Number.isInteger(v));
const INT_KEYS = new Set(['day', 'hour', 'minute', 'hpPerPlayer', 'minPlayers', 'activeDays', 'maxLevel', 'minDmg', 'attemptSecs', 'ticketsPerDay', 'ticketBank', 'resetHour', 'refundsPerDay',
  'B', 'A', 'S', 'SS', 'capAbs', 'minSecs', 'lateSecs', 'verifyBacklog', 'verifyTop', 'verifySample', 'badLimit', 'passes', 'windowMin']);
/** Clean the worldboss section (back office World Boss tab). Bad fields are reported and left out. */
export function cleanWorldBoss(rec, catalog, path, errs) {
  const out = {};
  if (!isObj(rec)) { errs.push(`${path}: object expected`); return out; }
  const known = ['enabled', 'schedule', 'order', 'pool', 'hunt', 'room', 'perBoss', 'grades', 'anti', 'rewards', 'announce'];
  const extra = Object.keys(rec).filter((k) => !known.includes(k));
  if (extra.length) errs.push(`${path}: unknown field ${extra.join(', ')}`);
  if (rec.enabled != null) { if (typeof rec.enabled === 'boolean') out.enabled = rec.enabled; else errs.push(`${path}.enabled: true / false expected`); }
  for (const g of ['schedule', 'pool', 'hunt', 'room', 'grades', 'anti']) {
    const v = rec[g];
    if (v == null) continue;
    if (!isObj(v)) { errs.push(`${path}.${g}: object expected`); continue; }
    const o = {}, L0 = WB_LIMITS[g];
    for (const k of Object.keys(v)) {
      const q = `${path}.${g}.${k}`;
      if (g === 'schedule' && k === 'epoch') {
        const m = typeof v.epoch === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(v.epoch);
        const d = m && new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
        if (!m || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) errs.push(`${q}: date 'YYYY-MM-DD' expected`); else o.epoch = v.epoch;
        continue;
      }
      if (g === 'pool' && k === 'mode') { if (v.mode === 'kill' || v.mode === 'endless') o.mode = v.mode; else errs.push(`${q}: kill | endless expected`); continue; }
      if (g === 'anti' && k === 'verify') { if (typeof v.verify === 'boolean') o.verify = v.verify; else errs.push(`${q}: true / false expected`); continue; }
      if (!L0 || !L0[k]) { errs.push(`${q}: unknown field`); continue; }
      if (!numIn(v[k], L0[k], INT_KEYS.has(k))) { errs.push(`${q}: ${INT_KEYS.has(k) ? 'whole number' : 'number'} ${L0[k][0]}-${L0[k][1]} expected`); continue; }
      o[k] = v[k];
    }
    if (g === 'grades') {
      const G = Object.assign({}, WB_DEFAULTS.grades, o);
      if (!(G.B <= G.A && G.A <= G.S && G.S <= G.SS)) { errs.push(`${path}.grades: B <= A <= S <= SS expected`); continue; }
    }
    if (g === 'hunt' && o.ticketsPerDay != null && Object.assign({}, WB_DEFAULTS.hunt, o).ticketBank < o.ticketsPerDay) { errs.push(`${path}.hunt.ticketBank: at least ticketsPerDay`); continue; }
    if (Object.keys(o).length) out[g] = o;
  }
  if (rec.order != null) {
    const o = rec.order;
    if (!Array.isArray(o) || !o.length || o.length > WB_CALENDAR.length || o.some((id) => !WB_CALENDAR.includes(id)) || new Set(o).size !== o.length) errs.push(`${path}.order: 1-${WB_CALENDAR.length} different beast boss ids expected (${WB_CALENDAR.join(', ')})`);
    else out.order = o.slice();
  }
  if (rec.perBoss != null) {
    if (!isObj(rec.perBoss)) errs.push(`${path}.perBoss: object expected`);
    else {
      const pb = {};
      for (const id of Object.keys(rec.perBoss)) {
        const v = rec.perBoss[id], q = `${path}.perBoss.${id}`;
        if (!WB_CALENDAR.includes(id)) { errs.push(`${q}: not a beast boss`); continue; }
        if (!isObj(v)) { errs.push(`${q}: object expected`); continue; }
        const o = {};
        for (const k of Object.keys(v)) { if (!WB_LIMITS.perBoss[k]) { errs.push(`${q}.${k}: unknown field`); continue; } if (!numIn(v[k], WB_LIMITS.perBoss[k])) { errs.push(`${q}.${k}: number ${WB_LIMITS.perBoss[k].join('-')} expected`); continue; } o[k] = v[k]; }
        if (Object.keys(o).length) pb[id] = o;
      }
      out.perBoss = pb;
    }
  }
  if (rec.rewards != null) {
    const R0 = rec.rewards;
    if (!isObj(R0)) errs.push(`${path}.rewards: object expected`);
    else {
      const o = {};
      for (const k of Object.keys(R0)) {
        const q = `${path}.rewards.${k}`;
        if (['hunt', 'kill', 'killLv2', 'killLv4'].includes(k)) { const rows = cleanRewardRows(R0[k], catalog, q, errs, { trophy: true }); if (rows) o[k] = rows; }
        else if (k === 'grade') {
          if (!isObj(R0.grade)) { errs.push(`${q}: object expected`); continue; }
          const gg = {};
          for (const gname of Object.keys(R0.grade)) { if (!WB_GRADES.includes(gname)) { errs.push(`${q}.${gname}: B | A | S | SS expected`); continue; } const rows = cleanRewardRows(R0.grade[gname], catalog, `${q}.${gname}`, errs, { trophy: true }); if (rows) gg[gname] = rows; }
          o.grade = gg;
        } else if (k === 'milestones') {
          const ms = R0.milestones;
          if (!Array.isArray(ms) || ms.length > WB_LIMITS.milestones) { errs.push(`${q}: list of at most ${WB_LIMITS.milestones} expected`); continue; }
          const n0 = errs.length, rows = [];
          ms.forEach((m, i) => {
            if (!isObj(m) || !Number.isInteger(m.at) || m.at < 1 || m.at > 1e10) { errs.push(`${q}[${i}].at: whole number 1-1e10 expected`); return; }
            const it = cleanRewardRows(m.items, catalog, `${q}[${i}].items`, errs, { trophy: true });
            if (it) rows.push({ at: m.at, items: it });
          });
          if (new Set(rows.map((m) => m.at)).size !== rows.length) errs.push(`${q}: two milestones at the same damage`);
          else if (errs.length === n0) o.milestones = rows.sort((a, b) => a.at - b.at);
        } else errs.push(`${q}: unknown reward table`);
      }
      out.rewards = o;
    }
  }
  if (rec.announce != null) {
    const A = rec.announce;
    if (!isObj(A)) errs.push(`${path}.announce: object expected`);
    else {
      const o = {};
      for (const k of Object.keys(A)) {
        const q = `${path}.announce.${k}`;
        if (k === 'types') {
          if (!isObj(A.types)) { errs.push(`${q}: object expected`); continue; }
          const tt = {};
          for (const t of Object.keys(A.types)) {
            const v = A.types[t];
            if (!WB_ANNOUNCE_TYPES.includes(t)) { errs.push(`${q}.${t}: ${WB_ANNOUNCE_TYPES.join(' | ')} expected`); continue; }
            if (!isObj(v)) { errs.push(`${q}.${t}: object expected`); continue; }
            const e = {};
            if (v.on != null) { if (typeof v.on === 'boolean') e.on = v.on; else errs.push(`${q}.${t}.on: true / false expected`); }
            for (const lang of ['en', 'th']) if (v[lang] != null) {
              const s = typeof v[lang] === 'string' ? v[lang].replace(/[\u0000-\u001f\u007f<>]/g, ' ').trim() : null;
              if (!s || s.length > WB_LIMITS.announce.text) errs.push(`${q}.${t}.${lang}: text 1-${WB_LIMITS.announce.text} characters expected`); else e[lang] = s;
            }
            for (const kk of Object.keys(v)) if (!['on', 'en', 'th'].includes(kk)) errs.push(`${q}.${t}.${kk}: unknown field`);
            if (Object.keys(e).length) tt[t] = e;
          }
          o.types = tt;
          continue;
        }
        if (!WB_LIMITS.announce[k] || k === 'text') { errs.push(`${q}: unknown field`); continue; }
        if (!numIn(A[k], WB_LIMITS.announce[k], INT_KEYS.has(k) || k === 'speed')) { errs.push(`${q}: whole number ${WB_LIMITS.announce[k].join('-')} expected`); continue; }
        o[k] = A[k];
      }
      out.announce = o;
    }
  }
  return out;
}
/** Clean the boardRewards section (back office Board Rewards tab). A board with any bad part keeps its defaults. */
export function cleanBoardRewards(rec, catalog, path, errs) {
  const out = {};
  if (!isObj(rec)) { errs.push(`${path}: object expected`); return out; }
  for (const id of Object.keys(rec)) {
    const p = `${path}.${id}`, v = rec[id], B = own(BOARDS, id) ? BOARDS[id] : null;
    if (!B) { errs.push(`${p}: unknown board (${Object.keys(BOARDS).join(', ')})`); continue; }
    if (!isObj(v)) { errs.push(`${p}: object expected`); continue; }
    const n0 = errs.length, o = {};
    for (const k of Object.keys(v)) if (!['enabled', 'period', 'bands', 'participation'].includes(k)) errs.push(`${p}.${k}: unknown field`);
    if (v.enabled != null) { if (typeof v.enabled === 'boolean') o.enabled = v.enabled; else errs.push(`${p}.enabled: true / false expected`); }
    if (v.period != null) { if (B.periods.includes(v.period)) o.period = v.period; else errs.push(`${p}.period: ${B.periods.join(' | ')} expected`); }
    if (v.bands != null) {
      const be = bandsError(v.bands);
      if (be) errs.push(`${p}.bands: ${be}`);
      else {
        const bands = [];
        v.bands.forEach((b, i) => { const it = cleanRewardRows(b.items, catalog, `${p}.bands[${i}].items`, errs, { max: BOARD_LIMITS.items }); if (Object.keys(b).some((k) => !['from', 'to', 'items'].includes(k))) errs.push(`${p}.bands[${i}]: unknown field`); if (it) bands.push({ from: b.from, to: b.to, items: it }); });
        o.bands = bands;
      }
    }
    if (v.participation != null) {
      const P0 = v.participation;
      if (!isObj(P0)) errs.push(`${p}.participation: object expected`);
      else {
        const it = cleanRewardRows(P0.items || [], catalog, `${p}.participation.items`, errs, { max: BOARD_LIMITS.items });
        const min = P0.min == null ? 1 : P0.min;
        if (!Number.isInteger(min) || min < 0 || min > BOARD_LIMITS.min) errs.push(`${p}.participation.min: whole number 0-${BOARD_LIMITS.min} expected`);
        else if (it) o.participation = { items: it, min };
      }
    }
    if (errs.length === n0 && Object.keys(o).length) out[id] = o;
  }
  return out;
}

/** Is an overrides object (cleaned) empty? */
export function isEmptyOverrides(o) {
  return !o || SECTIONS.every((s) => !o[s] || typeof o[s] !== 'object' || !Object.keys(o[s]).length);
}

const clone = (o) => JSON.parse(JSON.stringify(o));
function deepMerge(dst, src) {
  for (const k in src) {
    const v = src[k];
    if (isObj(v) && isObj(dst[k])) deepMerge(dst[k], v);
    else dst[k] = isObj(v) || Array.isArray(v) ? clone(v) : v;
  }
  return dst;
}

/**
 * Catalog of editable things from the (pristine) game data:
 *   data = {ENEMIES, MINIONS, BOSSES, HEROES, EXPLORE (id -> {base, kind, over, attacks}), ITEMS (id -> def),
 *           SHOP_ITEMS (id -> def: stack items a shop may sell), PETS (pet ids), TUNE (data/kit_tuning KIT_TUNING)}
 * -> {monsters: {id: def}, bosses: {id: def}, heroes: {id: def}, items: Set, kinds: {id: 'enemy'|'elite'|'minion'|...}}
 * Explore story monsters are listed as their merged def (cloned base + over), flagged `explore: true`.
 */
export function buildCatalog(data) {
  const monsters = {}, bosses = {}, heroes = {}, kinds = {};
  const all = Object.assign({}, data.ENEMIES || {}, data.MINIONS || {}, data.BOSSES || {});
  for (const id in data.ENEMIES || {}) { monsters[id] = data.ENEMIES[id]; kinds[id] = data.ENEMIES[id].elite ? 'elite' : 'monster'; }
  for (const id in data.MINIONS || {}) { monsters[id] = data.MINIONS[id]; kinds[id] = 'minion'; }
  for (const id in data.BOSSES || {}) { bosses[id] = data.BOSSES[id]; kinds[id] = 'boss'; }
  for (const id in data.EXPLORE || {}) {
    const m = data.EXPLORE[id], base = all[m.base];
    if (!base || own(all, id)) continue;
    const d = Object.assign({}, base, m.over || {}, { id, explore: true });
    if (base.attacks) d.attacks = clone(base.attacks);
    if (m.attacks) d.attacks = deepMerge(d.attacks || {}, m.attacks);
    if (m.kind === 'bosses') { bosses[id] = d; kinds[id] = 'story boss'; }
    else { monsters[id] = d; kinds[id] = m.kind === 'minions' ? 'story minion' : d.elite ? 'story elite' : 'story monster'; }
  }
  for (const id in data.HEROES || {}) heroes[id] = data.HEROES[id];
  const tune = data.TUNE || {};   // data/kit_tuning KIT_TUNING (meta per hero / slot / key)
  const items = new Set(Object.keys(data.ITEMS || {}));
  const sellable = (o) => Object.keys(o || {}).filter((id) => !restoresStamina(o[id]));   // house rule: no Stamina items
  const shopItems = new Set(sellable(data.SHOP_ITEMS));
  const starExtras = new Set([STAMINA_REFILL].concat((data.PETS || []).map((id) => 'pet:' + id)));
  const books = {};   // MyBook default records (data/mybook.js BOOKS_DEFAULT) + the heroes a book may sell
  for (const b of data.BOOKS || []) books[b.id] = b;
  const bookHeroes = new Set(data.BOOK_HEROES || []), bookArts = new Set(data.BOOK_ARTS || []);
  // pets + Battle Pass: BP_ITEMS = stack items / currencies a pass cell may give ({id, n}; gear goes as {gear}),
  // GEAR = equipment bases, THEMES = camp theme ids, BP_LEVELS = levels of the pass
  const pets = new Set(data.PETS || []);
  const bpItems = new Set(sellable(data.BP_ITEMS)), bpCurrency = new Set(data.BP_CURRENCY || []);
  const gear = new Set(Object.keys(data.GEAR || {})), themes = new Set(data.THEMES || []);
  // Boxes tab: BOXES = box item ids, BOX_ITEMS = what a box may hold (stack items / currencies / equipment; no Stamina items,
  // Mythic content is allowed: the roller skips / downgrades it while Mythic is off), KEY_ITEMS = stack items that may be a box's key (also the icons a new key may use)
  const boxes = new Set(Object.keys(data.BOXES || {}));
  const boxItems = new Set(sellable(data.BOX_ITEMS));
  const keyItems = new Set(Object.keys(data.KEY_ITEMS || {}));
  const iconItems = new Set(Object.keys(data.KEY_ITEMS || {}));
  const baseItems = new Set(Object.keys(data.ITEMS || {}).concat(Object.keys(data.BOX_ITEMS || {}), Object.keys(data.KEY_ITEMS || {})));
  // STORY tab: STORY = default stages by id (data/story_ch1.js); wave monsters = every monster the chapter uses + every
  // normal monster; reward items = Sun / Star Tokens, materials, consumables (no Stamina items) + 'moon' (Silver Tokens)
  const story = {}, storyMonsters = new Set(Object.keys(data.ENEMIES || {}));
  for (const st of data.STORY || []) {
    story[st.id] = st;
    for (const w of st.waves || []) for (const m in w) storyMonsters.add(m);
    if (st.elite) storyMonsters.add(st.elite);
    for (const m of st.enemies || []) storyMonsters.add(m);
  }
  const storyItems = new Set(sellable(data.BP_ITEMS).concat(['moon']));
  const itemDefs = {};   // ITEMS tab: the game's own item defs (equipment / consumables / materials; no currencies, no new keys)
  for (const id in data.ITEMS || {}) if (itemKindOf(data.ITEMS[id])) itemDefs[id] = data.ITEMS[id];
  const costumes = new Set(data.COSTUMES || []);   // Fashion Shop costume keys 'hero:skin' (data/costumes.js costumeList)
  // WORLD BOSS + Board Rewards: any item of the game may be a reward (the admin's choice, user 2026-10-21) + Sun / Star Tokens
  const rewardItems = new Set([...baseItems].concat(data.BP_CURRENCY || [], Object.keys(data.BP_ITEMS || {})));
  return { monsters, bosses, heroes, items, kinds, shopItems, starExtras, tune, books, bookHeroes, bookArts, pets, bpItems, bpCurrency, gear, themes, bpLevels: data.BP_LEVELS || 100,
    boxes, boxItems, keyItems, iconItems, baseItems, story, storyMonsters, storyItems, costumes, itemDefs, rewardItems };
}
