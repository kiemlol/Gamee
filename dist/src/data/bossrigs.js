// Boss auto-rig templates (src/core/bossrig.js). The rig is built automatically from each frame's alpha channel
// (feet / hips / chest / legs / arms from the silhouette); these templates pin the parts the silhouette can't tell
// apart (head vs. weapon on top, tails, wings, spider legs, the toad's belly...). Hand-placed by reading the PNGs.
//
// Coordinates are normalized to the frame's opaque content box (u: 0 = left .. 1 = right, v: 0 = top .. 1 = bottom).
// All boss art faces RIGHT (+u = forward); the renderer mirrors it for facing < 0.
// A bone is [pu, pv, cu, cv, r, s?]: pivot (joint) -> tip, influence radius r (in content heights), strength s.
// frames[i] = bones for base frame i (0 idle, 1 walk, 2 windup, 3 strike); a missing frame / bone inherits frame 0's.
// Bone names (the pose system keys on them):
//   head  armF armB (front / back arm or claw)  weapon weapon2 (child of `weaponParent`, default armF)
//   legF legB legM (feet)  tail0 tail1 tail2 (chain)  wingF wingB  belly  cape  abdomen  leg0..leg7 (spider / extra legs)
//   hips chest (optional; auto from the silhouette)
// amp: per-boss motion multipliers {idle, walk, windup, strike, roar, wings, tail, weapon, belly, cape, legs}.

/** Master switch (Options > Graphics > Boss Animation also toggles it at runtime). */
export const BOSS_RIG = true;

export const BOSS_RIGS = {
  goblin_king: {
    kind: 'biped',
    frames: [
      { head: [0.53, 0.44, 0.56, 0.14, 0.15, 1.6], armF: [0.64, 0.46, 0.76, 0.42, 0.08], weapon: [0.76, 0.42, 0.14, 0.10, 0.08, 2.2],
        armB: [0.24, 0.48, 0.12, 0.70, 0.09], belly: [0.50, 0.62, 0.52, 0.66, 0.15, 0.7],
        legF: [0.62, 0.80, 0.70, 0.97, 0.09], legB: [0.36, 0.80, 0.25, 0.97, 0.09] },
      { head: [0.55, 0.44, 0.60, 0.16, 0.15, 1.6], armF: [0.68, 0.46, 0.80, 0.37, 0.08], weapon: [0.80, 0.37, 0.10, 0.20, 0.08, 2.2],
        armB: [0.30, 0.50, 0.15, 0.66, 0.09], belly: [0.48, 0.64, 0.50, 0.68, 0.15, 0.7],
        legF: [0.64, 0.76, 0.86, 0.88, 0.09], legB: [0.40, 0.78, 0.35, 0.97, 0.09] },
      { head: [0.62, 0.62, 0.62, 0.40, 0.11, 1.6], armF: [0.74, 0.56, 0.64, 0.30, 0.07], weapon: [0.63, 0.30, 0.14, 0.05, 0.08, 2.2],
        armB: [0.46, 0.54, 0.44, 0.30, 0.07], belly: [0.52, 0.75, 0.52, 0.76, 0.12, 0.7],
        legF: [0.66, 0.88, 0.76, 0.98, 0.07], legB: [0.38, 0.88, 0.30, 0.98, 0.07] },
      { head: [0.62, 0.46, 0.60, 0.14, 0.15, 1.6], armF: [0.60, 0.50, 0.64, 0.68, 0.08], weapon: [0.64, 0.68, 0.96, 0.90, 0.10, 2.2],
        armB: [0.34, 0.50, 0.20, 0.62, 0.09], belly: [0.45, 0.65, 0.45, 0.68, 0.14, 0.7],
        legF: [0.62, 0.84, 0.64, 0.97, 0.08], legB: [0.32, 0.84, 0.10, 0.97, 0.08] },
    ],
    amp: { weapon: 1.2, belly: 1.2 },
  },
  bone_duke: {
    kind: 'biped', weaponParent: 'armB',
    frames: [
      { head: [0.60, 0.56, 0.66, 0.32, 0.13, 1.6], armB: [0.52, 0.56, 0.46, 0.60, 0.06], weapon: [0.46, 0.60, 0.30, 0.10, 0.07, 2],
        weapon2: [0.30, 0.08, 0.90, 0.25, 0.10, 2.2], armF: [0.70, 0.60, 0.76, 0.70, 0.06], cape: [0.46, 0.62, 0.22, 0.92, 0.14, 1.3],
        legF: [0.60, 0.80, 0.72, 0.98, 0.07], legB: [0.45, 0.80, 0.44, 0.98, 0.07] },
      { head: [0.66, 0.53, 0.70, 0.30, 0.14, 1.6], armB: [0.62, 0.56, 0.72, 0.62, 0.06], weapon: [0.72, 0.62, 0.32, 0.15, 0.07, 2],
        weapon2: [0.32, 0.12, 0.85, 0.06, 0.10, 2.2], armF: [0.74, 0.56, 0.78, 0.66, 0.06], cape: [0.56, 0.56, 0.10, 0.70, 0.16, 1.3],
        legF: [0.66, 0.80, 0.80, 0.98, 0.07], legB: [0.50, 0.80, 0.42, 0.98, 0.07] },
      { head: [0.55, 0.63, 0.55, 0.42, 0.12, 1.6], armB: [0.58, 0.58, 0.62, 0.36, 0.06], weapon: [0.62, 0.36, 0.25, 0.15, 0.07, 2],
        weapon2: [0.25, 0.12, 0.78, 0.05, 0.10, 2.2], armF: [0.64, 0.58, 0.70, 0.66, 0.06], cape: [0.48, 0.64, 0.30, 0.86, 0.13, 1.3],
        legF: [0.60, 0.84, 0.66, 0.98, 0.07], legB: [0.45, 0.84, 0.40, 0.98, 0.07] },
      { head: [0.60, 0.44, 0.66, 0.16, 0.14, 1.6], armB: [0.54, 0.52, 0.56, 0.60, 0.06], weapon: [0.56, 0.60, 0.88, 0.78, 0.07, 2],
        weapon2: [0.88, 0.78, 0.92, 0.48, 0.12, 2.2], armF: [0.62, 0.52, 0.66, 0.62, 0.06], cape: [0.46, 0.42, 0.10, 0.52, 0.17, 1.3],
        legF: [0.55, 0.80, 0.56, 0.97, 0.07], legB: [0.36, 0.80, 0.30, 0.97, 0.07] },
    ],
    amp: { cape: 1.3 },
  },
  yeti_king: {
    kind: 'biped',
    frames: [
      { head: [0.55, 0.46, 0.58, 0.14, 0.17, 1.6], armF: [0.70, 0.45, 0.83, 0.76, 0.13, 1.5], armB: [0.30, 0.45, 0.24, 0.76, 0.13, 1.5],
        legF: [0.64, 0.82, 0.66, 0.97, 0.09], legB: [0.40, 0.82, 0.30, 0.97, 0.09] },
      { head: [0.60, 0.44, 0.64, 0.14, 0.17, 1.6], armF: [0.72, 0.50, 0.86, 0.66, 0.13, 1.5], armB: [0.35, 0.50, 0.24, 0.76, 0.13, 1.5],
        legF: [0.66, 0.82, 0.72, 0.97, 0.09], legB: [0.40, 0.82, 0.34, 0.97, 0.09] },
      { head: [0.62, 0.62, 0.62, 0.32, 0.13, 1.6], armF: [0.72, 0.50, 0.74, 0.14, 0.13, 1.5], armB: [0.46, 0.48, 0.20, 0.14, 0.13, 1.5],
        legF: [0.70, 0.84, 0.76, 0.98, 0.08], legB: [0.45, 0.84, 0.40, 0.98, 0.08] },
      { head: [0.62, 0.52, 0.70, 0.30, 0.15, 1.6], armF: [0.70, 0.56, 0.84, 0.86, 0.13, 1.5], armB: [0.50, 0.56, 0.38, 0.86, 0.13, 1.5],
        cape: [0.42, 0.32, 0.12, 0.45, 0.14, 1.1], legF: [0.62, 0.84, 0.62, 0.97, 0.08], legB: [0.24, 0.76, 0.14, 0.95, 0.08] },
    ],
  },
  toad_king: {
    kind: 'blob', weaponParent: 'head',
    frames: [
      { head: [0.56, 0.50, 0.56, 0.12, 0.20, 1.5], belly: [0.55, 0.66, 0.55, 0.70, 0.20, 1.2], armF: [0.74, 0.62, 0.86, 0.66, 0.07],
        weapon2: [0.86, 0.68, 0.93, 0.40, 0.07, 2], cape: [0.30, 0.40, 0.10, 0.80, 0.15, 1.2],
        legF: [0.64, 0.86, 0.70, 0.98, 0.09], legB: [0.34, 0.86, 0.30, 0.98, 0.09] },
      { head: [0.60, 0.50, 0.62, 0.12, 0.20, 1.5], belly: [0.50, 0.70, 0.50, 0.72, 0.20, 1.2], armF: [0.72, 0.64, 0.80, 0.70, 0.07],
        weapon2: [0.80, 0.70, 0.88, 0.42, 0.07, 2], cape: [0.25, 0.45, 0.05, 0.56, 0.15, 1.2],
        legF: [0.55, 0.86, 0.56, 0.98, 0.09], legB: [0.35, 0.86, 0.30, 0.98, 0.09] },
      { head: [0.55, 0.50, 0.55, 0.12, 0.20, 1.5], belly: [0.50, 0.62, 0.50, 0.66, 0.24, 1.3], armF: [0.76, 0.66, 0.85, 0.72, 0.07],
        weapon2: [0.85, 0.74, 0.90, 0.45, 0.07, 2], cape: [0.20, 0.50, 0.08, 0.80, 0.14, 1.2],
        legF: [0.62, 0.88, 0.66, 0.98, 0.09], legB: [0.32, 0.88, 0.30, 0.98, 0.09] },
      { head: [0.35, 0.52, 0.35, 0.12, 0.17, 1.5], weapon: [0.44, 0.50, 0.96, 0.40, 0.07, 2.4], belly: [0.36, 0.70, 0.36, 0.72, 0.15, 1.1],
        armF: [0.50, 0.64, 0.55, 0.70, 0.05], weapon2: [0.55, 0.72, 0.58, 0.50, 0.06, 2], cape: [0.15, 0.45, 0.03, 0.80, 0.11, 1.2],
        legF: [0.45, 0.86, 0.46, 0.98, 0.08], legB: [0.20, 0.86, 0.16, 0.98, 0.08] },
    ],
    amp: { belly: 1.6, cape: 1.2, walk: 0.9 },
    // the scepter rides the front hand (weapon2 normally chains off weapon; here weapon = tongue on the head)
    parents: { weapon2: 'armF' },
  },
  cinder_drake: {
    kind: 'dragon', weaponParent: 'head',
    frames: [
      { head: [0.60, 0.48, 0.74, 0.18, 0.18, 1.6], wingB: [0.46, 0.46, 0.18, 0.34, 0.12, 1.6], tail0: [0.42, 0.76, 0.24, 0.76, 0.08, 1.5],
        tail1: [0.24, 0.76, 0.07, 0.64, 0.08, 1.7], armF: [0.68, 0.60, 0.82, 0.74, 0.07],
        legF: [0.64, 0.82, 0.76, 0.97, 0.08], legB: [0.46, 0.82, 0.30, 0.97, 0.08] },
      { head: [0.62, 0.48, 0.78, 0.24, 0.18, 1.6], wingB: [0.45, 0.46, 0.12, 0.38, 0.12, 1.6], tail0: [0.40, 0.76, 0.20, 0.76, 0.08, 1.5],
        tail1: [0.20, 0.76, 0.05, 0.68, 0.08, 1.7], armF: [0.74, 0.60, 0.86, 0.55, 0.07],
        legF: [0.65, 0.82, 0.85, 0.95, 0.08], legB: [0.42, 0.82, 0.30, 0.97, 0.08] },
      { head: [0.65, 0.32, 0.76, 0.08, 0.15, 1.6], wingB: [0.50, 0.36, 0.14, 0.34, 0.14, 1.6], tail0: [0.45, 0.80, 0.20, 0.80, 0.08, 1.5],
        tail1: [0.20, 0.80, 0.05, 0.72, 0.08, 1.7], armF: [0.75, 0.55, 0.92, 0.60, 0.07], armB: [0.45, 0.55, 0.30, 0.60, 0.07],
        legF: [0.62, 0.86, 0.68, 0.98, 0.08], legB: [0.45, 0.86, 0.40, 0.98, 0.08] },
      { head: [0.50, 0.52, 0.64, 0.25, 0.18, 1.6], weapon: [0.72, 0.50, 0.94, 0.50, 0.15, 2.2], wingB: [0.36, 0.38, 0.15, 0.25, 0.12, 1.6],
        tail0: [0.30, 0.76, 0.12, 0.75, 0.07, 1.5], tail1: [0.12, 0.75, 0.03, 0.62, 0.07, 1.7], armF: [0.55, 0.60, 0.60, 0.70, 0.06],
        legF: [0.45, 0.85, 0.50, 0.97, 0.07], legB: [0.30, 0.85, 0.25, 0.97, 0.07] },
    ],
    amp: { wings: 1.2, tail: 1.2 },
  },
  crystal_spider: {
    kind: 'spider',
    frames: [
      { head: [0.60, 0.60, 0.70, 0.62, 0.12, 1.4], abdomen: [0.48, 0.52, 0.30, 0.25, 0.22, 1.4],
        leg0: [0.40, 0.62, 0.05, 0.80, 0.07], leg1: [0.43, 0.66, 0.20, 0.92, 0.07], leg2: [0.50, 0.68, 0.46, 0.98, 0.07],
        leg3: [0.62, 0.70, 0.64, 0.92, 0.07], leg4: [0.70, 0.66, 0.94, 0.88, 0.07], leg5: [0.70, 0.58, 0.90, 0.60, 0.07] },
      null,
      { head: [0.60, 0.50, 0.66, 0.52, 0.12, 1.4], abdomen: [0.42, 0.50, 0.24, 0.32, 0.22, 1.4],
        leg0: [0.35, 0.62, 0.08, 0.80, 0.07], leg1: [0.40, 0.66, 0.30, 0.98, 0.07], leg2: [0.55, 0.68, 0.52, 0.88, 0.07],
        leg3: [0.65, 0.68, 0.90, 0.90, 0.07], leg4: [0.60, 0.45, 0.68, 0.10, 0.07, 1.4], leg5: [0.75, 0.48, 0.92, 0.10, 0.07, 1.4] },
      { head: [0.62, 0.58, 0.70, 0.62, 0.12, 1.4], abdomen: [0.48, 0.50, 0.32, 0.25, 0.22, 1.4],
        leg0: [0.40, 0.62, 0.02, 0.80, 0.07], leg1: [0.43, 0.66, 0.20, 0.92, 0.07], leg2: [0.52, 0.68, 0.40, 0.90, 0.07],
        leg3: [0.62, 0.70, 0.62, 0.95, 0.07], leg4: [0.72, 0.66, 0.90, 0.95, 0.07], leg5: [0.72, 0.58, 0.95, 0.65, 0.07] },
    ],
    amp: { legs: 1.2 },
  },
  scorpion_queen: {
    kind: 'scorpion',
    frames: [
      { head: [0.60, 0.66, 0.68, 0.44, 0.13, 1.5], tail0: [0.30, 0.62, 0.12, 0.36, 0.10, 1.5], tail1: [0.12, 0.36, 0.30, 0.05, 0.10, 1.6],
        tail2: [0.30, 0.05, 0.50, 0.20, 0.10, 1.8], armF: [0.66, 0.74, 0.90, 0.84, 0.10, 1.4], armB: [0.46, 0.74, 0.50, 0.92, 0.10, 1.4],
        leg0: [0.30, 0.76, 0.08, 0.86, 0.06], leg1: [0.36, 0.80, 0.22, 0.96, 0.06] },
      { head: [0.62, 0.62, 0.68, 0.40, 0.13, 1.5], tail0: [0.30, 0.62, 0.12, 0.36, 0.10, 1.5], tail1: [0.12, 0.36, 0.32, 0.05, 0.10, 1.6],
        tail2: [0.32, 0.05, 0.55, 0.20, 0.10, 1.8], armF: [0.66, 0.72, 0.88, 0.82, 0.10, 1.4], armB: [0.46, 0.76, 0.55, 0.95, 0.10, 1.4],
        leg0: [0.30, 0.76, 0.06, 0.86, 0.06], leg1: [0.36, 0.80, 0.22, 0.96, 0.06] },
      { head: [0.60, 0.68, 0.62, 0.46, 0.12, 1.5], tail0: [0.36, 0.56, 0.20, 0.35, 0.10, 1.5], tail1: [0.20, 0.35, 0.32, 0.05, 0.10, 1.6],
        tail2: [0.32, 0.05, 0.50, 0.16, 0.10, 1.8], armF: [0.70, 0.66, 0.90, 0.46, 0.10, 1.4], armB: [0.45, 0.66, 0.15, 0.60, 0.11, 1.4],
        leg0: [0.40, 0.80, 0.25, 0.95, 0.06], leg1: [0.55, 0.82, 0.50, 0.98, 0.06] },
      { head: [0.56, 0.76, 0.58, 0.56, 0.13, 1.5], tail0: [0.26, 0.60, 0.18, 0.25, 0.11, 1.5], tail1: [0.18, 0.25, 0.55, 0.05, 0.10, 1.6],
        tail2: [0.55, 0.05, 0.86, 0.45, 0.10, 1.8], armF: [0.66, 0.76, 0.82, 0.76, 0.10, 1.4], armB: [0.42, 0.80, 0.32, 0.95, 0.10, 1.4],
        leg0: [0.25, 0.76, 0.06, 0.88, 0.06], leg1: [0.32, 0.80, 0.18, 0.96, 0.06] },
    ],
    amp: { tail: 1.3 },
  },
  storm_griffin: {
    kind: 'quad',
    frames: [
      { head: [0.70, 0.52, 0.84, 0.28, 0.15, 1.6], wingF: [0.50, 0.40, 0.14, 0.56, 0.14, 1.6], tail0: [0.24, 0.70, 0.08, 0.80, 0.10, 1.5],
        legF: [0.72, 0.74, 0.86, 0.96, 0.08], legM: [0.55, 0.78, 0.54, 0.97, 0.08], legB: [0.32, 0.76, 0.28, 0.97, 0.08] },
      { head: [0.72, 0.50, 0.86, 0.28, 0.15, 1.6], wingF: [0.46, 0.40, 0.10, 0.60, 0.14, 1.6], tail0: [0.20, 0.70, 0.03, 0.80, 0.10, 1.5],
        legF: [0.75, 0.74, 0.90, 0.96, 0.08], legM: [0.52, 0.80, 0.50, 0.97, 0.08], legB: [0.26, 0.78, 0.30, 0.97, 0.08] },
      // wind-up / roar frame (2026-10-16: second front leg reaches forward IN FRONT of the chest gem = armF)
      { head: [0.57, 0.66, 0.71, 0.52, 0.12, 1.6], wingB: [0.44, 0.58, 0.12, 0.14, 0.15, 1.6], wingF: [0.59, 0.50, 0.76, 0.12, 0.12, 1.6],
        armF: [0.62, 0.75, 0.95, 0.74, 0.07, 1.5], tail0: [0.27, 0.80, 0.09, 0.72, 0.08, 1.5],
        legF: [0.66, 0.85, 0.72, 0.98, 0.07], legM: [0.40, 0.84, 0.43, 0.97, 0.07], legB: [0.25, 0.80, 0.20, 0.98, 0.07] },
      { head: [0.74, 0.52, 0.86, 0.40, 0.13, 1.6], wingF: [0.56, 0.44, 0.20, 0.14, 0.16, 1.6], wingB: [0.62, 0.40, 0.76, 0.10, 0.12, 1.6],
        tail0: [0.26, 0.64, 0.05, 0.58, 0.09, 1.5], legF: [0.80, 0.66, 0.97, 0.80, 0.08], legB: [0.26, 0.74, 0.12, 0.95, 0.08] },
    ],
    amp: { wings: 1.3 },
  },
  eclipse_colossus: {
    kind: 'golem',
    frames: [
      { head: [0.56, 0.36, 0.58, 0.10, 0.13, 1.5], armB: [0.26, 0.34, 0.12, 0.62, 0.14, 1.5], armF: [0.80, 0.40, 0.86, 0.66, 0.13, 1.5],
        legF: [0.62, 0.76, 0.66, 0.97, 0.11], legB: [0.36, 0.76, 0.30, 0.97, 0.11] },
      { head: [0.56, 0.34, 0.60, 0.10, 0.13, 1.5], armB: [0.26, 0.38, 0.08, 0.60, 0.14, 1.5], armF: [0.80, 0.40, 0.90, 0.60, 0.13, 1.5],
        legF: [0.66, 0.78, 0.70, 0.97, 0.11], legB: [0.36, 0.78, 0.26, 0.97, 0.11] },
      { head: [0.58, 0.48, 0.58, 0.28, 0.11, 1.5], armB: [0.36, 0.40, 0.15, 0.10, 0.14, 1.5], armF: [0.76, 0.40, 0.72, 0.10, 0.14, 1.5],
        legF: [0.60, 0.80, 0.60, 0.98, 0.10], legB: [0.40, 0.80, 0.25, 0.98, 0.10] },
      { head: [0.66, 0.44, 0.70, 0.16, 0.12, 1.5], armB: [0.38, 0.52, 0.32, 0.76, 0.14, 1.5], armF: [0.74, 0.54, 0.88, 0.76, 0.14, 1.5],
        legF: [0.60, 0.84, 0.60, 0.97, 0.10], legB: [0.22, 0.80, 0.06, 0.95, 0.10] },
    ],
    amp: { walk: 1.15, idle: 0.8 },
  },
  // ---- V4 / V5 beast bosses: fully automatic bones (silhouette); only the motion amounts are tuned. Floating /
  // ball-shaped bosses (cloud, bell, fish, tub, curled ball) keep their legs still and bob instead.
  jade_dragon: { kind: 'dragon', amp: { walk: 0.45, legs: 0.3, idle: 1.1, tail: 1.3 } },
  white_tiger: { kind: 'biped', amp: { weapon: 1.2, walk: 1.0 } },
  black_tortoise: { kind: 'quad', amp: { walk: 0.8, idle: 0.7, belly: 0.6 } },
  vermilion_phoenix: { kind: 'dragon', amp: { wings: 1.3, tail: 1.2, walk: 0.9 } },
  thunder_qilin: { kind: 'quad', amp: { walk: 1.1, tail: 1.2 } },
  panda_sage: { kind: 'biped', amp: { belly: 1.3, weapon: 1.1 } },
  lotus_koi: { kind: 'blob', amp: { walk: 0.35, legs: 0.2, idle: 1.2, tail: 1.3 } },
  ev_whale: { kind: 'blob', amp: { walk: 0.3, legs: 0.2, idle: 1.2, tail: 1.3 } },   // the whale event boss, the same art
  ev_koi: { kind: 'blob', amp: { walk: 0.35, legs: 0.2, idle: 1.2, tail: 1.3 } },   // the fish event boss, the same art
  dream_baku: { kind: 'blob', amp: { belly: 1.4, walk: 0.9 } },
  lion_dog: { kind: 'quad', amp: { walk: 1.0, idle: 0.9 } },
  scarab_pharaoh: { kind: 'golem', amp: { walk: 0.8, idle: 0.8 } },
  cloud_whale: { kind: 'blob', amp: { walk: 0.3, legs: 0.2, idle: 1.2, tail: 1.3 } },
  nb_151: { kind: 'biped', amp: { belly: 1.1, weapon: 1.1, walk: 1.0 } },   // the wandering tiger
  nb_140: { kind: 'biped', amp: { belly: 1.1, weapon: 1.2, walk: 1.2 } },   // the staff monkey
  nb_125: { kind: 'biped', amp: { belly: 1.1, weapon: 1.2, walk: 1.2 } },   // the twin-axe bear
  nb_123: { kind: 'biped', amp: { belly: 1.2, weapon: 1.2, walk: 1.0 } },   // the black bear
  nb_102: { kind: 'biped', amp: { belly: 1.3, weapon: 1.1, walk: 1.2 } },   // the bamboo frog
  nb_85: { kind: 'biped', amp: { belly: 1.1, weapon: 1.2, walk: 1.1 } },   // the saber tiger
  nb_83: { kind: 'biped', amp: { belly: 1.2, weapon: 1.1, walk: 1.0 } },   // the golden tiger
  nb_66: { kind: 'biped', amp: { belly: 1.0, weapon: 1.1, walk: 1.0 } },   // the rainbow hawk
  nb_64: { kind: 'biped', amp: { belly: 1.3, weapon: 1.1, walk: 1.0 } },   // the thunder ram
  nb_61: { kind: 'biped', amp: { belly: 1.0, weapon: 1.2, walk: 1.2 } },   // the shadow panther
  nb_55: { kind: 'biped', amp: { belly: 1.1, weapon: 1.2, walk: 1.1 } },   // the poison raccoon
  nb_52: { kind: 'biped', amp: { belly: 1.2, weapon: 1.1, walk: 1.0 } },   // the ice polar bear
  nb_39: { kind: 'biped', amp: { belly: 1.1, weapon: 1.1, walk: 1.0 } },   // the stone gorilla
  nb_29: { kind: 'biped', amp: { belly: 1.4, weapon: 1.0, walk: 1.0 } },   // the orange cat warlord
  nb_28: { kind: 'biped', amp: { belly: 1.0, weapon: 1.1, walk: 1.0 } },   // the sage crane
  nb_26: { kind: 'biped', amp: { belly: 1.1, weapon: 1.1, walk: 1.0 } },   // the snow yak
  nb_14: { kind: 'biped', amp: { belly: 1.0, weapon: 1.0, walk: 1.0 } },   // the night owl
  nb_13: { kind: 'biped', amp: { belly: 1.0, weapon: 1.0, walk: 1.0 } },   // the star deer archer
  nb_12: { kind: 'biped', amp: { belly: 1.1, weapon: 1.0, walk: 0.9 } },   // the black turtle
  nb_10: { kind: 'biped', amp: { belly: 1.1, weapon: 1.0, walk: 1.0 } },   // the river crocodile
  nb_5: { kind: 'biped', amp: { belly: 1.0, weapon: 1.1, walk: 1.0 } },   // the silver wolf
  nb_3: { kind: 'biped', amp: { belly: 1.2, weapon: 1.1, walk: 1.0 } },   // the bear wrestler
  nb_2: { kind: 'biped', amp: { belly: 1.1, weapon: 1.1, walk: 1.0 } },   // the buffalo warlord
  nb_1: { kind: 'biped', amp: { belly: 1.1, weapon: 1.0, walk: 1.0 } },   // the nine-tailed fox
  ev_jelly: { kind: 'blob', amp: { walk: 0.3, legs: 0.3, idle: 1.3 } },   // the jelly boss, the same art
  star_jelly: { kind: 'blob', amp: { walk: 0.3, legs: 0.3, idle: 1.3 } },
};
