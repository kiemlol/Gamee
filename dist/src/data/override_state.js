// Live state of the dev balance overrides (src/data/overrides.js fills it at boot; empty = the game's own data).
// No imports, so any module (data/drops.js, scenes/room.js) can read it without pulling in the loader.
//   OV.drops  {monsterId: [{item, chance (0-100 % per kill), min, max}]}  custom per-kill drops (Book + won rooms)
//   OV.applied  ['monsters.goblin_grunt', ...]  what was applied;  OV.errors  validation messages (ignored entries)
export const OV = { active: false, drops: {}, applied: [], errors: [] };
