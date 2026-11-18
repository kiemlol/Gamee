// Thai for the Training Arena Bot Battle (src/game/bot_battle.js, src/scenes/arena_pick.js): hero cheers at the end of a
// match (speech -> translated) + the banner / picker texts (UI labels stay English on screen; the picker description
// and the end-banner sub-line use L(en, th) inline, the entries here keep tr() lookups consistent).
const DICT = {
  // ---------------------------------------------------------------- winners' cheers (hero speech)
  'Victory is ours!': 'ชัยชนะเป็นของเรา!',
  'Good fight!': 'สู้กันได้สนุกมาก!',
  'Blue team wins!': 'ทีมน้ำเงินชนะ!',
  'Red team wins!': 'ทีมแดงชนะ!',
  'Better luck next time!': 'คราวหน้าโชคดีนะ!',
  // ---------------------------------------------------------------- banner / menu / picker
  'VICTORY': 'ชนะ',
  'DEFEAT': 'แพ้',
  'Your team wins the battle!': 'ทีมของเราชนะการต่อสู้!',
  'The red team wins the battle.': 'ทีมแดงชนะการต่อสู้',
  'Time up! Your team held on longer.': 'หมดเวลา! ทีมของเรายืนหยัดได้นานกว่า',
  'Time up! The red team held on longer.': 'หมดเวลา! ทีมแดงยืนหยัดได้นานกว่า',
  'Last team standing wins': 'ทีมที่เหลือรอดคนสุดท้ายชนะ',
  'No revives · last team standing wins': 'ไม่มีการชุบชีวิต · ทีมที่เหลือรอดชนะ',
  'Rematch': 'แข่งใหม่ (ทีมเดิม)',
  'Rematch (New Teams)': 'แข่งใหม่ (สุ่มทีมใหม่)',
  'Click a button · arrows + Enter · Esc pause': 'คลิกปุ่ม · ลูกศร + Enter · Esc หยุดเกม',
  'Back to Arena': 'กลับลานฝึก',
  'Arena Mode': 'โหมดลานฝึก',
  'Dummies': 'หุ่นซ้อม',
  'Bot Battle 1v1': 'ศึกบอท 1 ต่อ 1',
  'Bot Battle 4v4': 'ศึกบอท 4 ต่อ 4',
  'Bot Battle 8v8': 'ศึกบอท 8 ต่อ 8',
  'No cooldowns · test every skill on training dummies': 'ไม่มีคูลดาวน์ · ลองทุกสกิลกับหุ่นซ้อม',
  'Your hero vs one random hero': 'ฮีโร่ของคุณ ปะทะ ฮีโร่สุ่ม 1 ตัว',
  'You + 3 bots vs 4 random heroes': 'คุณ + บอท 3 ตัว ปะทะ ฮีโร่สุ่ม 4 ตัว',
  'You + 7 bots vs 8 random heroes': 'คุณ + บอท 7 ตัว ปะทะ ฮีโร่สุ่ม 8 ตัว',
  // ---------------------------------------------------------------- manual PvP (game/pvp.js, scenes/pvplobby.js; user 2026-10-20)
  'You control your lead hero (the first of your team) yourself; your other heroes fight on their own with their saved builds.': 'คุณบังคับฮีโร่ตัวหลัก (ตัวแรกของทีม) ด้วยตัวเอง ฮีโร่ที่เหลือต่อสู้เองด้วยค่าที่บันทึกไว้',
  'Search for a rival - you steer your lead hero, your team fights beside you.': 'ค้นหาคู่แข่ง - คุณบังคับฮีโร่ตัวหลัก ทีมของคุณสู้เคียงข้าง',
  'These 4 heroes fight every arena battle (with their levels + gear). You steer the first one; they defend on their own while you are away.': 'ฮีโร่ 4 ตัวนี้ต่อสู้ในทุกการประลอง (ด้วยเลเวลและอุปกรณ์) คุณบังคับตัวแรกเอง และพวกเขาป้องกันเองตอนที่คุณไม่อยู่',
  'Waiting for opponent...': 'กำลังรอคู่ต่อสู้...',
  'Opponent not responding - the arena will decide...': 'คู่ต่อสู้ไม่ตอบสนอง - สนามกำลังตัดสิน...',
  'Your game stopped answering the arena - the match counts as a loss.': 'เกมของคุณขาดการเชื่อมต่อกับสนาม - นับเป็นการแพ้',
  'Old replay format - played back as an auto battle': 'รีเพลย์รูปแบบเก่า - เล่นย้อนแบบต่อสู้อัตโนมัติ',
  'You control': 'คุณบังคับ',
  // ---------------------------------------------------------------- PvP team sizes from LDS (scenes/pvplobby.js Team Setup; user 2026-10-20)
  'Team size follows your lead hero, like Loadouts: 3 heroes + 1 per LDS (max 8). Summon slots come only from +1 Summon items (Summon pets).': 'ขนาดทีมตามฮีโร่ตัวหลักเหมือน Loadouts: ฮีโร่ 3 ตัว + 1 ต่อ LDS 1 (สูงสุด 8) ช่องซัมมอนได้จากไอเทม +1 Summon (สัตว์เลี้ยงซัมมอน) เท่านั้น',
  'Your team fights every arena battle with its real levels, stats and gear. You steer the lead; LDS on the lead = more heroes, +1 Summon items = summons (like Loadouts).': 'ทีมนี้ต่อสู้ทุกการประลองด้วยเลเวล ค่าพลัง และอุปกรณ์จริง คุณบังคับตัวหลัก LDS ของตัวหลัก = ลงฮีโร่ได้มากขึ้น ไอเทม +1 Summon = ช่องซัมมอน (เหมือน Loadouts)',
  'Click a hero or SUMMON slot (or press S) to pick the row, then click heroes below.': 'คลิกช่องฮีโร่หรือช่อง SUMMON (หรือกด S) เพื่อเลือกแถว แล้วคลิกฮีโร่ด้านล่าง',
  'Click heroes below to fill your team. Click a picked hero to take it out.': 'คลิกฮีโร่ด้านล่างเพื่อลงทีม คลิกตัวที่เลือกแล้วเพื่อนำออก',
};
export default DICT;
