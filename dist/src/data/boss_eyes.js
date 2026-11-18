// BOSS EYE points (user 2026-10-29: "กรอปแสดงผลบอส ควรล๊อคที่ดวงตาจะได้กึ่งกลางของภาพ"): [x, y] of the near eye in the frame-0 image
// (enemies/<id>_0.png px), marked by hand on a 25 px grid and checked close up (docs/boss_eyes/eye_check.png). hud_util.js portrait()
// centres boss portraits on this point.
export const BOSS_EYE = {
  'enemies/ql_jade': [257, 137], 'enemies/ql_gold': [262, 150], 'enemies/ql_azure': [249, 152], 'enemies/ql_crimson': [242, 135],
  'enemies/ql_silver': [249, 135], 'enemies/ql_star': [251, 140],
  'enemies/dr_boss': [206, 91], 'enemies/dr_boss2': [204, 107], 'enemies/dr_boss3': [174, 105], 'enemies/dr_boss4': [181, 92], 'enemies/dr_boss5': [206, 101],
};
export const BOSS_EYE_SPAN = 150;   // image px shown across a boss portrait
