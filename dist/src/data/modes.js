// Mission modes registry (pure data). The code lives in src/game/modes/<id>.js; this table decides which modes exist,
// how often they are rolled into a run and from which act on. Remove an entry (or set enabled:false) to drop a mode.
// Master switch: config.js MODES_ENABLED (code) + Options > Mission Modes (settings.modes / settings.modeOff[id]).
//
// Fields: id, name (UI, English), short (HUD tag), base (the node type it stands in for: feathers / gold / loot /
//   blessing routing all follow the base type), weight (roll weight), enabled, minAct (0 = from act I), bonus (extra Moon
//   Tokens on a full win), rare (true = the blessing after it is a rare one), color (map / HUD accent), inspiration,
//   objective (map ribbon), desc (map panel, **bold** allowed), intro (one-line how-to shown under the HUD plate),
//   titles (quest names), reward (map "Potential Drops" label).
export const MODE_LIST = [
  {
    id: 'lantern_escort', name: 'Lantern Escort', short: 'ESCORT', base: 'survive', weight: 10, enabled: true, minAct: 0,
    bonus: 3, rare: false, color: '#ffc94a', inspiration: 'Overwatch payload',
    objective: 'Escort the lantern cart',
    desc: 'Walk **beside** the **Lantern Cart** to roll it to the far gate - its warmth heals you. Monsters stop it and burn its **oil**!',
    intro: 'Walk beside the cart to push it. Monsters next to it stop it and drain its oil.',
    titles: ['The Last Lantern Run', 'Light on Wheels', 'Oil for the Watchtower', 'Roll Out the Lantern', 'The Lamplighter\'s Road'],
    reward: 'Blessing + Tokens',
  },
  {
    id: 'gem_grab', name: 'Gem Grab', short: 'GEMS', base: 'battle', weight: 10, enabled: true, minAct: 0,
    bonus: 2, rare: false, color: '#c07aff', inspiration: 'Brawl Stars Gem Grab',
    objective: 'Hold the gems as a team',
    desc: 'Grab the gems the **Gem Mine** spits out and **hold the target** as a team until the countdown ends. Beware Gem Snatchers!',
    intro: 'Walk over gems to grab them. Hold the target count until the countdown ends.',
    titles: ['Glitter and Greed', 'The Gem Rush', 'Shiny Business', 'The Crystal Scramble', 'Finders Keepers'],
    reward: 'Blessing + Tokens',
  },
  {
    id: 'closing_dark', name: 'Closing Dark', short: 'STORM', base: 'survive', weight: 8, enabled: true, minAct: 0,
    bonus: 3, rare: true, color: '#9b6bff', inspiration: 'Battle royale storm',
    objective: 'Survive the closing dark',
    desc: 'The **circle of light** shrinks four times and the dark outside burns. Survive it, then defeat the **Gloom Warden**.',
    intro: 'Stay inside the light circle. It shrinks four times, then the Gloom Warden comes.',
    titles: ['When the Light Shrinks', 'The Closing Dark', 'Last Circle Standing', 'The Eclipse Tightens', 'Edge of the Lantern'],
    reward: 'Rare Blessing',
  },
  {
    id: 'hold_hearth', name: 'Hold the Hearth', short: 'DEFEND', base: 'survive', weight: 9, enabled: true, minAct: 0,
    bonus: 3, rare: false, color: '#ff8a3a', inspiration: 'Orcs Must Die / tower defense',
    objective: 'Defend the hearth',
    desc: 'Raiders march on the **Hearth**. Spend **light shards** from fallen monsters on **totems** and hold every wave.',
    intro: 'Kill monsters for light shards. Hold Interact on a stone pad to build a totem.',
    titles: ['Keep the Fire Burning', 'The Hearth Must Hold', 'Embers Against the Horde', 'Siege of the Campfire', 'Totems at Dusk'],
    reward: 'Blessing + Tokens',
  },
  {
    id: 'treasure_dig', name: 'Treasure Dig', short: 'DIG', base: 'battle', weight: 8, enabled: true, minAct: 0,
    bonus: 2, rare: true, color: '#ffd23f', inspiration: 'Spelunky / Minecraft treasure hunting',
    objective: 'Dig up 3 lost relics',
    desc: '**Ping** to find dig sites, then hold Interact to **dig** up the lost relics. Some sites hide an ambush... or a **Mimic**!',
    intro: 'Press Interact to ping for dig sites. Hold Interact on a site to dig. Find 3 relics.',
    titles: ['X Marks the Spot', 'Shovels and Secrets', 'The Buried Hoard', 'Dig, Dig, Run!', 'The Mimic\'s Garden'],
    reward: 'Rare Blessing',
  },
  {
    id: 'heat_gauntlet', name: 'Heat Gauntlet', short: 'HEAT', base: 'elite', weight: 7, enabled: true, minAct: 1,
    bonus: 2, rare: true, color: '#ff4a3a', inspiration: 'Hades Pact of Punishment',
    objective: 'Survive three mighty monsters',
    desc: 'Light **Heat Shrines** for extra Silver Tokens and loot, then defeat **three** mighty monsters in a row.',
    intro: 'Hold Interact on a shrine to add its Heat. Stand in the gate circle to begin.',
    titles: ['The Gauntlet of Embers', 'Trial by Fire', 'Pact of the Brave', 'Three Mighty Foes', 'Turn Up the Heat'],
    reward: 'Rare Blessing + Loot',
  },
];
export const MODE_IDS = MODE_LIST.map((m) => m.id);
export const MODES = Object.fromEntries(MODE_LIST.map((m) => [m.id, m]));
/** Mode rooms per act map (at most) and the chance for each eligible node. */
export const MODE_ROLL = { perAct: [2, 2, 3], chance: 0.45, types: ['battle', 'survive', 'altar', 'elite'] };
