// Codex text content (English source; Thai lives in src/i18n/th_codex.js). Numbers are read from the data tables
// where they exist, so the text follows balance changes (Thai uses numeric templates: digits -> {0}, {1}, ...).
const pct = (x) => Math.round(x * 100) + '%';
const rng = (a) => (Array.isArray(a) ? `${a[0]}-${a[1]}` : String(a));

/** One-line "how it fights" per monster id: (enemyDef) => English. */
export const MONSTER_LINES = {
  goblin_grunt: (e) => `Melee chaser: rushes the nearest hero and swings its club after a ${e.windup} s wind-up.`,
  goblin_archer: (e) => `Keeps about ${e.keepDist} px away, shows a red aim line for ${e.aimTime} s, then looses an arrow.`,
  goblin_shaman: (e) => `Hangs back, heals goblins within ${e.healR} px for ${e.heal} HP every ${e.healEvery} s and throws slow green orbs. Take it out first!`,
  shadow_wisp: (e) => `Fast, erratic night spirit. Its touch drains ${e.sanityDmg} Courage; it avoids light and takes x${e.lightVuln} damage inside it.`,
  mushroom_bomber: (e) => `Waddles up to a hero, swells for ${e.swell} s (red circle, r ${e.blastR}) and explodes. Dash away!`,
  goblin_brute: (e) => `Elite. Ground slam (r ${e.slamR}) every ${e.slamEvery} s and a long charge along a line every ${e.chargeEvery} s.`,
  skeleton_warrior: (e) => `Melee chaser with a ${pct(e.reassembleChance)} chance to pull its bones back together once, ${e.reassembleTime} s after falling.`,
  skeleton_archer: () => 'Shoots like a goblin archer, but every third volley is a fan of 3 arrows.',
  skeleton_mage: (e) => `Fires slow homing violet orbs and raises ${e.summonCount} skeleton warriors every ${e.summonEvery} s (max ${e.summonMax}).`,
  vampire_bat: (e) => `Zig-zags in swarms of ${rng(e.swarm)}; every bite heals the bat.`,
  cursed_knight: (e) => `Elite. ${e.comboHits}-hit sword combo with cone warnings and a dash slash along a line every ${e.dashEvery} s.`,
  void_imp: (e) => `Blinks next to a hero in a purple puff every ${e.blinkEvery} s, then claws.`,
  shadow_hound: (e) => `Pounces: a line warning for ${e.pounceTime} s, then a ${e.pounceDist} px leap.`,
  eye_watcher: (e) => `Floats far away, aims a thin red line for ${e.aimTime} s, then fires a long laser beam. Step off the line!`,
  nightmare_reaper: (e) => `Elite. ${e.sweepArc}° scythe sweep, teleports around and casts Dark Pulse, which drains the Hold of nearby flags.`,
  frost_wolf: (e) => `Pounces along a line (${e.leapDist} px); its bite chills you for ${e.chill} s.`,
  yeti_cub: () => 'Sturdy melee chaser that throws a quick double punch.',
  snow_shaman: (e) => `Keeps about ${e.keepDist} px away and lobs arcing snowballs (circle where they land) that chill.`,
  ice_wraith: (e) => `Flyer that drifts through walls; its claw chills. At night it takes x${e.lightVuln} damage inside light.`,
  frost_troll: (e) => `Elite. Ice-club slam (r ${e.slamR}) and a ${e.spikeLen} px line of ice spikes; both chill.`,
  sand_scorpion: (e) => `Fast melee chaser; its sting poisons (${e.poison.dps} dmg/s for ${e.poison.dur} s).`,
  mummy: (e) => `Slow tank. Lunges with a bandage grab that stuns for ${e.stun} s. Takes +${pct(e.fireVuln - 1)} fire damage.`,
  dune_raider: () => 'Throws boomerang scimitars that fly out and come back - dodge them twice!',
  sand_worm: (e) => `Burrows (untargetable dust trail), bursts up under a hero after a ${e.surfaceTime} s circle warning and stays up for ${e.upTime} s.`,
  anubis_guard: (e) => `Elite. Spear dash along a line and a spin sweep (r ${e.sweepR}); its shield blocks ${pct(e.shield)} of projectiles from the front.`,
  fire_imp: () => 'Blinks around and lobs fireballs (circle warning) that set heroes on fire.',
  magma_slime: (e) => `Hopping chaser; when it dies it splits into ${e.split.n} small Magma Slimelets.`,
  lava_salamander: (e) => `Dashes along a line warning and leaves a fire trail for ${e.trail.life} s (${e.trail.dps} dmg/s).`,
  obsidian_beetle: (e) => `Armored front: takes ${pct(1 - e.armor)} less damage from the front. Charges with its horn - hit it from behind!`,
  lava_golem: (e) => `Elite. Fist slam (r ${e.slamR}) and an eruption of ${rng(e.eruptCount)} lava circles that burn.`,
  swamp_frog: () => 'Hops around at range and spits poison along a line.',
  bog_ghoul: (e) => `Slow melee. Shoots a mud arm along a line: a grabbed hero is held for ${e.hold} s and dragged in for a bite.`,
  bog_troll: (e) => `Elite. Slam that leaves slowing mud pools, plus hurled mud. Regenerates ${(e.regen * 100).toFixed(1)}% HP per second - fire stops it for ${e.regenStop} s.`,
  harpy: (e) => `Flyer that dive-swoops along a ${e.diveDist} px line warning, then claws.`,
  storm_sprite: (e) => `Flying caster: calls lightning circles that stun for ${e.stun} s, then zips away.`,
  stone_gargoyle: (e) => `Elite. STONE SKIN: takes only ${pct(e.stone)} damage unless it is attacking. Dive crash circle and a wind gust ring.`,
  cave_spider: (e) => `Very fast hit-and-run biter; shoots webs that slow you by ${pct(e.webSlow.amt)} and leave a sticky patch.`,
  crystal_golemite: (e) => `Small armored golem: its crystal shell halves damage until it has soaked ${pct(e.shellHp)} of its HP, then it SHATTERS and speeds up.`,
  crystal_golem: (e) => `Elite. Slam, a crystal spike line and an ${e.shardN}-way shard burst.`,
  void_crystal: (e) => `Summoned by the Eclipse Colossus: a crystal that drains the Courage of heroes within ${e.drainR} px. Smash it!`,
  magma_slimelet: () => 'Pops out of a dying Magma Slime. Weak, but they come in pairs.',
  spiderling: () => "Queen Arachnia's brood: tiny, very fast spiders without the web shot.",
  tiger_cub: () => "Baihu's war-roar cubs: small, fast pouncers.",
  dream_plush: () => "Mumu's nightmare plushies: soft, but they still bite.",
  stone_pup: () => "Shishimaru's twin pup: sturdy, and it copies every roar slam.",
  beetle_guard: () => "Scarabus's beetle guards: small armoured scarabs.",
  mini_jelly: () => "A piece of Lumedusa: floats near a hero and pulses small shock circles.",
};

/** Boss patterns: (boss) => {patterns:[{name, text, shape}], phase2:[{name, text, shape}], tip}. */
export const BOSS_LINES = {
  goblin_king: (b, a, p2) => ({
    patterns: [
      { name: 'Cleaver Slam', shape: 'circle', text: `A huge red circle (r ${a.slam.r}) around the king - ${a.slam.dmg} damage.` },
      { name: 'Belly Charge', shape: 'line', text: `Charges across the arena along a wide line (${a.charge.dmg} damage).` },
      { name: 'Bomb Toss', shape: 'rain', text: `Throws ${rng(a.bombs.count)} bombs; each one lands in a red circle.` },
      { name: 'Rally Horn', shape: 'summon', text: `Blows his horn and ${rng(a.horn.summon)} goblins join the fight.` },
    ],
    phase2: [{ name: 'Enraged', shape: 'ring', text: `${pct(p2.speedMul - 1)} faster with shorter breaks; every slam sends out a shockwave ring.` }],
    tip: 'Dash through the shockwave ring - a dash makes you invulnerable for a moment.',
  }),
  bone_duke: (b, a) => ({
    patterns: [
      { name: 'Scythe Sweep', shape: 'cone', text: `A ${a.sweep.arc}° cone in front of him (r ${a.sweep.r}).` },
      { name: 'Soul Orbs', shape: 'ring', text: `Rings of ${rng(a.souls.count)} slow soul orbs spiral outward.` },
      { name: 'Raise the Dead', shape: 'summon', text: `Raises ${a.raise.summon} skeleton warriors.` },
      { name: 'Shadow Step', shape: 'teleport', text: 'Fades away and reappears right behind a hero.' },
    ],
    phase2: [{ name: 'Extinguish', shape: 'flag', text: 'Tears down every captured flag - capture them again while he attacks. Soul rings change direction.' }],
    tip: 'In phase 2 send someone back to the flags: their zones keep your Courage up.',
  }),
  eclipse_colossus: (b, a) => ({
    patterns: [
      { name: 'Core Laser', shape: 'line', text: 'A warned beam that slowly sweeps across the arena.' },
      { name: 'Rockfall', shape: 'rain', text: `${rng(a.rockfall.count)} rocks fall into red circles.` },
      { name: 'Shockwave', shape: 'ring', text: 'An expanding ring of force - dash through it!' },
      { name: 'Void Crystals', shape: 'summon', text: `Grows ${a.crystals.count} crystals that drain Courage - break them.` },
    ],
    phase2: [{ name: 'Deepening Eclipse', shape: 'moon', text: 'The arena darkens, flag zones shrink, the lasers come in pairs and rocks fall faster.' }],
    tip: 'Break the void crystals quickly, or your Courage will melt away.',
  }),
  yeti_king: (b, a, p2) => ({
    patterns: [
      { name: 'Snowball Barrage', shape: 'rain', text: `${rng(a.snowballs.count)} arcing snowballs land in circles and chill.` },
      { name: 'Ground Pound', shape: 'circle', text: `A slam (r ${a.pound.r}) followed by ${a.pound.icicles} falling icicles.` },
      { name: 'Frost Breath', shape: 'cone', text: `A ${a.breath.arc}° freezing cone that chills.` },
      { name: 'Howl', shape: 'summon', text: `Calls ${a.howl.summon} frost wolves.` },
    ],
    phase2: [{ name: 'Blizzard', shape: 'snow', text: `Heroes are ${pct(p2.blizzardSlow)} slower outside flag zones and the breath sweeps ${a.breath.arc2}°.` }],
    tip: 'Fight from inside a captured flag zone during the blizzard.',
  }),
  scorpion_queen: (b, a) => ({
    patterns: [
      { name: 'Tail Stab', shape: 'circle', text: `${a.stab.n} quick circles on one hero; the sting poisons.` },
      { name: 'Pincer Sweep', shape: 'cone', text: `A ${a.pincer.arc}° sweep in front of her.` },
      { name: 'Burrow', shape: 'circle', text: 'Dives into the sand and bursts out under a hero in a big circle.' },
      { name: 'Venom Pools', shape: 'pool', text: `${a.venom.count} lingering poison puddles.` },
      { name: 'Brood', shape: 'summon', text: `Calls ${a.brood.summon} sand scorpions.` },
    ],
    phase2: [{ name: 'Sandstorm', shape: 'tornado', text: `${a.tornado.n} sand tornadoes roam the arena.` }],
    tip: 'When she burrows, keep moving - the circle opens under the hero she is chasing.',
  }),
  cinder_drake: (b, a) => ({
    patterns: [
      { name: 'Fire Breath', shape: 'cone', text: `A sweeping ${a.breath.arc}° cone of fire that burns.` },
      { name: 'Meteor Rain', shape: 'rain', text: `${rng(a.meteors.count)} meteors fall into circles.` },
      { name: 'Tail Swipe', shape: 'cone', text: 'Sweeps the area behind the drake.' },
      { name: 'Wing Gust', shape: 'ring', text: 'A ring of wind that knocks heroes away.' },
      { name: 'Lava Pools', shape: 'pool', text: `${rng(a.lava.count)} pools of lava burn the ground for ${a.lava.life} s.` },
    ],
    phase2: [{ name: 'Sky Dive', shape: 'circle', text: `Takes off (untargetable for ${a.dive.air} s - watch the shadow) and crashes onto a hero (r ${a.dive.r}); lava pools come twice as often.` }],
    tip: 'Follow the shadow during the sky dive and dash out of the big circle.',
  }),
  toad_king: (b, a) => ({
    patterns: [
      { name: 'Tongue Lash', shape: 'line', text: `A ${a.tongue.len} px line; a hero it hits is yanked toward the toad.` },
      { name: 'Belly Flop', shape: 'circle', text: `Leaps and lands in a big circle (r ${a.flop.r}), leaving mud pools that slow.` },
      { name: 'Venom Spit', shape: 'pool', text: `${a.spit.count} poison pools.` },
      { name: 'Croak', shape: 'summon', text: `Calls ${a.croak.summon} swamp frogs.` },
    ],
    phase2: [{ name: 'Swamp Gas', shape: 'cloud', text: `${a.gas.n} poison gas clouds drift across the marsh.` }],
    tip: 'Never stand in line with his mouth when the tongue warning appears.',
  }),
  storm_griffin: (b, a) => ({
    patterns: [
      { name: 'Dive Bomb', shape: 'line', text: `Dives along a ${a.dive.dist} px line.` },
      { name: 'Wind Gust', shape: 'ring', text: 'A ring of wind that blows heroes away.' },
      { name: 'Lightning', shape: 'rain', text: `${rng(a.lightning.count)} lightning circles; each strike stuns briefly.` },
      { name: 'Feather Volley', shape: 'cone', text: `A fan of ${a.feathers.n} razor feathers.` },
    ],
    phase2: [{ name: 'Storm Front', shape: 'tornado', text: `A wind tornado roams, and Zephyra flies off for ${a.flyoff.passes} strafing passes before crash-landing.` }],
    tip: 'During the fly-off, watch the arena edges for her strafing lines.',
  }),
  crystal_spider: (b, a) => ({
    patterns: [
      { name: 'Web Shot', shape: 'pool', text: `${a.web.n} webs that slow heroes by ${pct(a.web.slow.amt)}.` },
      { name: 'Crystal Spikes', shape: 'line', text: 'A line of crystal spikes toward every hero.' },
      { name: 'Leg Stab', shape: 'circle', text: `${a.stab.n} quick stab circles.` },
      { name: 'Brood', shape: 'summon', text: `Hatches ${a.brood.summon} spiderlings.` },
    ],
    phase2: [{ name: 'Shard Storm', shape: 'rain', text: `Crystal shards rain down and ${a.webzone.n} web zones cover the cave for good.` }],
    tip: 'Clear the spiderlings fast - they swarm the heroes in the back.',
  }),
  // ---- V4 / V5 rotation bosses (kits: game/bosses_v4.js, bosses_v5.js)
  jade_dragon: (b, a) => ({
    patterns: [
      { name: 'Pearl Beam', shape: 'line', text: `A jade beam from his pearl sweeps ${Math.round(a.beam.sweep * 57)}° across the arena.` },
      { name: 'Whirlpools', shape: 'pool', text: `${a.whirl.n} whirlpools pull heroes toward their eye.` },
      { name: 'Rain-Cloud Bolts', shape: 'rain', text: `${rng(a.bolts.count)} lightning circles; each strike stuns briefly.` },
    ],
    phase2: [{ name: 'Into the Clouds', shape: 'cloud', text: `He vanishes into the clouds and strafes the arena ${a.dive.passes} times, dropping lightning as he passes.` }],
    tip: 'Step sideways out of the beam - it only sweeps one way.',
  }),
  white_tiger: (b, a) => ({
    patterns: [
      { name: 'Claw Combo', shape: 'line', text: `${a.claws.n} dashing claw strikes in a row, each on its own red line.` },
      { name: 'Blade Sweep', shape: 'cone', text: `A ${a.sweep.arc}° sweep of his great blade (r ${a.sweep.r}).` },
      { name: 'Steel Wind', shape: 'line', text: `${a.waves.n} crescent waves of wind fly out in a fan.` },
    ],
    phase2: [{ name: 'War Roar', shape: 'summon', text: `Tiger cubs join the fight and the claw combo gains one more dash.` }],
    tip: 'Count the claw dashes - after the last one he needs a breather.',
  }),
  black_tortoise: (b, a) => ({
    patterns: [
      { name: 'Shell Roll', shape: 'line', text: 'Spins in his shell and rolls along a wide red line.' },
      { name: 'Tidal Pound', shape: 'ring', text: `A ground pound (r ${a.pound.r}) and a tide ring rolling outward.` },
      { name: 'Snake Spit', shape: 'pool', text: `His snake spits ${a.spit.count} poison puddles.` },
    ],
    phase2: [{ name: 'Shell Guard', shape: 'circle', text: `Hides in his shell for ${a.shell.dur} s (takes ${pct(1 - a.shell.dr)} less damage) while geysers erupt under the heroes.` }],
    tip: 'Do not waste your ultimate on the shell - dodge the geysers and wait.',
  }),
  vermilion_phoenix: (b, a) => ({
    patterns: [
      { name: 'Fire Feathers', shape: 'cone', text: `A fan of ${a.feathers.n} burning feathers.` },
      { name: 'Flaming Dive', shape: 'line', text: 'Dives along a red line and leaves a trail of fire.' },
      { name: 'Ember Rain', shape: 'rain', text: `${rng(a.embers.count)} embers fall on red circles.` },
    ],
    phase2: [{ name: 'Rebirth Egg', shape: 'circle', text: `The first time she falls she becomes a burning egg. Break it within ${a.rebirth.time} s or she hatches again with ${pct(a.rebirth.revivePct)} HP and a fire nova.` }],
    tip: 'Save your strongest attacks for the egg.',
  }),
  thunder_qilin: (b, a) => ({
    patterns: [
      { name: 'Thunder Stomp', shape: 'circle', text: `Stomps a red circle (r ${a.stomp.r}) - heroes inside are stunned.` },
      { name: 'Zig-Zag Charge', shape: 'line', text: `${a.zigzag.legs} quick lightning dashes, changing direction each time.` },
      { name: 'Chain Orbs', shape: 'ring', text: `${a.orbs.n} homing thunder orbs; a hit chains to the nearest friend.` },
    ],
    phase2: [{ name: 'Storm Halo', shape: 'rain', text: 'Lightning keeps striking the hero who stands farthest away.' }],
    tip: 'Stay together in phase 2, but not too close - chain lightning jumps between friends.',
  }),
  panda_sage: (b, a) => ({
    patterns: [
      { name: 'Staff Spin', shape: 'circle', text: `Spins his bamboo staff in a red circle, hitting ${a.spin.hits} times.` },
      { name: 'Belly Roll', shape: 'line', text: 'Rolls across the arena along a wide red line.' },
      { name: 'Bamboo Spikes', shape: 'line', text: 'A line of bamboo spikes toward every hero (roots them briefly).' },
    ],
    phase2: [{ name: 'Inner Peace', shape: 'circle', text: `Sits down to meditate and heals ${pct(a.meditate.healPct)} - unless the heroes deal ${pct(a.meditate.breakPct)} of his HP or stun him first. Then he is dazed and takes extra damage.` }],
    tip: 'When he sits down, everyone attack at once!',
  }),
  lotus_koi: (b, a) => ({
    patterns: [
      { name: 'Bubble Barrage', shape: 'ring', text: `A ring of ${a.bubbles.n} bubbles that slow heroes they touch.` },
      { name: 'Water Jet', shape: 'line', text: 'A sweeping water jet from her mouth.' },
      { name: 'Splash Dive', shape: 'teleport', text: 'Dives under the floor and bursts out under a hero.' },
    ],
    phase2: [{ name: 'Koi Dragon', shape: 'line', text: 'Turns golden: wider, longer water jets and more bubbles.' }],
    tip: 'Watch for the ripples - that is where she will burst out.',
  }),
  dream_baku: (b, a) => ({
    patterns: [
      { name: 'Dream Bubbles', shape: 'ring', text: `A slow spiral of ${a.bubbles.n} dream bubbles.` },
      { name: 'Snore Wave', shape: 'ring', text: `A snore (r ${a.snore.r}) that sends a wave rolling outward.` },
      { name: 'Drowsy Puddles', shape: 'pool', text: `${a.puddles.count} dream puddles that make heroes sleepy and slow.` },
    ],
    phase2: [{ name: 'Sweet Dreams', shape: 'summon', text: 'Nightmare plushies join in and the bubbles come in pairs.' }],
    tip: 'Dash through the snore wave.',
  }),
  lion_dog: (b, a) => ({
    patterns: [
      { name: 'Stone-Ball Roll', shape: 'line', text: 'Rolls his stone ball along a wide red line.' },
      { name: 'Guardian Roar', shape: 'ring', text: `A roar slam (r ${a.roar.r}) and a shockwave ring.` },
      { name: 'Shrine Rockfall', shape: 'rain', text: `${rng(a.rockfall.count)} rocks fall from the shrine.` },
    ],
    phase2: [{ name: 'Guardian Twins', shape: 'summon', text: 'A stone pup joins him and copies every roar slam.' }],
    tip: 'Defeat the stone pup first - its copied slams add up.',
  }),
  scarab_pharaoh: (b, a) => ({
    patterns: [
      { name: 'Sand Ambush', shape: 'teleport', text: 'Burrows into the sand and bursts out under a hero.' },
      { name: 'Sun-Ball Charge', shape: 'line', text: 'Rolls a blazing sun ball along a wide red line.' },
      { name: 'Sand Vortex', shape: 'pool', text: `${a.vortex.n} sand vortexes that pull heroes in.` },
    ],
    phase2: [{ name: 'Sun Disk', shape: 'line', text: 'Fires a sweeping sun laser and calls beetle guards.' }],
    tip: 'When the floor rumbles, keep moving.',
  }),
  cloud_whale: (b, a) => ({
    patterns: [
      { name: 'Blowhole Rain', shape: 'rain', text: `${rng(a.spout.count)} raindrops fall on red circles.` },
      { name: 'Cloud Dive', shape: 'cloud', text: `Swims into the clouds and dives across the arena ${a.dive.passes} times.` },
      { name: 'Tail Splash', shape: 'ring', text: `A tail splash (r ${a.tail.r}) and a wave rolling outward.` },
    ],
    phase2: [{ name: 'Thunderstorm', shape: 'rain', text: `Every ${a.storm.every} s lightning strikes ${a.storm.count} spots and stuns.` }],
    tip: 'Watch the arena edges for the diving lines.',
  }),
  star_jelly: (b, a) => ({
    patterns: [
      { name: 'Tentacle Shock', shape: 'circle', text: `A shock circle (r ${a.tentacle.r}) that stuns heroes inside.` },
      { name: 'Starfall', shape: 'rain', text: `${rng(a.starfall.count)} stars fall on red circles.` },
      { name: 'Orbiting Stars', shape: 'ring', text: `${a.orbit.n} stars circle around her for ${a.orbit.dur} s.` },
    ],
    phase2: [{ name: 'Star Split', shape: 'summon', text: `${a.split.n} mini jellies split off, and her lightning chains between heroes.` }],
    tip: 'Clear the mini jellies quickly - their shocks stack up.',
  }),
};
/** Generic fallback for bosses added later. */
export function bossFallback(b) {
  return { patterns: Object.keys(b.attacks || {}).map((k) => ({ name: k.charAt(0).toUpperCase() + k.slice(1), shape: 'circle', text: 'A dangerous attack - watch for the red warning.' })),
    phase2: [{ name: 'Phase 2', shape: 'ring', text: 'Below 50% HP the boss gets faster and angrier.' }], tip: '' };
}
