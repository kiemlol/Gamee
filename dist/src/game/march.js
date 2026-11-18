// MARCH ADVENTURE (user 2026-10-24: "ระบบสู้ ADVENTURE แบบเก่าเลิกใช้ทั้งหมดให้เอาออก ... ให้กองทัพเราเดินมาจากซ้ายไปบุกไปขวา
// ทำแผนที่ยาวหน่อย เน้นทุ่งหญ้าหรือสนามรบ ... ด่าน 1 -> ด่าน 2 -> ด่านที่ 3 แล้วมีบอสออกมา ... มอนสเตอร์เป็นมนุษย์เท่านั้น
// โจรโพกผ้าเหลือง ... boss ให้ดึงเอาตัว Xuzhu 6 มาเป็นบอส ตัวจะใหญ่หน่อย").
// Replaces the old difficulty -> mission map -> rooms flow: camp ADVENTURE -> MYTEAM army page -> "ไปรบ!" -> startMarch().
// One World (scenes/room.js) on one long painted strip (arena.strip, world._renderBackground). The fight is cut into
// STAGES along the strip: the walkable bounds are fenced to the current stage, its waves of Yellow Turban bandits run in
// from the right; when the stage is clear ("STAGE n CLEAR!", downed heroes stand up) the fence opens and the whole army
// MARCHES right in formation (botGoal; the lead hero walks by itself too, player.js world.march.walking) to the next stage.
// The last stage is the bandit camp: the chief (Xu Zhu 6, data/enemies.js BOSSES.yt_xuzhu, kit bosses_kits.js) comes out
// with his men. Win = the chief falls; lose = the whole army is down. The run then ends (run.finishRun -> results).
import { CH1_DUEL_POOL } from '../data/enemies_ch1.js';   // duel UI test (dueltest=1)
import { DRAGON_BOSS_IDS } from '../data/enemies_dragon.js';
import { QILIN_BOSS_IDS, QILIN_FOES } from '../data/enemies_qilin.js';
import { installQilinDrops, drawQilinLoot } from './qilin_hunt.js';
import { heroState } from './expedition.js';   // generals out exploring stay out of the army
import { DUNGEONS, DIFFS, levelIdOf, buildDungeonLevels, exdRollBg, installExdDrops } from './exp_dungeon.js';   // Explore dungeons (Zombie Mine / Waterfall Cave): levels exd_<dg>_<diff> + their drops
import { rollFlagTypes } from './flag_zone.js';
import { BT_SIZES } from '../data/bt_sizes.js';   // panel sizes without the art (tools/bt_sizes.py): same geometry in the browser and the World Boss re-sim
/** Pixel size of a strip panel: the generated table first (deterministic), then the loaded art. */
const panelSize = (id) => (BT_SIZES[id] ? { w: BT_SIZES[id][0], h: BT_SIZES[id][1] } : assets.has(id) ? assets.size(id) : { w: 1536, h: 1024 });
import { assets } from '../core/assets.js';
import { rng, clamp } from '../core/math.js';
import { Objective } from './objectives.js';
import { newRun, makeNode } from './run.js';
import { MAX_PARTY, GAME_RULES, LINE_BUFF } from '../data/config.js';
import { ALL_ENEMIES } from '../data/enemies.js';
import { updateCommands } from './command.js';   // F1-F4 battle orders (the new battle system, user 2026-10-24)
import { PANDA_POOL } from '../data/enemies_panda.js';
import { installPandaDrops, installTigerDrops, installFishDrops, installWhaleDrops, installJellyDrops, installDragonDrops, installNewBossDrops, installVillageDrops } from './panda_event.js';
import { miniPower, miniHitK } from './mini_hunt.js';
import { bossHpMul, V3 } from '../data/config.js';
import { installSighting } from './monster_sighting.js';   // MONSTER SIGHTED: a win closes it
import { VE, villageBegin, villageTick, villageHud, villageUi } from './village_event.js';   // VILLAGE GATE EVENT (ve<n>)
import { installHuntBook } from './hunt_book_drops.js';
import { TIGER_POOL } from '../data/enemies_tiger.js';
import { HB_BY_BOSS } from '../data/hunt_book.js';
import { FISH_POOL } from '../data/enemies_fish.js';
import { WHALE_POOL } from '../data/enemies_whale.js';
import { JELLY_POOL } from '../data/enemies_jelly.js';
import { NB_BOSSES } from '../data/enemies_nb.js';
import { activeProfile, heroBuild, armyOf, jobHeroOf, controlHeroOf, armyOpenSeats } from './profile.js';
import { wpBusy } from './war_points.js';   // war map towers: stationed generals are busy
import { seatGrid, seatOf, placeForced } from './army_seats.js';
import { baseHeroId } from './hero_copies.js';   // hero copies: one per army   // the army page's seat grid (bug 2026-10-31)
import { heal } from './combat.js';
import { sheetStats } from '../mtw/hero_sheet.js';   // stage-clear heal = the hero's HP stat (hero page)
import { HEROES } from '../data/heroes.js';
import { bubbleOverhead } from './bot_battle.js';
import { duelRoll, startDuel, duelTick, duelUi, duelHud, holdSpot, capture, DUEL } from './march_duel.js';
import { CH1_LEVELS, CH1_FOE, ch1FoeDmg, CH1_BOSS_STAGES, ch1Of } from './chapter1.js';
import { CH2_LEVELS, CH2_BOSS_STAGES, ch2Of } from './chapter2.js';   // Chapter 2: Zhongshan ch2_01..ch2_20   // Chapter 1: 30 stages ch1_01..ch1_30 (power, duel pool, story talk)
import { ch1Win, ch1Outro, ch1Ui, ch1Hud, talkHud, tutorialHud } from './chapter1_events.js';   // champion duel + prisoners   // bubble HP bar over the heads, no H1-H9 tags

const S = 1.6;              // world px per painting px (same as biomes ARENA_SCALE)
const MARCH_SPEED = 300;    // formation anchor speed (px/s)
const SHORT_MARCH = { walk: 1.6, left: 380 };
const MARCH_WALK = 1.8;   // s of walking between stages before the next ambush (no black cut)   // user 2026-10-24 "เดินนิดเดียวแล้วเข้าด่านต่อไปเลย": walk 1.6 s, then a quick dark flash skips the army to `left` px before the next stage
const ROW_DX = { back: -170, mid: 0, front: 170 };

// BATTLE TEST backgrounds (user 2026-10-28: "เหลือแต่แนวนี้"): only the soft, low-detail, one-colour 3-layer scenes (refs R1-R5 in
// Desktop/3K): bg 1 bamboo forest, 2 coast, 3 town, 4 meadow battlefield, 5 mountain temple, 6 desert, 7 snow pass, 8 mine, 9 dungeon.
// Every earlier scene (cartoon strips, bright 3-layer l3..l12, RELLION-style l13..l18) moved to backup/battletest_old/.
// user 2026-10-28 "เอาฉากเก่าออกให้หมดใช้ฉากใหม่แทน": only the 9 newest soft scenes - bg 1 market, 2 palace, 3 lantern night street,
// 4 harbor, 5 city gate, 6 crystal cave, 7 royal tomb, 8 lava cavern, 9 flooded temple ruin (l19..l27 moved to backup/battletest_old/)
// user 2026-10-28 "ทำฉากใหม่ ให้สวยกว่านี้อีก ... ดูสีสัน" (vivid lobby ref): bg 1..6 = the VIVID scenes l40..l45 (temple plaza, lakeside
// garden, city street, fortress gate, bamboo shrine, palace courtyard); the soft ones l28..l36 stay as bg 7..15
// user 2026-10-28 "ให้วาดใหม่ ไม่ได้ให้เอาออก ทำใหม่หมด ลองออกแบบ" (+ a 4-scene ref: temple / cave / shrine / crystal jungle): ALL new designs,
// middle layers without fire / lamps, fronts = trees only. bg 1 golden Buddha temple, 2 sky temple, 3 treasure cave, 4 dragon cave,
// 5 hill shrine, 6 mountain monastery, 7 crystal jungle, 8 jungle ruin. The previous set (l33..l78) moved to backup/battletest_old/.
// SCENE TEST RULE (user 2026-10-28: "ทำฉาก 3 ฉาก และเอาเข้าเกมให้เป็น bg1 2 3 เพื่อทดสอบ เอาภาพเก่าเก็บไว้รอทิ้ง"): every round = 3 scenes as
// bg 1..3; the previous round's images go to backup/battletest_old. Round now (user: "แล้วการตกแต่งแบบหน้า กลาง หลัง หายไปไหน ทำใหม่ 3 ฉาก
// ... เอาแบบอื่นๆ"): back / mid / front all cut from ONE painting each - 1 volcano ridge, 2 floating sky islands, 3 coral reef lagoon
// MINE MAPS in the test (user 2026-10-30: "ลองเอา map ที่ทำมาเหมือง เอาใส่ระบบเทสหน่อยจะลงไปลองเล่น"): the Explore dungeon mine paintings
// (assets/src/exp_dungeon/SPARE_SCENES.txt, strips bg/exd/<tag>_0..4) as bt31..bt40 = mine 1..10. One painting each (no layers).
// Scenes 32-48 taken out (user 2026-11-05: "ตั้งแต่ map 32 ถึง 48 ลบทิ้งทั้งหมด เอาออกจะได้ไม่หนัก"): files in MyTeamWarlords_storage/removed_scenes_20261105.
/** WORLD BOSS hunt scenes only (user 2026-11-06: "เปลี่ยนฉากหลัง world boss หน่อยให้เป็นอย่างอื่นวาดใหม่", tools/wb_scene): never in any random pool. */
export const WB_ONLY_BGS = ['l360', 'l361', 'l362'];
export const BT_MINES = ['dz'].map((t) => 'exd_' + t);   // bt43 / bt44 = view 2 riverside ferry, view 4 autumn temple stairway (user: "2 4")   // + bt41 / bt42 = city 2 gate, city 3 palace yard (user: "เอา 2 3 เข้าไปเทส")
const btPath = (k) => (k.startsWith('exd_') ? `bg/exd/${k.slice(4)}` : `bg/battletest/${k}`);
export const BT_BGS = ['l220', 'l222', 'l230', 'l231', 'l232', 'l240', 'l241', 'l242', 'l250', 'l251', 'l252', 'l270', 'l271', 'l272', 'l291', 'l292', 'l300', 'l301', 'l302', 'l310', 'l311', 'l312', 'l320', 'l321', 'l322', 'l330', 'l331', 'l340', 'l341', 'l342', ...BT_MINES, 'l350', 'l351', 'l352', 'l353', 'l354', 'l355', ...WB_ONLY_BGS];   // 38-40 = World Boss hunt scenes (user 2026-11-06, tools/wb_scene)   // 33-37 = frost dragon glacier / heavenly cloud qilin terrace / sea dragon palace / white tiger canyon / black tortoise waterfall shrine (user 2026-11-06: "ทำฉากสวยนี่ลองทำแนวๆนี้อีก 5 แบบสิ๊"): test link only until the user picks
//    // 32 = dragon isle arena, PvP test only (user 2026-11-06: "ลองเอา map เข้าไปในเกมหลัก สำหรับ pvp ลองใช้ดู", dragonisle/tools/install_pvp_scene.py)     // 29-31 = river harbour / market town / canal city   // 26-27 = green forest trail / peach blossom forest (golden ginkgo l332 cut 2026-10-29)   // 23-25 = on the city wall / gate courtyard / street along the wall   // 20-22 = river ford camps / snow field winter camp / loess plain siege camp   // 17-19 = autumn forest camp / ancient giant forest / canyon army camp   // 15-16 = emperor's tomb / spirit crypt (kept 2026-10-29; sunken temple l290 deleted)   // (forest camps l280-282 deleted 2026-10-29: not liked)   // (sea l260-262 deleted 2026-10-28: not kept) 12-14 = capital plaza / city gate camp / palace garden (user asked for cities again 2026-10-28)   // 12-14 = tropical beach / rocky sea cliff / sunset lagoon   // 9-11 = lava cavern / gold mine / jade dungeon (map rule: own back + forest-style strip + own front)   // 6-8 = snow + forest-edge middle (sakura / pine / maple+bamboo; user: "ลองวาดเป็นแนวป่ามั้ย")   // user 2026-10-28 "เก็บฉาก 1 และ 3 ไว้ ... ลองทำ map เหมือง ดันเจี้ยน มา 3 แบบ เพิ่ม":
// 1 snowy blossom lake, 2 snowy temple garden, 3 crystal mine, 4 ancient dungeon, 5 ice cave (l221 kept in layers/, out of the test);   // snowy blossom style (user ref, "ลองทำ"): 1 snowy blossom lake, 2 snowy mountain pass,
// 3 snowy temple garden; before:   // army camps like the user's pick ("ลองทำแบบนี้"): 1 Shu red camp, 2 Wei blue camp, 3 Wu river camp;
// before:   // new round in the flat blossom style (user: "ลองทำฉาก สไลต์นี้"): 1 blossom hill, 2 moonlit garden,
// 3 autumn pass stairs - every layer piece-built (compose_props.py scene4); the l190..l192 round (back approved) kept in layers/; before:   // v3: approved backs + RELLION-style middle / front (user: "ไปดู เกม rellion ... ทำภาพกลาง และภาพด้านหน้า ให้มี 3 ชั้น"); before:   // TRY (user: "ลองตัดภาพหน้ากับกลางออก"): the backs of l190..l192 only, no middle / front
// layers (the l190..l192 layered versions stay in assets/img/bg/battletest); was   // in the look of the approved scene 3 (user: "ดูแบบภาพ 3 เป็นหลัก ... ทำใหม่ 3 ฉาก"), middle + front
// PIECE-PLACED (assets/src/battle_bg/compose_props.py): 1 green valley battlefield, 2 bamboo ridge, 3 autumn pass
// BRIGHT LOOK round (user 2026-11-01: "ถ้าสีสันสดใสแบบนี้ ลองวาดฉากสู้สักฉาก ... ลานประลองหรือในป่า 5 แบบ", "ลองไปใส่ในเทส เกมหน่อยขอเข้าเล่น"): test link only, not in the real game's random pool. 1 stone arena, 2 training ground, 3 oak forest, 4 forest stream, 5 cloud peak arena, then the monkey boss 6 waterfall cave, 7 tree kingdom, 8 peach summit. Round 2 ("ฉากที่ 12 คือระยะเดินแบบนั้น"): the camera and walking depth of bg 12
export const BT_BRIGHT = [];
const BT_SINGLE = new Set(['l130', 'l131', 'l132', 'l190b', 'l191b', 'l192b', ...BT_MINES]);   // one painting: no parallax layers
// walkable band per scene (user 2026-10-28: "ตำแหน่งก็ผิด ... ตัวละครมันเดินเหยียบ"): starts just below where the middle layer's props stand
// (measured on the cut strips: the row where the prop line ends + 2 %), ends above the hero cards
export const BT_GROUND = { n1: [0.50, 0.84], n2: [0.47, 0.84], n3: [0.44, 0.84], n4: [0.53, 0.84], n5: [0.47, 0.84], n6: [0.53, 0.84], n7: [0.51, 0.84], n8: [0.49, 0.84], l80: [0.65, 0.84], l81: [0.73, 0.86], l82: [0.73, 0.86], l83: [0.72, 0.86], l84: [0.67, 0.84], l85: [0.71, 0.86],
  l86: [0.74, 0.86], l87: [0.70, 0.85], l190b: [0.58, 0.87], l191b: [0.58, 0.87], l192b: [0.58, 0.87], l340: [0.42, 0.87], l350: [0.50, 0.87], l351: [0.50, 0.87], l352: [0.50, 0.87], l353: [0.50, 0.87], l354: [0.50, 0.87], l355: [0.50, 0.87], l360: [0.50, 0.87], l361: [0.50, 0.87], l362: [0.50, 0.87], l341: [0.42, 0.87], l342: [0.42, 0.87], l330: [0.42, 0.87], l331: [0.42, 0.87], l320: [0.42, 0.87], l321: [0.42, 0.87], l322: [0.42, 0.87], l310: [0.42, 0.87], l311: [0.42, 0.87], l312: [0.42, 0.87], l300: [0.42, 0.87], l301: [0.42, 0.87], l302: [0.42, 0.87], l291: [0.42, 0.87], l292: [0.42, 0.87], l270: [0.42, 0.87], l271: [0.42, 0.87], l272: [0.42, 0.87], l250: [0.42, 0.87], l251: [0.42, 0.87], l252: [0.42, 0.87], l240: [0.42, 0.87], l241: [0.42, 0.87], l242: [0.42, 0.87], l230: [0.38, 0.87], l231: [0.38, 0.87], l232: [0.38, 0.87], l220: [0.38, 0.87], l221: [0.38, 0.87], l222: [0.38, 0.87], l210: [0.38, 0.87], l211: [0.38, 0.87], l212: [0.38, 0.87], l200: [0.48, 0.87], l201: [0.48, 0.87], l202: [0.48, 0.87], l190: [0.44, 0.87], l191: [0.47, 0.87], l192: [0.46, 0.87], l180: [0.68, 0.87], l181: [0.68, 0.87], l182: [0.66, 0.87], l170: [0.66, 0.87], l171: [0.62, 0.86], l172: [0.62, 0.86], l160: [0.6, 0.86], l161: [0.62, 0.86], l162: [0.62, 0.86], l150: [0.6, 0.86], l151: [0.6, 0.86], l152: [0.62, 0.86], l140: [0.6, 0.85], l141: [0.62, 0.85], l142: [0.6, 0.85], l130: [0.62, 0.85], l131: [0.62, 0.85], l132: [0.62, 0.85], l120: [0.62, 0.85], l121: [0.71, 0.86], l122: [0.68, 0.86], l110: [0.71, 0.86], l111: [0.66, 0.85], l112: [0.68, 0.86], l100: [0.68, 0.86], l101: [0.73, 0.86], l104: [0.68, 0.85], l90: [0.77, 0.87], l91: [0.75, 0.86], l92: [0.67, 0.84], l93: [0.60, 0.80] };
/** The Zombie Mine paintings belong to the Explore Zombie Mine dungeon only (user 2026-11-01: "อย่าเอา dz-dz4 ไปใช้ในหน้าหุ่นฟางด้วย
 *  และหน้าสำรวจหรือpvp"): never in the random pool of training / Explore trip battles / PvP / Bot Battle. */
export const ZOMBIE_MINE_BGS = ['exd_dz'];
export const PE_BGS = [17, 18, 19, 26, 27];   // the panda event: autumn forest camp / ancient giant forest / canyon army camp / green forest trail / peach blossom forest
/** Scenes made for PvP only (the dragon isle arena, 2026-11-06): never in the random pool of stories / Explore / the battle test. */
export const PVP_ONLY_BGS = ['l350', 'l351', 'l352', 'l353', 'l354', 'l355'];   // l351-l355: ?scene=battletest&bg=33..37 only for now
export const BT_POOL = BT_BGS.map((k, i) => i + 1).filter((n) => !ZOMBIE_MINE_BGS.includes(BT_BGS[n - 1]) && !BT_BRIGHT.includes(BT_BGS[n - 1]) && !PVP_ONLY_BGS.includes(BT_BGS[n - 1]) && !WB_ONLY_BGS.includes(BT_BGS[n - 1]));   // the random pool (bg numbers, 1-based): every background but the Zombie Mine
/** The test link's random pick: for now only the mine maps (user 2026-10-30, to play them); BT_POOL (Chapter 1 etc.) is untouched. */
/** PvP + Bot Battle + the training dummies fight ONLY on these scenes (user 2026-11-01: "ให้เอาฉากที่ 12 13 14 23 24 เป็นฉากสำหรับ pvp และ หุ่นฟาง ตั้งกฏเลย"). Bg numbers of BT_BGS: keep them when the list changes. */
export const BT_ARENA_POOL = [12, 13, 14, 23, 24, 32];   // + 32 dragon isle arena (user 2026-11-06, PvP test)
export const BT_TEST_POOL = BT_POOL;   // was the mine maps
// 3-LAYER scenes (user 2026-10-28: "ทำฉากตัวอย่างแบบ 3 ชั้น (หลัง กลาง หน้าเบลอ เลื่อนคนละความเร็ว)", ref: the RELLION video): back = sky /
// far painting (slower), mid = the ground strip with a see-through top (the camera's speed), front = blurred close objects over everything
// at the bottom (faster). k = how fast the layer moves with the camera. assets/src/battle_bg/make_layers.py
const layers3 = (k) => ({ back: `bg/battletest/${k}_back`, backK: 0.55, backY: -150, front: `bg/battletest/${k}_front`, frontK: 1.4, frontH: 230, frontA: 0.8 })   // v5: soft foliage on the screen's bottom edge (RELLION / Axie refs)   // v4: bigger + solid so the corner framing shows above the hero cards (RELLION look)   // trees only, a bit bigger (user: "ต้นไม้เท่านั้น ปรับขนาดใหญ่ขึ้นนิด")   // front smaller + fainter (user: "ภาพที่อยู่หน้าสุดให้เล็กลงและจางลงอีก")   // frontH 160 (user: "ภาพที่อยู่หน้าสุด ลดขนาดลงอีก");
// AMBIENT VFX per scene, each with its OWN style (world.js _renderAmbient kinds; user 2026-10-29: "ต้องเลือกด้วยว่าอันไหนควรจะสีอะไร
// ไม่ใช่ใส่ทุกๆฉากเหมือนกันหมด"). front: true = over the fighters.
const SNOW = (n) => ({ t: 'snow', n, c: ['#ffffff', '#eaf6ff', '#dff0ff'] });
const BT_AMBIENT = {
  l220: { fx: [SNOW(55), { ...SNOW(18), front: true }, { t: 'petals', n: 10, c: ['#ffc8e0', '#ffb0d0'] }] },                        // snow pagoda lake: soft snowfall + a few petals
  l222: { fx: [SNOW(60), { ...SNOW(20), front: true }] },                                                                             // snow temple garden: snowfall
  l230: { fx: [{ t: 'twinkle', n: 26, c: ['#8ae8ff', '#c88aff'] }, { t: 'pulse', n: 1, every: 340, c: ['#5ad8ff', '#c88aff'] }] },    // crystal mine: crystals glint + breathe
  l231: { fx: [{ t: 'beams', c: ['#bfe4ff'], every: 600 }, { t: 'dust', n: 30, c: ['#d8f0ff', '#ffffff'] }] },                         // ancient dungeon: light shafts + floating dust
  l232: { fx: [{ t: 'twinkle', n: 30, c: ['#ffffff', '#bff0ff'] }, SNOW(30)] },                                                         // ice cave: ice glints + light snow
  l240: { fx: [{ t: 'petals', n: 40, c: ['#ffc0dc', '#ffa8cc', '#ffe0ee'] }, { t: 'petals', n: 12, c: ['#ffb8d8', '#ffd0e6'], front: true }] },   // sakura grove: falling petals
  l241: { fx: [SNOW(70), { ...SNOW(25), front: true }] },                                                                             // pine forest: heavier snowfall
  l242: { fx: [{ t: 'leaves', n: 30, c: ['#ff6a3a', '#ffa040', '#e8402a'] }, { t: 'leaves', n: 8, c: ['#ff7a3a', '#ffb050'], front: true }, SNOW(20)] },   // maples in snow
  l250: { fx: [{ t: 'embers', n: 70, c: ['#ff7a2a', '#ffb040', '#ff4a1a'] }, { t: 'pulse', every: 260, c: ['#ff5a1a', '#ffc04a'] }, { t: 'embers', n: 14, c: ['#ff8a3a'], front: true }] },   // lava cavern
  l251: { fx: [{ t: 'beams', c: ['#ffe8a0'], every: 560 }, { t: 'twinkle', n: 22, c: ['#ffd84a', '#fff0a0'] }, { t: 'dust', n: 30, c: ['#ffe8a0', '#ffd070'] }] },   // gold mine: sun shafts, gold glints, dust
  l252: { fx: [{ t: 'wisps', n: 14, c: ['#6affc0', '#c8ffe8'] }, { t: 'pulse', every: 320, c: ['#3affa8', '#c8ffe8'] }] },               // jade dungeon: jade spirit wisps
  l270: { fx: [{ t: 'beams', c: ['#fff4d0'], every: 640 }, { t: 'leaves', n: 10, c: ['#9ad86a', '#c8e870'] }] },                       // capital plaza: sun rays + willow leaves
  l271: { fx: [{ t: 'sand', n: 28, c: ['#f0d8a8', '#e8c890'] }, { t: 'dust', n: 18, c: ['#fff0c8'] }] },                               // city gate camp: wind-blown dust
  l272: { fx: [{ t: 'petals', n: 30, c: ['#ffc0dc', '#ffd8e8', '#ffffff'] }, { t: 'fireflies', n: 10, c: ['#ffe8a0'] }] },              // palace garden: peach petals + glow
  l291: { fx: [{ t: 'beams', c: ['#ffd890'], every: 520 }, { t: 'twinkle', n: 22, c: ['#ffd04a', '#ffe8a0'] }, { t: 'dust', n: 30, c: ['#ffd890', '#ffb060'] }] },   // emperor's tomb: gold
  l292: { fx: [{ t: 'wisps', n: 16, c: ['#c88aff', '#ff8ad8', '#8ae0ff'] }, { t: 'pulse', every: 260, c: ['#b06aff', '#ff9ae8'] }] },   // spirit crypt: violet spirits + runes
  l300: { fx: [{ t: 'leaves', n: 36, c: ['#ff6a2a', '#ffa030', '#ffd040', '#e83a2a'] }, { t: 'leaves', n: 10, c: ['#ff8a3a', '#ffc040'], front: true }] },   // autumn camp: falling leaves
  l301: { fx: [{ t: 'beams', c: ['#e8ffd0'], every: 480 }, { t: 'fireflies', n: 26, c: ['#c8ff7a', '#8affd8', '#ffe88a'] }] },          // giant forest: sun shafts + fireflies
  l302: { fx: [{ t: 'sand', n: 36, c: ['#ffcf98', '#f0a868'] }, { t: 'sand', n: 10, c: ['#ffd0a0'], front: true }] },                   // canyon camp: blowing red sand
  l310: { fx: [{ t: 'dust', n: 22, c: ['#fff0c8', '#ffe0a0'] }, { t: 'leaves', n: 10, c: ['#ff9a40', '#ffc050', '#e8603a'] }] },          // river ford: drifting dust + a few autumn leaves from the far trees
  l311: { fx: [SNOW(65), { ...SNOW(22), front: true }] },                                                                             // winter camp: steady snowfall
  l312: { fx: [{ t: 'sand', n: 32, c: ['#f8dc98', '#e8c070'] }, { t: 'dust', n: 18, c: ['#fff0c0'] }] },                              // loess siege camp: blowing yellow dust
  l320: { fx: [{ t: 'sand', n: 18, c: ['#e8e4dc', '#ffffff'] }, { t: 'dust', n: 14, c: ['#fff4d8'] }] },                          // on the wall: wind gusting over the parapet
  l321: { fx: [{ t: 'beams', c: ['#fff0c8'], every: 620 }, { t: 'dust', n: 20, c: ['#fff0c8', '#ffe0a8'] }] },                      // gate courtyard: sun shafts + dust
  l322: { fx: [{ t: 'leaves', n: 14, c: ['#8ad060', '#c8e070', '#ffd060'] }, { t: 'dust', n: 14, c: ['#fff0c8'] }] },             // wall street: leaves drifting from the trees
  l330: { fx: [{ t: 'beams', c: ['#f0ffd8'], every: 500 }, { t: 'fireflies', n: 16, c: ['#e0ff9a', '#ffffc0'] }, { t: 'leaves', n: 8, c: ['#6ac850', '#9ad860'] }] },   // green forest: sun shafts, sparkles, a few leaves
  l331: { fx: [{ t: 'petals', n: 45, c: ['#ffc0dc', '#ffa8cc', '#ffffff'] }, { t: 'petals', n: 12, c: ['#ffb8d8', '#ffe0ee'], front: true }] },                   // peach forest: petal shower
  l340: { fx: [{ t: 'dust', n: 20, c: ['#ffffff', '#e8f6ff'] }, { t: 'twinkle', n: 14, c: ['#ffffff', '#bfe8ff'] }] },                    // harbour: sea sparkle + breeze motes
  l341: { fx: [{ t: 'beams', c: ['#fff0c8'], every: 600 }, { t: 'leaves', n: 12, c: ['#8ad060', '#ffd060', '#ff9a50'] }] },           // market: sun rays + leaves drifting
  l351: { fx: [SNOW(55), { t: 'twinkle', n: 20, c: ['#ffffff', '#bff0ff'] }, { ...SNOW(16), front: true }] },                          // frost dragon glacier: snowfall + ice glints
  l352: { fx: [{ t: 'beams', c: ['#fff4c8'], every: 560 }, { t: 'dust', n: 26, c: ['#ffffff', '#fff4d8'] }, { t: 'twinkle', n: 14, c: ['#ffe08a', '#ffffff'] }] },   // cloud terrace: sun rays, drifting cloud motes, gold glints
  l353: { fx: [{ t: 'twinkle', n: 24, c: ['#ffffff', '#bff8ff'] }, { t: 'dust', n: 16, c: ['#e8fff8', '#ffffff'] }] },                 // sea palace: water sparkle + sea spray
  l354: { fx: [{ t: 'sand', n: 34, c: ['#ffd8a0', '#f0b878'] }, { t: 'sand', n: 10, c: ['#ffe0b0'], front: true }] },                    // tiger canyon: blowing sand
  l355: { fx: [{ t: 'beams', c: ['#e8ffd8'], every: 520 }, { t: 'fireflies', n: 14, c: ['#c8ff9a', '#ffffff'] }, { t: 'leaves', n: 8, c: ['#6ac850', '#9ad860'] }] },   // tortoise shrine: sun shafts, sparkles, leaves
  l350: { fx: [{ t: 'embers', n: 50, c: ['#ff7a2a', '#ffb040', '#ff4a1a'] }, { t: 'embers', n: 10, c: ['#ff8a3a'], front: true }] },   // dragon isle arena: rising lava embers
  l360: { fx: [{ t: 'beams', c: ['#fff0c8'], every: 560 }, { t: 'twinkle', n: 18, c: ['#ffe08a', '#ffffff'] }, { t: 'dust', n: 16, c: ['#fff4d8'] }] },   // WB beast-sealing altar: sun rays + gold talisman glints
  l361: { fx: [{ t: 'leaves', n: 22, c: ['#e8402a', '#ff6a3a', '#ffa040'] }, { t: 'dust', n: 16, c: ['#fff0c8', '#ffe0a0'] }] },          // WB four-guardian hunting ground: red maple leaves + dust
  l362: { fx: [{ t: 'petals', n: 18, c: ['#ffc8e0', '#ffffff'] }, { t: 'dust', n: 18, c: ['#fff0c8'] }] },                              // WB beast bone valley: blossom petals + dust
  l342: { fx: [{ t: 'twinkle', n: 18, c: ['#ffffff', '#c8f0ff'] }, { t: 'petals', n: 14, c: ['#ffffff', '#ffe0ee'] }] },             // canal: water glints + white petals
};
export const BT_LAYERS = Object.fromEntries(BT_BGS.filter((k) => !BT_SINGLE.has(k)).map((k) => [k, Object.assign(layers3(k), BT_AMBIENT[k] ? { ambient: BT_AMBIENT[k] } : {})]));
// the bright scenes: one painting + their OWN front layer (user 2026-11-01: "ขอตกแต่งด้านหน้าไปไหนหมด แก้ไขเพิ่ม", assets/src/hunter_story/make_fronts.py)
for (const k of BT_BRIGHT) BT_LAYERS[k] = { front: `bg/battletest/${k}_front`, frontK: 1.4, frontH: 170, frontA: 0.8, frontTile: ['n2', 'n3', 'n5', 'n7', 'n8'].includes(k) };   // frontTile: separate clumps, no joint (user: "ทำภาพด้านหน้าใหม่หมด ต้องไม่เห็นรอยต่อ", make_fronts2.py)   // see-through (user: "มันควรจะใส แก้ไข")
export const MARCH_LEVELS = {
  // BATTLE TEST (user 2026-10-28: "ลองทำฉากแบบใหม่ แล้วใส่ระบบที่นายคิดว่าดี ... ลองรันบอทสู้กับกองทัพ ให้เล่นได้แบบไม่กระทบเกมหลักก่อน"):
  // side-view sky + ground strips (assets/src/battle_bg/make_sv_strips.py), the camera frames the whole fight (sideView), only from
  // ?scene=battletest (main.js) - never in the real game; game/run.js finishRun keeps the save untouched (run.test).
  // 15 backgrounds (user 2026-10-28: "ใส่ทั้ง 15 ฉาก (การ์ตูน 9 + ใหม่ 6) เข้าลิงก์ทดสอบ สลับทีละศึก"): bt1..bt9 = cartoon c1..c9, bt10..bt15 = new d1..d6
  // (assets/src/battle_bg/make_bt_strips.py)
  ...Object.fromEntries(BT_BGS.map((key, i) => i + 1).map((n) => ['bt' + n, {
    title: 'Battle Test', th: 'ทดสอบฉากสู้', heading: 'Battle test', test: true, sideView: true, power: 0.15, foeDmg: 0.3,   // EASY (user 2026-10-28: "เอาด่านยากมาให้เล่นทำไม เอาง่ายๆสิ"): foes' HP x power, damage x power x foeDmg
    strip: [0, 1, 2, 3, 4].map((i) => `${btPath(BT_BGS[n - 1])}_${i}`), fitH: 1080, layers: BT_LAYERS[BT_BGS[n - 1]] || null,   // HD panels: 1080 world px high
    ground: BT_GROUND[BT_BGS[n - 1]] || (BT_BGS[n - 1].startsWith('exd_') ? [0.63, 0.82] : [0.6, 0.79]),   // the walkable band: per scene, BELOW the feet of the middle layer's props (BT_GROUND)
    stages: [
      // the DRAGON stage (user 2026-10-28: "ใส่บอสใหม่ลงไป"): dragon monsters (data/enemies_dragon.js), the Jade Cloud Dragon at the end
      { x: [0.0, 0.205], waves: [{ dr_imp: 3, dr_wyvern: 1 }, { dr_thunder: 1, dr_wyvern: 2 }] },
      { x: [0.40, 0.60], waves: [{ dr_thunder: 2, dr_imp: 2 }, { dr_hound: 1, dr_turtle: 1, dr_imp: 3 }] },
      { x: [0.80, 1.0], boss: DRAGON_BOSS_IDS, waves: [{ dr_hound: 1, dr_imp: 2 }] },   // one of the 5 dragons at random (humanoid spear / archer / priest minions removed 2026-10-29: beasts only)
    ],
  }])),
  yt1: {
    title: 'Yellow Turban Uprising', th: 'ปราบโจรโพกผ้าเหลือง', heading: 'Across the grassland',
    // one long painting cut into panels (assets/src/march/make_strip.py) - left to right
    strip: ['bg/march/yt1_0', 'bg/march/yt1_1', 'bg/march/yt1_2', 'bg/march/yt1_3', 'bg/march/yt1_4'],
    ground: [0.20, 0.93],
    duel: { after: 0, champion: 'duel_dianwei' },   // after stage 1: Dian Wei 5 may challenge the army (game/march_duel.js)     // walkable band (fraction of the painting height)
    // x = [from, to] fraction of the strip length; waves = bandits per wave for a 4-hero party (more heroes -> more bandits)
    stages: [
      // every stage has an ELITE (user 2026-10-24): captain / brute + sorcerer / captain with the chief
      { x: [0.0, 0.205], waves: [{ yt_spear: 4, yt_archer: 2, yt_greatsword: 1 }, { yt_spear: 3, yt_archer: 2, yt_raider: 2, yt_shield: 1, yt_captain: 1 }] },
      { x: [0.40, 0.60], waves: [{ yt_spear: 3, yt_shield: 2, yt_bomber: 2, yt_priest: 1 }, { yt_spear: 3, yt_archer: 2, yt_greatsword: 1, yt_priest: 1, yt_brute: 1, yt_berserker: 1 },
        { yt_shield: 2, yt_bomber: 2, yt_archer: 2, yt_sorcerer: 1 }] },
      { x: [0.80, 1.0], boss: 'yt_xuzhu', waves: [{ yt_spear: 3, yt_greatsword: 1, yt_shield: 1, yt_bomber: 1, yt_priest: 1, yt_general: 1 }] },
    ],
  },
};
// the QILIN hunt (user 2026-10-29: "ทดสอบในนี้ก่อน"): ?scene=battletest&foes=qilin - the same battle-test backgrounds (qt<n> = bt<n> shell),
// qilin minions in the waves and a baby qilin boss (data/enemies_qilin.js)
for (const n of BT_BGS.map((key, i) => i + 1)) MARCH_LEVELS['qt' + n] = Object.assign({}, MARCH_LEVELS['bt' + n], { title: 'Qilin Hunt', th: 'ล่ากิเลน', heading: 'Qilin hunt', hpBoost: 3, dmgCut: 0.6, mixPool: Object.keys(QILIN_FOES), bossHelp: 0.3, dragonHelp: 0.12, dragonPool: DRAGON_BOSS_IDS, enrageCall: 0.5, elitePool: Object.keys(QILIN_FOES).filter((k) => QILIN_FOES[k].elite),   // mixPool / bossHelp: see spawnWave / beginStage
  // tanky beasts that hit softly (user 2026-10-29: "มอนเตอร์ควรเลือดเยอะแต่ตีไม่แรงนัก ... ล่าสนุก")
  stages: [
    { x: [0.0, 0.205], waves: [{ qm_cloudfox: 2, qm_fawn: 2, qm_monkey: 1 }, { qm_carp: 2, qm_rabbit: 2, qm_crane: 1 }] },
    { x: [0.40, 0.60], waves: [{ qm_cloudwolf: 2, qm_tiger: 1, qm_firebird: 2 }, { qm_pixiu: 1, qm_liondog: 1, qm_spiritdeer: 2 }, { qm_boar: 1, qm_sheep: 1, qm_monkey: 2 }] },
    { x: [0.80, 1.0], boss: QILIN_BOSS_IDS, waves: [{ qm_tortoise: 1, qm_xiezhi: 1, qm_stonelion: 1, qm_panda: 1, qm_cloudfox: 2 }] },   // one of the 6 baby qilin at random
  ] });
// PANDA EVENT (game/qilin_event.js EVENTS.panda): pe<n> = the bt<n> background shell with the panda army and Bamboro; forest / mountain backgrounds only
for (const n of PE_BGS) { const P = PANDA_POOL, wv = (k, c) => { const w = {}; for (let i = 0; i < c; i++) { const id = P[(i + k) % P.length]; w[id] = (w[id] || 0) + 1; } return w; };
  MARCH_LEVELS['pe' + n] = Object.assign({}, MARCH_LEVELS['bt' + n], { title: 'Panda Army', th: 'กองทัพแพนด้าลงเขา', heading: 'Panda army', pandaEvent: true, power: 0.9, hpBoost: 0.35, foeDmg: 0.045, bossHpK: 5, bossDmgK: 3.6, bossHelp: 0, duel: null, mixPool: null,
    stages: [
      { x: [0.0, 0.205], waves: [wv(0, 3), wv(2, 4)] },
      { x: [0.40, 0.60], waves: [wv(4, 4), Object.assign(wv(6, 3), { pdm_8: 1 })] },
      { x: [0.80, 1.0], boss: 'ev_panda', waves: [wv(1, 3)] },
    ] }); }
// TIGER EVENT (game/qilin_event.js EVENTS.tiger): te<n>, the panda shell; boss numbers its own (user 2026-11-01: "ปรับเสือให้เลือดเยอะขึ้นหน่อย แล้วให้แพนด้าเก่งขึ้นเท่านึง": tiger HP 2.5 -> 3.5, panda boss HP + damage x2)
for (const n of PE_BGS) { const P = TIGER_POOL, wv = (k, c) => { const w = {}; for (let i = 0; i < c; i++) { const id = P[(i + k) % P.length]; w[id] = (w[id] || 0) + 1; } return w; };
  MARCH_LEVELS['te' + n] = Object.assign({}, MARCH_LEVELS['pe' + n], { title: 'Tiger Army', th: 'กองทัพเสือบุก', heading: 'Tiger army', pandaEvent: false, tigerEvent: true, bossHpK: 3.5, bossDmgK: 1.8,
    stages: [
      { x: [0.0, 0.205], waves: [wv(0, 3), wv(2, 4)] },
      { x: [0.40, 0.60], waves: [wv(4, 4), Object.assign(wv(6, 3), { tgm_8: 1 })] },
      { x: [0.80, 1.0], boss: 'ev_tiger', waves: [wv(1, 3)] },
    ] }); }
// FISH EVENT (game/qilin_event.js EVENTS.fish, user 2026-11-02): fe<n>, the koi empress + her water clan, every foe casts a skill; the boss HP like the tiger, her prison is the danger
for (const n of PE_BGS) { const P = FISH_POOL, wv = (k, c) => { const w = {}; for (let i = 0; i < c; i++) { const id = P[(i + k) % P.length]; w[id] = (w[id] || 0) + 1; } return w; };
  MARCH_LEVELS['fe' + n] = Object.assign({}, MARCH_LEVELS['pe' + n], { title: 'Water Army', th: 'กองทัพปลาบุก', heading: 'Water army', pandaEvent: false, fishEvent: true, power: 0.9, hpBoost: 0.35, foeDmg: 0.045, bossHpK: 7, bossDmgK: 3.6,
    stages: [
      { x: [0.0, 0.205], waves: [wv(0, 3), wv(2, 4)] },
      { x: [0.40, 0.60], waves: [wv(4, 4), Object.assign(wv(5, 3), { [n % 2 ? 'ffn_8' : 'ffn_9']: 1 })] },
      { x: [0.80, 1.0], boss: 'ev_koi', waves: [wv(1, 3)] },
    ] }); }
// WHALE EVENT (game/qilin_event.js EVENTS.whale, user 2026-11-03): we<n>, the cloud whale + its storm clan, every foe has a water and a lightning move; harder than the tiger, softer than the koi
for (const n of PE_BGS) { const P = WHALE_POOL, wv = (k, c) => { const w = {}; for (let i = 0; i < c; i++) { const id = P[(i + k) % P.length]; w[id] = (w[id] || 0) + 1; } return w; };
  MARCH_LEVELS['we' + n] = Object.assign({}, MARCH_LEVELS['pe' + n], { title: 'Storm Army', th: 'กองทัพวาฬเมฆบุก', heading: 'Storm army', pandaEvent: false, whaleEvent: true, power: 0.9, hpBoost: 0.35, foeDmg: 0.045, bossHpK: 4.5, bossDmgK: 2.4,
    stages: [
      { x: [0.0, 0.205], waves: [wv(0, 3), wv(2, 4)] },
      { x: [0.40, 0.60], waves: [wv(4, 4), Object.assign(wv(5, 3), { [n % 2 ? 'wfn_8' : 'wfn_9']: 1 })] },
      { x: [0.80, 1.0], boss: 'ev_whale', waves: [wv(1, 3)] },
    ] }); }
// JELLY EVENT (game/qilin_event.js EVENTS.jelly, user 2026-11-03: "ทำอีเวนต์เลย"): je<n>, the star jelly queen + her starry sea clan (game/enemy_jelly.js); a hard one
for (const n of PE_BGS) { const P = JELLY_POOL, wv = (k, c) => { const w = {}; for (let i = 0; i < c; i++) { const id = P[(i + k) % P.length]; w[id] = (w[id] || 0) + 1; } return w; };
  MARCH_LEVELS['je' + n] = Object.assign({}, MARCH_LEVELS['pe' + n], { title: 'Starry Sea Army', th: 'กองทัพทะเลดาวบุก', heading: 'Starry sea army', pandaEvent: false, jellyEvent: true, power: 0.9, hpBoost: 0.35, foeDmg: 0.045, bossHpK: 5, bossDmgK: 2.4,
    stages: [
      { x: [0.0, 0.205], waves: [wv(0, 3), wv(2, 4)] },
      { x: [0.40, 0.60], waves: [wv(4, 4), Object.assign(wv(5, 3), { [n % 2 ? 'jfn_8' : 'jfn_9']: 1 })] },
      { x: [0.80, 1.0], boss: 'ev_jelly', waves: [wv(1, 3)] },
    ] }); }
// VILLAGE GATE EVENT (game/qilin_event.js EVENTS.village, game/village_event.js, user 2026-11-03 picked idea 6): ve<n>, one field, waves of bandits, the gate on the left
for (const n of [18, 26, 27]) MARCH_LEVELS['ve' + n] = Object.assign({}, MARCH_LEVELS['pe' + n], { title: 'Village Defense', th: 'ป้องกันหมู่บ้าน', heading: 'Village defense', pandaEvent: false, villageEvent: true, power: 0.9, hpBoost: 0.35, foeDmg: 0.045, stages: [{ x: [0.0, 0.2], waves: [] }] });
export const CH1_BT_POOL = [1, 2, 6, 7, 8, 9, 13, 19, 20], CH1_BT_BOSS = [12, 23, 30];
// DRAGON HUNT (user 2026-11-01: "ทำด่านมังกร"): dh_<boss>, one level per dragon, entered from the Hunt Book (qilin_event.js startHunt, Stamina -1); harder than the event fights
DRAGON_BOSS_IDS.forEach((boss, i) => {
  MARCH_LEVELS['dh_' + boss] = Object.assign({}, MARCH_LEVELS['bt' + CH1_BT_BOSS[i % CH1_BT_BOSS.length]], { title: 'Dragon Hunt', th: 'ล่ามังกร', heading: 'Dragon hunt', dragonHunt: true, power: 1, hpBoost: 0.6, foeDmg: 0.08, bossHpK: 2.5, bossDmgK: 1.6, bossHelp: 0, duel: null, mixPool: null,
    stages: [
      { x: [0.0, 0.205], waves: [{ dr_imp: 3, dr_wyvern: 1 }, { dr_thunder: 2, dr_imp: 2 }] },
      { x: [0.40, 0.60], waves: [{ dr_wyvern: 2, dr_thunder: 2 }, { dr_hound: 1, dr_turtle: 1, dr_imp: 3 }] },
      { x: [0.80, 1.0], boss, waves: [{ dr_hound: 1, dr_imp: 2 }] },
    ] });
});
// MONKEY EVENT (game/qilin_event.js EVENTS.monkey, user 2026-11-01: "เอาบอสลิงกับมังกรขึ้น อีเว้นยัง"): me<n> on the 3 monkey boss scenes, the same strength as the panda / tiger events, the Golden Monkey King, drops = the Waterfall Cave's (L.exd, exp_dungeon.js installExdDrops)
for (const key of ['l330', 'l331']) { const n = BT_BGS.indexOf(key) + 1;   // the forest trail + the peach forest (the 3 monkey scenes were 46-48)

  MARCH_LEVELS['me' + n] = Object.assign({}, MARCH_LEVELS['bt' + n], { title: 'Monkey Army', th: 'กองทัพลิงบุก', heading: 'Monkey army', monkeyEvent: true, power: 0.9, hpBoost: 0.35, foeDmg: 0.045, bossHpK: 2.5, bossDmgK: 1.8, bossHelp: 0, duel: null, mixPool: null, exd: { dg: 'monkey', diff: 'normal' },
    stages: [
      { x: [0.0, 0.205], waves: [{ exm_m1: 2, exm_m2: 1 }, { exm_m1: 2, exm_m3: 1, exm_m2: 1 }] },
      { x: [0.40, 0.60], waves: [{ exm_m3: 2, exm_m5: 2 }, { exm_m4: 1, exm_m5: 1, exm_m2: 2 }] },
      { x: [0.80, 1.0], boss: ['exm_b1', 'exm_b2', 'exm_b3', 'exm_b4', 'exm_b5'], waves: [{ exm_m1: 2, exm_m3: 1 }] },
    ] }); }
// QILIN RAID EVENT (game/qilin_event.js): the same qilin fight as a real battle - Stamina -1, the loot into the save (profile.huntBags.qilin)
for (const n of BT_BGS.map((key, i) => i + 1)) MARCH_LEVELS['qe' + n] = Object.assign({}, MARCH_LEVELS['qt' + n], { title: 'Qilin Raid', th: 'กองทัพกิเลนบุก', heading: 'Qilin raid', qilinEvent: true, eventDrop: true });
// the YELLOW TURBAN HUNT (user 2026-10-29: "บอทในฉาก ... ผ้าเหลืองทหาร 4 ตัว เคาทู4 เตียนอุย2 ตัวคือบอทอีลิส ลองเอามาใส่ ทำด่านนี้ให้เป็นด่านสู้ในระบบเทสก่อน
// โดยให้บอส แต่ละด่านเป็น ด่านแรก เตียวเหลียง เตียวโป้ เตียวก๊ก"): ?scene=battletest&foes=yt - yb<bg>_<n> on the battle-test backgrounds, n = 1 Zhang Liang,
// 2 Zhang Bao, 3 Zhang Jiao (startBattleTest plays them in that order). Yellow Turban soldiers fill the waves (infected ones for Zhang Jiao),
// two elites per boss; the enraged boss may rally them (enrageCall). Drops: data/yt_items.js (installQilinDrops 'yt').
export const YB_BOSSES = ['ch1_zhangliang', 'ch1_zhangbao', 'ch1_zhangjiao'];
const YB_ELITES = [['yt_captain', 'yt_brute'], ['yt_berserker', 'yt_general'], ['yt_sorcerer', 'ytz2_4']];   // no BOT foes since 2026-10-29
for (const n of BT_BGS.map((key, i) => i + 1)) YB_BOSSES.forEach((boss, k) => {
  const S = 'yt_spear', C = k ? 'yt_shield' : 'yt_raider', B = k === 2 ? 'ytz2_3' : 'yt_bomber', T = k === 2 ? 'ytz2_1' : 'yt_archer', [E1, E2] = YB_ELITES[k];
  MARCH_LEVELS[`yb${n}_${k + 1}`] = Object.assign({}, MARCH_LEVELS['bt' + n], { title: 'Yellow Turban Hunt', th: 'ปราบผ้าเหลือง', heading: 'Yellow Turban hunt',
    hpBoost: 2, dmgCut: 0.7, enrageCall: 0.5, elitePool: [E1, E2],
    stages: [
      { x: [0.0, 0.205], waves: [{ [S]: 3, [C]: 1, [B]: 1 }, { [S]: 2, [C]: 1, [T]: 1, [B]: 1 }] },
      { x: [0.40, 0.60], waves: [{ [S]: 2, [B]: 2, [T]: 1, [E1]: 1 }, { [S]: 3, [C]: 2, [E2]: 1 }, { [C]: 1, [B]: 2, [T]: 1, [S]: 2 }] },
      { x: [0.80, 1.0], boss, waves: [{ [S]: 2, [C]: 1, [T]: 1, [E1]: 1, [E2]: 1 }] },
    ] });
});
// THE NEW BOSSES, test fight only until each joins an event: ?scene=battletest&foes=nb&boss=<n> -> nb<bg>_<n>, the boss alone, straight away (data/enemies_nb.js)
for (const n of BT_BGS.map((key, i) => i + 1)) for (const id in NB_BOSSES) MARCH_LEVELS[`nb${n}_${id.slice(3)}`] = Object.assign({}, MARCH_LEVELS['bt' + n], { title: 'New Boss Test', th: 'ทดสอบบอสใหม่', heading: 'New boss test', stages: [{ x: [0.0, 0.16], boss: id, waves: [] }] });
// THE NEW BOSSES' HUNT: nh<bg>_<n>, started from the Hunt Book (qilin_event.js startHunt, Stamina -1) on a random scene; the numbers stay those of the test fight
const NH_BGS = BT_POOL.concat(BT_TEST_POOL).filter((n) => !/^exd_dz/.test(BT_BGS[n - 1]));
for (const n of NH_BGS) for (const id in NB_BOSSES) MARCH_LEVELS[`nh${n}_${id.slice(3)}`] = Object.assign({}, MARCH_LEVELS['bt' + n], { title: 'Beast Hunt', th: 'ล่าอสูร', heading: 'Beast hunt', miniHunt: true, stages: [{ x: [0.0, 0.16], boss: id, waves: [] }] });
/** A hunt level of the book (nh1_<n>) on a random scene. */
export const nhRandom = (level) => { const m = /^nh\d+_(\d+)$/.exec(level); return m ? `nh${NH_BGS[Math.floor(Math.random() * NH_BGS.length)]}_${m[1]}` : level; };
Object.assign(MARCH_LEVELS, CH1_LEVELS, CH2_LEVELS);
// THE NEW BATTLE SYSTEM EVERYWHERE (user 2026-10-29: "ระบบสู้ใหม่จะใช้ทั้งหมดของเกมเลย", "ระบบสู้นี้จะใช้แทนทั้งเกมเลย"): every march level
// that still has an old top-down painting (Chapter 1 ch1_01..ch1_20, the Julu march yt1) fights on the side-view battle-test backgrounds -
// the fight camera, the F1-F4 UI and the walkable band of that scene. Chapter n takes background BT_POOL[(n - 1) % ...]; its own numbers stay.
for (const id in MARCH_LEVELS) {
  const L = MARCH_LEVELS[id]; if (L.sideView) continue;
  const n = L.ch1 || 1, B = MARCH_LEVELS['bt' + BT_POOL[(n - 1) % BT_POOL.length]];
  Object.assign(L, { sideView: true, strip: B.strip, fitH: B.fitH, layers: B.layers, ground: B.ground });
}
Object.assign(MARCH_LEVELS, buildDungeonLevels());   // already side view (own painting strips bg/exd/*): not touched by the loop above
// CHAPTER 1 STAGES 4-20 roll their battle scene each play (user 2026-10-29: "ตั้งแต่ด่าน 4-20 ให้สุ่มด่านสู้แค่ 1 2 6 7 8 9 13 19 20 ส่วนฉาก
// บอสในเมือง 12 23 30"): normal stages from CH1_BT_POOL, the Zhang boss stages (8 / 14 / 20) from the city scenes CH1_BT_BOSS (bg numbers)

let ch1LastBg = 0;
function ch1RollBg(L) {
  if (!L || !(L.ch1 >= 4 || L.ch2)) return;   // Chapter 2: every stage rolls
  const pool = ((L.ch2 ? CH2_BOSS_STAGES.includes(L.ch2) : CH1_BOSS_STAGES.includes(L.ch1)) ? CH1_BT_BOSS : CH1_BT_POOL).filter((n) => MARCH_LEVELS['bt' + n]);
  const pick = pool.filter((n) => n !== ch1LastBg), n = (pick.length ? pick : pool)[Math.floor(Math.random() * (pick.length || pool.length))];
  if (!n) return;
  const B = MARCH_LEVELS['bt' + n]; ch1LastBg = n;
  Object.assign(L, { strip: B.strip, fitH: B.fitH, layers: B.layers, ground: B.ground, btBg: n });
}
/** Boss HP / damage grow slower than the stage power (x1 + 60 % of the extra). */
export const bossPower = (L) => 1 + ((L && L.power) || 1) * 0.6 - 0.6;

/** WAR MAP places (scenes/warmap.js, user 2026-10-24: "แผนที่ใหญ่สามก๊ก ... กด adventure แล้วเลือกสถานที่ ... บอกรายละเอียดว่ามีบอสอะไร
 *  ด่านเป็นแบบไหน ดรอปอะไรบ้าง ... เข้าสู้ได้เลย"). x / y = pin on the painting (fraction of bg/warmap); level = MARCH_LEVELS id
 *  (null = not built yet, shown locked "coming soon"). */
export const MARCH_LOCATIONS = [   // 37 places on bg/warmap (assets/src/march/warmap_v2.png); type -> icons/place/<type>
  { id: 'julu', name: 'Julu Plains', type: 'bandit', x: 0.58, y: 0.165, level: 'yt1', th: 'กบฏโจรโพกผ้าเหลือง', landTh: 'ทุ่งหญ้ากว้าง เดินทัพบุกจากซ้ายไปขวา 3 ด่าน', story: 'โจรโพกผ้าเหลืองก่อกบฏ ปล้นหมู่บ้านทั่วแดนเหนือ บุกไปตีค่ายโจรให้แตก!' },
  { id: 'hancamp', name: 'Imperial Army Camp', type: 'camp', x: 0.73, y: 0.125, level: null, th: 'ค่ายทัพหลวง', landTh: 'ค่ายใหญ่ของทัพราชสำนักฮั่น ธงแดงเต็มทุ่ง' },
  { id: 'jademine', name: 'Jade Glow Mine', type: 'mine', x: 0.83, y: 0.155, level: null, th: 'เหมืองหยกเรืองแสง', landTh: 'เหมืองในเขาหิน แร่เรืองแสงสีเขียว คนงานถูกโจรจับไป' },
  { id: 'dingjun', name: 'Mount Dingjun', type: 'fort', x: 0.13, y: 0.215, level: null, th: 'เขาเตงกุนสัน', landTh: 'ป้อมบนยอดเขาสูง ทางขึ้นชันและแคบ' },
  { id: 'ironmine', name: 'Iron Ridge Mine', type: 'mine', x: 0.235, y: 0.225, level: null, th: 'เหมืองเหล็ก', landTh: 'เหมืองเหล็กในหุบเขาตะวันตก ทัพต้องการเหล็กทำอาวุธ' },
  { id: 'luoyang', name: 'Luoyang', type: 'palace', x: 0.48, y: 0.245, level: null, th: 'ลั่วหยาง · เมืองหลวง', landTh: 'เมืองหลวงของราชวงศ์ฮั่น กำแพงสูงใหญ่' },
  { id: 'market', name: 'Riverside Market Town', type: 'market', x: 0.38, y: 0.235, level: null, th: 'เมืองตลาดริมน้ำ', landTh: 'ตลาดคึกคัก พ่อค้าจากทุกแคว้นมาค้าขาย' },
  { id: 'horsevil', name: 'Horse Plains Village', type: 'ranch', x: 0.645, y: 0.215, level: null, th: 'หมู่บ้านเลี้ยงม้า', landTh: 'คอกม้าศึกชั้นดีของแดนเหนือ' },
  { id: 'northtower', name: 'Northern Watchtower', type: 'watchtower', x: 0.695, y: 0.185, level: null, th: 'หอสังเกตการณ์เหนือ', landTh: 'หอคอยเฝ้าระวังศัตรูจากทุ่งเหนือ' },
  { id: 'guandu', name: 'Guandu', type: 'boss', x: 0.765, y: 0.235, level: null, th: 'ศึกกัวต๋อ', landTh: 'ทุ่งราบสนามรบใหญ่ หอรบและรถยิงหิน' },
  { id: 'seafort', name: 'Sea Watch Fort', type: 'fort', x: 0.935, y: 0.265, level: null, th: 'ป้อมเฝ้าทะเล', landTh: 'ป้อมริมหน้าผาชายฝั่ง คอยกันเรือโจรสลัด' },
  { id: 'hulao', name: 'Hulao Pass', type: 'pass', x: 0.405, y: 0.335, level: null, th: 'ด่านเฮาโลก๊วน', landTh: 'ด่านภูเขา ทางแคบ ประตูเหล็กกั้นทาง' },
  { id: 'ferry', name: 'Yellow River Ferry', type: 'port', x: 0.585, y: 0.305, level: null, th: 'ท่าข้ามแม่น้ำเหลือง', landTh: 'ท่าเรือข้ามฟาก เรือสำเภาจอดเรียงราย' },
  { id: 'whitehorse', name: 'White Horse Temple', type: 'temple', x: 0.73, y: 0.31, level: null, th: 'วัดม้าขาว', landTh: 'วัดเก่าแก่ใต้ต้นท้อ พระสงฆ์ให้พรแก่ทัพ' },
  { id: 'seagate', name: 'Sea Gate Harbor', type: 'navy', x: 0.885, y: 0.385, level: null, th: 'ท่าเรือประตูทะเล', landTh: 'ท่าเรือใหญ่ทางตะวันออก เรือรบจอดเต็มอ่าว' },
  { id: 'beacon', name: 'Beacon Peak', type: 'fort', x: 0.08, y: 0.38, level: null, th: 'ยอดเขาหอไฟ', landTh: 'หอไฟส่งสัญญาณบนยอดเขา เตือนภัยทั้งแคว้น' },
  { id: 'thiefcave', name: 'Cave of Thieves', type: 'cave', x: 0.47, y: 0.42, level: null, th: 'ถ้ำโจร', landTh: 'ถ้ำลับกลางหุบเขา โจรซ่อนของปล้นไว้ข้างใน' },
  { id: 'xuzhou', name: 'Xuzhou', type: 'city', x: 0.62, y: 0.38, level: null, th: 'ชีจิ๋ว', landTh: 'เมืองริมทุ่งนาขั้นบันได ศึกชิงเมืองไม่จบสิ้น' },
  { id: 'lumberyard', name: 'Riverside Lumber Yard', type: 'mill', x: 0.8, y: 0.445, level: null, th: 'ลานไม้ริมน้ำ', landTh: 'โรงไม้ส่งไม้ต่อเรือรบให้ทัพ' },
  { id: 'blackforest', name: 'Black Forest Den', type: 'bandit', x: 0.18, y: 0.48, level: null, th: 'รังโจรป่าดำ', landTh: 'ค่ายโจรกลางป่าทึบ ธงดำเหลืองโบกสะบัด' },
  { id: 'bamboo', name: 'Bamboo Grove Village', type: 'bamboo', x: 0.29, y: 0.48, level: null, th: 'หมู่บ้านป่าไผ่', landTh: 'หมู่บ้านเงียบสงบกลางดงไผ่' },
  { id: 'pinemill', name: 'Pine Lumber Mill', type: 'mill', x: 0.515, y: 0.56, level: null, th: 'โรงตัดไม้สน', landTh: 'โรงเลื่อยริมแม่น้ำ กองซุงสูงเป็นภูเขา' },
  { id: 'chibi', name: 'Red Cliffs', type: 'boss', x: 0.64, y: 0.53, level: null, th: 'ศึกผาแดง', landTh: 'ริมแม่น้ำแยงซี เรือรบนับพันลำ' },
  { id: 'jiangling', name: 'Jiangling Port', type: 'port', x: 0.41, y: 0.57, level: null, th: 'ท่าเรือกังเหลง', landTh: 'ท่าเรือสำคัญกลางแม่น้ำแยงซี' },
  { id: 'changban', name: 'Changban Bridge', type: 'bridge', x: 0.345, y: 0.615, level: null, th: 'สะพานเตียงปัน', landTh: 'สะพานไม้ข้ามลำธาร จุดตั้งรับที่ลือลั่น' },
  { id: 'southfort', name: 'Southern Garrison', type: 'fort', x: 0.885, y: 0.6, level: null, th: 'ป้อมทัพใต้', landTh: 'ป้อมบนเนินเขา คุมเส้นทางแม่น้ำ' },
  { id: 'marshnest', name: "Marsh Raiders' Nest", type: 'bandit', x: 0.785, y: 0.66, level: null, th: 'รังโจรบึง', landTh: 'โจรซ่อนตัวในบึงกก ซุ่มปล้นเรือสินค้า' },
  { id: 'teahill', name: 'Tea Hill Village', type: 'village', x: 0.13, y: 0.665, level: null, th: 'หมู่บ้านไร่ชา', landTh: 'ไร่ชาบนเนินเขา ชาหอมขึ้นชื่อ' },
  { id: 'chengdu', name: 'Chengdu', type: 'city', x: 0.2, y: 0.72, level: null, th: 'เซงโต๋', landTh: 'เมืองใหญ่แห่งแคว้นเสฉวน อุดมสมบูรณ์' },
  { id: 'jianye', name: 'Jianye', type: 'city', x: 0.82, y: 0.745, level: null, th: 'เกียนเงียบ', landTh: 'เมืองหลวงแห่งกังตั๋ง ริมแม่น้ำแยงซี' },
  { id: 'watermill', name: 'Watermill Village', type: 'village', x: 0.7, y: 0.735, level: null, th: 'หมู่บ้านกังหันน้ำ', landTh: 'กังหันน้ำบดข้าวริมทะเลสาบ' },
  { id: 'hantomb', name: 'Ancient Han Tomb', type: 'tomb', x: 0.53, y: 0.8, level: null, th: 'สุสานฮั่นโบราณ', landTh: 'ซากสุสานบนเกาะกลางทะเลสาบ ลือกันว่ามีสมบัติ' },
  { id: 'fishcove', name: "Fishermen's Cove", type: 'village', x: 0.675, y: 0.885, level: null, th: 'หมู่บ้านชาวประมง', landTh: 'หมู่บ้านริมน้ำ เรือประมงลำเล็ก' },
  { id: 'ricefield', name: 'Rice Field Village', type: 'farm', x: 0.46, y: 0.125, level: null, th: 'หมู่บ้านทุ่งนา', landTh: 'นาข้าวเขียวขจีริมแม่น้ำเหลือง' },
  { id: 'drillyard', name: 'Luoyang Drill Grounds', type: 'training', x: 0.525, y: 0.205, level: null, th: 'ลานฝึกทหารลั่วหยาง', landTh: 'ลานฝึกของทหารองครักษ์ หุ่นไม้และราวหอกเรียงราย' },
  { id: 'ironforge', name: 'Iron Ridge Forge', type: 'forge', x: 0.31, y: 0.295, level: null, th: 'โรงตีเหล็กเขาเหล็ก', landTh: 'ช่างตีดาบชั้นยอด ใช้เหล็กจากเหมืองใกล้เคียง' },
  { id: 'eightmaze', name: 'Eight Trigram Maze', type: 'maze', x: 0.255, y: 0.585, level: null, th: 'ค่ายกลแปดทิศ', landTh: 'ค่ายกลหินของขงเบ้ง หมอกลึกลับ หลงแล้วออกไม่ได้' },
];

/** Monsters of a level for the war map panel: [{id, boss}] (bandit types in wave order, then the boss). */
export function levelFoes(levelId) {
  const L = MARCH_LEVELS[levelId], seen = new Set(), out = [];
  if (!L) return out;
  for (const st of L.stages) for (const w of st.waves) for (const id in w) if (!seen.has(id)) { seen.add(id); out.push({ id, boss: false }); }
  for (const st of L.stages) for (const b of [].concat(st.boss || [])) if (!seen.has(b)) { seen.add(b); out.push({ id: b, boss: true }); }
  return out;
}

/** The march party from the SAVED army (profile.army + profile.armySeats + profile.armyBuff, all written by the army page): P1 =
 *  the general the player steers (profile.controlHeroOf), then every seated general as a CPU ally with HIS line and that line's
 *  buff - the same seat grid the army page shows (game/army_seats.js: saved seats, locked "+1 Summon" seats, at most 9 + summons).
 *  The war map (scenes/warmap.js), Chapter 1, the dungeons and the army page start fights with it. */
export function armyParty(game, hostDev) {
  const prof = activeProfile(game), army = armyOf(prof), buffs = LINE_BUFF;   // fixed line buffs
  // the hero the PLAYER steers = the general picked as "your hero" (profile.controlHeroOf; bug 2026-10-31: the job hero was always
  // steered). The job hero, when not steered, marches as a CPU general in the line the player put him in.
  const lead = (prof && (controlHeroOf(prof) || jobHeroOf(prof) || prof.heroId)) || 'swordman';
  const job = prof ? jobHeroOf(prof) : null;
  const guard = new Set((prof && Array.isArray(prof.prisonGuards)) ? prof.prisonGuards : []);   // generals guarding the prison stay home (game/captives.js)
  const gone = new Set((prof && Array.isArray(prof.dismissedHeroes)) ? prof.dismissedHeroes : []);   // fix 2026-10-25: dismissed generals never march
  // generals out exploring (or hurt on a trip) are not in the camp, so they cannot march (user 2026-10-30: "กองทัพที่จัดเอาไว้ เราส่ง
  // ตัวละครออกไปสำรวจหมดแล้วจะเหลือแค่ตัวหลัก"); the lead (the player) always marches
  const awayNow = (id) => { if (!prof || !prof.expedition) return false; const k = heroState(prof, id).kind; return k === 'away' || k === 'injured'; };
  const towers = wpBusy(prof);   // generals stationed at a war map tower stay there (game/war_points.js, user 2026-10-31)
  const ok = (id) => !!HEROES[id] && (id === lead || (!guard.has(id) && !gone.has(id) && !awayNow(id) && !towers.has(id)));
  // bug 2026-10-31 (user: "ทัพหลังมีแค่ตัวเดียว"): the lists were cut at the seat count front -> middle -> back, which ate the back
  // line whenever they held more generals than open seats; now the page's own seat grid decides who marches and in which line
  const summons = prof ? armyOpenSeats(prof) : 0, grid = seatGrid(army, prof && prof.armySeats, summons, ok);   // the seats the player unlocked (profile.armyUnlocked)
  placeForced(grid, lead, summons, [lead, job]);   // never placed: a free seat in the line with the most room (the page does the same)
  if (job && job !== lead && ok(job)) placeForced(grid, job, summons, [lead, job]);
  const mk = (heroId, isBot, i, row) => ({ heroId, dev: isBot ? 'bot' + i : (hostDev || 'kb1'), isBot, colorIdx: i, profile: !isBot,
    build: prof ? heroBuild(prof, heroId) : null, row, lineBuff: buffs[row] || null });
  const at = seatOf(grid, lead), out = [mk(lead, false, 0, at ? at[0] : 'mid')], bases = new Set([baseHeroId(lead)]);
  // HERO COPIES (game/hero_copies.js, user 2026-11-01): two copies of one hero never march together - the first one in line goes
  for (const k of ['front', 'mid', 'back']) for (const id of grid[k]) if (id && id !== lead && !bases.has(baseHeroId(id))) { bases.add(baseHeroId(id)); out.push(mk(id, true, out.length, k)); }
  return out;
}

/** Start a march from the army page (scenes/army.js 'go'): a fresh run with every army hero, straight into the battle. */
/** Time of day on the war map -> the battle (user 2026-10-24: "ถ้าด้านนอกเป็นกลางคืนฉากควรจะมืดด้วยเวลาสู้"). The whole battle
 *  keeps that phase (no cycling): its colour grade + the data/config DAYNIGHT rules, plus the march extras below. */
export const MARCH_TIME = {
  day:   { th: 'กลางวัน', fx: 'ปกติ · ทัพเราเดินเร็วขึ้น 5%' },
  dusk:  { th: 'โพล้เพล้', fx: 'โจรเร็วขึ้น 10% · Silver Token +10%' },
  night: { th: 'กลางคืน', fx: 'ฉากมืด · โจรซุ่ม +1 ตัว/ระลอก · โจรแรง +15% · EXP +25%', ambush: 'yt_raider' },
  dawn:  { th: 'รุ่งเช้า', fx: 'เริ่มศึกฟื้นเลือด 10% · เดินเร็ว +5%' },
};

export function startMarch(game, players, levelId = 'yt1', phase = 'day') {
  const L = MARCH_LEVELS[levelId] || MARCH_LEVELS.yt1;
  ch1RollBg(L);   // Chapter 1 stages 4-20: a random scene of their pool each play
  exdRollBg(L);   // Explore dungeons with several paintings (Zombie Mine: 4)
  const run = game.run = newRun(game, { players, difficulty: 'normal', maxParty: Math.min(MAX_PARTY, Math.max(1, players.length)) });
  run.march = levelId;
  const node = makeNode(run, 'boss', 'forest', 0, 0);
  Object.assign(node, { march: levelId, title: L.title, quest: L.title, bossId: L.stages[L.stages.length - 1].boss || null, phase: MARCH_TIME[phase] ? phase : 'day' });
  run.map.nodes = [node]; run.map.current = node.id;
  game.goto('room', { node }, 'iris');
}

/** BATTLE TEST (?scene=battletest, main.js): the side-view test fight with a fixed army, never the profile's progress / rewards.
 *  o = {bg: 1..3 (background, BT_BGS), heroes: 'id,id,...' (default the 9 Shu generals), auto: true = the lead is a bot too, phase,
 *  rows / buffs / picked: from the army page picker (scenes/army.js test mode)} */
export const BATTLE_TEST_ARMY = ['liubei', 'guanyu', 'zhangfei', 'zhaoyun', 'machao', 'huangzhong', 'zhugeliang', 'pangtong', 'jiangwei', 'weiyan', 'madai', 'guanping', 'guanxing', 'fazheng', 'xushu'];   // user 2026-10-28: "ลองใส่ลงมา 15 ตัว"
export function startBattleTest(game, o = {}) {
  // no &bg: a RANDOM background from BT_POOL, never the same one twice in a
  // row (the last one is remembered in localStorage, not the save)
  // the new bosses' test (user 2026-11-04: "เปลี่ยนฉากให้แบบสุ่ม"): always random, from every background but the mine paintings (exd_dz*)
  const nbTest = o.foes === 'nb';
  let bg = nbTest ? 0 : +o.bg || 0;
  if (!bg) {
    let last = 0; try { last = +localStorage.getItem('mtw_bt_next') || 0; } catch (e) { /* no storage */ }
    const pool = (nbTest ? BT_POOL.concat(BT_TEST_POOL).filter((n) => !/^exd_dz/.test(BT_BGS[n - 1])) : BT_TEST_POOL).filter((n) => n !== last);
    bg = pool[Math.floor(Math.random() * pool.length)];
  }
  bg = Math.max(1, Math.min(BT_BGS.length, bg));
  try { localStorage.setItem('mtw_bt_next', String(bg)); } catch (e) { /* no storage */ }
  const prof = activeProfile(game);
  const ids = (o.heroes ? String(o.heroes).split(',') : BATTLE_TEST_ARMY).filter((id) => HEROES[id]).slice(0, 15);
  const rows = ['front', 'front', 'mid', 'mid', 'mid', 'back', 'back', 'back', 'back'];
  // o.rows {heroId: 'front'|'mid'|'back'} + o.buffs {row: buff}: the army picked on the army page (scenes/army.js test mode)
  const players = ids.map((heroId, i) => ({ heroId, dev: i === 0 && !o.auto ? (o.dev || 'kb1') : 'bot' + i, isBot: i > 0 || !!o.auto, colorIdx: i, profile: false,
    build: prof ? heroBuild(prof, heroId) : null, row: (o.rows && o.rows[heroId]) || rows[i] || 'back', lineBuff: LINE_BUFF[(o.rows && o.rows[heroId]) || rows[i] || 'back'] || null }));
  // &foes=yt: which Zhang brother (o.boss 1..3, else the next one in order - it moves on only after a win; localStorage, not the save)
  let yb = 0;
  if (o.foes === 'yt') {
    yb = +o.boss || 0;
    if (!yb) { try { yb = +localStorage.getItem('mtw_yt_boss') || 1; } catch (e) { yb = 1; } }
    yb = Math.max(1, Math.min(YB_BOSSES.length, yb));
  }
  game.battleTest = Object.assign({}, o, { bg });
  // run.js finishRun: a picked army goes back to the picker (pick again / fight again); otherwise the next (random) background
  game.battleTestNext = o.picked ? () => game.goto('army', { mode: 'battle', test: true }, 'iris')
    : (result) => startBattleTest(game, Object.assign({}, game.battleTest, { bg: 0, last: result }));
  if (yb) game.battleTestNext = ((next) => (result) => {   // YT hunt: a win moves on to the next brother (3 -> 1)
    try { localStorage.setItem('mtw_yt_boss', String(result === 'win' ? yb % YB_BOSSES.length + 1 : yb)); } catch (e) { /* no storage */ }
    next(result);
  })(game.battleTestNext);
  // &foes=zombie | monkey [&diff=normal|hard|hell]: the Explore dungeon fight itself (its own monsters + boss + paintings), test only
  const exdId = DUNGEONS[o.foes] ? levelIdOf(o.foes, DIFFS[o.diff] ? o.diff : 'normal') : null;
  const nb = o.foes === 'nb' ? `nb${bg}_${+o.boss || 1}` : null;
  startMarch(game, players, exdId || nb || (yb ? `yb${bg}_${yb}` : (o.foes === 'qilin' ? 'qt' : 'bt') + bg), o.phase || 'day');
  game.run.test = true;   // game/run.js finishRun: nothing is saved, the next test fight starts
}

/** The long strip arena (World opts.arena). */
export function marchArena(levelId) {
  const L = MARCH_LEVELS[levelId] || MARCH_LEVELS.yt1;
  let x = 0;
  // L.fitH (BATTLE TEST): the painting's height becomes exactly fitH world px, whatever its pixel size (HD panels stay sharp)
  const sz0 = panelSize(L.strip[0]), SC = L.fitH ? L.fitH / (sz0.h || 1024) : S;
  const strip = L.strip.map((id) => {
    const sz = panelSize(id);
    const p = { id, x, w: (sz.w || 1536) * SC, h: (sz.h || 1024) * SC };
    x += p.w;
    return p;
  });
  const VW = x, VH = strip[0].h, y0 = L.ground[0] * VH, y1 = L.ground[1] * VH;
  const segs = L.stages.map((st) => ({ x0: st.x[0] * VW, x1: st.x[1] * VW }));
  const s0 = segs[0], midY = (y0 + y1) / 2;
  const arena = {
    bgId: null, strip, total: { w: VW, h: VH }, march: L, segs, ground: [y0, y1],
    biome: 'forest', nodeType: 'boss', scale: SC,
    bounds: { x: s0.x0, y: y0, w: s0.x1 - s0.x0, h: y1 - y0 }, view: null,
    obstacles: [], spawnPoints: [], altars: [], props: [], decor: [], lights: [], lightSources: [],
    ambient: 0.72, ambientColor: '#08102c', music: 'battle',
    playerSpawn: { x: s0.x0 + 520, y: midY + 20 },
    bossSpawn: { x: segs[segs.length - 1].x1 - 600, y: midY },
    chest: { x: s0.x0 + 900, y: midY }, portalColor: '#ffcc33', minZoom: 0.72,
    layers: L.layers || null,   // BATTLE TEST 3-layer sample (BT_LAYERS; world.js _renderBackground / _renderFront)
    sideView: !!L.sideView,   // BATTLE TEST: the camera frames heroes + the foes in the fight (world.js _camTargets)
  };
  fitView(arena);
  // ART BY SCENE: the whole strip and this level's foes before the fight starts
  const foes = new Set();
  for (const st of L.stages || []) { for (const wv of st.waves || []) for (const id in wv) foes.add(id); for (const id of [].concat(st.boss || [])) foes.add(id); }
  assets.preload([...L.strip, ...(L.layers ? [L.layers.back, L.layers.front].filter(Boolean) : []), ...[...foes].map((id) => `enemies/${id}_0`)]);
  return arena;
}

/** THE NEW BATTLE SYSTEM FOR EVERY OTHER ROOM (user 2026-10-29: "ระบบสู้ใหม่จะใช้ทั้งหมดของเกมเลย", "ระบบสู้นี้จะใช้แทนทั้งเกมเลย"): dungeon /
 *  explore / story / training / Bot Battle / PvP / World Boss / tutorial rooms (scenes/room.js) fight on a side-view battle-test background
 *  too - ONE fenced fight in the middle of the strip, the fight camera, the portrait-card HP bars. The room keeps its own objective:
 *  spawn points line the right edge (+ top / bottom), the party starts on the left, the boss on the right, quest flags (altar rooms)
 *  stand in a row across the field, Bot Battle / PvP teams get start lines (formation). node.btBg = a fixed background (1..15). */
export function battleArena(node = {}) {
  const pool = node.training && !node.oldArena ? BT_ARENA_POOL : BT_POOL;   // node.oldArena: a replay recorded before the arena rule keeps the room it was played in
  const n = node.btBg && MARCH_LEVELS['bt' + node.btBg] ? node.btBg : pool[Math.floor(Math.random() * pool.length)];
  const a = marchArena('bt' + n), VW = a.total.w, x0 = VW * 0.34, x1 = VW * 0.66, [y0, y1] = a.ground, h = y1 - y0, midY = (y0 + y1) / 2, w = x1 - x0;
  const type = node.type || 'battle', boss = type === 'boss';
  Object.assign(a, { march: null, segs: null, nodeType: type, biome: node.biome || 'forest', music: boss ? 'boss' : 'battle',
    bounds: { x: x0, y: y0, w, h }, playerSpawn: { x: x0 + w * 0.16, y: midY + 20 }, bossSpawn: { x: x1 - w * 0.18, y: midY }, chest: { x: x0 + w * 0.6, y: midY },
    towers: [], gate: null, campfire: null,
    formation: { blue: { front: x0 + w * 0.36, mid: x0 + w * 0.24, back: x0 + w * 0.12, y: [y0 + h * 0.12, y1 - h * 0.12] },
      red: { front: x1 - w * 0.36, mid: x1 - w * 0.24, back: x1 - w * 0.12, y: [y0 + h * 0.12, y1 - h * 0.12] } } });
  const sp = [];
  for (let i = 0; i < 6; i++) sp.push({ x: x1 - 50, y: y0 + h * ((i + 0.5) / 6) });   // the right edge (foes march in from the right)
  for (let i = 0; i < 3; i++) { const x = x0 + w * (0.55 + i * 0.15); sp.push({ x, y: y0 + 30 }, { x, y: y1 - 30 }); }   // + the top / bottom of the right half
  a.spawnPoints = sp;
  a.altars = [];
  if (!node.explore && (type === 'altar' || type === 'battle' || type === 'elite' || type === 'survive')) {   // quest flags in a row (altar rooms: 3, others: 1); never in Explore trip battles (no flag capture there, 2026-10-30)
    const k = type === 'altar' ? 3 : 1;
    for (let i = 0; i < k; i++) a.altars.push({ x: x0 + w * (k === 1 ? 0.42 : 0.25 + i * 0.25), y: midY, lit: false, light: 0, main: i === 0, quest: type === 'altar' });
    rollFlagTypes(a.altars.length).forEach((t, i) => { a.altars[i].type = t; });
    for (const q of a.altars) a.obstacles.push({ x: q.x, y: q.y, r: 70, altar: true });
  }
  fitView(a);
  return a;
}

/** Camera rect = the fenced bounds plus a margin, the full painting height, inside the strip. */
function fitView(a) {
  const b = a.bounds, x0 = Math.max(0, b.x - 260), x1 = Math.min(a.total.w, b.x + b.w + 260);
  a.view = Object.assign(a.view || {}, { x: x0, y: 0, w: x1 - x0, h: a.total.h });
}

/** room.js: swap in the march objective (World.setup built a placeholder from node.type). */
export function marchRoomSetup(w, node) {
  w.march = { walking: false, phase: node.phase || 'day' };
  w.runLives = 3;   // every hero may fall and be revived twice (2 hearts on its card, hud_skillbar.js); the 3rd fall is OUT
  // TEAM WIPE = GAME OVER (user 2026-10-29: "ในฉากสู้ถ้าทุกคนตายหมดถือว่าจบเกม ... ฟื้นเฉย กลับมาสู้ได้อีกเพราะหัวใจเหลือ แก้ไขเลย"):
  // the old self-revive (2026-10-25: a lone downed hero with a heart left got up by himself) is gone - hearts are only for being revived
  // by a teammate who still stands; when every hero is down / OUT at once, world.js partyLost() ends the battle as lost.
  w.noDarkDrain = true;   // no Courage drain by night here (no flags to pray at)
  // NO day / night in battles (user 2026-10-29: "เอาระบบกลางวันกลางคืนในฉากสู้ออก"): no clock, no grade, no ambush / dawn heal / speed bonus
  w.march.phase = 'none'; w.flatLight = true;   // plain normal light: no day / night grade, no darkness, no fear from the dark
  const dn = w.daynight;   // keep the plain DAY light (null would fall back to the old dark overlay) but frozen and with no stat effects
  if (dn) { try { if (dn.force) dn.force('day', { announce: false, fade: 0.01 }); dn.cycle = false; if (dn._applyGrade) dn._applyGrade(1); } catch (e) { /* cosmetic */ } dn.stat = () => 1; dn.featherMul = () => 1; }   // stays enabled (world.js draws the day light only then)
  w.objective = new MarchObjective(w, node);
  if (w.game) installSighting(w, w.game, activeProfile);
  if (!/^(bt|qt|yb)/.test(String(node.march || '')) && w.game) installHuntBook(w, w.game);   // HUNT BOOK: book bosses roll their parts + relic (not in the test levels)
  if (/^nh\d+_/.test(String(node.march || '')) && w.game) installNewBossDrops(w, w.game);   // THE NEW BOSSES' HUNT: loot -> the save
  if (/^dh_/.test(String(node.march || '')) && w.game) installDragonDrops(w, w.game);   // DRAGON HUNT: loot -> the save
  if (/^fe\d+$/.test(String(node.march || '')) && w.game) installFishDrops(w, w.game);   // FISH EVENT: loot -> the save
  if (/^ve\d+$/.test(String(node.march || '')) && w.game) installVillageDrops(w, w.game);   // VILLAGE GATE EVENT: loot -> the save
  if (/^we\d+$/.test(String(node.march || '')) && w.game) installWhaleDrops(w, w.game);   // WHALE EVENT: loot -> the save
  if (/^je\d+$/.test(String(node.march || '')) && w.game) installJellyDrops(w, w.game);   // JELLY EVENT: loot -> the save
  if (/^te\d+$/.test(String(node.march || '')) && w.game) installTigerDrops(w, w.game);   // TIGER EVENT: loot -> the save
  if (/^pe\d+$/.test(String(node.march || '')) && w.game) installPandaDrops(w, w.game);   // PANDA EVENT: loot -> the save
  if (String(node.march || '').startsWith('qt')) installQilinDrops(w);
  else if (/^qe\d+$/.test(String(node.march || '')) && w.game) installQilinDrops(w, 'qilin', w.game.run && w.game.run.test ? null : activeProfile(w.game));   // QILIN RAID EVENT: loot -> the save
  else if (String(node.march || '').startsWith('yb')) installQilinDrops(w, 'yt');   // YELLOW TURBAN HUNT test: loot -> its own test bag
  else if (MARCH_LEVELS[node.march] && MARCH_LEVELS[node.march].ytDrops && w.game) installQilinDrops(w, 'yt', activeProfile(w.game));
  else if (MARCH_LEVELS[node.march] && MARCH_LEVELS[node.march].exd && w.game) installExdDrops(w, MARCH_LEVELS[node.march], w.game.run && w.game.run.test ? null : activeProfile(w.game));   // dungeon loot -> main bag   // Chapter 1: the same loot, into the SAVE (profile.huntBags.yt)   // QILIN HUNT test: loot -> the test bag (game/qilin_hunt.js)
  for (const p of w.players) p.renderOverhead = w.arena && w.arena.sideView ? () => {} : bubbleOverhead;   // BATTLE TEST (user 2026-10-28): no bar on the body - the HP bar is the 1st row of the portrait card (hud_skillbar.js)
}

class MarchObjective extends Objective {
  constructor(world, node) {
    super(world, node, 'march');
    this.L = world.arena.march; this.segs = world.arena.segs;
    // DUEL UI TEST (user 2026-10-29: "เอาแบบ 1 แต่ ลองทำทดสอบก่อนนะยังไม่ต้องลงตัวหลัก"): ?scene=battletest&dueltest=1 -> a duel after stage 1 of the
    // battle test, drawn with the new bronze duel UI (march_duel.js duelHudBronze); the real game keeps the old duel screen
    { const P = (world.game && world.game.params) || {}; if (world.run && world.run.test && (P.dueltest === '1' || P.dueltest === 1)) { this.L = Object.assign({}, this.L, { duel: { after: 0, pool: CH1_DUEL_POOL } }); this.duelUi = 'bronze'; } }
    this.title = this.L.title; this.heading = this.L.heading;
    this.intro = null;   // new battle UI: no quest card (the STAGE banners announce the fight)
    this.hideQuest = true;   // no quest panel (user 2026-10-24: "เอาแถบเควสออกให้หมด")
    this.stage = -1; this.phase = 'wait'; this.waveI = 0; this.trickle = null; this.gapT = 0; this.phaseT = 0;
    this.boss = null; this.anchor = 0; this.goalX = 0;
    this.startDelay = 1.2;
  }

  lines() {
    const n = this.segs.length, i = Math.max(0, this.stage);
    if (this.phase === 'march') return [{ text: `Go to stage ${i + 2}/${n}`, done: false }];
    const st = this.L.stages[i] || {};
    return [{ text: st.boss && this.boss ? `Stage ${i + 1}/${n}: defeat ${this.boss.name}` : `Stage ${i + 1}/${n}: rout the Yellow Turbans`, done: this.complete }];
  }

  start() {
    this.beginStage(0);
    // Chapter 1 story lines (chapter1.js CH1_TALK): only the FIRST time (user 2026-10-30: "ผ่านเนื้อเรื่องด่านนั้นๆ ไปแล้ว เวลากลับมาสู้ บทเนื้อเรื่องจะไม่ออกมาอีก")
    let seen = false; try { const P = this.world.game && activeProfile(this.world.game); seen = !!(P && ((this.L.ch1 && this.L.ch1 <= ch1Of(P).cleared) || (this.L.ch2 && this.L.ch2 <= ch2Of(P).cleared))); } catch (e) { seen = false; }
    if (this.L.talk && this.L.talk.start && !seen) this.talk = { lines: this.L.talk.start, i: 0, t: 0 };
    if (this.L.tutorial) this.tut = { i: 0, t: 0 };   // stage 1: how to play
  }

  /** Fence the army into stage i and send in its first wave (and the chief on the boss stage). */
  beginStage(i) {
    for (const p of this.world.players) p._marchCap = 0;   // the march pace never leaks into a fight
    const w = this.world, a = w.arena, sg = this.segs[i];
    this.stage = i; this.phase = 'fight'; this.waveI = 0; this.trickle = null; this.gapT = 0; this.phaseT = 0;
    if (w.march) w.march.walking = false;
    a.bounds.x = sg.x0; a.bounds.w = sg.x1 - sg.x0;
    fitView(a);
    a.spawnPoints = this.spawnSpots();
    this.progress = i / this.segs.length;
    const st = this.L.stages[i];
    if (this.L.villageEvent) { a.bounds.x += VE.fenceX; a.bounds.w = VE.viewW - VE.fenceX - 40; a.view = { x: 0, y: 0, w: VE.viewW, h: a.total.h }; a.minZoom = 1; a.spawnPoints = []; villageBegin(this); return; }   // one fixed screen, so the villagers on the left are always in the picture; the heroes stay in front of them
    this.say(st.boss ? 'DECISIVE BATTLE' : `BATTLE ${i + 1}`);
    w.wave = i + 1;
    this.spawnWave();
    if (st.boss) {
      const y = (a.ground[0] + a.ground[1]) / 2;
      const x = sg.x1 - 420;
      const bp = bossPower(this.L);
      // L.bossTurn (boar event, user 2026-11-02: "ทำไมไม่เจอตัวสีขาว"): never the same boss twice in a row, the first fight = the first in the list, so a coin toss cannot hide one of them
      const turnH = this.L.bossTurn && w.game && activeProfile(w.game), turnB = turnH && (turnH.huntBook || (turnH.huntBook = {}));
      const bossId = turnB ? (st.boss.find((id) => id !== turnB.lastBoar) || st.boss[0]) : Array.isArray(st.boss) ? (this.L.bossFirst ? st.boss[0] : st.boss[Math.floor(Math.random() * st.boss.length)]) : st.boss;
      if (turnB) turnB.lastBoar = bossId;   // a list = one at random (dragon test stage); L.bossFirst: the first is the main boss (Chapter 2)
      const evK0 = w.game && w.game.run && w.game.run.eventKind, evK = evK0 && evK0 !== 'hunt', evHp = evK ? (GAME_RULES.eventBossHpMul == null ? 1 : GAME_RULES.eventBossHpMul) : 1, evDmg = evK ? (GAME_RULES.eventBossDmgMul == null ? 1 : GAME_RULES.eventBossDmgMul) : 1;   // the timed events only, not the Hunt Book (user 2026-11-03: "ให้บอสทุกตัวเลือดเยอะขึ้นเท่าตัวและดาเมจแรงขึ้นเท่าตัว" + "บอสในที่นี้คือบอสอีเว้น")
      const mini = this.L.miniHunt && w.game ? miniPower(bossId, +(activeProfile(w.game) || {}).level || 1, (w.run && w.run.players && w.run.players.length) || w.players.length) : null;   // the 24 minibosses: tier + main level + army size (game/mini_hunt.js), this formula replaces the usual ones
      this.boss = w.spawnEnemy(bossId, x, y, mini ? { boss: true, portal: false, hpMul: mini.hp / (bossHpMul(Math.max(1, Math.min(MAX_PARTY, w.players.length || 1))) * (1 + V3.lvlHp * (w.mods.partyLevel() - 1))), dmgMul: mini.dmg } : { boss: true, portal: false, hpMul: bp * (this.L.ch1 ? CH1_FOE.hp : 1) * (this.L.hpBoost || 1) * (this.L.bossHpK || 1) * evHp, dmgMul: evDmg * bp * ch1FoeDmg(this.L) * (this.L.dmgCut || 1) * (this.L.bossDmgK || 1) * ((HB_BY_BOSS[bossId] && !/^nb_/.test(bossId)) || /^exm_b/.test(bossId) || bossId === 'ev_koi' || bossId === 'ev_whale' || bossId === 'ev_jelly' ? (GAME_RULES.huntBossDmgMul == null ? 1 : GAME_RULES.huntBossDmgMul) : 1) });   // L.bossHpK / bossDmgK: the event bosses only (user 2026-11-01: "ปรับบอสแพนด้าและเสือให้เก่งหน่อย"), their army stays easy. Chapter 1: CH1_FOE
      if (this.boss && mini) this.boss._hitK = miniHitK(+(activeProfile(w.game) || {}).level || 1);
      if (this.boss) {
        this.boss.facing = -1;
        w.fx.ring(x, y, 40, 420, '#ffcc33', 0.8, 16);
        w.particles.burst('dust', x, y - 40, 30, { r: 140 });
        w.events.emit('bossIntro', { boss: this.boss });
      }
      // BOSS HELPERS (user 2026-10-29: "สุ่ม 30% ที่บอสตัวอื่นๆมาช่วยบอสตัวแรก มาได้มากสุดทุกตัว ตายก็ดรอปของด้วย"): every OTHER boss of the
      // list rolls L.bossHelp on its own (0 .. all of them), and they run in one by one, 6 s apart; their kills drop their own loot.
      this.helpers = [];
      if (this.L.bossHelp && Array.isArray(st.boss)) {
        const others = st.boss.filter((id) => id !== bossId).sort(() => Math.random() - 0.5);
        for (const id of others) if (Math.random() < this.L.bossHelp) this.helpers.push({ id, t: 6 + this.helpers.length * 6 });
        // dragons may answer the call too (user 2026-10-29: "ถ้าบอสกิเลน เรียกบอสมังกรหล่ะ"): each of the 5 dragon bosses rolls L.dragonHelp
        for (const id of (this.L.dragonPool || []).slice().sort(() => Math.random() - 0.5)) if (Math.random() < this.L.dragonHelp) this.helpers.push({ id, t: 6 + this.helpers.length * 6 });
      }
      // BOSS CALL (Explore dungeons, exp_dungeon.js DIFFS.bossCall): one roll - on a hit ONE other boss of the list runs in
      if (this.L.bossCall && Array.isArray(st.boss) && Math.random() < this.L.bossCall) {
        const others = st.boss.filter((id) => id !== bossId && !this.helpers.some((h) => h.id === id));
        if (others.length) { this.helpers.push({ id: others[Math.floor(Math.random() * others.length)], t: 5 }); this.bossCalled = true; }
      }
      this.helperT = 0;
    }
  }

  /** ENRAGE CALL (user 2026-10-29: "ตอนบอสคลั่งอาจจะเรียกตัวบอสอื่นๆมา หรือเรียกรวมพลตัวอีลิทมาเยอะขึ้น โอกาส"): the first time each boss
   *  enrages (phase 2) it rolls L.enrageCall; on a hit, half the time it calls in another boss that is not on the field yet, otherwise
   *  it rallies a pack of elites (L.elitePool, 2-4 of them + 1 per 5 heroes) from the front edge. */
  enrageCalls() {
    const w = this.world;
    for (const e of w.enemies) {
      if (!e.boss || e.dead || e._killed || e._enrageRolled || (e.phase || 1) < 2) continue;
      e._enrageRolled = true;
      if (Math.random() >= this.L.enrageCall) continue;
      const st = this.L.stages[this.stage], list = (Array.isArray(st.boss) ? st.boss : []).concat(this.L.dragonPool || []);   // the enraged qilin may call a dragon too
      const here = new Set(w.enemies.filter((q) => q.boss && !q.dead).map((q) => q.def.id).concat((this.helpers || []).map((h) => h.id)));
      const free = list.filter((id) => !here.has(id));
      if (free.length && Math.random() < 0.5) {
        const id = free[Math.floor(Math.random() * free.length)];
        (this.helpers || (this.helpers = [])).push({ id, t: (this.helperT || 0) + 1.5 });
        if (w.fx.sticker) w.fx.sticker(e.x, e.y - (e.drawH || 230) - 140, 'เรียกพวกมาช่วย!', '#ff8a5a');
      } else if (this.L.elitePool && this.L.elitePool.length) {
        const n = 2 + Math.floor(Math.random() * 3) + Math.floor(w.players.length / 5), b = w.arena.bounds;
        for (let k = 0; k < n; k++) {
          const id = this.L.elitePool[Math.floor(Math.random() * this.L.elitePool.length)], y = b.y + 40 + (b.h - 80) * ((k + 0.5) / n);
          const q = w.spawnEnemy(id, b.x + b.w - 50, y, { portal: false, hpMul: (this.L.power || 1) * (this.L.hpBoost || 1), dmgMul: (this.L.power || 1) * ch1FoeDmg(this.L) * (this.L.dmgCut || 1) });
          if (q) { q.facing = -1; q.stateT = 0.2 + k * 0.1; }
        }
        if (w.fx.sticker) w.fx.sticker(e.x, e.y - (e.drawH || 230) - 140, 'รวมพล!', '#ff8a5a');
        this.say('ELITES RALLY!');
      }
    }
  }

  /** A queued boss helper runs in from the front edge (beginStage: L.bossHelp). */
  spawnHelper(id) {
    const w = this.world, a = w.arena, sg = this.segs[this.stage], bp = bossPower(this.L);
    const x = sg.x1 - 200, y = a.ground[0] + (a.ground[1] - a.ground[0]) * (0.25 + Math.random() * 0.5);
    const e = w.spawnEnemy(id, x, y, { boss: true, portal: false, hpMul: bp * (this.L.ch1 ? CH1_FOE.hp : 1) * (this.L.hpBoost || 1) * (this.L.helperHp || 1), dmgMul: bp * ch1FoeDmg(this.L) * (this.L.dmgCut || 1) });
    if (!e) return;
    e.facing = -1; e.bossHelper = true;
    if (this.boss && !this.boss.dead && !this.boss._killed) w.boss = this.boss;   // the HP bar stays on the first boss while it lives
    w.fx.ring(x, y, 40, 360, '#ffcc33', 0.8, 14);
    w.particles.burst('dust', x, y - 40, 24, { r: 120 });
    if (w.fx.sticker) w.fx.sticker(x, y - 300, `${e.def.th || e.name} มาช่วย!`, '#ffd84a');
    this.say('BOSS ALLY!');
  }

  /** Where bandits run in: the right edge of the stage, plus the top / bottom edges of its right half. */
  spawnSpots() {
    const b = this.world.arena.bounds, out = [];
    if (this.ambush) {   // after a march: the bandits rush in from ONE side only, the front (user 2026-10-29: "ให้พวกมอนเตอร์มาจากด้านเดียวกันอย่างเดียว")
      for (let k = 0; k < 7; k++) out.push({ x: b.x + b.w - 50, y: b.y + 40 + (b.h - 80) * (k / 6) });
      return out;
    }
    for (let k = 0; k < 7; k++) out.push({ x: b.x + b.w - 50, y: b.y + 40 + (b.h - 80) * (k / 6) });
    for (let k = 0; k < 4; k++) { const x = b.x + b.w * (0.62 + 0.1 * k); out.push({ x, y: b.y + 30 }, { x, y: b.y + b.h - 30 }); }
    return out;
  }

  /** Bandits for the current wave: the listed numbers scale with the army size (4 heroes = x1, 15 heroes ~ x2.6). */
  spawnWave() {
    const w = this.world, st = this.L.stages[this.stage], wave = st.waves[this.waveI];
    if (!wave) return;
    const heroes = Math.max(1, w.players.length);
    const mul = this.L.fixedCount ? 1 : clamp(0.55 + heroes * 0.14, 0.7, 2.7);   // fixedCount: the war map towers' 9 guards (game/wp_play.js) never grow
    const ids = [];
    const amb = MARCH_TIME[w.march && w.march.phase] && MARCH_TIME[w.march.phase].ambush;
    if (amb) ids.push(amb);   // night ambush: one more raider every wave
    let src = wave;
    if (this.L.mixPool) {   // VARIETY (user 2026-10-29: "บริวานวาดไว้เยอะน่าจะมาหลากหลายขึ้น"): same head count, 3-5 kinds drawn at random from the whole pool
      const total = Object.values(wave).reduce((a, b) => a + b, 0), kinds = this.L.mixPool.slice().sort(() => Math.random() - 0.5).slice(0, Math.min(total, 3 + Math.floor(Math.random() * 3)));
      src = {}; for (let k = 0; k < total; k++) { const id = kinds[k % kinds.length]; src[id] = (src[id] || 0) + 1; }
    }
    for (const id in src) { const wave_n = src[id], n = ALL_ENEMIES[id] && ALL_ENEMIES[id].elite ? Math.max(1, Math.round(wave_n * Math.sqrt(mul))) : Math.round(wave_n * mul); for (let k = 0; k < n; k++) ids.push(id); }   // elites grow slower
    // PHONES / TABLETS (user 2026-11-10 "จำกัดมอนลง ให้ออกมาน้อยลงทีละครึ่งนึง แล้วทยอยออกมาให้ครบ"): half the wave comes at once, the rest
    // trickle in (a few at a time) as the field thins, until the whole wave has come - same foes, same rewards, fewer on screen together
    const dev = w.game && w.game.device, lite = (dev === 'phone' || dev === 'tablet') && !this.L.lineOf && ids.length > 3;
    const waveNo = this.waveI + 1, list = ids.map((id, k) => ({ id, k, waveNo }));
    if (lite) { const now = Math.ceil(list.length / 2); this.trickle = { left: list.slice(now), cap: now }; list.length = now; }
    else this.trickle = null;
    list.forEach((it) => this.spawnFoe(it));
    if (this.waveI > 0) this.say(this.waveI === st.waves.length - 1 ? 'LAST CHARGE' : 'REINFORCEMENTS!');
    this.waveI++;
  }

  /** Trickle step (phones / tablets): while the field holds fewer than the wave's half, the next held foes come in (2 at a time, 0.5 s apart). */
  trickleTick(dt) {
    const T = this.trickle; if (!T || !T.left.length) { this.trickle = null; return false; }
    if ((T.t = (T.t || 0) - dt) > 0) return true;
    const w = this.world; let alive = w.pending.length;   // every foe on the field counts here (summons too), the boss does not
    for (const e of w.enemies) if (!e.dead && !e._killed && e !== this.boss) alive++;
    if (alive < T.cap) { for (let i = 0; i < 2 && T.left.length && alive + i < T.cap; i++) this.spawnFoe(T.left.shift()); T.t = 0.5; }
    return true;
  }

  spawnFoe({ id, k, waveNo }) {
    const w = this.world, pts = w.arena.spawnPoints, LO = this.L.lineOf, b0 = w.arena.bounds;   // LO: a stationed guard army (game/wp_play.js) stands in its lines
    {
      const ln = LO && LO[id], sp = ln ? { x: b0.x + b0.w - ({ front: 560, mid: 380, back: 200 }[ln.row] || 380), y: b0.y + 40 + (b0.h - 80) * ((ln.seat + 0.5) / 5) } : pts[k % pts.length];
      const e = w.spawnEnemy(id, sp.x + rng.range(-30, 30), sp.y + rng.range(-25, 25), { portal: false, wave: waveNo, hpMul: (this.L.power || 1) * (this.L.ch1 ? CH1_FOE.hp : 1) * (this.L.hpBoost || 1), dmgMul: (this.L.power || 1) * ch1FoeDmg(this.L) * (this.L.dmgCut || 1) });   // Chapter 1 stage power
      if (e) { e.stateT = 0.12 + k * 0.03; e.noSpawnFx = true; e.spawnTint = '#3a2a10'; e.facing = sp.x < w.arena.bounds.x + w.arena.bounds.w / 2 ? 1 : -1; }   // ambush from the left faces right
      if (e && ln) {   // the line buff of his line (data/config.js LINE_BUFF: front def, mid atk, back crit) as the foe's numbers
        e.formRow = ln.row; e.guardRow = ln.row;
        const B = LINE_BUFF[ln.row] || {};
        if (B.def) { e.maxHp = Math.round(e.maxHp / (1 - B.def)); e.hp = e.maxHp; }
        if (B.atk) e.dmgMul *= 1 + B.atk;
        if (B.crit) e.dmgMul *= 1 + B.crit * 0.5;
      }
    }
  }

  update(dt) {
    if (this.phase !== 'march' && !String(this.phase).startsWith('duel') && !this.world.over) updateCommands(this.world);   // F1 protect / F2 line up / F3 charge / F4 shield wall
    super.update(dt);
  }

  tick(dt) {
    const w = this.world;
    this.phaseT += dt;
    if (this.talk && this.phase !== 'outro') { this.talk.t += dt; if (this.talk.t > 3.4) { this.talk.t = 0; if (++this.talk.i >= this.talk.lines.length) this.talk = null; } }
    if (this.tut) { this.tut.t += dt; if (this.stage > 0 || this.tut.i > 5) this.tut = null; else if (this.tut.t > 5.5) { this.tut.t = 0; this.tut.i++; } }
    if (this.phase === 'fight' && this.L.villageEvent) { villageTick(this, dt); return; }
    if (this.phase === 'fight') {
      const st = this.L.stages[this.stage];
      if (w.boss && (w.boss.dead || w.boss._killed)) { const nx = w.enemies.find((e) => e.bossHelper && !e.dead && !e._killed); if (nx) w.boss = nx; }   // first boss down: the bar moves to a living helper
      if (this.L.enrageCall) this.enrageCalls();
      if (this.helpers && this.helpers.length) { this.helperT += dt; while (this.helpers.length && this.helperT >= this.helpers[0].t) this.spawnHelper(this.helpers.shift().id); }
      const bossDown = (!this.boss || this.boss._killed || this.boss.dead) && !(this.helpers && this.helpers.length);   // helpers still on the way keep the stage open
      if (this.boss) this.progress = (this.stage + 1 - Math.max(0, this.boss.hp) / Math.max(1, this.boss.maxHp)) / this.segs.length;
      if (this.trickle && this.trickleTick(dt)) { this.gapT = 0; return; }   // phones / tablets: the held half of the wave still coming
      if (w.enemyCount() > (this.boss && !bossDown ? 1 : 0)) { this.gapT = 0; return; }
      if (this.waveI < st.waves.length) { if ((this.gapT += dt) > 1.0) { this.gapT = 0; this.spawnWave(); } return; }
      if (!bossDown) return;
      this.stageClear();
    } else if (this.phase === 'duelIntro' || this.phase === 'duel') {
      duelTick(this, dt);
    } else if (this.phase === 'outro') {
      ch1Outro(this, dt);   // win talk -> (stage 2) the Peach Blossom pick -> the room ends
    } else if (this.phase === 'clear') {
      if (this.phaseT > 2.0) this.startMarch();
    } else if (this.phase === 'march') {
      this.marchTick(dt);
    }
  }

  stageClear() {
    const w = this.world, n = this.stage + 1;
    if (n >= this.segs.length) {
      const fin = () => { this.progress = 1; this.complete = true; };
      const done = () => ch1Win(this, fin);   // Chapter 1: win talk, stage progress, Peach Blossom pick / girls join (chapter1_events.js)
      if (this.boss && rng.chance(DUEL.captureBoss) && capture(this, this.boss.def, 'boss', this.boss.x, this.boss.y - 300, done)) { this.phase = 'captive'; return; }   // the chief may be taken alive: the room ends after the choice
      done(); return;
    }
    this.phase = 'clear'; this.phaseT = 0;
    this.say(`BATTLE ${n} WON`);
    const c = this.partyCenter();
    if (w.game && w.game.audio) w.game.audio.sfx('blessing', { vol: 0.6 });
    for (const p of w.players) {
      if (p.dead || p.out) continue;
      if (p.downed && p.revive) p.revive(w, null, 0.35);
      else {   // STAGE CLEAR HEAL = the hero's HP stat (user 2026-10-29: "บอกตามค่า hp ... เด้งทีเดียวให้ขึ้นสีเขียว"): the HP number of the
        // hero page (sheetStats HP, not Max HP) x the หลังบ้าน rule, one green heal number (combat.js heal)
        let hpStat = 0;
        // (fix 2026-11-06) trait summons (trait_fx.js summonAlly) are guests the adventurer does not own: sheetStats -> heroData would
        // write a new hero entry with rolled traits into the save, so they take the 5% fallback below
        try { const prof = !p.tfxSummon && activeProfile(w.game), s = prof && sheetStats(prof, (p.slotData && p.slotData.heroId) || (p.hero && p.hero.id)); hpStat = s && s.HP > 0 ? s.HP : 0; } catch (e) { hpStat = 0; }
        if (!hpStat) hpStat = Math.round(p.maxHp * 0.05);   // heroes without a hero-page row
        const shrineHeal = w.mods && w.mods.stat ? p.maxHp * w.mods.stat(p, 'stageHealPct', 0) : 0;   // Shrine Guardian
        heal(w, p, Math.round(hpStat * (GAME_RULES.stageHeal != null ? GAME_RULES.stageHeal : 1) + shrineHeal), null);
      }
    }
    if (duelRoll(this)) startDuel(this);   // a champion may challenge the army before it marches on
  }

  /** Room hooks: the duel pick screen reads input while the world is paused; the HUD draws it / the duel bars. */
  uiUpdate(dt) { if (this.L.villageEvent) villageUi(this, dt); if (this.ch1Pop) ch1Ui(this); else duelUi(this); }
  renderHUD(ctx) { if (this.L.villageEvent) villageHud(ctx, this); duelHud(ctx, this); if (this.phase !== 'duel') talkHud(ctx, this); /* the talk box would hide the duel clock */ tutorialHud(ctx, this); ch1Hud(ctx, this); if (this.world.qilinRun) drawQilinLoot(ctx, this.world); }
  /** bot.js: heroes watching a duel walk to their spot and stand still. */
  botHold(p) { return holdSpot(this, p); }

  /** Open the fence up to the next stage and walk the army there in formation. */
  startMarch() {
    const w = this.world, a = w.arena, cur = this.segs[this.stage], nx = this.segs[this.stage + 1];
    this.phase = 'march'; this.phaseT = 0;
    a.bounds.x = cur.x0; a.bounds.w = nx.x1 - cur.x0;
    fitView(a);
    this.anchor = this.partyCenter().x; this.goalX = nx.x0 + 520;
    this.skipped = false; this.gather = true; this.walkT = 0;   // first everyone regroups in the middle, then the block walks together
    if (w.march) w.march.walking = true;
    w.command = null;   // the march formation replaces any battle order; give a new one at the next stage
    this.say('REGROUP!');
    const lead = w.players.find((p) => !p.isBot && !p.downed);
    if (lead && lead.say) lead.say('Onward!', 1.8);
  }

  marchTick(dt) {
    const w = this.world, a = w.arena, i = this.stage + 1, nx = this.segs[i];
    // NO black cut (user 2026-10-29: "ไม่ให้ตัดจอภาพดำ ... เดินนิดเดียวแล้วเวฟต่อไปมาเลย รุมซ้ายขวา"): the army walks on for MARCH_WALK s
    // in formation at one shared pace (player.js _marchCap), then the next stage simply starts WHERE THE ARMY STANDS - its fence is moved
    // around the party - and the bandits rush in from the front side (spawnSpots: ambush).
    const alive = w.players.filter((p) => !p.downed && !p.dead && !p.out);
    // 1) REGROUP (user 2026-10-29: "ต้องให้มีรวมกันตรงกลางแล้วเดินไปด้วยกัน"): everyone runs to its spot in a tight block around the middle
    if (this.gather) {
      const done = alive.every((p) => { const s = this.marchSpot(p); return Math.hypot(p.x - s.x, p.y - s.y) < 80; });
      if (done || this.phaseT > 4) { this.gather = false; this.walkT = 0; }
      return;
    }
    // 2) WALK TOGETHER: the block moves at one shared pace; each hero keeps its own spot in it
    this.walkT += dt;
    if (!this.pace) this.pace = Math.min(MARCH_SPEED, 0.85 * Math.min(...alive.map((p) => (p.stats && p.stats.moveSpeed) || 250)));
    const lag = Math.max(0, ...alive.map((p) => this.marchSpot(p).x - p.x));
    this.anchor += this.pace * dt * (lag > 160 ? 0.3 : 1);   // the block slows down for anyone falling behind - nobody is left out
    for (const p of alive) {
      const off = p.x - this.marchSpot(p).x;
      p._marchCap = this.pace * Math.max(0.35, Math.min(1.6, 1 - off / 220));
    }
    a.bounds.w = Math.min(a.total.w - a.bounds.x, Math.max(a.bounds.w, this.anchor + 600 - a.bounds.x));   // the fence keeps opening ahead of them
    fitView(a);
    if (this.walkT < MARCH_WALK) return;
    const span = nx.x1 - nx.x0, c = this.partyCenter().x;
    const x0 = Math.max(0, Math.min(a.total.w - span, c - span * 0.45));
    this.segs[i] = { x0, x1: x0 + span };
    this.ambush = true;
    for (const p of w.players) p._marchCap = 0;
    this.pace = 0;
    this.beginStage(i);
  }

  /** A hero's spot in the tight march block around the anchor: front line ahead, back line behind, each line in columns of 5. */
  marchSpot(p) {
    const w = this.world, a = w.arena, row = (p.slotData && p.slotData.row) || 'mid';
    const mates = w.players.filter((q) => ((q.slotData && q.slotData.row) || 'mid') === row && !q.out && !q.dead);
    const k = Math.max(0, mates.indexOf(p)), per = 5, col = Math.floor(k / per), r = k % per, n = Math.min(per, mates.length - col * per);
    const DX = { back: -130, mid: 0, front: 130 }, gap = Math.min(74, a.bounds.h * 0.75 / per);
    return { x: this.anchor + DX[row] - col * 58, y: a.bounds.y + a.bounds.h / 2 + (r - (n - 1) / 2) * gap };
  }

  /** CPU heroes (and the marching lead): regroup to the march block, then walk with it; else fight normally. */
  botGoal(p) {
    if (this.phase !== 'march') return this.lineGoal(p);
    const s = this.marchSpot(p);
    if (this.gather) return { x: s.x, y: s.y, stop: 10 };
    return { x: s.x + 120, y: s.y, stop: 4 };   // walking: a spot a little ahead (it moves with the block, so it is never reached = no stop) - close enough that the hero still steers into its row
  }

  /** Line discipline while fighting (same as the formation battle, bot_battle.js): the front line fights freely, a middle /
   *  back hero never walks past the line in front of it, so the three armies stay apart. null = fight normally. */
  lineGoal(p) {
    const row = p.formRow;
    if (!row || row === 'front' || this.phase !== 'fight') return null;
    const before = row === 'back' ? ['front', 'mid'] : ['front'];
    let lead = null;
    for (const a of this.world.players) if (a !== p && !a.dead && !a.out && !a.downed && before.includes(a.formRow) && (!lead || a.x > lead.x)) lead = a;
    if (!lead) return null;   // the lines in front fell: this one is the front now
    const lineX = lead.x - (row === 'back' ? (lead.formRow === 'mid' ? 120 : 220) : 110);
    if (p.x - lineX <= 10) return null;
    return { x: lineX, y: p.y, stop: 12 };
  }
}
