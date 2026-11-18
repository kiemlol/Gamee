// Thai dictionary aggregator. Each th_*.js default-exports a flat map { 'English text': 'Thai text' } and may also
// export `rules` = [[RegExp, 'replacement $1' | (match, tr) => string], ...] for strings with numbers / names
// (tried in order after the exact + case-insensitive lookups; anchor them with ^...$).
// th_gameplay.js / th_meta.js / th_codex.js are filled by the gameplay / meta / codex engineers.
import * as ui from './th_ui.js';
import * as uiGame from './th_ui_game.js';
import * as uiMeta from './th_ui_meta.js';
import * as data from './th_data.js';
import * as story from './th_story.js';
import * as cards from './th_cards.js';
import * as voice from './th_voice.js';
import * as gameplay from './th_gameplay.js';
import * as meta from './th_meta.js';
import * as codex from './th_codex.js';
import * as v5 from './th_v5.js';
import * as v51 from './th_v51.js';
import * as v7 from './th_v7.js';
import * as expedition from './th_expedition.js';
import * as exploreStory from './th_explore_story.js';   // Explore v2: story, NPC cast, bonds
import * as modes from './th_modes.js';   // mission modes (src/game/modes/)
import * as market from './th_market.js';   // Central Market speech (Penny + NPC traders)
import * as v8Nature from './th_v8_nature.js';   // V8 Explore heroes, group nature (Alice, Isabel)
import * as v8Gunner from './th_v8_gunner.js';   // V8 Explore heroes, group gunner (Durgan, Rurik, Harok)
import * as v8Mage from './th_v8_mage.js';   // V8 Explore heroes, group mage (Nova, Emma, Mary)
import * as v8Sword from './th_v8_sword.js';   // V8 Explore heroes, group sword (Rook, Sylas, Hrolf, Morgash)
import * as v8Thief from './th_v8_thief.js';   // V8 Explore heroes, group thief (Alex, Vesper, Kitty, Hana, Mei, Zahra)
import * as v8Npcs from './th_v8_npcs.js';   // V8 hero NPCs (Bonds: backstories, favours, talk) - story agent
import * as v8Story from './th_v8_story.js';   // V8 Hero Tales (side stories, recruitment) - story agent
import * as town from './th_town.js';   // Town Friendship (Neko / Margaret chat lines)
import * as intro from './th_intro.js';
import * as atpower from './th_atpower.js';
import * as warPoints from './th_war_points.js';   // war map food items (fruit basket / grilled fish)   // ATpower (PvP energy), ATpower items, Star Score, the PVP 'while you were away' letter   // prologue cutscene "sucked into the Book of Heroes" (scenes/intro.js)
import * as v9Story from './th_v9_story.js';   // V9 Explore Vol 2-4: volumes, chapters, beats, places, foes, materials, story monsters
import * as v9Npcs from './th_v9_npcs.js';   // V9 NPC records (Bonds), perks, NPC trip encounters (NPCS_V9)
import * as v9Lines from './th_v9_lines.js';   // V9 expedition log: EXP_LINES_V2..4, NPC_INTRO_V2..4, EVENTS_V2..4
import * as v9BondsUi from './th_v9_bonds_ui.js';   // V9 Bonds page: favour padlock, fetch hand-in / loved-gift messages (U3)
import * as v9Ui from './th_v9_ui.js';
import * as combatWords from './th_combat_words.js';   // shouted combat words (SUPER!, AMBUSH!...)
import * as skills from './th_skills.js';   // Heroes > SKILLS tab UI (local maps; hero skill names / descs are in the files above)
import * as skillsFill1 from './th_skills_fill_1.js';   // skill names / descs that had no Thai (2026-10-28), parts 1-5
import * as skillsFill2 from './th_skills_fill_2.js';
import * as skillsFill3 from './th_skills_fill_3.js';
import * as skillsFill4 from './th_skills_fill_4.js';
import * as skillsFill5 from './th_skills_fill_5.js';
import * as titlesFill from './th_titles_fill.js';   // hero titles on the Skills tab detail (2026-10-28)
import * as descFill1 from './th_desc_fill_1.js';   // hero descriptions (data/heroes.js desc) that had no Thai (2026-10-28)
import * as descFill2 from './th_desc_fill_2.js';
import * as shrine from './th_shrine.js';  // Shrine screen + Heroes green Shrine bonus legend   // V9 Explore map pages / finale reward toasts (U1 / U2 / U4)
import * as gearV10 from './th_gear_v10.js';   // V10 equipment overhaul: new item names / descriptions, gear rules, Neko's buff stock
import * as codexPets from './th_codex_pets.js';   // Book Pets tab (scenes/codex_pets.js)
import * as arena from './th_arena.js';
import * as forge from './th_forge.js';   // camp Blacksmith Bruno (scenes/hub_smith.js, scenes/forge.js)   // Training Arena Bot Battle (game/bot_battle.js, scenes/arena_pick.js)
import * as mybook from './th_mybook.js';   // MyBook: Pim the bookkeeper's lines + book blurbs (data/mybook.js)
import * as costumes from './th_costumes.js';   // COSTUMES: Pip the Stylist's lines + Fashion Shop messages (data/costumes.js)
import * as npcFetch from './th_npc_fetch.js';   // NPC2 fetch trips (game/npc_fetch.js): leave / back / hand-over lines
import * as v10Zhaoyun from './th_v10_zhaoyun.js';   // V10 hero Zhao Yun (voice, card, camp, banter)
import * as v10Zhugeliang from './th_v10_zhugeliang.js';   // V10 hero Zhuge Liang (voice, card, camp, banter)
import * as v10Machao from './th_v10_machao.js';   // V10 hero Ma Chao (voice, card, camp, banter)
import * as v10Pangtong from './th_v10_pangtong.js';   // V10 hero Pang Tong (voice, card, camp, banter)
import * as v10Huangzhong from './th_v10_huangzhong.js';   // V10 hero Huang Zhong (voice, card, camp, banter)
import * as v10Elves from './th_v10_elves.js';   // V10 elf archmages Sumi + Solenne (voice, card, camp, banter)
import * as v10InvoZen from './th_v10_invo_zen.js';   // V10 orb-mage elves Invo + Zenvoker (voice, card, camp, banter)
import * as v10Brynn from './th_v10_brynn.js';   // V10 hero Brynn the Feather Squire (voice, card, camp, banter)
import * as v10Raija from './th_v10_raija.js';   // V10 hero Raija the Thunder Princess (voice, card, camp, banter)
import * as v10Ayame from './th_v10_ayame.js';   // V10 hero Ayame the Venom Kunoichi (voice, card, camp, banter)
import * as v10Tobin from './th_v10_tobin.js';   // V10 hero Tobin the Brass Bolt Tinker (voice, card, camp, banter)
import * as v10Barley from './th_v10_barley.js';   // V10 hero Barley the Harvest Peddler + Kuri (voice, card, camp, banter)
import * as v10Nils from './th_v10_nils.js';   // V10 hero Nils the Snowfield Peddler + Tofu (voice, card, camp, banter)
import * as v10Oren from './th_v10_oren.js';   // V10 hero Oren the Hush Friar (voice, card, camp, banter)
import * as v10Aurel from './th_v10_aurel.js';   // V10 hero Aurel the Golden Halo (voice, card, camp, banter)
import * as v10Corin from './th_v10_corin.js';   // V10 hero Corin the Shell Pilgrim (voice, card, camp, banter)
import * as v10Celine from './th_v10_celine.js';   // V10 hero Celine the Dawn Sister (voice, card, camp, banter)
import * as v10Swordman from './th_v10_swordman.js';   // MAIN JOB #1 Swordman (voice, card, camp, banter)
import * as v10Thief from './th_v10_thief.js';   // MAIN JOB #2 THIEF (voice, card, camp, banter)
import * as v10Magefire from './th_v10_magefire.js';   // MAIN JOB #3 MAGE Flame (voice, card, camp, banter)
import * as v10Mageice from './th_v10_mageice.js';   // MAIN JOB #3 MAGE Frost (voice, card, camp, banter)
import * as v10Acograce from './th_v10_acograce.js';   // MAIN JOB #4 ACOLYTE Grace (voice, card, camp, banter)
import * as v10Acoward from './th_v10_acoward.js';   // MAIN JOB #4 ACOLYTE Ward (voice, card, camp, banter)
import * as v10Archer from './th_v10_archer.js';   // MAIN JOB #5 ARCHER (voice, card, camp, banter)
import * as v10Merchant from './th_v10_merchant.js';   // MAIN JOB #6 MERCHANT + Lucky / Cola (voice, card, camp, banter)
import * as storyHeroes from './th_heroes_odo_nell.js';   // STORY heroes Odo + Nell (voice, card, camp, banter)
import * as storyTpXm from './th_heroes_tp_xm.js';   // STORY heroes Tie Ping + Xue Ming (card, kit, voice, camp)
import * as gypHero from './th_heroes_gyp.js';   // Guan Yinping (card, voice, camp; placeholder SP kit)
import * as zrHero from './th_heroes_zhurong.js';   // Lady Zhurong (card, voice, camp; placeholder AS kit = thief Thai)
import * as zjHero from './th_heroes_zj.js';   // Zhen Ji (card, kit, voice, camp)
import * as hyyHero from './th_heroes_hyy.js';   // Huang Yueying (card, voice, camp; placeholder GU kit)
import * as cwjHero from './th_heroes_cwj.js';   // Cai Wenji (card, kit, voice, camp, costumes)
import * as dqHero from './th_heroes_dq.js';   // Da Qiao (card, kit, voice, camp, costumes)
import * as llqHero from './th_heroes_llq.js';   // Lu Lingqi (card, kit, voice, camp)
import * as xqHero from './th_heroes_xq.js';   // Xiao Qiao (card, kit, voice, camp, costumes)
import * as dcHero from './th_heroes_dc.js';   // Diao Chan (card, kit Blossom Grace / Hundred-Flower Blessing, looks, voice, camp, costumes)
import * as lmHero from './th_heroes_lm.js';   // Lady Mi (card, voice, camp; placeholder AD kit = mageice Thai)
import * as wgtHero from './th_heroes_wgt.js';   // Lady Wu (card, own kit, voice, camp, costumes)
import * as dfrHero from './th_heroes_dfr.js';   // Lady Du (card, voice, camp, costumes; placeholder BM kit = bomber Thai)
import * as zxcHero from './th_heroes_zxc.js';   // Zhang Xingcai (card, voice, camp; placeholder AD kit = mageice Thai)
import * as bsiHero from './th_heroes_bsi.js';   // Lady Bian (card, voice, camp; placeholder AD kit = mageice Thai)
import * as smhHero from './th_heroes_smh.js';   // Sima Hui (card, voice, camp, costumes; placeholder AD kit = mageice Thai)
import * as czpHero from './th_heroes_czp.js';   // Cui Zhouping (card, voice, camp, costume; placeholder AD kit = mageice Thai)
import * as htoHero from './th_heroes_hto.js';   // Hua Tuo (card, voice, camp, costumes; placeholder AD kit = mageice Thai)
import * as cfrHero from './th_heroes_cfr.js';
import * as zspHero from './th_heroes_zsp.js';   // Zhang Shiping (card, voice, camp, costumes; placeholder SW kit = swordman Thai)   // Lady Cai (card, voice, camp; placeholder AD kit = mageice Thai)
import * as ssxHero from './th_heroes_ssx.js';   // Sun Shangxiang (card, voice, camp, costumes, own kit abilities_ssx.js)
import * as lubu from './th_lubu.js';   // Lu Bu (voice, card, camp, banter)
import * as campUi from './th_camp_ui.js';   // camp UI v2 letters (game/mail.js MAIL_TEXT)
import * as questsPage from './th_quests.js';   // Quests page (scenes/quests.js, data/quests.js)
import * as campTalk from './th_camp_talk.js';   // camp talk: hero camp chatter + two-hero conversations (data/camp_talk/)
import * as tutorial from './th_tutorial.js';   // new-adventurer tutorial (game/tutorial.js, scenes/tutorial.js)
import * as storyCh1 from './th_story_ch1.js';   // STORY mode Chapter 1 dialogue + Chief Alder / companion speech
import * as storyCh23 from './th_story_ch2_ch3.js';   // STORY mode Chapters 2-3 dialogue + companion speech + items
import * as bossItems from './th_boss_items.js';   // DRAFT boss items (data/boss_items.js) names
import * as bossesV45 from './th_bosses_v45.js';
import * as worldBoss from './th_world_boss.js';   // WORLD BOSS: arenas, barks, letters (server/world_boss.mjs), marquee places   // V4 / V5 beast bosses (names, stickers, story, codex)

const ALL = [ui, uiGame, uiMeta, data, story, cards, voice, gameplay, meta, codex, v5, v51, v7, expedition, exploreStory, modes, market];
ALL.push(v8Nature);
ALL.push(v8Gunner);
ALL.push(v8Mage);
ALL.push(v8Sword);
ALL.push(v8Thief);
ALL.push(v8Npcs, v8Story);
ALL.push(town);
ALL.push(intro);
ALL.push(v9Story, v9Npcs, v9Lines);
ALL.push(v9BondsUi);
ALL.push(v9Ui);
ALL.push(shrine);
ALL.push(skills);
ALL.push(skillsFill1, skillsFill2, skillsFill3, skillsFill4, skillsFill5, titlesFill, descFill1, descFill2);
ALL.push(gearV10);
ALL.push(codexPets);
ALL.push(combatWords);
ALL.push(arena);
ALL.push(forge);
ALL.push(mybook);
ALL.push(costumes);
ALL.push(npcFetch);
ALL.push(v10Zhaoyun);
ALL.push(v10Zhugeliang);
ALL.push(v10Machao);
ALL.push(v10Pangtong);
ALL.push(v10Huangzhong);
ALL.push(v10Elves);
ALL.push(atpower);
ALL.push(warPoints);
ALL.push(v10InvoZen);
ALL.push(v10Brynn);
ALL.push(v10Raija);
ALL.push(v10Ayame);
ALL.push(v10Tobin);
ALL.push(v10Barley);
ALL.push(v10Nils);
ALL.push(v10Oren);
ALL.push(v10Aurel);
ALL.push(v10Corin);
ALL.push(v10Celine);
ALL.push(v10Swordman);
ALL.push(v10Thief);
ALL.push(v10Magefire);
ALL.push(v10Mageice);
ALL.push(v10Acograce);
ALL.push(v10Acoward);
ALL.push(v10Archer);
ALL.push(v10Merchant);
ALL.push(storyHeroes);
ALL.push(storyTpXm);
ALL.push(gypHero);
ALL.push(zrHero);
ALL.push(zjHero);
ALL.push(hyyHero);
ALL.push(cwjHero);
ALL.push(dqHero);
ALL.push(llqHero);
ALL.push(xqHero);
ALL.push(dcHero);
ALL.push(lmHero);
ALL.push(wgtHero);
ALL.push(dfrHero);
ALL.push(zxcHero);
ALL.push(bsiHero);
ALL.push(cfrHero);
ALL.push(zspHero);
ALL.push(smhHero);
ALL.push(czpHero);
ALL.push(htoHero);
ALL.push(ssxHero);
ALL.push(lubu);
ALL.push(campUi);
ALL.push(questsPage);
ALL.push(tutorial);
ALL.push(storyCh1);
ALL.push(storyCh23);
ALL.push(bossItems);
ALL.push(bossesV45);
ALL.push(worldBoss);
ALL.push(campTalk);
export const TH = Object.assign({}, ...ALL.map((m) => m.default || {}));
export const RULES = [].concat(...ALL.map((m) => (Array.isArray(m.rules) ? m.rules : [])));
export default TH;
