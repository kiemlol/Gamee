// Hero abilities (GDD §4.4) — Heroes agent.
// ABILITIES[id] = { cd?, cast(world, player, aim) } with aim = {angle (ground-plane rad), x, y (ground aim point)}.
// The Player calls cast() on the strike frame (after the wind-up), sets cooldowns and spends ult energy.
// Numbers come from data/heroes.js (`hero.stats`); every stat multiplier goes through world.mods via player.stats.
// Channeled things (whirlwind, meteor rain, sanctuary, blizzard...) are Effect entities in world.effects.
import { Effect, spawnEffect } from './entity.js';
import { hitArc, hitCircle, heal, applyStatus, powerCurve } from './combat.js';
import { rng, easeOutCubic } from '../core/math.js';
import { glow, glowSprite, rgba } from '../core/render.js';
import { HeroProjectile, slashFx, muzzleFx, coneWaveFx, impactFx, hitPop, explosionFx, runeRing, zoneDisc, sfx, handPos, floatLabel } from './abilities_fx.js';
import { TN } from './kit_tune.js';
import { ABILITIES_V2 } from './abilities_v2.js';
import { ABILITIES_V4 } from './abilities_v4.js';
import { ABILITIES_V5 } from './abilities_v5.js';
import { ABILITIES_V51 } from './abilities_v51.js';
import { ABILITIES_BITMON } from './abilities_bitmon.js';   // b001..b020 Bitmon monsters (abilities_bitmon.js)
import { ABILITIES_V7 } from './abilities_v7.js';
import { ABILITIES_V8 } from './abilities_v8/index.js';
import { ABILITIES_V10 } from './abilities_v10.js';
import { ABILITIES_ELVES } from './abilities_elves.js';   // V10 elf archmages Sumi / Solenne
import { ABILITIES_INVO_ZEN } from './abilities_invo_zen.js';   // V10 orb-mage elves Invo / Zenvoker
import { ABILITIES_BRYNN } from './abilities_brynn.js';   // V10 Brynn (Swordman, Feather Squire)
import { ABILITIES_RAIJA } from './abilities_raija.js';   // V10 Raija (Mage, Thunder Princess)
import { ABILITIES_AYAME } from './abilities_ayame.js';   // V10 Ayame (Thief, Venom Kunoichi)
import { ABILITIES_TOBIN } from './abilities_tobin.js';   // V10 Tobin (Archer, Brass Bolt Tinker)
import { ABILITIES_BARLEY } from './abilities_barley.js';   // V10 Barley (Merchant, Harvest Peddler) + Kuri
import { ABILITIES_NILS } from './abilities_nils.js';
import { ABILITIES_OREN } from './abilities_oren.js';   // V10 Oren (Acolyte, Hush Friar)
import { ABILITIES_AUREL } from './abilities_aurel.js';   // V10 Aurel (Acolyte, Golden Halo)
import { ABILITIES_CORIN } from './abilities_corin.js';   // V10 Corin (Acolyte, Shell Pilgrim)
import { ABILITIES_CELINE } from './abilities_celine.js';   // V10 Celine (Acolyte, Dawn Sister)
import { ABILITIES_SWORDMAN } from './abilities_swordman.js';   // MAIN JOB #1 Swordman
import { ABILITIES_THIEF } from './abilities_thief.js';   // MAIN JOB #2 THIEF
import { ABILITIES_MAGE } from './abilities_mage.js';   // MAIN JOB #3 MAGE (Flame + Frost)
import { ABILITIES_ACOLYTE_JOB } from './abilities_acolyte_job.js';   // MAIN JOB #4 ACOLYTE (Grace + Ward)
import { ABILITIES_ARCHER_JOB } from './abilities_archer_job.js';   // MAIN JOB #5 ARCHER
import { ABILITIES_GUNNER_JOB } from './abilities_gunner_job.js';   // MyTeam Warlords MAIN JOB GUNNER (GU)
import { ABILITIES_BOMBER_JOB } from './abilities_bomber_job.js';
import { ABILITIES_JIANGWEI } from './abilities_jiangwei.js';   // C009 Jiang Wei (bomber)
import { ABILITIES_DIANWEI } from './abilities_dianwei.js';   // C013 Dian Wei (swordman)
import { ABILITIES_XUZHU } from './abilities_xuzhu.js';   // C012 Xu Zhu (swordman)
import { ABILITIES_GONGSUNKANG } from './abilities_gongsunkang.js';   // C114 Gongsun Kang (swordman)
import { ABILITIES_XIAHOUYUAN } from './abilities_xiahouyuan.js';   // C014 Xiahou Yuan (archer)
import { ABILITIES_HANSUI } from './abilities_hansui.js';   // C113 Han Sui (archer)
import { ABILITIES_YUANTAN } from './abilities_yuantan.js';   // C115 Yuan Tan (archer)
import { ABILITIES_HUOJUN } from './abilities_huojun.js';   // C150 Huo Jun (archer)
import { ABILITIES_XUHUANG } from './abilities_xuhuang.js';   // C015 Xu Huang (swordman, great axe)
import { ABILITIES_ZHANGLIAO } from './abilities_zhangliao.js';   // C016 Zhang Liao (spearman)
import { ABILITIES_JILING } from './abilities_jiling.js';   // C109 Ji Ling (spearman)
import { ABILITIES_GONGSUNDU } from './abilities_gongsundu.js';   // C124 Gongsun Du (spearman)
import { ABILITIES_GUOJIA } from './abilities_guojia.js';   // C019 Guo Jia (mage)
import { ABILITIES_XIAHOUDUN } from './abilities_xiahoudun.js';   // C018 Xiahou Dun (swordman)
import { ABILITIES_GONGSUNGONG } from './abilities_gongsungong.js';   // C122 Gongsun Gong (mage)
import { ABILITIES_CHENDENG } from './abilities_chendeng.js';   // C138 Chen Deng (mage)
import { ABILITIES_SIMAYI } from './abilities_simayi.js';   // C020 Sima Yi (mage)
import { ABILITIES_ZHUGEJIN } from './abilities_zhugejin.js';   // C072 Zhuge Jin (mage)
import { ABILITIES_SUNQUAN } from './abilities_sunquan.js';   // C021 Sun Quan (swordman + royal tiger cub)
import { ABILITIES_ZHOUTAI } from './abilities_zhoutai.js';   // C023 Zhou Tai (swordman)
import { ABILITIES_GANNING } from './abilities_ganning.js';   // C022 Gan Ning (bomber)
import { ABILITIES_TAISHICI } from './abilities_taishici.js';   // C024 Taishi Ci (swordman, twin batons)
import { ABILITIES_SUNCE } from './abilities_sunce.js';   // C025 Sun Ce (archer)
import { ABILITIES_CAOHONG } from './abilities_caohong.js';   // C065 Cao Hong (archer)
import { ABILITIES_LUMENG } from './abilities_lumeng.js';   // C026 Lu Meng (bomber)
import { ABILITIES_CAIMAO } from './abilities_caimao.js';   // C120 Cai Mao (bomber)
import { ABILITIES_GONGSUNXI } from './abilities_gongsunxi.js';   // C126 Gongsun Xi (bomber)
import { ABILITIES_SUNJIAN } from './abilities_sunjian.js';   // C027 Sun Jian (swordman + big tiger)
import { ABILITIES_LUXUN } from './abilities_luxun.js';   // C030 Lu Xun (archer)
import { ABILITIES_LINGTONG } from './abilities_lingtong.js';   // C028 Ling Tong (thief)
import { ABILITIES_ZHOUYU } from './abilities_zhouyu.js';   // C029 Zhou Yu (mage)
import { ABILITIES_ZHUJUN } from './abilities_zhujun.js';   // C082 Zhu Jun (archer)
import { ABILITIES_DINGYUAN } from './abilities_dingyuan.js';   // C111 Ding Yuan (archer)
import { ABILITIES_LUBU2 } from './abilities_lubu2.js';   // C031 Lu Bu (spearman)
import { ABILITIES_YUANSHU } from './abilities_yuanshu.js';   // C032 Yuan Shu (gunner)
import { ABILITIES_YUANSHAO } from './abilities_yuanshao.js';   // C033 Yuan Shao (bomber, black crow pet)
import { ABILITIES_YUEJIN } from './abilities_yuejin.js';   // C067 Yue Jin (bomber)
import { ABILITIES_ZHUGEKE } from './abilities_zhugeke.js';   // C141 Zhuge Ke (bomber)
import { ABILITIES_DONGZHUO } from './abilities_dongzhuo.js';   // C061 Dong Zhuo (great sword)
import { ABILITIES_ZHANGHE } from './abilities_zhanghe.js';   // C034 Zhang He (sword)
import { ABILITIES_YANGANG } from './abilities_yangang.js';   // C133 Yan Gang (spearman, the old C124 art)
import { ABILITIES_GONGSUNZAN } from './abilities_gongsunzan.js';   // C035 Gongsun Zan (spearman, white horse)
import { ABILITIES_YANLIANG } from './abilities_yanliang.js';   // C036 Yan Liang (thief, twin katars)
import { ABILITIES_GONGSUNFAN } from './abilities_gongsunfan.js';   // C125 Gongsun Fan (thief, twin katars)
import { ABILITIES_ZHANGBAO2 } from './abilities_zhangbao2.js';   // C059 Zhang Bao (Shu spearman)
import { ABILITIES_GUANXING } from './abilities_guanxing.js';   // C058 Guan Xing (spearman)
import { ABILITIES_WENCHOU } from './abilities_wenchou.js';   // C037 Wen Chou (spearman)
import { ABILITIES_HANDANG } from './abilities_handang.js';   // C075 Han Dang (spearman)
import { ABILITIES_MENGHUO } from './abilities_menghuo.js';   // C038 Meng Huo (great axe)
import { ABILITIES_CHENGONG } from './abilities_chengong.js';   // C039 Chen Gong (mage)
import { ABILITIES_XUSHU } from './abilities_xushu.js';   // C051 Xu Shu (mage)
import { ABILITIES_MASU } from './abilities_masu.js';   // C052 Ma Su (mage, giant brush)
import { ABILITIES_MALIANG } from './abilities_maliang.js';   // C053 Ma Liang (mage)
import { ABILITIES_ZHOUCANG } from './abilities_zhoucang.js';   // C054 Zhou Cang (double-bladed axe)
import { ABILITIES_GUANPING } from './abilities_guanping.js';   // C055 Guan Ping (guandao)
import { ABILITIES_SHAMOKE } from './abilities_shamoke.js';   // C056 Sha Moke (dynamite)
import { ABILITIES_MADAI } from './abilities_madai.js';   // C057 Ma Dai (great sword)
import { ABILITIES_YANYAN } from './abilities_yanyan.js';   // C060 Yan Yan (bow)
import { ABILITIES_CAOPI } from './abilities_caopi.js';   // C062 Cao Pi (sword)
import { ABILITIES_CAOZHI } from './abilities_caozhi.js';   // C063 Cao Zhi (mage)
import { ABILITIES_JIAXU } from './abilities_jiaxu.js';   // C064 Jia Xu (mage, poison)
import { ABILITIES_PANGDE } from './abilities_pangde.js';   // C066 Pang De (twin glaives)
import { ABILITIES_ZUMAO } from './abilities_zumao.js';   // C074 Zu Mao (ice great sword)
import { ABILITIES_XUSHENG } from './abilities_xusheng.js';   // C078 Xu Sheng (twin katars)
import { ABILITIES_CHENGPU } from './abilities_chengpu.js';   // C076 Cheng Pu (fire glaive)
import { ABILITIES_HUANGGAI } from './abilities_huanggai.js';   // C077 Huang Gai (war club)
import { ABILITIES_CHENWU } from './abilities_chenwu.js';   // C080 Chen Wu (glaive)
import { ABILITIES_WANGKUANG } from './abilities_wangkuang.js';   // C105 Wang Kuang (glaive, fear)
import { ABILITIES_LUZHI } from './abilities_luzhi.js';   // C081 Lu Zhi (glaive, water)
import { ABILITIES_YUSHE } from './abilities_yushe.js';   // C110 Yu She (glaive, lunge + poison)
import { ABILITIES_YUANSHANG } from './abilities_yuanshang.js';   // C117 Yuan Shang (glaive, burn + silence)
import { ABILITIES_YUSHE2 } from './abilities_yushe2.js';   // C146 Yu She (2) (glaive, ghost + lightning)
import { ABILITIES_DINGFENG } from './abilities_dingfeng.js';   // C079 Ding Feng (twin katars)
import { ABILITIES_MAWAN } from './abilities_mawan.js';   // C131 Ma Wan (twin katars, fire)
import { ABILITIES_DENGAI } from './abilities_dengai.js';   // C069 Deng Ai (spear, team buff)
import { ABILITIES_HUAXIONG } from './abilities_huaxiong.js';   // C084 Hua Xiong (spear, lifesteal + duel)
import { ABILITIES_ZANGBA } from './abilities_zangba.js';   // C118 Zang Ba (spear, demon fangs)
import { ABILITIES_LIDIAN } from './abilities_lidian.js';   // C144 Li Dian (spear, guard + twin thrust)
import { ABILITIES_XIAHOUBA } from './abilities_xiahouba.js';   // C148 Xiahou Ba (spear, spirit horse)
import { ABILITIES_LIUPI } from './abilities_liupi.js';   // C147 Liu Pi (twin daggers, poison)
import { ABILITIES_PEIYUANSHAO } from './abilities_peiyuanshao.js';   // C130 Pei Yuanshao (twin daggers)
import { ABILITIES_MATENG } from './abilities_mateng.js';   // C085 Ma Teng (halberd, spirit horse)
import { ABILITIES_GAOSHUN } from './abilities_gaoshun.js';   // C112 Gao Shun (halberd, black horse)
import { ABILITIES_ZHANGJI } from './abilities_zhangji.js';   // C145 Zhang Ji (great sword, desert)
import { ABILITIES_XUNYU } from './abilities_xunyu.js';   // C068 Xun Yu (water wave, ice field)
import { ABILITIES_FAZHENG } from './abilities_fazheng.js';   // C103 Fa Zheng (fire front, lava pool)
import { ABILITIES_LUSU } from './abilities_lusu.js';   // C071 Lu Su (spider snare, poison smoke)
import { ABILITIES_CHENGYU } from './abilities_chengyu.js';   // C104 Cheng Yu (falling star, phoenix charge)
import { ABILITIES_MAXIU } from './abilities_maxiu.js';   // C132 Ma Xiu (lava ring, magma lance)
import { ABILITIES_HUANGFUSONG } from './abilities_huangfusong.js';   // C083 Huangfu Song (thorn shield, phantom spear)
import { ABILITIES_LIJUE } from './abilities_lijue.js';   // C086 Li Jue (venom rounds, triple venom)
import { ABILITIES_GUOSI } from './abilities_guosi.js';   // C087 Guo Si (fire rounds, cannon)
import { ABILITIES_SNOWJADE } from './abilities_snowjade.js';   // Snow Jade (gunner, the camp shopkeeper)
import { ABILITIES_IRONBLOOM } from './abilities_ironbloom.js';   // Iron Bloom (bomber, the camp scout)
import { ABILITIES_TP_XM } from './abilities_tp_xm.js';   // STORY heroes Tie Ping (shield) + Xue Ming (snow strategist), Explore story recruits
import { ABILITIES_GYP } from './abilities_gyp.js';   // C041 Guan Yinping (lifesteal buff + rain of guandao)
import { ABILITIES_ZHENJI } from './abilities_zhenji.js';   // C044 Zhen Ji (bubble orb + bubble rain weather)
import { ABILITIES_ZHURONG } from './abilities_zhurong.js';   // C043 Lady Zhurong (fire-shadow vanish + flying blade storm)
import { ABILITIES_HYY } from './abilities_hyy.js';   // C042 Huang Yueying (elemental shots, frost round, elemental barrage)
import { ABILITIES_CAIWENJI } from './abilities_caiwenji.js';   // C045 Cai Wenji (water whirlpool pull + tidal burst WET 10 / stun)
import { ABILITIES_DAQIAO } from './abilities_daqiao.js';   // C046 Da Qiao (fire pillar burn +3 / meteor rain burn + stun)
import { ABILITIES_SSX } from './abilities_ssx.js';   // C048 Sun Shangxiang (flame volley 3-way fire arrows + phoenix lock-on charge, 3 homing burn arrows)
import { ABILITIES_XIAOQIAO } from './abilities_xiaoqiao.js';   // C047 Xiao Qiao (3 fire tornadoes burn + shock Lv3 / lightning-fire beam)
import { ABILITIES_DIAOCHAN } from './abilities_diaochan.js';   // C050 Diao Chan (ground flower group heal + map-wide flower blessing heal / DEF +15%)
import { ABILITIES_HUATUO } from './abilities_huatuo.js';   // C099 Hua Tuo (green ground-aura group heal + map-wide healing weather INT/2 every 2 s)
import { ABILITIES_LULINGQI } from './abilities_lulingqi.js';   // C049 Lu Lingqi (stunning arrow 3 s + flying general's storm, 3 arrow rings stun 2 s)
import { ABILITIES_LADYMI } from './abilities_ladymi.js';   // C091 Lady Mi (stone dance: spinning rocks dmg + stun 3 s once / petrify: stone crystals stun 5 s)
import { ABILITIES_WUGUOTAI } from './abilities_wuguotai.js';   // C092 Lady Wu (tiger barrage 10 shots bleed +1 / leap + 5 bullet rings bleed)
import { ABILITIES_DUFUREN } from './abilities_dufuren.js';   // C093 Lady Du (flower bomb stun 2 s / blooming time-bomb sticks 3 s then stun 3 s)
import { ABILITIES_CAIFUREN } from './abilities_caifuren.js';   // C095 Lady Cai (butterfly aura heal 1%/s 8 s / blossom snare: grab + drain 1%/s 5 s into her)
import { ABILITIES_BIANSHI } from './abilities_bianshi.js';   // C094 Lady Bian (silk tide pull + stun 3 s / leaping water orb, 6 bounces, slow 25%)
import { ABILITIES_ZHANGSHIPING } from './abilities_zhangshiping.js';   // C097 Zhang Shiping (hammer burst leap + 3 s spin stun 2 s / team LUCKY +100 4-petal flowers)
import { ABILITIES_XINGCAI } from './abilities_xingcai.js';   // C096 Zhang Xingcai (fan burst 5 fans explode + stun 2 s / thousand fan storm)
import { ABILITIES_SIMAHUI } from './abilities_simahui.js';   // C098 Sima Hui (Invo's kit, new looks: water mirror wave stun + push / mirror star falls + rolls + burn)
import { ABILITIES_CUIZHOUPING } from './abilities_cuizhouping.js';   // C100 Cui Zhouping (Zenvoker's kit, new looks: heaven's gale pillar anywhere on screen / mist-mountain sanctum slow 80% field)
import { ABILITIES_CAMPNPC } from './abilities_campnpc.js';   // Bruno (merchant + cat) / Misa (spear, stealth)
import { ABILITIES_PIP } from './abilities_pip.js';   // Pip (mage: boulder, earthquake)
import { ABILITIES_SEERA } from './abilities_seera.js';   // Seera (mage: star wave, rainbow starfall)
import { ABILITIES_LIRU } from './abilities_liru.js';   // C088 Li Ru (dark scheme, rainbow vortex)
import { ABILITIES_ZOUJING } from './abilities_zoujing.js';   // C129 Zou Jing (iron ram, han judgement)
import { ABILITIES_TAOQIAN } from './abilities_taoqian.js';   // C119 Tao Qian (root snare, seed bomb)
import { ABILITIES_DONGTUNA } from './abilities_dongtuna.js';   // C106 Dong Tuna (beast summons, roar, eagle pet)
import { ABILITIES_MULU } from './abilities_mulu.js';   // C102 King Mulu (stone lance, heaven's boulder)
import { ABILITIES_MENGJIE } from './abilities_mengjie.js';   // C137 Meng Jie (rolling stone, bamboo volley)
import { ABILITIES_LIUBIAO } from './abilities_liubiao.js';   // C107 Liu Biao (thunder orb, storm cloud)
import { ABILITIES_WANGYUN } from './abilities_wangyun.js';   // C128 Wang Yun (falling star, starfall)
import { ABILITIES_SHENPEI } from './abilities_shenpei.js';   // C134 Shen Pei (gale lift, jade tornado)
import { ABILITIES_SUNQIAN } from './abilities_sunqian.js';   // C136 Sun Qian (echo seal, thunder voice)
import { ABILITIES_ZHONGHUI } from './abilities_zhonghui.js';   // C121 Zhong Hui (blood rush, gale volley)
import { ABILITIES_HEJIN } from './abilities_hejin.js';   // C135 He Jin (storm rounds, chain lightning)
import { ABILITIES_ZHANGMIAO } from './abilities_zhangmiao.js';   // C142 Zhang Miao (eagle sight, headshot)
import { ABILITIES_KONGRONG } from './abilities_kongrong.js';   // C149 Kong Rong (frost rounds, frost gale)
import { ABILITIES_AKRIFLE } from './abilities_akrifle.js';   // AK-47 test heroes ak1..ak6 (Rifleman: burst fire, full auto, bullet storm)
import { ABILITIES_GUANHAI } from './abilities_guanhai.js';   // C139 Guan Hai (swordman)
import { ABILITIES_DENGMAO } from './abilities_dengmao.js';   // C143 Deng Mao (archer)
import { ABILITIES_ZHANGJIAO } from './abilities_zhangjiao.js';   // C040 Zhang Jiao (mage)
import { ABILITIES_ZHANGBAO } from './abilities_zhangbao.js';   // C090 Zhang Bao (swordman)
import { ABILITIES_ZHANGLIANG } from './abilities_zhangliang.js';   // C089 Zhang Liang (archer)
import { ABILITIES_LIAOHUA } from './abilities_liaohua.js';   // C101 Liao Hua (archer)
import { ABILITIES_YUJIN } from './abilities_yujin.js';   // C070 Yu Jin (shieldman)
import { ABILITIES_JIANGQIN } from './abilities_jiangqin.js';   // C073 Jiang Qin (shieldman)
import { ABILITIES_DONGMIN } from './abilities_dongmin.js';   // C108 Dong Min (shieldman)
import { ABILITIES_CAOREN } from './abilities_caoren.js';   // C017 Cao Ren (shieldman)
import { ABILITIES_HEYI } from './abilities_heyi.js';   // C140 He Yi (shieldman)
import { ABILITIES_GONGSUNYUAN } from './abilities_gongsunyuan.js';   // C123 Gongsun Yuan (shieldman)
import { ABILITIES_MENGYOU } from './abilities_mengyou.js';
import { ABILITIES_YUANXI } from './abilities_yuanxi.js';   // C116 Yuan Xi (shieldman)   // C127 Meng You (shieldman)
import { ABILITIES_CAOCAO } from './abilities_caocao.js';   // C011 Cao Cao (swordman)
import { ABILITIES_WEIYAN } from './abilities_weiyan.js';   // C010 Wei Yan (thief)   // MyTeam Warlords MAIN JOB BOMBER (BM)
import { ABILITIES_SPEAR_JOB } from './abilities_spear_job.js';   // MyTeam Warlords MAIN JOB SPEARMAN (SP)
import { ABILITIES_SHIELD_JOB } from './abilities_shield_job.js';   // MyTeam Warlords MAIN JOB SWORD + SHIELD (SH)
import { ABILITIES_STORY_HEROES } from './abilities_story_heroes.js';   // STORY heroes Odo (Spearman) + Nell (Archer)
import { ABILITIES_LUBU } from './abilities_lubu.js';   // Lu Bu (Spearman, Peerless Warlord)
import { sunburstBash, aegisOfDawn } from './abilities_bram.js';   // Bram: Sunburst Bash / Aegis of Dawn
import { ABILITIES_MERCHANT_JOB } from './abilities_merchant_job.js';   // MAIN JOB #6 MERCHANT (+ chihuahua Lucky / Cola)   // V10 Nils (Merchant, Snowfield Peddler) + Tofu

export { Effect, spawnEffect };

const DEG = Math.PI / 180, TAU = Math.PI * 2;
const S = (p) => p.skStats || p.hero.stats;   // skStats: skill-upgraded numbers (data/skills.js), null = base
const chestY = (p) => p.y - p.height * 0.4;

/** n directions spread over `spread` radians around `angle`. */
function fan(angle, n, spread, fn) {
  for (let i = 0; i < n; i++) fn(angle + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0), i);
}
function shoot(world, p, a, o) {
  const m = handPos(p, a);
  return world.add(new HeroProjectile(Object.assign({ x: m.x, y: m.y, z: m.z, angle: a, team: 'player', source: p }, o)));
}
function flash(world, p, a, color, size) {
  const m = handPos(p, a);
  muzzleFx(world, m.x, m.y - m.z, a, color, size);
}
/** Random alive enemy inside a circle (gameplay rng) or null. */
function enemyIn(world, x, y, r) {
  const list = world.enemiesInRadius(x, y, r);
  return list.length ? list[rng.int(0, list.length - 1)] : null;
}
/** Random point inside a circle; with chance `bias` snapped near an enemy inside it. */
function pointIn(world, x, y, r, bias) {
  const t = bias > 0 && rng.chance(bias) ? enemyIn(world, x, y, r) : null;
  if (t) return { x: t.x + rng.range(-24, 24), y: t.y + rng.range(-16, 16) };
  const a = rng.range(0, TAU), d = Math.sqrt(rng.next()) * r;
  return { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d };
}
/** Clamp a ground point to at most `max` px from the hero. */
function reach(p, x, y, max) {
  const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
  if (d <= max) return { x, y };
  return { x: p.x + (dx / d) * max, y: p.y + (dy / d) * max };
}
function buff(world, a, key, v, t, label, color) {
  const b = a.buffs && a.buffs[key];
  if (!b) return;
  b.v = Math.max(b.t > 0 ? b.v : 0, v); b.t = Math.max(b.t, t);
  if (label) floatLabel(world, a, label, color);
}

export const ABILITIES = {
  // ================================================================== Bram (Knight)
  bram_basic: { cast(world, p, aim) {
    const b = S(p).basic, k = p.stats.arc || 1, F = p.hero.fx;
    const arc = b.arc * DEG * k, range = b.range * k;
    const hits = hitArc(world, p, p.x, p.y, aim.angle, arc, range, b.dmg, { knockback: b.knockback, kind: 'phys' });
    slashFx(world, p.x + Math.cos(aim.angle) * 6, chestY(p) + Math.sin(aim.angle) * 10, aim.angle, range * 1.02, arc * 1.1, F.main, F.core, { flip: p.swing < 0, dur: 0.22, width: 0.52, edge: '#ff8a2a' });
    if (hits.length) {
      world.camera.kick(Math.cos(aim.angle), Math.sin(aim.angle), 3 + Math.min(4, hits.length));
      for (const t of hits) impactFx(world, t.x, t.y - t.height * 0.45, F.main, 0.8);
    }
    sfx(world, 'slash', p.x, { pitch: 0.9 + Math.random() * 0.2 });
  } },
  // Sunburst Bash + Aegis of Dawn (2026-10-20 redesign): game/abilities_bram.js
  bram_skill: { cast(world, p, aim) { sunburstBash(world, p, aim); } },
  bram_ult: { cast(world, p) { aegisOfDawn(world, p); } },

  // ================================================================== Mira (Pyromancer)
  mira_basic: { cast(world, p, aim) {
    const b = S(p).basic, n = p.stats.projectiles || 1, F = p.hero.fx;
    fan(aim.angle, n, (n - 1) * TN('mira', 'basic', 'fanDeg') * DEG, (a) => shoot(world, p, a, { style: 'firebolt', speed: b.speed, dmg: b.dmg, color: F.main, core: F.core,
      glow: 120, kind: 'fire', life: b.range / b.speed, radius: TN('mira', 'basic', 'boltR'), onHit: hitPop(F.main) }));
    flash(world, p, aim.angle, F.main, 0.9);
    sfx(world, 'fire', p.x, { vol: 0.45, pitch: 1.3 + Math.random() * 0.2 });
  } },
  mira_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx;
    shoot(world, p, aim.angle, { style: 'fireball', speed: b.speed, dmg: 0, color: F.main, core: F.core, glow: 260, kind: 'fire', life: TN('mira', 'skill', 'life'), radius: TN('mira', 'skill', 'ballR'), size: 2,
      aoe: { r: b.r, dmg: b.dmg, color: F.main, kind: 'fire', knockback: TN('mira', 'skill', 'knockback'), opts: { burn: { dps: b.burnDps, dur: b.burnDur }, isSkill: true, heavy: true } },
      onExpire(w, pr) { explosionFx(w, pr.x, pr.y, b.r, F, 1); sfx(w, 'explosion', pr.x); } });
    flash(world, p, aim.angle, F.main, 1.6);
    world.camera.kick(-Math.cos(aim.angle), -Math.sin(aim.angle), 5);
    sfx(world, 'fire', p.x, { pitch: 0.8 });
  } },
  mira_ult: { cast(world, p, aim) {
    const b = S(p).ult, F = p.hero.fx, c = reach(p, aim.x, aim.y, TN('mira', 'ult', 'reach')), cx = c.x, cy = c.y;
    sfx(world, 'fire', p.x, { pitch: 0.55 });
    world.fx.flashScreen(F.main, 0.25, 0.12);
    const total = b.dur + b.delay + 0.35;
    spawnEffect(world, { x: cx, y: cy, life: total, topLayer: true, data: { next: 0, n: 0, falling: [] }, update(e, w, dt) {
      const d = e.data;
      d.next -= dt;
      while (d.n < b.count && d.next <= 0) {
        d.next += b.dur / b.count; d.n++;
        const q = pointIn(w, cx, cy, b.area, TN('mira', 'ult', 'snapChance')), x = q.x, y = q.y;
        w.fx.telegraphCircle(x, y, b.r, b.delay, { color: F.main, team: 'player', alpha: 0.85, onDone(w2) {
          hitCircle(w2, p, x, y, b.r, b.dmg, { kind: 'fire', knockback: TN('mira', 'ult', 'knockback'), isUlt: true, burn: { dps: TN('mira', 'ult', 'burnDps'), dur: TN('mira', 'ult', 'burnDur') } });
          explosionFx(w2, x, y, b.r, F, 0.75);
          w2.hitstop(0.02);
          sfx(w2, 'explosion', x, { vol: 0.7, pitch: 0.9 + Math.random() * 0.2 });
        } });
        d.falling.push({ x, y, t: 0, spin: Math.random() * TAU });
      }
      let j = 0;
      for (const f of d.falling) { f.t += dt; if (f.t < b.delay) d.falling[j++] = f; }
      d.falling.length = j;
    }, ground(e, ctx) {
      const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 3);
      ctx.save(); ctx.globalAlpha *= 0.55 * k; ctx.setLineDash([18, 14]); ctx.lineDashOffset = -e.t * 60;
      ctx.lineWidth = 4; ctx.strokeStyle = F.main;
      ctx.beginPath(); ctx.arc(cx, cy, b.area + b.r * 0.5, 0, TAU); ctx.stroke();
      ctx.restore();
    }, render(e, ctx) {
      ctx.save();
      for (const f of e.data.falling) {
        const k = f.t / b.delay, kk = k * k;
        const mx = f.x + (1 - kk) * 300, my = f.y - (1 - kk) * 780;
        ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
        ctx.strokeStyle = rgba(F.main, 0.35); ctx.lineWidth = 34;
        ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + 120, my - 300); ctx.stroke();
        ctx.strokeStyle = rgba(F.alt, 0.7); ctx.lineWidth = 14;
        ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + 70, my - 180); ctx.stroke();
        glow(ctx, mx, my, 80, F.main, 0.95);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#3a1a10'; ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(mx, my, 17, 14, f.spin + f.t * 6, 0, TAU); ctx.fill(); ctx.stroke();
        glow(ctx, mx, my, 26, F.core, 0.8);
      }
      ctx.restore();
    }, lights(e, L) {
      for (const f of e.data.falling) { const kk = (f.t / b.delay) ** 2; L.add(f.x + (1 - kk) * 300, f.y - (1 - kk) * 780, 200, { color: F.main, intensity: 0.8, glow: 0.5 }); }
      L.add(cx, cy, b.area * 1.1, { color: F.main, intensity: 0.25, glow: 0.2 });
    } });
  } },

  // ================================================================== Fen (Ranger)
  fen_basic: { cast(world, p, aim) {
    const b = S(p).basic, n = p.stats.projectiles || 1, F = p.hero.fx;
    fan(aim.angle, n, (n - 1) * TN('fen', 'basic', 'fanDeg') * DEG, (a) => shoot(world, p, a, { style: 'arrow', speed: b.speed, dmg: b.dmg, pierce: b.pierce, color: F.main, streak: F.alt,
      fletch: F.dark, glow: 0, life: b.range / b.speed, radius: TN('fen', 'basic', 'arrowR'), kind: 'phys', knockback: TN('fen', 'basic', 'knockback'), onHit: hitPop('#ffffff', 0.5) }));
    flash(world, p, aim.angle, F.alt, 0.55);
    sfx(world, 'arrow', p.x, { vol: 0.55, pitch: 0.95 + Math.random() * 0.15 });
  } },
  fen_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx, n = b.count + (p.stats.projectiles || 1) - 1;
    fan(aim.angle, n, b.spread * DEG * (n / b.count), (a) => shoot(world, p, a, { style: 'arrow', speed: b.speed, dmg: b.dmg, color: F.main, streak: F.main,
      fletch: F.dark, glow: 70, life: TN('fen', 'skill', 'life'), radius: TN('fen', 'skill', 'arrowR'), knockback: TN('fen', 'skill', 'knockback'), hitOpts: { isSkill: true }, onHit: hitPop(F.main, 0.7) }));
    flash(world, p, aim.angle, F.main, 1.3);
    world.camera.kick(-Math.cos(aim.angle), -Math.sin(aim.angle), 6);
    sfx(world, 'arrow', p.x); sfx(world, 'arrow', p.x, { pitch: 1.25 });
  } },
  fen_ult: { cast(world, p, aim) {
    const b = S(p).ult, F = p.hero.fx, c = reach(p, aim.x, aim.y, TN('fen', 'ult', 'reach'));
    const FALL = TN('fen', 'ult', 'fallTime');
    sfx(world, 'arrow', p.x, { pitch: 0.75 });
    // Fen looses a glowing arrow into the sky
    const m = handPos(p, -Math.PI / 2);
    spawnEffect(world, { x: m.x, y: m.y, life: 0.3, topLayer: true, render(e, ctx) {
      const k = e.t / 0.3, y0 = m.y - m.z - k * 900;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      ctx.strokeStyle = rgba(F.main, 0.8 * (1 - k)); ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(m.x, y0 + 160); ctx.lineTo(m.x, y0); ctx.stroke();
      glow(ctx, m.x, y0, 40, F.main, 0.9 * (1 - k));
      ctx.restore();
    } });
    spawnEffect(world, { x: c.x, y: c.y, life: b.dur + 0.75, topLayer: true, data: { next: TN('fen', 'ult', 'startDelay'), n: 0, arrows: [] }, update(e, w, dt) {
      const d = e.data;
      if (!p.downed && e.t < b.dur + 0.3) {
        const q = reach(p, p.aimX, p.aimY, TN('fen', 'ult', 'reach')), f = Math.min(1, dt * TN('fen', 'ult', 'followRate'));
        e.x += (q.x - e.x) * f; e.y += (q.y - e.y) * f;
      }
      d.next -= dt;
      while (d.n < b.count && d.next <= 0) {
        d.next += b.dur / b.count; d.n++;
        const q = pointIn(w, e.x, e.y, b.area, TN('fen', 'ult', 'snapChance'));
        d.arrows.push({ x: q.x, y: q.y, t: 0, hit: false, lean: (Math.random() - 0.5) * 0.4 });
      }
      let j = 0;
      for (const ar of d.arrows) {
        ar.t += dt;
        if (!ar.hit && ar.t >= FALL) {
          ar.hit = true;
          hitCircle(w, p, ar.x, ar.y, b.r, b.dmg, { isUlt: true, knockback: TN('fen', 'ult', 'knockback'), kind: 'phys' });
          w.particles.emit('spark', ar.x, ar.y - 6, { n: 3, color: F.main });
          if (Math.random() < 0.5) w.particles.emit('dust', ar.x, ar.y, { n: 1 });
          if (Math.random() < 0.3) sfx(w, 'arrow', ar.x, { vol: 0.3, pitch: 1.4 + Math.random() * 0.2 });
        }
        if (ar.t < FALL + 0.55) d.arrows[j++] = ar;
      }
      d.arrows.length = j;
    }, ground(e, ctx) {
      const k = Math.min(1, e.t * 5) * Math.min(1, (b.dur + 0.75 - e.t) * 3);
      zoneDisc(ctx, e.x, e.y, b.area, F.main, 0.85 * k, 4);
      runeRing(ctx, e.x, e.y, b.area - 16, e.t * 0.8, F.main, 0.7 * k, 12);
      ctx.save(); ctx.lineCap = 'round';
      for (const ar of e.data.arrows) {
        if (ar.t < FALL) continue;
        const a = Math.max(0, 1 - (ar.t - FALL) / 0.55);
        ctx.globalAlpha = a;
        ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(ar.x, ar.y); ctx.lineTo(ar.x + ar.lean * 30, ar.y - 26); ctx.stroke();
        ctx.strokeStyle = '#e8d2a6'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(ar.x, ar.y); ctx.lineTo(ar.x + ar.lean * 30, ar.y - 26); ctx.stroke();
        ctx.fillStyle = F.dark; ctx.fillRect(ar.x + ar.lean * 30 - 3, ar.y - 30, 6, 7);
      }
      ctx.restore();
    }, render(e, ctx) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (const ar of e.data.arrows) {
        if (ar.t >= FALL) continue;
        const k = ar.t / FALL, y = ar.y - (1 - k) * 340, x = ar.x + ar.lean * 30 * (1 - k);
        ctx.strokeStyle = rgba(F.alt, 0.35); ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(x, y - 110); ctx.lineTo(x, y); ctx.stroke();
        ctx.strokeStyle = rgba('#ffffff', 0.95); ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(x, y - 46); ctx.lineTo(x, y); ctx.stroke();
      }
      ctx.restore();
    }, lights(e, L) { L.add(e.x, e.y, b.area * 1.25, { color: F.main, intensity: 0.45, glow: 0.3 }); } });
  } },

  // ================================================================== Rosa (Cleric)
  rosa_basic: { cast(world, p, aim) {
    const b = S(p).basic, n = p.stats.projectiles || 1, F = p.hero.fx;
    fan(aim.angle, n, (n - 1) * TN('rosa', 'basic', 'fanDeg') * DEG, (a) => shoot(world, p, a, { style: 'holy', speed: b.speed, dmg: b.dmg, homing: b.homing, color: F.main, core: F.core,
      glow: 140, kind: 'holy', life: b.range / b.speed, radius: TN('rosa', 'basic', 'orbR'), onHit: hitPop(F.main, 0.8) }));
    flash(world, p, aim.angle, F.main, 0.8);
    sfx(world, 'holy', p.x, { vol: 0.35, pitch: 1.5 + Math.random() * 0.1 });
  } },
  rosa_skill: { cast(world, p) {
    const b = S(p).skill, F = p.hero.fx;
    for (const a of world.playersInRadius(p.x, p.y, b.r)) {
      heal(world, a, b.heal * powerCurve(p), p);   // V3: heals scale with M.ATK like damage
      if (a.sanity != null) a.sanity = Math.min(100, a.sanity + b.sanity);
      world.particles.burst('heal', a.x, a.y - 50, 10, { r: 24 });
      world.fx.ring(a.x, a.y, 8, 64, F.alt, 0.45, 5);
    }
    hitCircle(world, p, p.x, p.y, b.r, b.dmg, { kind: 'holy', isSkill: true, knockback: TN('rosa', 'skill', 'knockback') });
    world.fx.ring(p.x, p.y, 30, b.r, F.main, 0.5, 10);
    world.fx.ring(p.x, p.y, 10, b.r * 0.7, F.alt, 0.45, 5);
    world.fx.light(p.x, p.y - 40, b.r * 1.6, F.main, 0.5, 0.6);
    world.particles.burst('holy', p.x, p.y - 60, 12, { r: 30 });
    spawnEffect(world, { x: p.x, y: p.y, life: 0.55, ground(e, ctx) {
      const k = e.t / 0.55;
      zoneDisc(ctx, e.x, e.y, b.r * easeOutCubic(Math.min(1, k * 1.6)), F.main, 1 - k, 6);
    } });
    sfx(world, 'heal', p.x);
  } },
  rosa_ult: { cast(world, p) {
    const b = S(p).ult, F = p.hero.fx, x = p.x, y = p.y;
    const src = world.addLightSource({ x, y, r: b.r, life: b.dur, visual: false, color: F.main });
    sfx(world, 'holy', x, { pitch: 0.75 }); sfx(world, 'pray_done', x, { vol: 0.6 });
    world.fx.flashScreen('#fff2c0', 0.3, 0.15);
    world.fx.ring(x, y, 20, b.r, F.main, 0.5, 14);
    world.particles.burst('holy', x, y - 80, 30, { r: 50 });
    spawnEffect(world, { x, y, life: b.dur, data: { tick: 0 }, update(e, w, dt) {
      e.data.tick -= dt;
      if (e.data.tick <= 0) {
        e.data.tick += TN('rosa', 'ult', 'tick');
        for (const a of w.playersInRadius(x, y, b.r)) heal(w, a, b.hps * TN('rosa', 'ult', 'tick') * powerCurve(p), p);
        for (const en of w.enemiesInRadius(x, y, b.r)) applyStatus(en, { slow: { amt: b.slow, dur: TN('rosa', 'ult', 'slowDur') } });
      }
      if (Math.random() < dt * 26) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * b.r; w.particles.emit('holy', x + Math.cos(a) * r, y + Math.sin(a) * r, { n: 1, speed: 0.25 }); }
    }, end(e, w) { w.removeLightSource(src); w.fx.ring(x, y, b.r, b.r * 0.4, F.main, 0.4, 6); }, ground(e, ctx) {
      const k = Math.min(1, e.t * 4) * Math.min(1, (e.life - e.t) * 2);
      zoneDisc(ctx, x, y, b.r, F.main, k, 6);
      runeRing(ctx, x, y, b.r * 0.86, e.t * 0.6, F.main, 0.8 * k, 16);
      runeRing(ctx, x, y, b.r * 0.5, -e.t * 0.9, '#ffffff', 0.5 * k, 8);
    }, top(e, ctx) {
      const k = Math.min(1, e.t * 4) * Math.min(1, (e.life - e.t) * 2);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      // translucent dome
      ctx.fillStyle = rgba(F.main, 0.06 * k);
      ctx.beginPath(); ctx.ellipse(x, y, b.r, b.r * 0.95, 0, Math.PI, TAU); ctx.fill();
      ctx.strokeStyle = rgba('#fff6d0', 0.35 * k); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(x, y, b.r, b.r * 0.95, 0, Math.PI, TAU); ctx.stroke();
      ctx.strokeStyle = rgba('#fff6d0', 0.16 * k); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(x, y, b.r * 0.55, b.r * 0.95, 0, Math.PI, TAU); ctx.stroke();
      // pillar of light at the start
      const pk = Math.max(0, 1 - e.t / 0.8);
      if (pk > 0) { ctx.globalAlpha *= 0.8 * pk; ctx.drawImage(glowSprite('#fff2b8'), x - 70 * pk, y - 900, 140 * pk, 960); }
      ctx.restore();
    }, lights(e, L) { L.add(x, y - 20, b.r * 1.25, { color: F.main, intensity: 0.85 * Math.min(1, (e.life - e.t) * 2), soft: 0.5, glow: 0.22 }); } });
  } },

  // ================================================================== Yuki (Frost witch)
  yuki_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, n = b.count + (p.stats.projectiles || 1) - 1;
    const pop = hitPop(F.main, 0.55);
    fan(aim.angle, n, b.spread * DEG * (n / b.count), (a) => shoot(world, p, a, { style: 'shard', speed: b.speed, dmg: b.dmg, color: F.main, glow: 70, kind: 'ice',
      life: b.range / b.speed, radius: TN('yuki', 'basic', 'shardR'), onHit(w, t, pr) { if (rng.chance(b.chillChance)) applyStatus(t, { chill: b.chill }); pop(w, t, pr); } }));
    flash(world, p, aim.angle, F.main, 0.85);
    sfx(world, 'ice', p.x, { vol: 0.4, pitch: 1.3 + Math.random() * 0.15 });
  } },
  yuki_skill: { cast(world, p) {
    const b = S(p).skill, F = p.hero.fx, x = p.x, y = p.y;
    const hs = hitCircle(world, p, x, y, b.r, b.dmg, { kind: 'ice', freeze: b.freeze, isSkill: true, knockback: TN('yuki', 'skill', 'knockback') });
    world.fx.ring(x, y, 20, b.r, F.main, 0.4, 14);
    world.fx.ring(x, y, 10, b.r * 0.8, '#ffffff', 0.3, 5);
    world.fx.decal(x, y, b.r * 0.9, 'rgba(160,225,255,0.2)', 3.5);
    world.fx.light(x, y - 30, b.r * 2.3, F.main, 0.5, 1);
    world.particles.burst('ice', x, y - 30, 32, { r: 40, speed: 1.3 });
    world.shake(6 + Math.min(6, hs.length), 0.22);
    if (hs.length) world.hitstop(0.04);
    const spikes = [];
    for (let i = 0; i < 16; i++) spikes.push({ a: (i / 16) * TAU + rng.range(-0.1, 0.1), l: rng.range(0.75, 1.0), w: rng.range(8, 13) });
    spawnEffect(world, { x, y, life: 0.95, sortBias: 2, render(e, ctx) {
      const k = e.t / 0.95, grow = easeOutCubic(Math.min(1, k * 5)), fade = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      ctx.save(); ctx.globalAlpha *= fade; ctx.lineJoin = 'round';
      for (const s of spikes) {
        const r0 = b.r * 0.42, r1 = b.r * s.l * (0.45 + 0.55 * grow), ca = Math.cos(s.a), sa = Math.sin(s.a);
        const bx = x + ca * r1, by = y + sa * r1 * 0.8, ht = 44 * s.l * grow;
        ctx.beginPath();
        ctx.moveTo(x + ca * r0 - sa * s.w, y + sa * r0 * 0.8 + ca * s.w * 0.6);
        ctx.lineTo(bx, by - ht);
        ctx.lineTo(x + ca * r0 + sa * s.w, y + sa * r0 * 0.8 - ca * s.w * 0.6);
        ctx.closePath();
        ctx.fillStyle = 'rgba(214,246,255,0.85)'; ctx.fill();
        ctx.strokeStyle = 'rgba(60,150,220,0.9)'; ctx.lineWidth = 2; ctx.stroke();
      }
      ctx.restore();
    } });
    sfx(world, 'ice', x, { pitch: 0.7 }); sfx(world, 'hit_heavy', x, { vol: 0.4, pitch: 1.4 });
  } },
  yuki_ult: { cast(world, p, aim) {
    const b = S(p).ult, F = p.hero.fx, c = reach(p, aim.x, aim.y, TN('yuki', 'ult', 'reach')), x = c.x, y = c.y;
    sfx(world, 'ice', x, { pitch: 0.55 });
    world.fx.ring(x, y, b.r * 0.3, b.r, F.main, 0.4, 10);
    const flakes = [];
    for (let i = 0; i < 26; i++) flakes.push({ a: rng.range(0, TAU), r: Math.sqrt(rng.next()) * b.r, h: rng.range(20, 160), sp: rng.range(1.2, 2.6) });
    spawnEffect(world, { x, y, life: b.dur, topLayer: true, data: { tick: 0, chunk: 0.3, chunks: [] }, update(e, w, dt) {
      const d = e.data;
      d.tick -= dt;
      if (d.tick <= 0) { d.tick += b.tick; hitCircle(w, p, x, y, b.r, b.dmg, { kind: 'ice', slow: { amt: b.slow, dur: TN('yuki', 'ult', 'slowDur') }, isUlt: true, noFx: true, silent: true }); }
      d.chunk -= dt;
      if (d.chunk <= 0 && e.t < b.dur - 0.4) { d.chunk = rng.range(0.12, 0.28); const q = pointIn(w, x, y, b.r * 0.9, 0.3); d.chunks.push({ x: q.x, y: q.y, t: 0 }); }
      let j = 0;
      for (const ch of d.chunks) { ch.t += dt; if (ch.t >= 0.22 && !ch.hit) { ch.hit = true; w.particles.burst('ice', ch.x, ch.y - 8, 5, { r: 8 }); } if (ch.t < 0.24) d.chunks[j++] = ch; }
      d.chunks.length = j;
      if (Math.random() < dt * 8) sfx(w, 'ice', x, { vol: 0.18, pitch: 1.6 + Math.random() * 0.4 });
    }, ground(e, ctx) {
      const k = Math.min(1, e.t * 4) * Math.min(1, (e.life - e.t) * 2);
      zoneDisc(ctx, x, y, b.r, F.main, k, 5);
      runeRing(ctx, x, y, b.r * 0.9, -e.t * 0.7, '#e8fbff', 0.55 * k, 18);
    }, render(e, ctx) {
      const k = Math.min(1, e.t * 4) * Math.min(1, (e.life - e.t) * 2);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (const f of flakes) {
        const a = f.a + e.t * f.sp, px = x + Math.cos(a) * f.r, py = y + Math.sin(a) * f.r * 0.85 - f.h;
        ctx.strokeStyle = rgba('#e8fbff', 0.6 * k); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - Math.sin(a) * 26, py + Math.cos(a) * 14 + 6); ctx.stroke();
      }
      for (const ch of e.data.chunks) {
        const q = ch.t / 0.22, cy = ch.y - (1 - Math.min(1, q)) * 420;
        ctx.strokeStyle = rgba(F.main, 0.5); ctx.lineWidth = 8;
        ctx.beginPath(); ctx.moveTo(ch.x, cy - 70); ctx.lineTo(ch.x, cy); ctx.stroke();
        glow(ctx, ch.x, cy, 22, F.alt, 0.8);
      }
      ctx.restore();
    }, lights(e, L) { L.add(x, y - 20, b.r * 1.35, { color: F.main, intensity: 0.7 * Math.min(1, (e.life - e.t) * 2), glow: 0.45 }); } });
  } },

  // ================================================================== Gus (Bard)
  gus_basic: { cast(world, p, aim) {
    const b = S(p).basic, k = p.stats.arc || 1, F = p.hero.fx;
    const arc = b.arc * DEG * k, range = b.range * k;
    const hits = hitArc(world, p, p.x, p.y, aim.angle, arc, range, b.dmg, { knockback: b.knockback, kind: 'sound' });
    coneWaveFx(world, p.x + Math.cos(aim.angle) * 10, chestY(p) + 6, aim.angle, arc, range, F.main, F.alt);
    world.particles.burst('note', p.x + Math.cos(aim.angle) * 50, chestY(p) - 10, 2, { r: 14 });
    if (hits.length) world.camera.kick(Math.cos(aim.angle), Math.sin(aim.angle), 3);
    sfx(world, 'lute', p.x, { vol: 0.6, pitch: [1, 1.12, 1.26, 1.5][(p._note = ((p._note || 0) + 1) % 4)] });
  } },
  gus_skill: { cast(world, p) {
    const b = S(p).skill, F = p.hero.fx;
    for (const a of world.playersInRadius(p.x, p.y, b.r)) {
      buff(world, a, 'aspd', b.aspd, b.dur, 'ASPD', F.main);
      buff(world, a, 'speed', b.spd, b.dur, null);
      heal(world, a, b.heal * powerCurve(p), p);
      world.particles.burst('note', a.x, a.y - a.height - 10, 3, { r: 20 });
      world.fx.ring(a.x, a.y, 10, 70, F.main, 0.4, 5);
    }
    world.fx.ring(p.x, p.y, 30, b.r, F.main, 0.55, 9);
    world.fx.ring(p.x, p.y, 20, b.r * 0.7, F.alt, 0.5, 5);
    world.fx.light(p.x, p.y - 40, b.r * 1.4, F.main, 0.5, 0.9);
    sfx(world, 'lute', p.x); sfx(world, 'level_up', p.x, { vol: 0.5 });
  } },
  gus_ult: { cast(world, p) {
    const b = S(p).ult, F = p.hero.fx;
    for (const a of world.players) if (!a.downed && !a.dead) buff(world, a, 'dmg', b.buff, b.buffDur, 'ATK', '#ff8a5a');
    world.fx.flashScreen(F.main, 0.2, 0.1);
    spawnEffect(world, { x: p.x, y: p.y, life: b.waves * b.gap + 0.1, data: { n: 0, next: 0 }, update(e, w, dt) {
      const d = e.data;
      d.next -= dt;
      if (d.n < b.waves && d.next <= 0 && !p.downed) {
        d.next += b.gap; d.n++;
        const hs = hitCircle(w, p, p.x, p.y, b.r, b.dmg, { kind: 'sound', stun: b.stun, knockback: TN('gus', 'ult', 'knockback'), isUlt: true, heavy: d.n === b.waves });
        w.fx.ring(p.x, p.y, 40, b.r, F.main, 0.45, 18);
        w.fx.ring(p.x, p.y, 20, b.r * 0.82, F.alt, 0.4, 8);
        w.fx.light(p.x, p.y - 30, b.r * 1.5, F.main, 0.35, 0.9);
        w.particles.burst('note', p.x, p.y - p.height, 5, { r: 50 });
        w.shake(5 + d.n * 2 + Math.min(4, hs.length), 0.22);
        sfx(w, 'lute', p.x, { pitch: 0.8 + d.n * 0.22 }); sfx(w, 'hit_heavy', p.x, { vol: 0.4 });
      }
    } });
  } },
};

// V2 heroes (Brakka, Lisa (id sera), Garrick) live in abilities_v2.js
Object.assign(ABILITIES, ABILITIES_V2);
// V4 hero (Sora) lives in abilities_v4.js
Object.assign(ABILITIES, ABILITIES_V4);
// V5 heroes: Thorgar, Rei, Milo
Object.assign(ABILITIES, ABILITIES_V5);
// V5.1 hero: Liu Bei (Battle Pass)
Object.assign(ABILITIES, ABILITIES_V51);
Object.assign(ABILITIES, ABILITIES_V7);
// V8: 18 Explore heroes (abilities_v8/<group>.js)
Object.assign(ABILITIES, ABILITIES_V8);
// V10: Zhao Yun (abilities_v10.js)
Object.assign(ABILITIES, ABILITIES_V10);
// V10: elf archmages Sumi + Solenne (abilities_elves.js)
Object.assign(ABILITIES, ABILITIES_ELVES);
// V10: orb-mage elves Invo + Zenvoker (abilities_invo_zen.js)
Object.assign(ABILITIES, ABILITIES_INVO_ZEN);
// V10: Brynn the Feather Squire (abilities_brynn.js)
Object.assign(ABILITIES, ABILITIES_BRYNN);
// V10: Raija the Thunder Princess (abilities_raija.js)
Object.assign(ABILITIES, ABILITIES_RAIJA);
// V10: Ayame the Venom Kunoichi (abilities_ayame.js)
Object.assign(ABILITIES, ABILITIES_AYAME);
// V10: Tobin the Brass Bolt Tinker (abilities_tobin.js)
Object.assign(ABILITIES, ABILITIES_TOBIN);
// V10: Barley the Harvest Peddler (abilities_barley.js)
Object.assign(ABILITIES, ABILITIES_BARLEY);
// V10: Nils the Snowfield Peddler (abilities_nils.js)
Object.assign(ABILITIES, ABILITIES_NILS);
// V10: Oren the Hush Friar (abilities_oren.js)
Object.assign(ABILITIES, ABILITIES_OREN);
// V10: Aurel the Golden Halo (abilities_aurel.js)
Object.assign(ABILITIES, ABILITIES_AUREL);
// V10: Corin the Shell Pilgrim + Celine the Dawn Sister (abilities_corin.js / abilities_celine.js)
Object.assign(ABILITIES, ABILITIES_CORIN, ABILITIES_CELINE);
// MAIN JOB #1: Swordman (abilities_swordman.js)
Object.assign(ABILITIES, ABILITIES_SWORDMAN);
// MAIN JOB #2: THIEF (abilities_thief.js)
Object.assign(ABILITIES, ABILITIES_THIEF);
// MAIN JOB #3: MAGE Flame + Frost (abilities_mage.js)
Object.assign(ABILITIES, ABILITIES_MAGE);
// MAIN JOB #4: ACOLYTE Grace + Ward (abilities_acolyte_job.js)
Object.assign(ABILITIES, ABILITIES_ACOLYTE_JOB);
// MAIN JOB #5: ARCHER (abilities_archer_job.js)
Object.assign(ABILITIES, ABILITIES_ARCHER_JOB);
// MyTeam Warlords MAIN JOB: GUNNER (abilities_gunner_job.js)
Object.assign(ABILITIES, ABILITIES_GUNNER_JOB);
// MyTeam Warlords MAIN JOB: BOMBER (abilities_bomber_job.js)
Object.assign(ABILITIES, ABILITIES_BOMBER_JOB);
// C009 JIANG WEI (abilities_jiangwei.js)
Object.assign(ABILITIES, ABILITIES_JIANGWEI);
// C013 DIAN WEI (abilities_dianwei.js)
Object.assign(ABILITIES, ABILITIES_DIANWEI);
// C012 XU ZHU (abilities_xuzhu.js)
Object.assign(ABILITIES, ABILITIES_XUZHU);
// C114 GONGSUN KANG (abilities_gongsunkang.js)
Object.assign(ABILITIES, ABILITIES_GONGSUNKANG);
// C014 XIAHOU YUAN (abilities_xiahouyuan.js)
Object.assign(ABILITIES, ABILITIES_XIAHOUYUAN);
// C113 HAN SUI (abilities_hansui.js)
Object.assign(ABILITIES, ABILITIES_HANSUI);
// C115 YUAN TAN (abilities_yuantan.js)
Object.assign(ABILITIES, ABILITIES_YUANTAN);
// C150 HUO JUN (abilities_huojun.js)
Object.assign(ABILITIES, ABILITIES_HUOJUN);
// C015 XU HUANG (abilities_xuhuang.js)
Object.assign(ABILITIES, ABILITIES_XUHUANG);
// C016 ZHANG LIAO + C109 JI LING (abilities_zhangliao.js, abilities_jiling.js)
Object.assign(ABILITIES, ABILITIES_SNOWJADE, ABILITIES_IRONBLOOM, ABILITIES_CAMPNPC, ABILITIES_PIP, ABILITIES_SEERA, ABILITIES_ZHANGLIAO, ABILITIES_JILING, ABILITIES_GONGSUNDU, ABILITIES_GUOJIA, ABILITIES_XIAHOUDUN, ABILITIES_GONGSUNGONG, ABILITIES_CHENDENG, ABILITIES_SIMAYI, ABILITIES_ZHUGEJIN, ABILITIES_SUNQUAN, ABILITIES_ZHOUTAI, ABILITIES_GANNING, ABILITIES_TAISHICI, ABILITIES_SUNCE, ABILITIES_CAOHONG, ABILITIES_LUMENG, ABILITIES_CAIMAO, ABILITIES_GONGSUNXI, ABILITIES_SUNJIAN, ABILITIES_LUXUN, ABILITIES_LINGTONG, ABILITIES_ZHOUYU, ABILITIES_ZHUJUN, ABILITIES_DINGYUAN, ABILITIES_LUBU2, ABILITIES_YUANSHU, ABILITIES_YUANSHAO, ABILITIES_YUEJIN, ABILITIES_ZHUGEKE, ABILITIES_DONGZHUO, ABILITIES_ZHANGHE, ABILITIES_YANGANG, ABILITIES_GONGSUNZAN, ABILITIES_YANLIANG, ABILITIES_GONGSUNFAN, ABILITIES_ZHANGBAO2, ABILITIES_GUANXING, ABILITIES_WENCHOU, ABILITIES_HANDANG, ABILITIES_MENGHUO, ABILITIES_CHENGONG, ABILITIES_XUSHU, ABILITIES_MASU, ABILITIES_MALIANG, ABILITIES_ZHOUCANG, ABILITIES_GUANPING, ABILITIES_SHAMOKE, ABILITIES_MADAI, ABILITIES_YANYAN, ABILITIES_CAOPI, ABILITIES_CAOZHI, ABILITIES_JIAXU, ABILITIES_PANGDE, ABILITIES_ZUMAO, ABILITIES_XUSHENG, ABILITIES_CHENGPU, ABILITIES_HUANGGAI, ABILITIES_CHENWU, ABILITIES_WANGKUANG, ABILITIES_LUZHI, ABILITIES_YUSHE, ABILITIES_YUANSHANG, ABILITIES_YUSHE2, ABILITIES_DINGFENG, ABILITIES_MAWAN, ABILITIES_DENGAI, ABILITIES_HUAXIONG, ABILITIES_ZANGBA, ABILITIES_LIDIAN, ABILITIES_XIAHOUBA, ABILITIES_LIUPI, ABILITIES_PEIYUANSHAO, ABILITIES_MATENG, ABILITIES_GAOSHUN, ABILITIES_ZHANGJI, ABILITIES_XUNYU, ABILITIES_FAZHENG, ABILITIES_LUSU, ABILITIES_CHENGYU, ABILITIES_MAXIU, ABILITIES_HUANGFUSONG, ABILITIES_LIJUE, ABILITIES_GUOSI, ABILITIES_LIRU, ABILITIES_ZOUJING, ABILITIES_TAOQIAN, ABILITIES_DONGTUNA, ABILITIES_MULU, ABILITIES_MENGJIE, ABILITIES_LIUBIAO, ABILITIES_WANGYUN, ABILITIES_SHENPEI, ABILITIES_SUNQIAN, ABILITIES_ZHONGHUI, ABILITIES_HEJIN, ABILITIES_ZHANGMIAO, ABILITIES_KONGRONG, ABILITIES_AKRIFLE);   // + C149 Kong Rong, C142 Zhang Miao, C135 He Jin, C121 Zhong Hui, C136 Sun Qian, C134 Shen Pei, C128 Wang Yun, C107 Liu Biao, C137 Meng Jie, C102 King Mulu, C106 Dong Tuna, C119 Tao Qian, C129 Zou Jing, C088 Li Ru, C086 Li Jue, C087 Guo Si, C083 Huangfu Song, C068 Xun Yu, C103 Fa Zheng, C071 Lu Su, C104 Cheng Yu, C132 Ma Xiu; + C145 Zhang Ji; + C112 Gao Shun; + C085 Ma Teng; + C130 Pei Yuanshao; + C147 Liu Pi; + C148 Xiahou Ba; + C144 Li Dian; + C118 Zang Ba; + C084 Hua Xiong; + C069 Deng Ai; + C131 Ma Wan; + C079 Ding Feng; + C146 Yu She (2); + C110 Yu She, C117 Yuan Shang; + C081 Lu Zhi; + C105 Wang Kuang; + C080 Chen Wu; + C077 Huang Gai; + C076 Cheng Pu; + C078 Xu Sheng; + C074 Zu Mao; + C066 Pang De; + C064 Jia Xu; + C063 Cao Zhi; + C062 Cao Pi; + C060 Yan Yan; + C057 Ma Dai; + C056 Sha Moke; + C055 Guan Ping; + C054 Zhou Cang; + C053 Ma Liang; + C052 Ma Su; + C051 Xu Shu; + C039 Chen Gong; + C038 Meng Huo; + C075 Han Dang; + C037 Wen Chou; + C058 Guan Xing; + C059 Zhang Bao; + C125 Gongsun Fan; + C036 Yan Liang; + C035 Gongsun Zan; + C133 Yan Gang; + C061 Dong Zhuo, C034 Zhang He; + C067 Yue Jin, C141 Zhuge Ke; + C033 Yuan Shao; + C032 Yuan Shu; + C031 Lu Bu; + C111 Ding Yuan; + C082 Zhu Jun; + C029 Zhou Yu; + C028 Ling Tong; + C030 Lu Xun; + C026 Lu Meng, C120 Cai Mao, C126 Gongsun Xi, C027 Sun Jian; + C022 Gan Ning, C024 Taishi Ci, C025 Sun Ce, C065 Cao Hong; + C124 Gongsun Du, C019 Guo Jia, C018 Xiahou Dun, C122 Gongsun Gong, C138 Chen Deng, C020 Sima Yi, C072 Zhuge Jin, C021 Sun Quan, C023 Zhou Tai
Object.assign(ABILITIES, ABILITIES_GUANHAI, ABILITIES_DENGMAO, ABILITIES_ZHANGJIAO, ABILITIES_ZHANGBAO, ABILITIES_ZHANGLIANG, ABILITIES_LIAOHUA, ABILITIES_YUJIN, ABILITIES_JIANGQIN, ABILITIES_DONGMIN, ABILITIES_CAOREN, ABILITIES_HEYI, ABILITIES_GONGSUNYUAN, ABILITIES_MENGYOU, ABILITIES_YUANXI);   // C139 Guan Hai, C143 Deng Mao
// C011 CAO CAO (abilities_caocao.js)
Object.assign(ABILITIES, ABILITIES_CAOCAO);
// C010 WEI YAN (abilities_weiyan.js)
Object.assign(ABILITIES, ABILITIES_WEIYAN);
// MyTeam Warlords MAIN JOB: SPEARMAN (abilities_spear_job.js)
Object.assign(ABILITIES, ABILITIES_SPEAR_JOB);
// MyTeam Warlords MAIN JOB: SWORD + SHIELD (abilities_shield_job.js)
Object.assign(ABILITIES, ABILITIES_SHIELD_JOB);
// MAIN JOB #6: MERCHANT (abilities_merchant_job.js)
Object.assign(ABILITIES, ABILITIES_MERCHANT_JOB);
// STORY heroes: Sergeant Odo + Nell (abilities_story_heroes.js)
Object.assign(ABILITIES, ABILITIES_STORY_HEROES);
Object.assign(ABILITIES, ABILITIES_LUBU);   // Lu Bu: Sky Halberd / Sky-Splitting Halberd / Red Hare
Object.assign(ABILITIES, ABILITIES_TP_XM);   // STORY heroes Tie Ping + Xue Ming (abilities_tp_xm.js)
Object.assign(ABILITIES, ABILITIES_GYP);   // C041 Guan Yinping (abilities_gyp.js)
Object.assign(ABILITIES, ABILITIES_ZHENJI);   // C044 Zhen Ji (abilities_zhenji.js)
Object.assign(ABILITIES, ABILITIES_ZHURONG);   // C043 Lady Zhurong (abilities_zhurong.js)
Object.assign(ABILITIES, ABILITIES_HYY);   // C042 Huang Yueying (abilities_hyy.js)
Object.assign(ABILITIES, ABILITIES_CAIWENJI);   // C045 Cai Wenji (abilities_caiwenji.js)
Object.assign(ABILITIES, ABILITIES_DAQIAO);   // C046 Da Qiao (abilities_daqiao.js)
Object.assign(ABILITIES, ABILITIES_SSX);   // C048 Sun Shangxiang (abilities_ssx.js)
Object.assign(ABILITIES, ABILITIES_XIAOQIAO);   // C047 Xiao Qiao (abilities_xiaoqiao.js)
Object.assign(ABILITIES, ABILITIES_DIAOCHAN);   // C050 Diao Chan (abilities_diaochan.js)
Object.assign(ABILITIES, ABILITIES_HUATUO);   // C099 Hua Tuo (abilities_huatuo.js)
Object.assign(ABILITIES, ABILITIES_LULINGQI);   // C049 Lu Lingqi (abilities_lulingqi.js)
Object.assign(ABILITIES, ABILITIES_LADYMI);   // C091 Lady Mi (abilities_ladymi.js)
Object.assign(ABILITIES, ABILITIES_WUGUOTAI);   // C092 Lady Wu (abilities_wuguotai.js)
Object.assign(ABILITIES, ABILITIES_XINGCAI);   // C096 Zhang Xingcai (abilities_xingcai.js)
Object.assign(ABILITIES, ABILITIES_ZHANGSHIPING);   // C097 Zhang Shiping (abilities_zhangshiping.js)
Object.assign(ABILITIES, ABILITIES_SIMAHUI);   // C098 Sima Hui (abilities_simahui.js)
Object.assign(ABILITIES, ABILITIES_CUIZHOUPING);   // C100 Cui Zhouping (abilities_cuizhouping.js)
Object.assign(ABILITIES, ABILITIES_DUFUREN);   // C093 Lady Du (abilities_dufuren.js)
Object.assign(ABILITIES, ABILITIES_BIANSHI);   // C094 Lady Bian (abilities_bianshi.js)
Object.assign(ABILITIES, ABILITIES_CAIFUREN);   // C095 Lady Cai (abilities_caifuren.js)
Object.assign(ABILITIES, ABILITIES_BITMON);   // b001..b020 Bitmon (abilities_bitmon.js)

/** Area radius of a hero's targeted ult (for wind-up telegraphs / bots). */
export function ultArea(hero) {
  const u = hero && hero.stats && hero.stats.ult;
  if (!u) return 0;
  return u.area ? u.area + (u.r || 0) * 0.5 : u.r || 0;
}
