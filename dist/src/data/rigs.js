// Cut-out rigs (Spine-style, procedural) for hero WALK + IDLE. Used by src/core/rig.js; previewed in /studio.html.
// A rig = 6 real-art parts (assets/img/rig/<setId>/<part>.png, all facing right) + bones:
//   hips (virtual root, `hips` = [x, y] base px above the ground point) -> torso, leg_front, leg_back
//   torso -> head, arm_front, arm_back
// Part fields (pixel coords are in the PART's own image px):
//   img       asset id;  k  scale part px -> rig (base-frame) px;  pivot [x, y] joint inside the part
//   parent    'hips' | 'torso';  at  attach point: [x, y] base px for 'hips' children, PARENT image px for torso children
//   rot0      rest rotation (rad, + = clockwise, facing right);  flipX  mirror the part art;  z  draw order (low first)
// Rig space = base-frame px of the 4-frame art: `refH` = content height of heroes/.._0, so drawRig({h}) matches the
// sprite size. The walk is distance-driven: the stance foot is planted (see core/rig.js).
const D = Math.PI / 180;

export const RIGS_DISABLED = false;   // set true to fall back to frame-by-frame sprites
export const RIGS = RIGS_DISABLED ? {} : {
  bram_royalguard: {
    ref: 'heroes/skins/bram_royalguard_0', refH: 286,
    hips: [2, -66],
    parts: {
      leg_back: { img: 'rig/bram_royalguard/leg_back', k: 0.205, pivot: [62, 46], parent: 'hips', at: [-16, 0], rot0: 0, z: 0 },
      arm_front: { img: 'rig/bram_royalguard/arm_front', k: 0.27, pivot: [38, 34], parent: 'torso', at: [116, 96], rot0: 5 * D, flipX: true, z: 1 },
      torso: { img: 'rig/bram_royalguard/torso', k: 0.3, pivot: [212, 286], parent: 'hips', at: [0, 0], rot0: 0, z: 2 },
      leg_front: { img: 'rig/bram_royalguard/leg_front', k: 0.205, pivot: [70, 46], parent: 'hips', at: [16, 0], rot0: 0, z: 3 },
      head: { img: 'rig/bram_royalguard/head', k: 0.375, pivot: [222, 410], parent: 'torso', at: [232, 40], rot0: 0, z: 4 },
      arm_back: { img: 'rig/bram_royalguard/arm_back', k: 0.29, pivot: [42, 38], parent: 'torso', at: [296, 88], rot0: -24 * D, z: 5 },
    },
    // which arm swings with which leg (counter-swing): arm_front opposes leg_front
    motion: {
      walk: {
        swing: 26 * D,        // leg swing amplitude about the hip at the reference speed (max 34 deg when faster)
        maxSwing: 34 * D,
        lift: 0.2,            // swing-foot lift at passing (fraction of leg length; leg shortens = knee bend)
        bob: 3.2,             // body bob (base px), 2x step frequency, lowest on 'down', highest on 'up'
        armSwing: 11 * D, armLag: 0.07,     // counter-swing + follow-through delay (cycles)
        headBob: 1.6, headLag: 0.06, headNod: 0.035,
        hairLag: 0.12, hair: 0.03,          // secondary: extra head/hair rotation lagging behind
        lean: 0.07, twist: 0.025,           // torso forward lean (rad at ref speed) + small rotation per step
        squash: 0.025,                      // subtle contact squash
        maxStepsPerSec: 5.2,                // preferred cadence: faster movement lengthens the stride up to maxSwing
        slide: 0.35,                           // 0 = stance foot fully planted; e.g. 0.3 = calmer cadence, feet slide 30%
      },
      idle: { hz: 0.45, breathe: 0.014, headBob: 1.4, headLag: 0.12, armSway: 0.045, armLag: 0.18, stance: 24 * D },
      blend: 0.15,            // walk <-> idle ease (s)
    },
  },
};
