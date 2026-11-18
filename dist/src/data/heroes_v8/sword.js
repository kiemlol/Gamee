// V8 Explore heroes, group "sword" (filled by its owner). Same record shape as src/data/heroes.js HEROES entries.
// Every V8 hero has unlock: 'explore' (recruited through Explore > Bonds at 100%, see src/game/explore_bonds.js).
// MUST NOT import src/data/heroes.js (circular): plain data only.
// Four SWORDMAN heroes, abilities in src/game/abilities_v8/sword.js, Thai in src/i18n/th_v8_sword.js.
//   rook     Pirate Swashbuckler  cutlass + flintlock; trait Flintlock Flourish (every 4th basic fires the pistol)
//   sylas    Elven Guardian       leafblade + nature; trait Leafguard (basic hits grow a leaf shield)
//   hrolf    Orc Viking           bearded axe + war horn; trait Berserkergang (kills stack attack / move speed)
//   morgash  Shadow Orc           cursed rune-axe of shadow; trait Unyielding Shadow (low HP: more damage + lifesteal)
// Art: heroes/<id>_0..3 copied from the bram_pirate / bram_elfguard / brakka_viking / brakka_shadow costumes.
// height = size rule (opaque area of <id>_0 at that height = Milo's at 108, see docs/V8_HEROES_BRIEF.md).
// Extra voice keys (ability shouts): rook.board / broadside, sylas.thorn / stag, hrolf.hurl / horn, morgash.step / eclipse.

export const HEROES_V8_SWORD = {
  rook: {
    id: 'rook', class: 'swordman', attackType: 'melee', name: 'Rook', title: 'Pirate Swashbuckler', role: 'Melee Duelist',
    unlock: 'explore',
    desc: 'A cocky young pirate with a skull tricorn, a red bandana, a notched cutlass and a flintlock tucked in his belt. He picks a fight first and asks questions never, and he is much nicer once you have beaten him.',
    trait: { id: 'flintlock_flourish', name: 'Flintlock Flourish', desc: 'Every 4th basic attack also fires his flintlock pistol: 16 dmg, pierces 1 monster', every: 4, dmg: 16, speed: 1700, range: 720, pierce: 1 },
    hp: 145, speed: 262,
    basic: 'rook_basic', skill: 'rook_skill', ult: 'rook_ult',
    basicName: 'Cutlass Slash', basicDesc: 'Quick slashes that switch sides (115°, 118 px): 11 dmg each.',
    skillName: 'Boarding Rush', skillDesc: 'Dashes 270 px, slashing everything in the way (26 dmg, 0.6 s stun), then fires a point-blank pistol blast (70°, 230 px): 24 dmg and big knockback.', skillCd: 6,
    ultName: 'Ghost Ship Broadside', ultDesc: 'A glowing ghost galleon sails over the aim point and fires 3 broadsides: 15 cannonballs (r 90) of 32 dmg with knockback.',
    stats: {
      basic: { dmg: 11, rate: 0.34, arc: 115, range: 118, knockback: 32 },
      skill: { cd: 6, dist: 270, dur: 0.24, dmg: 26, stun: 0.6, hitR: 64, blastArc: 70, blastR: 230, blastDmg: 24, knockback: 170 },
      ult: { area: 230, r: 90, count: 15, volleys: 3, sail: 0.55, gap: 0.5, flight: 0.55, dmg: 32, knockback: 60, life: 2.9 },
    },
    muzzle: { x: 0.44, y: 0.42 }, botRange: 72, ultTarget: true,
    windup: { basic: 0.05, skill: 0.1, ult: 0.26 },
    fx: { main: '#3ae0c8', core: '#effffb', dark: '#0d4650', alt: '#ffc94a', red: '#ff5a32' },
    icons: { skill: 'icons/rook_skill', ult: 'icons/rook_ult' },
    sprite: 'heroes/rook', height: 112, color: '#2f5a8a', lightColor: '#ffe6b0', projColor: '#ffd36a',
    voice: { low: "Patch me up, matey! I'm leaking like an old barrel!", dread: "It's darker than the bottom of the sea... and I've BEEN there.", fear: "Can't see a thing! Who blew out the lanterns?!",
      pray: 'Hoist the colours, you lazy flag!', capture: 'That flag is ours now! Plunder secured!', flagLost: 'Oi! Nobody steals from a pirate! ...Except other pirates.', revive: 'Up you get! No sleeping on deck!',
      downed: 'Tell the sea... I was handsome...', kill: 'Yo-ho!', greet: 'Ahoy, mateys! Still sore about our little duel?', board: 'Boarding party, GO!', broadside: 'FIRE ALL CANNONS!',
      camp: ['I only fought you lot because you looked rich. You were not.', 'Every scar has a story. Most of mine are lies.', 'One day I will have a real ship. With real cannons. And a parrot!'] },
  },
  sylas: {
    id: 'sylas', class: 'swordman', attackType: 'melee', name: 'Sylas', title: 'Elven Guardian', role: 'Tank / Support',
    unlock: 'explore',
    desc: 'A calm elf warden of the old forest with golden hair, leaf-pattern armour and a living leaf shield. He can follow a squirrel\'s trail through a storm, and he has offered to help find your lost little friend.',
    trait: { id: 'leafguard', name: 'Leafguard', desc: 'His basic hits grow a leaf shield on him: +2% max HP per hit, up to 15% (fades 6 s after his last hit)', per: 0.02, max: 0.15, keep: 6 },
    hp: 165, speed: 250,
    basic: 'sylas_basic', skill: 'sylas_skill', ult: 'sylas_ult',
    basicName: 'Leafblade', basicDesc: 'A graceful elven slash (130°, 122 px): 14 dmg, knockback and a flurry of leaves.',
    skillName: 'Thornward', skillDesc: 'Glowing thorn vines burst out around Sylas (r 200): 24 dmg and roots monsters for 1.2 s. Allies within 320 px get a leaf shield worth 12% of their max HP for 5 s.', skillCd: 8,
    ultName: 'Spirit Stag', ultDesc: 'A great glowing spirit stag charges 950 px ahead (width 190): 70 dmg, knockback and a 1 s stun. Allies it passes get a leaf shield (15% max HP, 6 s), and its trail of flowers heals 6 HP/s for 4 s.',
    stats: {
      basic: { dmg: 14, rate: 0.42, arc: 130, range: 122, knockback: 45 },
      skill: { cd: 8, r: 200, dmg: 24, stun: 1.2, allyR: 320, shield: 0.12, shieldDur: 5, knockback: 60 },
      ult: { len: 950, width: 190, speed: 1150, dmg: 70, stun: 1.0, knockback: 150, shield: 0.15, shieldDur: 6, allyW: 150, bloomDur: 4, bloomHps: 6, bloomW: 120 },
    },
    muzzle: { x: 0.42, y: 0.44 }, botRange: 70, ultTarget: false, ultLine: { len: 950, w: 190 },
    windup: { basic: 0.07, skill: 0.14, ult: 0.28 },
    fx: { main: '#5ff07a', core: '#f4ffe8', dark: '#165a2a', alt: '#ffe27a', petal: '#ffb8e0' },
    icons: { skill: 'icons/sylas_skill', ult: 'icons/sylas_ult' },
    sprite: 'heroes/sylas', height: 110, color: '#4f8f3e', lightColor: '#e4ffc0', projColor: '#9dff8a',
    voice: { low: 'I am wounded. The forest will mend me... slowly.', dread: 'The dark is thick here. Even the owls have gone quiet.', fear: 'I cannot see. Listen... follow my voice.',
      pray: 'Rise, little flag, as a sapling rises to the sun.', capture: 'The flag stands tall. The forest approves.', flagLost: 'Our flag has fallen. We will raise it again, as spring returns.', revive: 'Breathe. The roots hold you. Now stand.',
      downed: 'The leaves... are falling...', kill: 'Return to the soil.', greet: 'Peace, travellers. I have found tracks of your little friend.', thorn: 'Thorns, rise!', stag: 'Run free, Spirit of the Wood!',
      camp: ['Your lost friend left tiny paw prints by the river. We are close.', 'I have guarded this forest for three hundred years. You are my favourite visitors.', 'Sleep. I will keep watch. Elves need very little sleep.'] },
  },
  hrolf: {
    id: 'hrolf', class: 'swordman', attackType: 'melee', name: 'Hrolf', title: 'Orc Viking', role: 'Melee Bruiser / War Cry',
    unlock: 'explore',
    desc: 'A cheerful orc raider with a horned helm, a braided red beard and a bearded axe. He sings sagas very badly and fights very well, and his war horn can be heard three valleys away.',
    trait: { id: 'berserkergang', name: 'Berserkergang', desc: 'Each monster he slays gives +8% attack speed and +4% move speed for 5 s (stacks up to 4)', aspd: 0.08, spd: 0.04, dur: 5, max: 4 },
    hp: 185, speed: 245,
    basic: 'hrolf_basic', skill: 'hrolf_skill', ult: 'hrolf_ult',
    basicName: 'Bearded Axe', basicDesc: 'A heavy axe chop (150°, 128 px): 18 dmg and knockback.',
    skillName: 'Hurl Axe', skillDesc: 'Hurls a spinning, glowing axe 560 px ahead that pierces every monster (26 dmg), then it flies back to him and hits them again (26 dmg).', skillCd: 6,
    ultName: 'Call of Valhalla', ultDesc: 'Blows his war horn: 3 aurora shockwaves (r 340) of 20 dmg + 0.7 s stun, lightning strikes 6 monsters nearby for 34 dmg, and allies within 520 px get +25% damage and +15% move speed for 8 s.',
    stats: {
      basic: { dmg: 18, rate: 0.5, arc: 150, range: 128, knockback: 70 },
      skill: { cd: 6, dmg: 26, range: 560, speed: 1050, back: 1250, width: 110, knockback: 80 },
      ult: { horn: 0.35, waves: 3, gap: 0.35, r: 340, dmg: 20, stun: 0.7, bolts: 6, boltR: 50, boltDmg: 34, buffR: 520, buff: 0.25, spd: 0.15, buffDur: 8 },
    },
    muzzle: { x: 0.5, y: 0.42 }, botRange: 76, ultTarget: false,
    windup: { basic: 0.09, skill: 0.12, ult: 0.28 },
    fx: { main: '#ffa83a', core: '#fff3d0', dark: '#7a2e0c', alt: '#6af0d8', aurora: '#8fff9a', sky: '#7ab8ff', violet: '#b48cff' },
    icons: { skill: 'icons/hrolf_skill', ult: 'icons/hrolf_ult' },
    sprite: 'heroes/hrolf', height: 110, color: '#c8742a', lightColor: '#ffd8a0', projColor: '#ffb84a',
    voice: { low: 'I need a healer! And then a feast!', dread: 'Dark as a winter night up north... I miss home.', fear: "Can't see! Then I swing at the loudest noise!",
      pray: 'Raise the banner! High, like a longship sail!', capture: 'SKOL! The flag is ours!', flagLost: 'They took our banner?! To the longships! ...We have no longships.', revive: 'Up, shield-friend! No napping in battle!',
      downed: 'Is this... Valhalla...? It smells like mud...', kill: 'SKOL!', greet: 'HAIL, friends! Who wants to hear a saga?', hurl: 'CATCH!', horn: 'HEAR THE HORN OF VALHALLA!',
      camp: ['I wrote a saga about our last fight. It has forty verses. Want to hear it?', 'Back home we sail longships over frozen seas. Here we walk. A lot.', 'An axe, a shield, a fire and friends. What more does an orc need? ...Mead.'] },
  },
  morgash: {
    id: 'morgash', class: 'swordman', attackType: 'melee', name: 'Morgash', title: 'Shadow Orc', role: 'Melee Bruiser / Assassin',
    unlock: 'explore',
    desc: 'An ash-skinned orc warlord with glowing violet eyes and a cursed rune-axe that drinks the light. Proud and stubborn: he only yields to someone who has beaten him more than once.',
    trait: { id: 'unyielding_shadow', name: 'Unyielding Shadow', desc: 'Below 40% HP he deals +25% damage and heals for 10% of the damage he deals', below: 0.4, dmg: 0.25, steal: 0.1 },
    hp: 175, speed: 248,
    basic: 'morgash_basic', skill: 'morgash_skill', ult: 'morgash_ult',
    basicName: 'Shadow Cleave', basicDesc: 'A cleave of violet shadow (140°, 126 px): 16 dmg and knockback.',
    skillName: 'Shadow Step', skillDesc: 'Melts into shadow and reappears up to 340 px away (behind the closest monster there) with an X-slash (r 150): 32 dmg and a 0.8 s stun. The shadow he leaves behind bursts for 20 dmg (r 140).', skillCd: 7,
    ultName: 'Eclipse Reaper', ultDesc: 'Darkens the sun over the aim point: shadow tendrils slow monsters inside (r 280) by 60%, 4 phantom axe slashes deal 18 dmg each, then a giant shadow axe falls from the eclipse: 72 dmg, knockback and a 1 s stun.',
    stats: {
      basic: { dmg: 16, rate: 0.46, arc: 140, range: 126, knockback: 55 },
      skill: { cd: 7, dist: 340, behind: 70, dmg: 32, r: 150, stun: 0.8, cloneDelay: 0.5, cloneR: 140, cloneDmg: 20 },
      ult: { r: 280, slashes: 4, start: 0.45, gap: 0.27, slashW: 150, slashDmg: 18, slow: 0.6, fallAt: 1.65, fall: 0.42, dmg: 72, stun: 1.0, knockback: 170, life: 2.75 },
    },
    muzzle: { x: 0.5, y: 0.45 }, botRange: 74, ultTarget: true,
    windup: { basic: 0.08, skill: 0.12, ult: 0.3 },
    fx: { main: '#a35cff', core: '#f2e6ff', dark: '#1a0830', alt: '#5a2aff', ink: '#0a0414', rim: '#d8b8ff' },
    icons: { skill: 'icons/morgash_skill', ult: 'icons/morgash_ult' },
    sprite: 'heroes/morgash', height: 103, color: '#4a3a5a', lightColor: '#c8a8ff', projColor: '#a35cff',
    voice: { low: 'Blood... It only makes the shadow hungrier.', dread: 'Darkness. My old friend. ...Why does it feel so cold tonight?', fear: 'Even I cannot see. This is not my shadow.',
      pray: 'Rise. Do not make me ask twice.', capture: 'The flag kneels to Morgash.', flagLost: 'Who dares take what Morgash guards?!', revive: 'Get up. Nobody falls until I say so.',
      downed: 'Not... yet... Morgash does not... yield...', kill: 'Into the dark.', greet: 'You beat me. Again. ...Fine. Morgash walks with you.', step: 'Behind you.', eclipse: 'Let the sun go dark!',
      camp: ['You beat me three times. I counted. Next time it will be different.', 'This fire is too bright. ...Sit closer. It is warm.', 'My axe drinks light. Do not lend it a lantern.'] },
  },
};
export const ORDER_V8_SWORD = ['rook', 'sylas', 'hrolf', 'morgash'];
