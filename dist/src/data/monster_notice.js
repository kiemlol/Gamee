// MONSTER SIGHTED popup words (user 2026-11-03: a Crusader Kings 3 style event window, scenes/hub_sightpop.js; game/monster_sighting.js). Art assets/img/event/mn_<id>.jpg (assets/src/monster_notice).
// A new event = one more row here with its picture (the whole picture shows, nothing on top, left of the words): it joins the random draw of game/monster_sighting.js, weight = how often (default 1).
// levels = the event levels it fights on. choices: hunt = the fight, later = back to the camp, it stays open, leave = it goes away; a new kind of result needs a case in scenes/hub_sightpop.js choose().
// boss = art drawn on a shared scene (the feet on the scene's rise), see data/monster_notice_mini.js.
import { MONSTER_NOTICE_MINI } from './monster_notice_mini.js';
export const MONSTER_NOTICE = {
  ...MONSTER_NOTICE_MINI,
  tiger: {
    off: true,   // user 2026-11-05: "เอาอีเว้นเสือออกเลย"
    art: 'event/mn_tiger', icon: 'icons/hub/sevent_tiger', levels: /^te\d+$/, name: 'ไป๋หู่ ขุนพลเสือขาว',
    title: 'เสียงคำรามจากเขาเสือขาว',
    text: 'พรานป่าวิ่งหน้าซีดเข้ามาในค่าย "ไป๋หู่ลงจากเขาแล้ว! ฝูงเสือตามมาเต็มไปหมด" เราซุ่มดูจากพุ่มไม้ เจ้าขุนพลเสือยืนคำรามอยู่บนเนินจริงๆ จะเอาอย่างไรดี',
    danger: 'ร้อยกรงเล็บพยัคฆ์ พุ่งเร็วหลายครั้ง', reward: 'อุ้งเท้าเสือทอง, เขี้ยวเสือ, ขนเสือ',
    choices: [
      { id: 'hunt', label: 'ยกทัพออกล่าเดี๋ยวนี้!', hint: 'เข้าสู้ ใช้ Stamina 1' },
      { id: 'later', label: 'ซุ่มดูเชิงไปก่อน', hint: 'กลับค่าย กลับมาล่าได้ก่อนหมดเวลา' },
      { id: 'leave', label: 'ปล่อยมันไป', hint: 'อสูรจะหายไป ไม่ได้รางวัล' },
    ],
  },
};
export const SIGHT_IDS = () => Object.keys(MONSTER_NOTICE).filter((id) => !MONSTER_NOTICE[id].off);   // off: out of the draw
