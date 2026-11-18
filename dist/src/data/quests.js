// DAILY + WEEKLY QUESTS data (camp UI v2.1, user 2026-10-19). Pure, no imports (game/quest_events.js records progress
// from real game events; game/quests.js claims rewards; scenes/quests.js shows them).
//   Daily quests reset at local midnight: the fixed "Claim the Daily Reward" + 4 picked from DAILY_POOL, seeded by the date
//   (everyone gets the same set that day). Weekly quests reset on MONDAY 00:00 local time: 5 picked from WEEKLY_POOL,
//   seeded by the week's Monday. Online-only quests (PVP) are only picked when the PVP lobby exists.
//   Event kinds (questEvent(p, kind, n)): room (adventure room won), run (adventure finished, win or retreat),
//   win (adventure won), boss (boss defeated), exp_send (expedition sent), exp_claim (expedition report brought home),
//   gift (gift given to a townsfolk / Neko / Margaret / Bruno, or a Town request delivered), collect (townsfolk trip
//   gifts collected), talk (chat with a townsfolk / Neko / Margaret), forge (Blacksmith upgrade / options / fusion),
//   box (box / chest opened), training (Training Arena session), pvp (PVP match played), daily (Daily Reward claimed),
//   dquest (a daily quest claimed - weekly "complete N dailies").
// Reward = {gold, stars, bpxp, items: [{id, n}]}.
export const DAILY_FIXED = [
  { id: 'd_login', kind: 'daily', n: 1, title: 'Morning Check-in', desc: 'Claim the Daily Reward', reward: { gold: 100, bpxp: 50 } },
];
export const DAILY_POOL = [
  { id: 'd_rooms', kind: 'room', n: 3, title: 'Into the Fray', desc: 'Fight and win 3 adventure rooms', reward: { gold: 200, bpxp: 100 } },
  { id: 'd_rooms8', kind: 'room', n: 8, title: 'Battle-Hardened', desc: 'Win 8 adventure rooms', reward: { gold: 300, items: [{ id: 'stamina_potion', n: 1 }] } },
  { id: 'd_run', kind: 'run', n: 1, title: 'Off We Go', desc: 'Finish an adventure (win or retreat)', reward: { gold: 150, bpxp: 100 } },
  { id: 'd_win', kind: 'win', n: 1, title: 'Victory March', desc: 'Win an adventure', reward: { gold: 250, items: [{ id: 'wooden_box', n: 1 }] } },
  { id: 'd_boss', kind: 'boss', n: 1, title: 'Boss Hunter', desc: 'Defeat a boss', reward: { gold: 200, items: [{ id: 'iron_ore', n: 5 }] } },
  { id: 'd_send', kind: 'exp_send', n: 2, title: 'Scouting Party', desc: 'Send 2 expedition parties', reward: { gold: 120, items: [{ id: 'herb', n: 5 }, { id: 'wood', n: 5 }] } },
  { id: 'd_claim', kind: 'exp_claim', n: 1, title: 'Welcome Home', desc: 'Bring home an expedition report', reward: { gold: 150, bpxp: 80 } },
  { id: 'd_gift', kind: 'gift', n: 2, title: 'Good Neighbour', desc: 'Give 2 gifts to the townsfolk', reward: { gold: 150, items: [{ id: 'honeycomb', n: 3 }] } },
  { id: 'd_collect', kind: 'collect', n: 1, title: 'Presents!', desc: 'Collect gifts from a townsfolk back from a trip', reward: { gold: 120, bpxp: 60 } },
  { id: 'd_talk', kind: 'talk', n: 2, title: 'Camp Chatter', desc: 'Chat with 2 townsfolk', reward: { gold: 100, bpxp: 50 } },
  { id: 'd_forge', kind: 'forge', n: 1, title: 'Hot Iron', desc: 'Work at the Blacksmith (upgrade, options or fusion)', reward: { gold: 100, items: [{ id: 'iron_ore', n: 6 }] } },
  { id: 'd_box', kind: 'box', n: 2, title: 'Unboxing Day', desc: 'Open 2 boxes or chests', reward: { gold: 200, bpxp: 60 } },
  { id: 'd_train', kind: 'training', n: 1, title: 'Practice Makes Perfect', desc: 'Train in the Training Arena', reward: { gold: 100, items: [{ id: 'exp_scroll_small', n: 1 }] } },
  { id: 'd_pvp', kind: 'pvp', n: 1, title: 'Friendly Duel', desc: 'Play a PVP match', reward: { gold: 300, bpxp: 120 }, online: true },
];
/** Bonus chest for finishing every daily quest of the day. */
export const DAILY_BONUS = { title: 'Daily Chest', desc: 'Complete all daily quests', reward: { stars: 1, bpxp: 200, items: [{ id: 'wooden_box', n: 1 }] } };
export const DAILY_RANDOM = 4;

export const WEEKLY_POOL = [
  { id: 'w_rooms', kind: 'room', n: 40, title: 'Veteran Adventurer', desc: 'Win 40 adventure rooms', reward: { gold: 1000, bpxp: 400 } },
  { id: 'w_runs', kind: 'run', n: 7, title: 'Seven Journeys', desc: 'Finish 7 adventures', reward: { gold: 800, items: [{ id: 'golden_box', n: 1 }] } },
  { id: 'w_boss', kind: 'boss', n: 5, title: 'Giant Slayer', desc: 'Defeat 5 bosses', reward: { gold: 600, items: [{ id: 'anti_break_scroll', n: 1 }] } },
  { id: 'w_send', kind: 'exp_send', n: 10, title: 'Master Scout', desc: 'Send 10 expedition parties', reward: { gold: 700, items: [{ id: 'material_crate', n: 1 }, { id: 'key_bronze', n: 1 }] } },
  { id: 'w_gift', kind: 'gift', n: 10, title: 'Beloved Neighbour', desc: 'Give 10 gifts to the townsfolk', reward: { gold: 600, bpxp: 300 } },
  { id: 'w_forge', kind: 'forge', n: 5, title: 'Forge Regular', desc: 'Work at the Blacksmith 5 times', reward: { gold: 500, items: [{ id: 'emberstone', n: 3 }] } },
  { id: 'w_box', kind: 'box', n: 10, title: 'Treasure Collector', desc: 'Open 10 boxes or chests', reward: { gold: 700, bpxp: 300 } },
  { id: 'w_dailies', kind: 'dquest', n: 15, title: 'Steady Hands', desc: 'Complete 15 daily quests', reward: { stars: 1, bpxp: 500 } },
  { id: 'w_collect', kind: 'collect', n: 5, title: 'Gift Season', desc: 'Collect 5 townsfolk trip gifts', reward: { gold: 500, items: [{ id: 'gem_pouch', n: 1 }] } },
  { id: 'w_pvp', kind: 'pvp', n: 5, title: 'Arena Contender', desc: 'Play 5 PVP matches', reward: { gold: 900, stars: 1 }, online: true },
];
export const WEEKLY_COUNT = 5;
/** Bonus chest for finishing every weekly quest. */
export const WEEKLY_BONUS = { title: 'Weekly Chest', desc: 'Complete all weekly quests', reward: { stars: 2, bpxp: 600, items: [{ id: 'golden_box', n: 1 }] } };

export const QUEST_BY_ID = Object.fromEntries([...DAILY_FIXED, ...DAILY_POOL, ...WEEKLY_POOL].map((q) => [q.id, q]));
export const QUEST_KINDS = ['room', 'run', 'win', 'boss', 'exp_send', 'exp_claim', 'gift', 'collect', 'talk', 'forge', 'box', 'training', 'pvp', 'daily', 'dquest'];
