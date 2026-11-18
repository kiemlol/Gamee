// Hero mesh auto-rig (V7): heroes drawn through the boss mesh rig (src/core/bossrig.js) instead of the plain 4-frame
// swap. Keyed by art set id (setIdFor: '<hero>_<skin>'). Same template format as src/data/bossrigs.js: per base frame
// (0 idle, 1 run, 2 wind-up, 3 strike) bones [pivot u, v, tip u, v, radius, strength] in the frame's content box.
// Toggle: Options > Graphics > Boss Animation (Q.bossRig) switches these off too. Hooked in src/core/rig.js drawActor.

export const HERO_RIGS = {
  // Bram "Star Knight": sword in the back hand (armF + weapon), shield on the front arm (armB), starry cape.
  // The sword bone is wide + very stiff so the long crystal blade never bends across the legs / shield.
  bram_starknight: {
    kind: 'biped', weaponParent: 'armF',
    frames: [
      { head: [0.50, 0.46, 0.50, 0.05, 0.24, 1.7], armF: [0.30, 0.56, 0.22, 0.66, 0.07], weapon: [0.22, 0.66, 0.02, 0.40, 0.11, 5],
        armB: [0.70, 0.56, 0.84, 0.64, 0.14, 1.4], cape: [0.22, 0.58, 0.08, 0.86, 0.09, 1.2],
        legF: [0.62, 0.84, 0.72, 0.98, 0.07], legB: [0.38, 0.84, 0.25, 0.98, 0.07] },
      { head: [0.52, 0.44, 0.55, 0.05, 0.24, 1.7], armF: [0.36, 0.56, 0.28, 0.62, 0.07], weapon: [0.28, 0.62, 0.02, 0.48, 0.11, 5],
        armB: [0.76, 0.54, 0.88, 0.66, 0.14, 1.4], cape: [0.32, 0.42, 0.10, 0.40, 0.08, 1.2],
        legF: [0.60, 0.80, 0.66, 0.98, 0.07], legB: [0.40, 0.80, 0.22, 0.85, 0.07] },
      { head: [0.54, 0.48, 0.56, 0.08, 0.24, 1.7], armF: [0.30, 0.52, 0.12, 0.36, 0.07], weapon: [0.10, 0.36, 0.34, 0.02, 0.11, 5],
        armB: [0.74, 0.56, 0.84, 0.72, 0.14, 1.4], cape: [0.26, 0.56, 0.12, 0.80, 0.09, 1.2],
        legF: [0.64, 0.84, 0.72, 0.98, 0.07], legB: [0.36, 0.84, 0.18, 0.98, 0.07] },
      { head: [0.50, 0.46, 0.50, 0.06, 0.24, 1.7], armF: [0.40, 0.56, 0.56, 0.66, 0.07], weapon: [0.56, 0.66, 0.98, 0.84, 0.15, 9],
        armB: [0.76, 0.54, 0.86, 0.62, 0.14, 1.4], cape: [0.30, 0.54, 0.02, 0.60, 0.09, 1.2],
        legF: [0.76, 0.90, 0.80, 0.99, 0.04], legB: [0.30, 0.86, 0.10, 0.97, 0.06] },
    ],
    amp: { idle: 1.2, walk: 1.0, weapon: 1.1 },
  },
};
