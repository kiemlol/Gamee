// NEW-ADVENTURER TUTORIAL (logic; the screens are scenes/tutorial.js). Flow for a NEW adventurer:
//   title > New Adventurer > intro_modern (zapped into the Book) > tutorial > camp hub
//   meet Milo > NAME entry (validateName) > Bruno the blacksmith > JOB select (JOBS, one job, male / female look) >
//   Bruno's gift weapon (equipped) > goblin warning, Milo volunteers > BATTLE tutorial in Whisperwood (room node type
//   'tutorial', TutorialObjective: move > attack > skill > ult > a few weak goblins, Milo fights along) > Margaret +
//   Neko say thanks > STARTER PACK > camp with Milo as partner (profile.partner: first in the camp, CPU ally in the
//   first adventure lobby).
// Save: profile.tutorial = {v, step: 'smith'|'job'|'gift'|'battle'|'thanks'|'reward'|'done', job, gender, heroId, look,
//   weaponUid, rewards (starter pack granted once), skipped}. No profile exists before the name is confirmed, so quitting
//   before that simply starts over; afterwards the camp (installTutorial hub gate) resumes at the saved step.
//   Old saves have no profile.tutorial and are never sent through it.
// Debug: ?scene=tutorial [&tutstep=meet|name|smith|job|gift|battle|thanks|reward|guide|guideadv &tutjob=mage &tutgender=f &profile=Nok]
//        ?tutorial=0 = the old name + hero form for new adventurers (profile.js).
// Job mapping (JOBS): a job is shown when its hero id exists in data/heroes.js; looks come from HEROES[id].looks
//   (game/looks.js). Jobs that are not installed yet show as "Coming soon" and cannot be picked.
import { HEROES, CLASSES } from '../data/heroes.js';
import { COMBAT } from '../data/config.js';
import { ALL_ENEMIES } from '../data/enemies.js';
import { STARTER_WEAPON, CLASS_STARTER, CLASS_ARMOR, rollEquipment, canEquip } from '../data/items.js';
import { Objective, registerObjective } from './objectives.js';
import { newRun, makeNode } from './run.js';
import { canNewAdventurer, NO_START_ITEMS, activeProfile, createProfile, heroBuild, heroData, storeEntry, profiles, setActive, MAX_PROFILES, MAX_NAME, sanitizeName, fixJob, jobHeroOf, NEW_PROFILE_THEME, addHeroExp, heroExpToNext } from './profile.js';
import { setLocalOwner } from './hero_names.js';
import { installGuide, startGuide } from './guide.js';
import * as GUIDE_API from './guide.js';   // guided MyBook + first adventure after the tutorial   // job hero shown with the owner's name
import { grantLoot, equipItem, itemByUid } from './inventory.js';
import { setLook, looksOf } from './looks.js';
import { rollTraits } from '../mtw/recruit.js';   // MyTeam Warlords: random traits for the main hero too
import { DUMMY_ID } from './training.js';   // registers the wooden Training Dummy enemy
import { input } from '../core/input.js';
import { W, H } from '../core/engine.js';
import { text, glow, roundRect, panel, measure } from '../core/render.js';
import { drawKeys, keysWidth, chunky } from '../scenes/screens_ui.js';
import { say } from '../core/i18n.js';

export const TUT_STEPS = ['smith', 'job', 'gift', 'battle', 'thanks', 'reward', 'done'];
export const PARTNER = 'milo';

// ------------------------------------------------------------------ jobs (main jobs: one hero id per look)
/** The starting jobs. male / female: candidate hero ids (first one installed wins) + wanted look id.
 *  MyTeam Warlords (user 2026-10-23): 8 jobs, code = the Job code in data/source/HeroID.xlsx (src/mtw/jobs.js).
 *  The old Acolyte job is replaced by the Bomber (BM, throws bombs at mid range).
 *  Every job now has its job hero (Spearman SP, Bomber BM and Gunner GU added 2026-10-23). Guardian SH (sword + shield)
 *  added 2026-10-23; the Merchant moved from SH to MC. */
export const JOBS = [
  { id: 'swordman', num: 1, cls: 'swordman', code: 'SW', name: 'Swordman', male: { heroes: ['swordman'], look: 'default' }, female: { heroes: ['swordman'], look: 'f' } },
  { id: 'shieldman', num: 2, cls: 'shieldman', code: 'SH', name: 'Guardian', male: { heroes: ['shieldman'], look: 'default' }, female: { heroes: ['shieldman'], look: 'f' } },   // girl look 'f' = Turtle Lass (2026-10-23)
  { id: 'spearman', num: 3, cls: 'spearman', code: 'SP', name: 'Spearman', male: { heroes: ['spearman'], look: 'default' }, female: { heroes: ['spearman'], look: 'f' } },
  { id: 'archer', num: 4, cls: 'archer', code: 'AC', name: 'Archer', male: { heroes: ['archer', 'archerjob', 'archer_job'], look: 'default' }, female: { heroes: ['archer', 'archerjob', 'archer_job'], look: 'f' } },
  { id: 'thief', num: 5, cls: 'thief', code: 'AS', name: 'Thief', male: { heroes: ['thief'], look: 'default' }, female: { heroes: ['thief'], look: 'f' } },
  { id: 'mage', num: 6, cls: 'mage', code: 'AD', name: 'Mage', male: { heroes: ['magefire'], look: 'default' }, female: { heroes: ['mageice'], look: 'default' } },
  { id: 'merchant', num: 7, cls: 'merchant', code: 'MC', name: 'Merchant', male: { heroes: ['merchant', 'merchantjob', 'merchant_job'], look: 'default' }, female: { heroes: ['merchant', 'merchantjob', 'merchant_job'], look: 'f' } },
  { id: 'bomber', num: 8, cls: 'bomber', code: 'BM', name: 'Bomber', male: { heroes: ['bomber'], look: 'default' }, female: { heroes: ['bomber'], look: 'f' } },
  { id: 'gunner', num: 9, cls: 'gunner', code: 'GU', name: 'Gunner', male: { heroes: ['gunner'], look: 'default' }, female: { heroes: ['gunner'], look: 'f' } },
];
export const JOB_BY_ID = Object.fromEntries(JOBS.map((j) => [j.id, j]));
/** A main-job hero not listed above (a new id): class match + title 'Main Job'. */
function mainJobHeroOf(cls) {
  for (const id in HEROES) { const h = HEROES[id]; if (h && h.class === cls && /main job/i.test(String(h.title || ''))) return id; }
  return null;
}
/** {heroId, look, ok} for one gender of a job (ok false = not installed yet). */
export function resolveLook(job, gender) {
  const j = typeof job === 'string' ? JOB_BY_ID[job] : job;
  if (!j) return { heroId: null, look: 'default', ok: false };
  const want = gender === 'f' ? j.female : j.male;
  let heroId = want.heroes.find((id) => HEROES[id]) || null;
  if (!heroId) heroId = mainJobHeroOf(j.cls);
  if (!heroId) return { heroId: null, look: want.look, ok: false };
  const L = looksOf(heroId);
  let look = 'default';
  if (want.look !== 'default') {
    if (L.some((l) => l.id === want.look)) look = want.look;
    else if (L.length > 1) look = L[1].id;   // a girl look under another id
    else {
      // the female hero is a separate id that is not here yet: only fine when it is not the male hero again
      const male = j.male.heroes.find((id) => HEROES[id]) || mainJobHeroOf(j.cls);
      if (gender === 'f' && heroId === male) return { heroId: null, look: want.look, ok: false };
    }
  }
  return { heroId, look, ok: true };
}
/** Every job with both looks resolved: [{...job, m: {heroId, look, ok}, f: {...}, available}] */
export function jobOptions() {
  return JOBS.map((j) => { const m = resolveLook(j, 'm'), f = resolveLook(j, 'f'); return Object.assign({}, j, { m, f, available: m.ok || f.ok }); });
}
/** Job id of a hero id (main jobs only), or null. */
export function jobOfHero(heroId) {
  for (const j of JOBS) for (const g of ['m', 'f']) { const r = resolveLook(j, g); if (r.ok && r.heroId === heroId) return j.id; }
  return null;
}

// ------------------------------------------------------------------ name validation
export const NAME_MIN = 2;
const isThaiMark = (c) => c === 0x0e31 || (c >= 0x0e34 && c <= 0x0e3a) || (c >= 0x0e47 && c <= 0x0e4e);
// control / invisible / bidi / format characters
const BAD_CTRL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff\ufff9-\ufffb]/;
// allowed: Latin letters (+ accented), digits, Thai, space and - _ . '
const ALLOWED = /^[A-Za-z0-9À-ÖØ-öø-ɏก-ฺเ-๎๐-๙ \-_.']+$/;
const LETTER = /[A-Za-zÀ-ÖØ-öø-ɏก-ฮ]/;
const RUDE_EN = ['fuck', 'fuk', 'shit', 'bitch', 'cunt', 'nigg', 'fagg', 'whore', 'slut', 'rape', 'penis', 'vagina', 'asshole', 'dickhead', 'bastard', 'porn', 'hitler', 'nazi'];
const RUDE_TH = ['เหี้ย', 'ควย', 'เย็ด', 'สัส', 'สัตว์นรก', 'อีดอก', 'ส้นตีน', 'หน้าหี', 'แตด', 'กะหรี่', 'ร่าน', 'จู๋', 'มึง'];
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' };
/** NPCs of the camp: a new adventurer cannot take their names. */
export const NPC_NAMES = ['milo', 'bruno', 'neko', 'margaret', 'pip'];
/** Speech for each name problem (Milo says it; Thai in i18n/th_tutorial.js). */
export const NAME_ERROR_LINES = {
  empty: 'Hm? You have to tell me something!',
  short: 'That is a bit short. At least 2 letters, please!',
  long: 'Whoa, that is long! 14 letters at most.',
  chars: 'I cannot write some of those symbols. Letters and numbers only!',
  letters: 'A name needs some letters in it!',
  spam: 'Was that a sneeze? Try a real name!',
  rude: 'Whoa! Pip is blushing. Pick a nicer name, please.',
  npc: 'Hey, that name is already taken around here. Pick your own!',
  taken: 'Another adventurer at this camp already uses that name.',
};
/**
 * Validate a typed name. -> {ok, name (clean), error: null | 'empty'|'short'|'long'|'chars'|'letters'|'spam'|'rude'|'npc'|'taken'}
 * Rules: NFC; tabs / newlines count as spaces; any other control, invisible or bidi character -> 'chars'; trimmed,
 * inner spaces collapsed; empty / whitespace-only -> 'empty'; 2..14 characters (Thai vowel / tone marks do not count
 * toward the minimum, the maximum counts code points like profile.MAX_NAME); only letters (Latin, Thai), digits, space
 * and - _ . ' ; at least one letter; no 5x the same character in a row; no rude words (EN + TH, leetspeak folded);
 * not a camp NPC name; not the name of another adventurer on this computer (opts.taken = [names]).
 */
export function validateName(raw, opts = {}) {
  let s = String(raw == null ? '' : raw);
  try { s = s.normalize('NFC'); } catch (e) { /* old engines */ }
  s = s.replace(/[\t\n\r]+/g, ' ');
  const fail = (error) => ({ ok: false, name: s.trim(), error });
  if (BAD_CTRL.test(s)) return fail('chars');
  s = s.replace(/\s+/g, ' ').trim();
  if (!s) return fail('empty');
  const cps = Array.from(s);
  if (cps.length > MAX_NAME) return fail('long');
  const visible = cps.filter((ch) => ch !== ' ' && !isThaiMark(ch.codePointAt(0))).length;
  if (visible < NAME_MIN) return fail('short');
  if (!ALLOWED.test(s)) return fail('chars');
  if (!LETTER.test(s)) return fail('letters');
  if (/(.)\1{4,}/u.test(s.replace(/ /g, ''))) return fail('spam');
  const low = s.toLowerCase();
  const folded = low.replace(/[0-9@$!]/g, (c) => LEET[c] || c).replace(/[^a-z฀-๿]/g, '');
  if (RUDE_EN.some((w) => folded.includes(w)) || RUDE_TH.some((w) => folded.includes(w) || s.includes(w))) return fail('rude');
  if (NPC_NAMES.includes(low.replace(/[^a-z]/g, '')) && /^[a-z .'-]+$/i.test(s)) return fail('npc');
  const taken = (opts.taken || []).map((n) => String(n).toLowerCase());
  if (taken.includes(low)) return fail('taken');
  return { ok: true, name: sanitizeName(s) || s, error: null };
}

// ------------------------------------------------------------------ dialogue (English source; Thai in i18n/th_tutorial.js)
// who: 'milo' | 'you' (the player) | 'bruno' | 'neko' | 'margaret'. {name} = the adventurer, {job} = the job name.
export const TUTORIAL_LINES = {
  // NEW OPENING (user 2026-11-01: "ทำเนื้อเรื่อง เราอยากเป็นนักล่าอสูร ไม่ตกลงมาจากโลกปัจจุบันแล้ว เราไปตามหาเล่าปี่เพราะว่าได้ข่าวว่าหมู่บ้านนั้นมีอสูรลิงอยู่ ... แล้วค่อยเข้าเลือกอาชีพ"):
  // the roadside tea stall before the name (phase 'hunter'), then Old Well Village + Liu Bei (phase 'liubei'), then the job. The player's gender is not known yet: no พ่อหนุ่ม / แม่หนู, no ครับ / ค่ะ.
  hunter: [
    { who: 'narr', text: 'ปลายราชวงศ์ฮั่น แผ่นดินลุกเป็นไฟ โจรผ้าเหลืองปล้นสะดมไปทั่วทุกแคว้น' },
    { who: 'narr', text: 'แต่ในป่าลึกและภูเขาสูง มีสิ่งที่น่ากลัวกว่าโจร... เหล่าอสูรเริ่มลงมาทำร้ายผู้คน' },
    { who: 'narr', text: 'คนทั่วไปได้แต่หนี มีเพียงคนกลุ่มเล็กๆ ที่เดินสวนทางเข้าหามัน พวกเขาถูกเรียกว่า "นักล่าอสูร"' },
    { who: 'you', bg: 'bg/hunter_teahouse', text: 'สักวันข้าจะล่าอสูรทุกตัวบนแผ่นดินนี้ แล้วจดมันลงหนังสือเล่มนี้ให้ครบ' },
    { who: 'aunt', text: 'ท่านนักเดินทาง จะไปไหนหรือ? ทางข้างหน้าไม่ปลอดภัยเลยนะ' },
    { who: 'you', text: 'ข้าตามล่าอสูรอยู่ ป้าได้ข่าวอสูรแถวนี้บ้างไหม?' },
    { who: 'aunt', text: 'มีสิ! หมู่บ้านบ่อน้ำเก่าข้างหน้านั่นไง อสูรลิงลงจากเขามาขโมยข้าว ทำร้ายชาวบ้านไม่เว้นวัน', fx: 'jump' },
    { who: 'aunt', text: 'ถ้าจะไปก็ตามหาเล่าปี่เถอะ คนทอเสื่อขายรองเท้าแถวนั้น เขารู้จักทุกเส้นทาง ชาวบ้านก็เชื่อใจเขามาก' },
    { who: 'you', text: 'เล่าปี่... ขอบคุณมาก ข้าจะไปหาเขาเดี๋ยวนี้' },
    { who: 'aunt', text: 'ช้าก่อน ท่านนักล่าชื่ออะไรล่ะ? เผื่อข้าจะได้เล่าขานต่อ' },
  ],
  liubei: [
    { who: 'you', text: 'ขออภัย ข้าตามหาท่านเล่าปี่ ได้ข่าวว่าหมู่บ้านนี้มีอสูรลิงอาละวาด' },
    { who: 'zhangfei', text: 'เฮ้ย! เจ้าเป็นใคร เดินดุ่มๆ เข้ามา! เป็นพวกโจรผ้าเหลืองหรือเปล่า!', fx: 'jump' },
    { who: 'guanyu', text: 'ไม่มีผ้าเหลืองโพกหัว... น้องสาม อย่าเพิ่งวู่วาม' },
    { who: 'liubei', text: 'ข้าคือเล่าปี่ สองคนนี้น้องร่วมสาบานของข้า กวนอูกับเตียวหุย ท่าน{name} มาตามล่าอสูรลิงหรือ?' },
    { who: 'you', text: 'ใช่ ข้าเป็นนักล่าอสูร ได้ยินว่ามันลงมาทำร้ายชาวบ้านที่นี่' },
    { who: 'liubei', text: 'จริงอย่างที่ว่า มันอยู่ในถ้ำน้ำตกบนเขา ชาวบ้านไม่กล้าขึ้นไปหาของป่ากันแล้ว' },
    { who: 'chief', text: 'ท่านเล่าปี่! แย่แล้ว! โจรผ้าเหลืองบังคับให้หมู่บ้านส่งอาหารอีก ซ้ำยังยึดป้อมซากุระไปแล้ว!', fx: 'shake' },
    { who: 'zhangfei', text: 'อสูรก็มา โจรก็มา แผ่นดินนี้ไม่ได้พักเลยโว้ย!' },
    { who: 'liubei', text: 'ท่าน{name} ช่วยเราปราบโจรก่อนได้ไหม? เสร็จศึกนี้ข้าจะพาไปล่าอสูรลิงด้วยตัวเอง' },
    { who: 'you', text: 'ตกลง! ชาวบ้านเดือดร้อนอยู่ตรงหน้า ข้าทิ้งไว้ไม่ได้' },
    { who: 'liubei', text: 'ถ้าเช่นนั้น ท่านถนัดอาวุธแบบไหน? เลือกวิชาที่ท่านใช้ล่าอสูรเถิด' },
  ],
  meet: [
    { who: 'milo', text: 'Whoa! You fell right out of the sky! Are you okay?', fx: 'jump' },
    { who: 'you', text: 'Ouch... Where am I? I was just sitting at my computer...' },
    { who: 'milo', text: 'Com-pu-ter? Is that a kind of bread?' },
    { who: 'you', text: 'No! I have to get home! How do I get back?' },
    { who: 'milo', text: 'Hmm... I have no idea. But do not worry, I will help you find a way home. Promise!' },
    { who: 'milo', text: 'First things first. What is your name?' },
  ],
  named: [{ who: 'milo', text: '{name}! What a great name. Nice to meet you!', fx: 'jump' }],
  smith: [
    { who: 'bruno', text: 'Ho there! Bruno the blacksmith. Never seen you around here. Who are you?' },
    { who: 'you', text: 'I am {name}. I sort of... fell here from another world.' },
    { who: 'bruno', text: 'Another world, eh? Strange times. So, what is your job? Everyone out here needs one.' },
    { who: 'you', text: 'My job? Um...' },
    { who: 'bruno', text: 'Pick one! A good job makes a good hero.' },
  ],
  gift: [
    { who: 'bruno', text: 'A {job}! Good choice. Here, take this. Made it myself!', gift: true },
    { who: 'you', text: 'Wow, thank you!', gift: true },
    { who: 'bruno', text: 'So, where are you headed?' },
    { who: 'you', text: 'Nowhere, really. I guess I will set up camp around here.' },
    { who: 'bruno', text: 'Careful. A band of Yellow Turbans hides nearby. They jump on travellers.', fx: 'shake' },
    { who: 'milo', text: 'Then I am coming with you! Just call me Milo. Off we go!', fx: 'jump', reveal: true },
  ],
  offer: [{ who: 'bruno', text: 'Ho there, {name}! Every adventurer out here needs a main job. Want to pick yours now?' }],
  giftOffer: [
    { who: 'bruno', text: 'A {job}! Good choice. Here, take this. Made it myself!', gift: true },
    { who: 'you', text: 'Wow, thank you!', gift: true },
  ],
  thanks: [
    { who: 'margaret', text: 'Oh my! You chased off those Yellow Turbans? Thank you so much!', fx: 'jump' },
    { who: 'neko', text: 'Meow! They kept stealing from my shop. You are heroes!' },
    { who: 'margaret', text: 'I am Margaret, the camp scout. And this is Neko, our shopkeeper.' },
    { who: 'neko', text: 'We will come find you at the camp! Bring coins, purr-haps?' },
    { who: 'milo', text: 'Come on, {name}. Time to set up our camp!' },
  ],
};
/** Milo's name-confirm line (name entry) + his battle hints / cheers. */
export const TUTORIAL_UI_LINES = {
  askName: 'ท่านนักล่าชื่ออะไรหรือ?',
  confirm: 'So your name is {name}? Is that right?',
  again: 'Okay! Tell me again, slowly.',
  move: 'Time to warm up! Walk around a little.',
  attack: 'See that straw dummy? Give it a whack!',
  skill: 'Now try your special skill!',
  ult: 'Your power is full! Unleash your ULTIMATE!',
  goblins: 'Here they come! Yellow Turbans! I have got your back!',
  nice: 'Nice one!',
  win: 'We did it! Those Yellow Turbans ran home crying!',
  welcome: 'Welcome home, partner! This camp is ours now.',
  pickjob: 'Pick a job first!',
  soon: 'That job is not ready yet. Pick another one!',
  joined: 'Milo joined your team!',
  later: 'Good. Come back any time!',
};
/** Who speaks: display name, portrait sprite, draw height (camp px at hero 108 = Milo). */
export const CAST = {
  milo: { name: 'Milo', sprite: 'heroes/milo_0', hero: 'milo' },
  bruno: { name: 'Bruno', sprite: 'props/npc_smith_0', h: 142 },
  neko: { name: 'Neko', sprite: 'heroes/skins/snowjade_0', h: 150 },   // Snow Jade = the camp Neko (hub_neko.js)
  margaret: { name: 'Margaret', sprite: 'heroes/skins/ironbloom_0', h: 150 },
  // Chapter 1 opening (user 2026-10-25: "มาถึงให้เจอเล่าปี่เลยแล้วเลือกอาชีพ"): the three brothers + the Old Well chief
  liubei: { name: 'เล่าปี่', sprite: 'heroes/liubei_0', hero: 'liubei' },
  guanyu: { name: 'กวนอู', sprite: 'heroes/guanyu_0', hero: 'guanyu' },
  zhangfei: { name: 'เตียวหุย', sprite: 'heroes/zhangfei_0', hero: 'zhangfei' },
  chief: { name: 'ลุงหัวหน้าหมู่บ้าน', sprite: 'npcs/ch1_chief_0', h: 150 },
  aunt: { name: 'ป้าร้านน้ำชา', sprite: 'npcs/ch1_aunt_0', h: 150 },   // the tea stall of the new opening
  narr: { name: 'เรื่องเล่า', sprite: null },   // narration: no figure
};

// ------------------------------------------------------------------ state
export function tutorialOf(p) { return p && p.tutorial && typeof p.tutorial === 'object' ? p.tutorial : null; }
/** True when this adventurer still has tutorial steps to do (old saves: never). */
export function tutorialPending(p) { const t = tutorialOf(p); return !!t && t.step !== 'done' && TUT_STEPS.includes(t.step); }
export function setStep(game, p, step) {
  if (!p) return;
  if (!p.tutorial) p.tutorial = { v: 1 };
  p.tutorial.step = TUT_STEPS.includes(step) ? step : 'done';
  if (game && game.persist) { try { game.persist(); } catch (e) { /* storage blocked */ } }
}
/** Feature switch: the tutorial replaces the old name + hero form unless ?tutorial=0 (or the scene is missing). */
export function tutorialEnabled(game) {
  return !!(game && game.scenes && game.scenes.tutorial) && !(game.params && (game.params.tutorial === '0' || game.params.tutorial === false));
}
/** Room for one more adventurer? */
export function canCreate(game) { return canNewAdventurer(game); }

/** Create the adventurer once the name is confirmed (Milo holds the starter kit until a job is picked). */
export function createTutorialProfile(game, name) {
  const p = createProfile(game, name, PARTNER, { starter: true, theme: NEW_PROFILE_THEME });   // + Autumn Woods camp (user 2026-10-20)   // MyBook ownership: Milo + the job picked next (other heroes: MyBook)
  if (!p) return null;
  p.tutorial = { v: 1, step: 'job', startedAt: Date.now(), skipped: true };   // MyTeam Warlords: no story, name -> job -> camp
  game.persist && game.persist();
  return p;
}

/** Pick the job: profile hero + look (only one job; picking again replaces the choice). -> {heroId, look} | null */
export function applyJob(game, p, jobId, gender) {
  const r = resolveLook(jobId, gender === 'f' ? 'f' : 'm');
  if (!p || !r.ok) return null;
  const t = p.tutorial || (p.tutorial = { v: 1 });
  p.heroId = r.heroId;
  heroData(p, r.heroId);
  if (looksOf(r.heroId).length > 1) setLook(game, r.heroId, r.look);
  Object.assign(t, { job: jobId, gender: gender === 'f' ? 'f' : 'm', heroId: r.heroId, look: r.look });
  p.job = { id: jobId, heroId: r.heroId, gender: gender === 'f' ? 'f' : 'm', look: r.look };   // THE main job (profile.heroUnlocked)
  // MyTeam Warlords (user 2026-10-23): the main hero also rolls its traits once - 1 former job Sk221-245 + 2 personalities
  // Sk246-270 (src/mtw/recruit.js); kept on a job change
  if (!p.mtwTraits) p.mtwTraits = rollTraits();
  fixJob(p);   // exactly one job hero owned
  applyJobNames(game);
  game.persist && game.persist();
  return r;
}

/** Bruno's gift: the job's Lv 1 weapon at +3, equipped on the job hero. Once per adventurer. -> the item */
export const GIFT_PLUS = 3;
export function giftWeapon(game, p) {
  const t = tutorialOf(p);
  if (NO_START_ITEMS || !p || !t || !t.heroId) return null;   // no gift weapon (profile.js NO_START_ITEMS)
  const have = t.weaponUid && itemByUid(p, t.weaponUid);
  if (have) { if (heroData(p, t.heroId).equip.weapon !== have.uid) equipItem(game, p, t.heroId, have.uid); return have; }
  const h = HEROES[t.heroId], cls = (h && h.class) || 'swordman';
  let base = STARTER_WEAPON[t.heroId] || CLASS_STARTER[cls] || 'sword';
  if (!canEquip(base, cls, 1).ok) base = CLASS_STARTER[cls] || 'sword';
  const w = rollEquipment(Math.random, { base, rarity: 'common' });
  if (!w) return null;
  w.plus = GIFT_PLUS;
  if (!storeEntry(p, w)) return null;
  t.weaponUid = w.uid;
  equipItem(game, p, t.heroId, w.uid);
  game.persist && game.persist();
  return w;
}

// ------------------------------------------------------------------ starter pack
/** What every new adventurer gets at the end of the tutorial (skipped or not). Gear = for the chosen class, equipped. */
export const STARTER_PACK = {
  gold: 500,
  items: [
    { id: 'stamina_potion', n: 5 }, { id: 'exp_scroll_small', n: 3 }, { id: 'treasure_box', n: 2 }, { id: 'wooden_box', n: 1 }, { id: 'lucky_coin', n: 1 },
    { id: 'wood', n: 10 }, { id: 'iron_ore', n: 10 }, { id: 'herb', n: 10 }, { id: 'emberstone', n: 3 }, { id: 'elustone', n: 3 },
  ],
  gear: ['armor', 'amulet'],   // CLASS_ARMOR of the job's class + a Life Amulet
};
/** Grant the starter pack once (profile.tutorial.rewards). -> {granted: bool, entries: [shown list]} */
export function grantStarterPack(game, p) {
  const t = p && (p.tutorial || (p.tutorial = { v: 1 }));
  if (!p) return { granted: false, entries: [] };
  const heroId = t.heroId || p.heroId, cls = (HEROES[heroId] && HEROES[heroId].class) || 'swordman';
  const gearBases = STARTER_PACK.gear.map((g) => (g === 'armor' ? CLASS_ARMOR[cls] || 'leather_armor' : g));
  const shown = NO_START_ITEMS ? [{ id: 'gold_coin', n: STARTER_PACK.gold }] : [{ id: 'gold_coin', n: STARTER_PACK.gold }, ...STARTER_PACK.items.map((e) => Object.assign({}, e)), ...gearBases.map((b) => ({ base: b, rarity: 'common' }))];
  if (t.rewards) return { granted: false, entries: shown };
  const gear = NO_START_ITEMS ? [] : gearBases.map((b) => rollEquipment(Math.random, { base: b, rarity: 'common' })).filter(Boolean);   // NO_START_ITEMS: gold only
  const r = grantLoot(game, p, [{ id: 'gold_coin', n: STARTER_PACK.gold }, ...(NO_START_ITEMS ? [] : STARTER_PACK.items.map((e) => Object.assign({}, e)))]);
  for (const g of gear) {
    if (!storeEntry(p, g)) continue;
    const res = equipItem(game, p, heroId, g.uid);
    void res;
  }
  t.rewards = true; t.rewardsAt = Date.now();
  game.persist && game.persist();
  return { granted: true, entries: shown, got: r.got, gear };
}

/** Last step: everything granted, tutorial done (idempotent). */
export function finishTutorial(game, p) {
  if (!p) return;
  const t = p.tutorial || (p.tutorial = { v: 1 });
  if (t.heroId && !t.weaponUid) giftWeapon(game, p);
  grantStarterPack(game, p);
  t.step = 'done'; t.doneAt = Date.now();
  // MyTeam Warlords: no guided "forced play" first adventure (game/guide.js startGuide) and no Milo partner
  game.lobby = null;
  game.persist && game.persist();
}

// ------------------------------------------------------------------ battle
const GOBLINS = ['yt_spear', 'yt_spear', 'yt_archer', 'yt_spear'];   // Yellow Turbans (were the old game's goblins, 2026-10-30)
const STEP_TIMEOUT = 40;   // s: a step passes by itself after this (never a soft-lock)
export const BATTLE_STEPS = ['move', 'attack', 'skill', 'ult', 'goblins'];
const STEP_UI = {
  move: { title: 'MOVE', action: 'move', line: 'Walk around' },
  attack: { title: 'ATTACK', action: 'attack', need: 2, line: 'Hit the dummy' },
  skill: { title: 'SKILL', action: 'skill', line: 'Use your skill' },
  ult: { title: 'ULTIMATE', action: 'ult', line: 'Unleash your ultimate' },
  goblins: { title: 'DEFEAT THE YELLOW TURBANS', action: null, line: 'Bandits beaten' },
};

class TutorialObjective extends Objective {
  constructor(world, node) {
    super(world, node, 'tutorial');
    this.heading = 'Tutorial';
    this.title = 'Yellow Turban Trouble';
    this.startDelay = 2.6;   // after the room's MISSION START card
    this.intro = { title: 'Yellow Turban Trouble', heading: 'Tutorial · Whisperwood', sticker: 'TUTORIAL' };
    this.i = -1; this.stepT = 0; this.passT = 0; this.dist = 0; this.dirs = new Set(); this.swings = 0; this.lastAct = null;
    this.goblins = []; this.dummy = null; this.total = GOBLINS.length; this.autoPassed = [];
    // a calm, clear practice field: no flags to capture, no weather
    if (Array.isArray(world.altars)) world.altars.length = 0;
    world.wx = null;
  }
  get step() { return BATTLE_STEPS[this.i] || null; }
  me() { return this.world.players.find((p) => !p.isBot && !p.isSummon && !p.isSpirit) || this.world.players[0] || null; }
  milo() { return this.world.players.find((p) => p.isBot && p.hero && p.hero.id === PARTNER) || null; }
  lines() {
    const out = [];
    BATTLE_STEPS.forEach((s, k) => {
      if (s === 'goblins') out.push({ text: `Bandits beaten [${this.killed()}/${this.total}]`, done: this.complete });
      else out.push({ text: STEP_UI[s].line, done: k < this.i || (k === this.i && this.passT > 0) });
    });
    return out;
  }
  killed() { return this.goblins.filter((e) => e.dead || e._killed).length; }
  start() { this.next(); }
  next() {
    this.i++; this.stepT = 0; this.passT = 0; this.dist = 0; this.dirs.clear(); this.swings = 0;
    this._swingOn = false; this._cdReset = false; this.sawUlt = false;
    const me = this.me(), s = this.step;
    if (!s) { this.complete = true; return; }
    if (me) { this.lx = me.x; this.ly = me.y; }
    if (s === 'attack') this.spawnDummy();
    if (s === 'skill' && me) me.skillCd = 0;
    if (s === 'ult' && me) { me.energy = COMBAT.ultMax; me.ultReady = true; }
    if (s === 'goblins') { this.removeDummy(); this.spawnGoblins(); const m = this.milo(); if (m) m.energy = 0; }
    this.hintLine = TUTORIAL_UI_LINES[s];   // shown under the step card (Milo's voice)
    if (s === 'goblins') this.hint(TUTORIAL_UI_LINES.goblins);
    this.flash = 1;
  }
  hint(line) { const m = this.milo(); if (m && line) m.say(line, 3.2, true); this.hintLine = line; }
  spawnDummy() {
    const w = this.world, me = this.me(), sp = me || w.arena.playerSpawn;
    const e = w.spawnEnemy(DUMMY_ID, sp.x + 260, sp.y - 20, { delay: 0.3 });
    if (!e) return;
    e.hp = e.maxHp = 20000; e.ignoreCount = true; e.facing = -1;
    w.clampToArena(e);
    this.dummy = e; this.dpos = { x: e.x, y: e.y };
  }
  removeDummy() {
    const e = this.dummy;
    this.dummy = null;
    if (!e || e.dead || e._killed) return;
    if (e.state === 'spawn') { e.dead = true; return; }
    e.hp = 0; if (e.die) e.die(this.world, null); else e.dead = true;
  }
  spawnGoblins() {
    const w = this.world, c = this.partyCenter(), b = w.arena.bounds;
    GOBLINS.forEach((id, k) => {
      if (!ALL_ENEMIES[id]) return;
      const a = -0.6 + k * 0.45, r = 430;
      let x = c.x + Math.cos(a) * r, y = c.y + Math.sin(a) * r * 0.6;
      x = Math.max(b.x + 80, Math.min(b.x + b.w - 80, x)); y = Math.max(b.y + 60, Math.min(b.y + b.h - 60, y));
      const e = w.spawnEnemy(id, x, y, { delay: 1.4 + k * 0.45 });
      if (!e) return;
      e.hp = e.maxHp = id === 'yt_archer' ? 80 : 110;   // weak but not one-hit: a short, safe fight (~10 s)
      e.dmgMul = (e.dmgMul || 1) * 0.35;
      e.tutorial = true;
      this.goblins.push(e);
    });
  }
  tick(dt) {
    const w = this.world, me = this.me(), s = this.step;
    this.stepT += dt; this.flash = Math.max(0, (this.flash || 0) - dt * 1.5);
    // nobody loses the tutorial: heroes never drop below 40 % HP
    for (const p of w.players) if (!p.downed && !p.dead && p.hp < p.maxHp * 0.4) p.hp = Math.ceil(p.maxHp * 0.4);
    // the straw dummy stays put and keeps its straw
    if (this.dummy && !this.dummy.dead && this.dummy.state !== 'spawn') { const d = this.dummy; d.x = this.dpos.x; d.y = this.dpos.y; d.vx = 0; d.vy = 0; if (d.hp < d.maxHp * 0.5) d.hp = d.maxHp; }
    if (!s || !me) return;
    if (this.passT > 0) { this.passT -= dt; if (this.passT <= 0) this.next(); return; }
    let done = false;
    const a = me.act || {};
    const acting = (slot) => !!(a.on && a.slot === slot);
    if (s === 'move') {
      const d = Math.hypot(me.x - this.lx, me.y - this.ly);
      if (d < 60) this.dist += d;
      this.lx = me.x; this.ly = me.y;
      const st = input.state(me.dev) || {};
      if (st.my < -0.3) this.dirs.add('up'); if (st.my > 0.3) this.dirs.add('down');
      if (st.mx < -0.3) this.dirs.add('left'); if (st.mx > 0.3) this.dirs.add('right');
      done = this.dist >= 320;
    } else if (s === 'attack') {
      // count swings (a new basic action = a new act start)
      if (acting('basic') && (!this._swingOn || a.t < this._swingT)) this.swings++;
      this._swingOn = acting('basic'); this._swingT = a.t || 0;
      done = this.swings >= (STEP_UI.attack.need || 1);
    } else if (s === 'skill') {
      done = acting('skill');
      if (!done && me.skillCd > 0 && this.stepT > 1 && !this._cdReset) { me.skillCd = 0; this._cdReset = true; }
    } else if (s === 'ult') {
      if (acting('ult')) this.sawUlt = true;
      else if (this.sawUlt) done = true;
      if (!this.sawUlt && me.energy < COMBAT.ultMax) { me.energy = COMBAT.ultMax; me.ultReady = true; }
    } else if (s === 'goblins') {
      const m = this.milo(); if (m) m.energy = Math.min(m.energy, COMBAT.ultMax * 0.5);   // Milo helps, the hero gets the glory (no coin-rain wipe)
      this.progress = this.killed() / this.total;
      if (this.goblins.length && this.killed() >= this.goblins.length) { this.progress = 1; this.hint(TUTORIAL_UI_LINES.win); this.complete = true; return; }
      if (this.stepT > 90) for (const e of this.goblins) if (!e.dead && !e._killed && e.state !== 'spawn') { e.hp = 0; if (e.die) e.die(w, null); }   // never stuck
      return;
    }
    if (!done && this.stepT > STEP_TIMEOUT) { done = true; this.autoPassed.push(s); }
    if (done) {
      this.passT = 1.0;
      w.fx.sticker(me.x, me.y - (me.height || 110) - 120, 'NICE!', '#7fffa0');
      if (w.game) w.game.audio.sfx('pickup', { vol: 0.7, pitch: 1.3 });
      w.particles.burst('confetti', me.x, me.y - 120, 24, { r: 60 });
      const m = this.milo(); if (m && Math.random() < 0.6) m.say(TUTORIAL_UI_LINES.nice, 1.4);
    }
  }
  /** Big step card (top centre): title, keys (keyboard + gamepad), Milo's hint. */
  renderHUD(ctx) {
    const s = this.step;
    if (!this.started || !s || this.complete || this.world.over) return;
    const ui = STEP_UI[s], k = Math.min(1, this.stepT / 0.3), pass = this.passT > 0;
    const w = 760, h = 172, x = W / 2 - w / 2, y = 112 - (1 - k) * 40;
    ctx.save();
    ctx.globalAlpha *= k;
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; roundRect(ctx, x + 6, y + 8, w, h, 22); ctx.fill();
    panel(ctx, x, y, w, h, 'dark', { seed: 91, alpha: 0.94 });
    ctx.lineWidth = 4; ctx.strokeStyle = pass ? '#7fffa0' : '#ffd27a'; roundRect(ctx, x, y, w, h, 20); ctx.stroke();
    if (this.flash > 0) glow(ctx, W / 2, y + h / 2, 420, '#ffd27a', 0.3 * this.flash);
    // step pips
    const n = BATTLE_STEPS.length;
    for (let i = 0; i < n; i++) {
      ctx.beginPath(); ctx.arc(W / 2 - (n - 1) * 14 + i * 28, y + 22, i === this.i ? 8 : 6, 0, Math.PI * 2);
      ctx.fillStyle = i < this.i || (i === this.i && pass) ? '#7fffa0' : i === this.i ? '#ffd27a' : 'rgba(255,240,200,0.3)'; ctx.fill();
    }
    chunky(ctx, pass ? 'NICE!' : ui.title, W / 2, y + 66, 50, { gradient: pass ? ['#eaffef', '#7fffa0'] : ['#fffbe6', '#ffd45a'] });
    // keys: keyboard + gamepad
    if (ui.action) {
      const kb = stepKeys(ui.action, 'kb'), pad = stepKeys(ui.action, 'pad');
      const ks = 30, wk = keysWidth(ctx, kb, ks), wp = keysWidth(ctx, pad, ks), gap = 60, lbl = measure(ctx, 'or', 22, 'body', 800);
      const total = wk + gap + wp, x0 = W / 2 - total / 2, ky = y + 116;
      drawKeys(ctx, kb, x0, ky, ks);
      text(ctx, 'or', x0 + wk + gap / 2, ky, { size: 22, font: 'body', weight: 800, color: '#cdbb98', sw: 0 });
      drawKeys(ctx, pad, x0 + wk + gap, ky, ks);
      void lbl;
      if (s === 'move') {   // which directions were used
        const dd = ['up', 'left', 'down', 'right'];
        dd.forEach((d, i) => { ctx.beginPath(); ctx.arc(x + w - 92 + (i % 2) * 0 + i * 18, y + 22, 5, 0, Math.PI * 2); ctx.fillStyle = this.dirs.has(d) ? '#7fffa0' : 'rgba(255,255,255,0.2)'; ctx.fill(); });
        const fr = Math.min(1, this.dist / 320);
        ctx.fillStyle = 'rgba(255,255,255,0.15)'; roundRect(ctx, x + 60, y + h - 18, w - 120, 8, 4); ctx.fill();
        ctx.fillStyle = '#7fffa0'; roundRect(ctx, x + 60, y + h - 18, (w - 120) * fr, 8, 4); ctx.fill();
      }
      if (s === 'attack') text(ctx, `${Math.min(this.swings, ui.need)}/${ui.need}`, x + w - 40, y + 66, { size: 28, font: 'body', weight: 800, color: '#ffe6a8', sw: 4, stroke: '#140a10' });
    } else {
      text(ctx, `${this.killed()} / ${this.total}`, W / 2, y + 118, { size: 40, font: 'body', weight: 800, color: '#fff2d0', stroke: '#140a10', sw: 6 });
    }
    ctx.restore();
    // Milo's hint under the card (character speech: Thai in Thai mode)
    if (this.hintLine) text(ctx, say(this.hintLine), W / 2, y + h + 34, { size: 30, font: 'body', weight: 800, italic: true, color: '#fff4dc', stroke: '#140a10', sw: 6, alpha: k, maxWidth: 1400 });
  }
}
registerObjective('tutorial', TutorialObjective);

/** Key tokens of a battle action for the keyboard (kb1, bound keys; Attack shows the mouse) or a gamepad. */
export function stepKeys(action, kind) {
  if (kind === 'pad') {
    const p = (k) => { const v = input.promptFor('pad0', k); return ['A', 'B', 'X', 'Y'].includes(v) ? 'pad:' + v : v; };
    return action === 'move' ? ['LS'] : [p(action)];
  }
  if (action === 'move') {
    const f = (a) => input.promptFor('kb1', a);
    const B = input.bindings ? input.bindings() : null;
    void B;
    const mv = input.promptFor('kb1', 'move');
    if (mv === '←↑↓→') return ['arrow:up', 'arrow:left', 'arrow:down', 'arrow:right'];
    return mv.length === 4 ? mv.split('') : [f('up'), f('left'), f('down'), f('right')];
  }
  const l = input.promptFor('kb1', action);
  if (action === 'attack') return l === 'LMB' ? ['LMB'] : ['LMB', '/', l];
  return [l];
}

/** Start the battle part (room node type 'tutorial', Whisperwood, the job hero + Milo as a CPU ally). */
export function launchTutorialBattle(game, opts = {}) {
  const p = activeProfile(game);
  if (!p || !game.scenes || !game.scenes.room) return false;
  const t = p.tutorial || (p.tutorial = { v: 1 });
  const hero = HEROES[t.heroId] ? t.heroId : p.heroId;
  const dev = opts.dev || (input.lastKind === 'pad' ? (input.connected().find((d) => String(d).startsWith('pad')) || 'kb1') : 'kb1');
  const runsBefore = game.save && game.save.stats ? game.save.stats.runs || 0 : 0;
  const seed = opts.seed != null ? (+opts.seed >>> 0) : 4242;
  const slots = [{ heroId: hero, dev, isBot: false, colorIdx: 0 }];
  if (HEROES[PARTNER] && hero !== PARTNER) slots.push({ heroId: PARTNER, dev: 'bot1', isBot: true, colorIdx: 1 });
  const run = newRun(game, { players: slots, difficulty: 'normal', seed, profile: p });
  if (game.save && game.save.stats) game.save.stats.runs = runsBefore;   // practice, not an adventure run
  run.players.forEach((sl) => { sl.build = heroBuild(p, sl.heroId); sl.profile = false; if (!sl.isBot) sl.ownerName = p.name; });
  run._v3 = true; run.summons = []; run._boostsDone = true; run._staminaPaid = true;
  run.tutorial = { hero };
  const node = makeNode(run, 'battle', 'forest', 0, 0);
  node.type = 'tutorial'; node.title = 'Yellow Turban Trouble'; node.quest = node.title; node.heading = 'Tutorial'; node.tutorial = true;
  node.training = true;   // daytime, no pets / summons (scenes/room.js)
  run.map.nodes.push(node); run.map.current = node.id;
  game.run = run;
  setStep(game, p, 'battle');
  game.goto('room', { node }, opts.transition || 'iris');
  return true;
}
/** scenes/room.js: the tutorial room ended -> Margaret + Neko (won) or try again (lost, cannot really happen). */
export function tutorialRoomEnd(game, w) {
  const p = activeProfile(game);
  game.run = null;
  if (p) setStep(game, p, 'thanks');
  game.goto('tutorial', { resume: true, from: 'battle', result: w && w.result }, 'fade');
  return true;
}
/** Pause menu "Skip Tutorial" in the battle: straight to the starter pack. */
export function tutorialSkipBattle(game) {
  const run = game && game.run;
  if (!run || !run.tutorial) return false;
  const p = activeProfile(game);
  game.run = null;
  if (p) { p.tutorial.skipped = true; setStep(game, p, 'reward'); }
  game.goto('tutorial', { resume: true, from: 'skip' }, 'fade');
  return true;
}

/** Title > New Adventurer (profile.js): the prologue, then the tutorial. The old active adventurer steps aside. */
export function startNewAdventure(game, introScene = 'intro_modern') {
  try { setActive(game, null); } catch (e) { /* */ }
  void introScene;   // MyTeam Warlords: no modern prologue; the hunter's tea stall talk, the name, Liu Bei, then the job pick
  game.goto('tutorial', { fresh: true, phase: 'hunter' });
}

/** Debug entry ?scene=tutorial (main.js quickStart). */
export function quickTutorial(game, params = {}) {
  if (params.jobPreview) { game.goto('tutorial', { jobPreview: true }, 'none'); return 'tutorial'; }   // ?scene=tutorial&jobPreview=1: the job select only, no profile made
  const step = String(params.tutstep || 'meet');
  if (step === 'hunter' || step === 'meet' || step === 'name') { try { setActive(game, null); } catch (e) { /* */ } game.goto('tutorial', { fresh: true, phase: step }, 'none'); return 'tutorial'; }
  const p = createTutorialProfile(game, params.profile && params.profile !== true ? String(params.profile) : 'Tester');
  if (!p) { game.goto('profile', { mode: 'select', back: 'title' }, 'none'); return 'profile'; }   // camp full: never hijack another adventurer
  if (step !== 'smith') {
    const job = JOB_BY_ID[params.tutjob] ? params.tutjob : 'swordman';
    if (step !== 'job') { applyJob(game, p, job, params.tutgender === 'f' ? 'f' : 'm'); giftWeapon(game, p); }
  }
  if (step === 'jobchange') {   // debug / shots: CHANGE JOB screen (game/job_change.js) for a levelled adventurer
    finishTutorial(game, p);
    const hid = p.job.heroId, h = heroData(p, hid), lv = Math.max(1, Math.min(30, Math.floor(+params.jclevel || 12)));
    while (h.level < lv) addHeroExp(p, hid, heroExpToNext(h.level));
    p.stars = Math.max(0, Math.floor(params.jcstars != null ? +params.jcstars : 80));
    game.persist && game.persist();
    game.goto('tutorial', { jobChange: true, npc: params.jcnpc }, 'none');
    return 'tutorial';
  }
  if (step === 'guide' || step === 'guideadv') {   // debug / shots: the guided camp steps (game/guide.js)
    finishTutorial(game, p);
    if (step === 'guideadv') { const G = GUIDE_API; const id = G.defaultFreeHero(p); if (id) G.grantGuideHero(game, p, id); }
    game.goto('hub', { from: 'profile' }, 'none');
    return 'hub';
  }
  setStep(game, p, TUT_STEPS.includes(step) ? step : 'smith');
  if (step === 'battle') { launchTutorialBattle(game, { transition: 'none' }); return 'room'; }
  game.goto('tutorial', { resume: true, phase: params.tutphase }, 'none');
  return 'tutorial';
}

/** main.js: the camp sends an adventurer with an unfinished tutorial back into it, and greets one who just finished. */
export function installTutorial(game) {
  const Hub = game && game.scenes && game.scenes.hub;
  if (!Hub || !Hub.prototype || Hub.prototype.__tutorial) return;
  Hub.prototype.__tutorial = true;
  try { applyJobNames(game); } catch (e) { /* cosmetic */ }
  if (game.onScene) game.onScene(() => { try { applyJobNames(game); } catch (e) { /* cosmetic */ } });
  try { installGuide(game); } catch (e) { console.warn('[tutorial] guide', e); }
  const up = Hub.prototype.update;
  Hub.prototype.update = function (dt) {
    if (this._tutLeave) return;
    if (!this._tutGate) {
      this._tutGate = true;
      const p = this.profile;
      if (p && tutorialPending(p) && tutorialEnabled(game)) { this._tutLeave = true; game.goto('tutorial', { resume: true, from: 'hub' }, 'fade'); return; }
      if (p && wantsJobOffer(game, p)) { this._tutLeave = true; game.goto('tutorial', { jobOffer: true, from: 'hub' }, 'fade'); return; }
      // MyTeam Warlords: no "Milo joined your team" welcome (old story) - welcomeHome() is no longer called
    }
    return up.call(this, dt);
  };
}
function welcomeHome(hub, p) {
  const m = (hub.npcs || []).find((n) => n.heroId === PARTNER);
  if (m && hub.player) { m.x = hub.player.x + 120; m.y = hub.player.y + 10; m.facing = -1; if (m.say) m.say(TUTORIAL_UI_LINES.welcome, 3.6, true); }
  if (hub.toast) hub.toast('Milo joined your team!', 'Starter Pack in your Inventory (I) · next: the book pile', '#7fe0a0', 'exp');
  void p;
}

/** Older adventurers without a main job: Bruno offers the job pick (tutorial job screen + his weapon, no battle) when they
 *  enter the camp - once per game session until they pick ("Later" postpones). Adventurers made by debug quick starts
 *  (profile.noJobOffer) skip it unless ?joboffer=1. */
export function wantsJobOffer(game, p) {
  if (!p || jobHeroOf(p) || tutorialPending(p) || !tutorialEnabled(game)) return false;
  const P = game.params || {};
  if (P.joboffer === '0') return false;
  if (p.noJobOffer && P.joboffer !== '1' && P.joboffer !== true) return false;   // debug / demo adventurers (main.js quick start)
  const later = game._jobLater || (game._jobLater = {});
  return !later[p.id];
}
export function postponeJobOffer(game, p) { if (p) (game._jobLater || (game._jobLater = {}))[p.id] = true; }
/** Bruno's job offer accepted + job picked: done (no battle, no starter pack - those were for brand-new adventurers). */
export function finishJobOffer(game, p) {
  if (!p) return;
  const t = p.tutorial || (p.tutorial = { v: 1 });
  if (t.heroId && !t.weaponUid) giftWeapon(game, p);
  t.step = 'done'; t.offer = true; t.doneAt = Date.now();
  game.persist && game.persist();
}

// ------------------------------------------------------------------ the job hero carries the adventurer's name
/** The active adventurer's job hero is SHOWN with the adventurer's name (game/hero_names.js views; HEROES is never
 *  changed): local screens read heroInfo / localHero, room players get it per slot. Re-applied on every scene change. */
export function applyJobNames(game) {
  const p = activeProfile(game), mine = jobHeroOf(p);
  setLocalOwner(mine, mine && p.name);
}
/** Put every job hero's own name / title / greeting back (tests checking raw hero data; no adventurer). */
export function restoreJobNames() { setLocalOwner(null); }

/** Pre-hub check: the first adventure lobby seats the partner as a CPU ally (lobby.js). */
export function partnerOf(p) { return p && typeof p.partner === 'string' && HEROES[p.partner] ? p.partner : null; }
export { CLASSES };
