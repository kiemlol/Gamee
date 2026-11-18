// Hero animation timelines (used in-game by src/core/anim.js and previewed in /studio.html).
//
// Two art sources per hero:
//  * EXTENDED frames (Codex): assets/img/anim/<setId>/<action>_0..7.png, setId = '<hero>' (default art) or
//    '<hero>_<skin>' (a costume from data/skins.js). Actions with art: EXT_ACTIONS. Uniform-size, bottom-centre aligned.
//  * FALLBACK: the 4 base frames heroes/<hero>_0..3 (idle, run, windup, strike; costume via assets.skinMap) with
//    synthesized in-betweens (eased cross-fades + squash/stretch/lean/smear) so every hero animates smoothly.
//
// Timeline keys: [u, pos, ease] - at normalized time u (0..1) the playhead is at frame position `pos` (fractional =
// cross-fade between floor(pos) and the next frame). `ease` shapes the segment that ENDS at this key:
//   'lin' | 'in' (accelerate) | 'out' (decelerate) | 'io' | 'snap' (jump at the segment start, no blend) | 'hold'
//   (stay on the previous pose, jump at the key).
// Action modes:
//   'loop'   - t seconds * fps (idle, run; run is fed distance/RUN_REF_SPEED in-game so feet don't slide)
//   'action' - progress-driven (attack/skill/ult): u = W * windupProgress, then W + (1-W) * strikeProgress, so the
//              strike frame always lands exactly when gameplay fires the hit (player.act.t vs act.wind / act.hold)
//   'once'   - u = t / dur clamped (hurt, downed, dash); 'cycle' - u = (t / dur) % 1 (victory)
// motion (procedural secondary motion, all optional, fractions of the sprite height for offsets):
//   breathe (squash amp), breatheHz, sway (rad), bounce (hop height / h), lean (rad), contact (squash on footfalls),
//   anticip (squash during windup), punch (stretch on the strike), recoil (tilt rad), smear (strike afterimage 0..1)

export const EXT_ACTIONS = ['idle', 'walk', 'run', 'attack'];
export const ACTIONS = ['idle', 'walk', 'run', 'attack', 'skill', 'ult', 'dash', 'hurt', 'downed', 'victory'];
/** px/s that plays the run cycle at its nominal fps (old flipbook: 34 px per frame swap at 8 fps). */
export const RUN_REF_SPEED = 272;

// Extended keys are NORMALIZED (0..1 along the canonical 8 poses, P(i) = i / 7) so they fit any frame count: a set
// maps them with SET_TUNE[set][action].poses (frame index of each canonical pose) or linearly over its N frames.
// canonical attack poses: 0 ready, 1 anticipation, 2 windup, 3 lunge, 4 strike, 5 follow-through, 6 recovery, 7 ready
const P = (i) => i / 7;
const EXT_ATTACK = [[0, P(0)], [0.18, P(1), 'in'], [0.35, P(2.6), 'in'], [0.35, P(3), 'snap'], [0.42, P(4), 'out'], [0.62, P(5), 'out'], [0.82, P(6), 'io'], [1, P(7), 'io']];
// fallback attack: 0 -> 2 (anticipation ease-in) -> 3 (snap + smear) -> hold -> 0 (ease-out)
const FB_ATTACK = [[0, 0], [0.35, 2, 'in'], [0.35, 3, 'snap'], [0.66, 3, 'hold'], [1, 0, 'out']];

export const ANIMS = {
  idle: { label: 'Idle', mode: 'loop', fps: 8, blend: 0.75, ext: 'idle',
    fb: { seq: [0], fps: 1 },
    motion: { breathe: 0.03, breatheHz: 0.55, sway: 0.012, extBreathe: 0.008 } },
  // loops: extended sets play all N frames per `cycle` seconds (walk / run: seconds at RUN_REF_SPEED, i.e. per
  // distance) or at `fps` (idle: 16 frames = a slower 2 s breath)
  walk: { label: 'Walk', mode: 'loop', cycle: 0.62, blend: 0.7, ext: 'walk',
    fb: { seq: [0, 1], fps: 8, blend: 0.45 },
    motion: { bounce: 0.05, lean: 0.04, contact: 0.035, extBounce: 0.012 } },
  run: { label: 'Run', mode: 'loop', cycle: 8 / 14, blend: 0.6, ext: 'run',
    fb: { seq: [0, 1], fps: 8, blend: 0.45 },
    motion: { bounce: 0.065, lean: 0.07, contact: 0.045, extBounce: 0.025 } },
  attack: { label: 'Attack', mode: 'action', W: 0.35, ext: 'attack', keys: EXT_ATTACK, fbKeys: FB_ATTACK,
    demo: { wind: 0.14, hold: 0.32, gap: 0.35 },
    motion: { anticip: 0.07, punch: 0.08, lunge: 0.04, smear: 1 } },
  skill: { label: 'Skill', mode: 'action', W: 0.35, ext: 'attack', keys: EXT_ATTACK, fbKeys: FB_ATTACK,
    demo: { wind: 0.14, hold: 0.26, gap: 0.5 }, glowCol: true,
    motion: { anticip: 0.09, punch: 0.1, lunge: 0.05, smear: 1 } },
  ult: { label: 'Ultimate', mode: 'action', W: 0.4, ext: 'attack', fbKeys: [[0, 0], [0.4, 2, 'in'], [0.4, 3, 'snap'], [0.75, 3, 'hold'], [1, 0, 'out']],
    keys: [[0, P(0)], [0.16, P(1), 'in'], [0.4, P(2.7), 'in'], [0.4, P(3), 'snap'], [0.46, P(4), 'out'], [0.75, P(5), 'out'], [0.9, P(6), 'io'], [1, P(7), 'io']],
    demo: { wind: 0.28, hold: 0.42, gap: 0.6 },
    motion: { anticip: 0.12, punch: 0.14, lunge: 0.06, smear: 1.4, rise: 0.08 } },
  dash: { label: 'Dash', mode: 'once', dur: 0.22, ext: 'run', extPos: P(3), fbPos: 1, demo: { gap: 0.45 },
    motion: { stretch: 0.16, tilt: 0.14, ghosts: 4 } },
  hurt: { label: 'Hurt', mode: 'once', dur: 0.32, ext: 'idle', extPos: 0, fbPos: 0, demo: { gap: 0.5 },
    motion: { recoil: 0.16, knock: 0.08, flash: 0.85 } },
  downed: { label: 'Downed', mode: 'once', dur: 0.6, ext: 'idle', extPos: 0, fbPos: 0, demo: { gap: 1.2 },
    motion: { fall: 1, breathe: 0.02 } },
  victory: { label: 'Victory', mode: 'cycle', dur: 1.3, ext: 'attack', keys: [[0, P(0)], [0.25, P(4), 'out'], [0.8, P(4), 'hold'], [1, P(7), 'io']],
    fbKeys: [[0, 0], [0.22, 3, 'snap'], [0.8, 3, 'hold'], [1, 0, 'io']],
    motion: { hop: 0.22, cheer: 0.06 } },
};

/** Per-set tuning (scale fix, fps override, mirrored art) for extended sets - optional. */
export const SET_TUNE = {
  // 16-frame "frame video" set (tools/video_frames.py): slash lands on frames 10-11
  bram_royalguard_hd: { scale: 0.95, attack: { poses: [0, 3, 6, 8, 10, 12, 14, 15] } },
  // Milo 8-frame walk (user-approved 2026-10-17, assets/src/walk_v3): one cycle = 2 steps ~ 0.9 x body height -> ~0.38 s at
  // RUN_REF_SPEED so the feet do not slide; the drawn frames already bob, so no extra bounce / squash and a light cross-fade. scale = EYE-LINE match with milo_0 (eye 0.647 vs 0.617 of the content height).
  // Fen 'Hooded Hunter' 8-frame walk (assets/src/fen_v10, user pick #5): eye 0.669 vs idle 0.622 of the content height
  fen: {   /* was fen_hunter (promoted to base 2026-10-19) */ rel: 1, scale: 0.964, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // walks_fix_v1 2026-10-19: Milo-rule 7-frame walk (walkbh), eye-line scale, match 0.84
  // Mira 'Storybook' 8-frame walk (assets/src/mira_v10, user pick #1): eye 0.69 vs idle 0.67 of the content height
  mira: {   /* was mira_storybook (promoted to base 2026-10-19) */ rel: 1, scale: 0.99, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },
  // new-rules redraws (assets/src/install_v10_skins.py): walk scale from a face match idle -> walk (tools/facematch.py)
  fen_n01: { rel: 1, scale: 0.99, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.655 vs idle 0.617, face match 0.63
  fen_n02: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.647 vs idle 0.615, face match 0.68
  fen_n03: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.670 vs idle 0.613, face match 0.92
  fen_n04: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.670 vs idle 0.637, face match 0.85
  fen_n06: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.648 vs idle 0.607, face match 0.87
  fen_n07: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.643 vs idle 0.610, face match 0.88
  fen_n08: { rel: 1, scale: 1.007, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.667 vs idle 0.622, face match 0.85
  fen_n09: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.656 vs idle 0.623, face match 0.84
  fen_n10: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.657 vs idle 0.620, face match 0.85
  mira_n02: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.686 vs idle 0.643, face match 0.91
  mira_n03: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.691 vs idle 0.660, face match 0.93
  mira_n04: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.677 vs idle 0.650, face match 0.93
  mira_n05: { rel: 1, scale: 0.987, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.632 vs idle 0.607, face match 0.95
  mira_n06: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.672 vs idle 0.647, face match 0.94
  mira_n07: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.672 vs idle 0.640, face match 0.93
  mira_n08: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.654 vs idle 0.613, face match 0.81
  mira_n09: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.665 vs idle 0.630, face match 0.89
  mira_n10: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.693 vs idle 0.667, face match 0.98
  rosa_n01: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.697 vs idle 0.663, face match 0.80
  rosa_n02: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.630 vs idle 0.563, face match 0.92
  rosa_n03: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.682 vs idle 0.657, face match 0.94
  rosa_n04: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.638 vs idle 0.607, face match 0.95
  rosa_n05: { rel: 1, scale: 0.99, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.579 vs idle 0.540, face match 0.94
  rosa_n06: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.666 vs idle 0.630, face match 0.94
  rosa_n07: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.605 vs idle 0.580, face match 0.76
  rosa_n08: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.547 vs idle 0.520, face match 0.86
  rosa_n09: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.588 vs idle 0.550, face match 0.95
  rosa: {   /* was rosa_n10 (promoted to base 2026-10-19) */ rel: 1, scale: 0.954, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // Milo-base 7-frame walk (assets/src/walks_rma_v1, walk), render-checked eye-line scale: eye 1.0 face 0.88 of idle
  // Bram new-rules 8-frame walks (assets/src/bram_v10, 2026-10-17)
  bram_n01: { rel: 1, scale: 1.007, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.661 vs idle 0.600, face match 0.84
  bram_n02: { rel: 1, scale: 1.007, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.641 vs idle 0.593, face match 0.79
  bram_n03: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.640 vs idle 0.608, face match 0.71
  bram_n04: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.662 vs idle 0.627, face match 0.87
  bram_n05: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.656 vs idle 0.634, face match 0.83
  bram_n06: { rel: 1, scale: 0.98, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.660 vs idle 0.616, face match 0.82
  bram_n07: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.652 vs idle 0.600, face match 0.84
  bram_n08: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.640 vs idle 0.620, face match 0.85
  bram_n09: { rel: 1, scale: 0.987, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.682 vs idle 0.630, face match 0.43
  bram_n10: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.682 vs idle 0.640, face match 0.95
  bram: {   /* was bram_wayfarer (promoted to base 2026-10-19) */ rel: 1, scale: 0.99, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (B3, frame 5 cut 2026-10-17; 8-frame backup assets/src/bram_wayfarer_walk_B3_8frames) eye 0.629 vs idle 0.613, face match 0.89
  bram_n09h2: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.671 vs idle 0.624, face match 0.89
  bram_n09h3: { rel: 1, scale: 1.007, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.616 vs idle 0.600, face match 0.91
  // Yuki new-rules (assets/src/yuki_v11, 2026-10-17)
  yuki: {   /* was yuki_n01 (promoted to base 2026-10-19) */ rel: 1, scale: 1.011, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // walks_fix_v1 2026-10-19: Milo-rule 7-frame walk (walk15h), eye-line scale, match 0.71
  yuki_n02: { rel: 1, scale: 0.99, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.652 vs idle 0.613, face match 0.85
  yuki_n03: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.666 vs idle 0.643, face match 0.77
  yuki_n04: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.669 vs idle 0.612, face match 0.86
  yuki_n05: { rel: 1, scale: 1.007, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.637 vs idle 0.600, face match 0.88
  yuki_n06: { rel: 1, scale: 1.023, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.671 vs idle 0.623, face match 0.89
  yuki_n07: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.640 vs idle 0.607, face match 0.89
  yuki_n08: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.634 vs idle 0.590, face match 0.87
  yuki_n09: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.638 vs idle 0.597, face match 0.92
  yuki_n10: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.640 vs idle 0.597, face match 0.86
  yuki_n11: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // eye 0.592 vs idle 0.573, face match 0.92
  // Gus new-rules (assets/src/gus_v11, 2026-10-17), walk scale = face-size match
  gus_n01: { rel: 1, scale: 1.002, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // face-size match 0.87
  gus_n02: { rel: 1, scale: 0.99, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // face-size match 0.89
  gus_n03: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // face-size match 0.89
  gus_n04: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // face-size match 0.81
  gus_n05: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // face-size match 0.88
  gus_n06: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // face-size match 0.81
  gus_n07: { rel: 1, scale: 1.013, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // face-size match 0.88
  gus_n08: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // face-size match 0.87
  gus_n09: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // face-size match 0.87
  gus_n10: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // face-size match 0.86
  gus_n11: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // face-size match 0.81
  // Sakura (rei) new-rules redesigns (assets/src/rei_v10, 2026-10-17), walk scale = face-size match
  rei_n01: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // Mira-model redraw, 7-frame walk (frame 5 cut), face match 0.95
  rei: {   /* was rei_n02 (promoted to base 2026-10-19) */ rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // Mira-model redraw, 7-frame walk (frame 5 cut), face match 0.87
  rei_n03: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // Mira-model redraw, 7-frame walk (frame 5 cut), face match 0.95
  rei_n04: { rel: 1, scale: 1.017, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // Mira-model redraw, 7-frame walk (frame 5 cut), face match 0.94
  rei_n05: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // Mira-model redraw, 7-frame walk (frame 5 cut), face match 0.88
  rei_n06: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // Mira-model redraw, 7-frame walk (frame 5 cut), face match 0.94
  rei_n07: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // Mira-model redraw, 7-frame walk (frame 5 cut), face match 0.90
  rei_n08: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // Mira-model redraw, 7-frame walk (frame 5 cut), face match 0.77
  rei_n09: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // Mira-model redraw, 7-frame walk (frame 5 cut), face match 0.90
  rei_n10: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // Mira-model redraw, 7-frame walk (frame 5 cut), face match 0.96
  // Gus Milo-model redesigns (assets/src/gus_v11/g, 2026-10-17)
  gus_g01: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, face match 0.83
  gus_g02: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, face match 0.89
  gus_g03: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, face match 0.81
  gus_g04: { rel: 1, scale: 0.98, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, face match 0.56
  gus_g05: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, face match 0.90
  gus_g06: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, face match 0.89
  gus_g07: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, face match 0.92
  gus: {   /* was gus_g08 (promoted to base 2026-10-19) */ rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, face match 0.91
  gus_g09: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, face match 0.92
  gus_g10: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, face match 0.88
  // Lisa (sera) Mira-frame redesigns (assets/src/sera_v10, 2026-10-17)
  sera_l01: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, face match 0.89
  sera_l02: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, face match 0.93
  sera_l03: { rel: 1, scale: 0.987, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, face match 0.94
  sera_l04: { rel: 1, scale: 1.013, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, face match 0.92
  sera_l05: { rel: 1, scale: 1.013, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, face match 0.92
  sera_l06: { rel: 1, scale: 0.99, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, face match 0.87
  sera_l07: { rel: 1, scale: 0.987, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, face match 0.93
  sera: {   /* was sera_l08 (promoted to base 2026-10-19) */ rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, face match 0.94
  sera_l09: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, face match 0.96
  sera_l10: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, face match 0.93
  // Brakka Milo-model redesigns (assets/src/brakka_v10, 2026-10-17)
  brakka_k01: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, height = idle
  brakka_k02: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, height = idle
  brakka_k03: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, height = idle
  brakka_k04: { rel: 1, scale: 0.99, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, height = idle
  brakka_k05: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, height = idle
  brakka_k06: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, height = idle
  brakka_k07: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, height = idle
  brakka_k08: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, height = idle
  brakka_k09: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, height = idle
  brakka_k10: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, height = idle
  // Brakka current (default) look, new 7-frame walk B (assets/src/brakka_v10/now, user pick 2026-10-17)
  brakka: { rel: 1, scale: 0.989, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // headup_v1: was 0.996 (bigger head)
  // Garrick Milo-model redesigns (assets/src/garrick_v10, 2026-10-17)
  garrick: {   /* was garrick_g01 (promoted to base 2026-10-19) */ rel: 1, scale: 1.011, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // gun in front hand (walkD, user OK), eye-line scale, match 0.56
  garrick_g02: { rel: 1, scale: 0.983, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // gun in front hand (walkD, user OK), eye-line scale, match 0.95
  garrick_g03: { rel: 1, scale: 1.023, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // gun in front hand (walkD, user OK), eye-line scale, match 0.91
  garrick_g04: { rel: 1, scale: 0.975, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // gun in front hand (walkD, user OK), eye-line scale, match 0.90
  garrick_g05: { rel: 1, scale: 1.018, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // gun in front hand (walkD, user OK), eye-line scale, match 0.89
  garrick_g06: { rel: 1, scale: 1.011, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // gun in front hand (walkD, user OK), eye-line scale, match 0.86
  garrick_g07: { rel: 1, scale: 0.982, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // gun in front hand (walkD, user OK), eye-line scale, match 0.95
  garrick_g08: { rel: 1, scale: 0.99, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // gun in front hand (walkD, user OK), eye-line scale, match 0.91
  garrick_g09: { rel: 1, scale: 0.999, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // gun in front hand (walkD, user OK), eye-line scale, match 0.90
  garrick_g10: { rel: 1, scale: 0.992, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // gun in front hand (walkD, user OK), eye-line scale, match 0.93
  // Sora Mira-frame redesigns (assets/src/sora_v10, 2026-10-17)
  sora_s01: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, height = idle
  sora_s02: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, height = idle
  sora: {   /* was sora_s03 (promoted to base 2026-10-19) */ rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, height = idle
  sora_s04: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, height = idle
  sora_s05: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, height = idle
  sora_s06: { rel: 1, scale: 1.007, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, height = idle
  sora_s07: { rel: 1, scale: 0.967, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, height = idle
  sora_s08: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, height = idle
  sora_s09: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, height = idle
  sora_s10: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, height = idle
  // Liu Bei Milo-model redesigns (assets/src/liubei_v10, 2026-10-17)
  liubei_l01: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), height = idle, legs NN*-*FF*-*F
  liubei_l02: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), height = idle, legs NN*N*FF*F*N
  liubei_l04: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), height = idle, legs N*N*N*N*N*N*N
  liubei_l05: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), height = idle, legs NN*N*FF*F*N
  liubei_l06: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), height = idle, legs N*N*-*FF*-*F
  liubei_l07: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), height = idle, legs NN*-*FF*-*N
  liubei_l08: { rel: 1, scale: 0.977, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), height = idle, legs NN*-*FF-*F
  liubei_l09: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), height = idle, legs NN*-*FFF*N
  liubei_l10: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), height = idle, legs NN*NFF*FN
  // Thorgar Milo-model redesigns (assets/src/thorgar_v10, 2026-10-17)
  thorgar_t01: { rel: 1, scale: 1.045, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), gun in front hand, eye-line scale, match 0.72
  thorgar_t02: { rel: 1, scale: 1.048, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), gun in front hand, eye-line scale, match 0.55
  thorgar_t03: { rel: 1, scale: 0.96, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), gun in front hand, eye-line scale, match 0.79
  thorgar_t04: { rel: 1, scale: 1.017, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), gun in front hand, eye-line scale, match 0.67
  thorgar_t05: { rel: 1, scale: 0.995, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), gun in front hand, eye-line scale, match 0.65
  thorgar_t06: { rel: 1, scale: 1.049, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), gun in front hand, eye-line scale, match 0.69
  thorgar_t07: { rel: 1, scale: 0.947, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), gun in front hand, eye-line scale, match 0.71
  thorgar_t08: { rel: 1, scale: 1.033, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), gun in front hand, eye-line scale, match 0.81
  thorgar_t09: { rel: 1, scale: 1.05, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), gun in front hand, eye-line scale, match 0.66
  thorgar: {   /* was thorgar_t10 (promoted to base 2026-10-19) */ rel: 1, scale: 1.113, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // t10 walk redraw variant C (t10_walk2), scale = eye-line/face compromise
  // Thorgar (thorgar) round-2 looks t11-t20 (assets/src/thorgar_v11, 2026-10-18)
  thorgar_t11: { rel: 1, scale: 0.965, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), gun in front hand, eye-line scale, match 0.89
  thorgar_t12: { rel: 1, scale: 0.985, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), gun in front hand, eye-line scale, match 0.81
  thorgar_t13: { rel: 1, scale: 1.095, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), gun in front hand, eye-line scale, match 0.84
  rurik: {   /* was rurik_d13 (promoted to base 2026-10-19) */ rel: 1, scale: 1.095, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // thorgar_t13 art reused (user 2026-10-18)
  thorgar_t14: { rel: 1, scale: 0.976, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), gun in front hand, eye-line scale, match 0.74
  hawke: {   /* was hawke_d14 (promoted to base 2026-10-19) */ rel: 1, scale: 0.976, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // thorgar_t14 art reused (user 2026-10-18)
  thorgar_t15: { rel: 1, scale: 1.028, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), gun in front hand, eye-line scale, match 0.73
  thorgar_t16: { rel: 1, scale: 1.06, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), gun in front hand, eye-line scale, match 0.75
  thorgar_t17: { rel: 1, scale: 0.981, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), gun in front hand, eye-line scale, match 0.72
  thorgar_t18: { rel: 1, scale: 0.945, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), gun in front hand, eye-line scale, match 0.72
  thorgar_t19: { rel: 1, scale: 0.95, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), gun in front hand, eye-line scale, match 0.74
  thorgar_t20: { rel: 1, scale: 0.995, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), gun in front hand, eye-line scale, match 0.78
  durgan: {   /* was durgan_d20 (promoted to base 2026-10-19) */ rel: 1, scale: 0.995, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // thorgar_t20 art reused (user 2026-10-18)
  // Emma (nyx) Mira-model redesigns (assets/src/nyx_v10, 2026-10-18)
  nyx_e01: { rel: 1, scale: 0.99, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye/face scale, match 0.93
  nyx_e02: { rel: 1, scale: 1.034, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye/face scale, match 0.87
  nyx_e03: { rel: 1, scale: 1.011, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2C), eye/face scale, match 0.87
  nyx_e04: { rel: 1, scale: 1.019, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye/face scale, match 0.94
  nyx_e05: { rel: 1, scale: 1.021, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2C), eye/face scale, match 0.95
  nyx_e06: { rel: 1, scale: 1.002, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2C), eye/face scale, match 0.97
  nyx_e07: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2C), eye/face scale, match 0.92
  nyx_e08: { rel: 1, scale: 1.005, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2C), eye/face scale, match 0.85
  nyx_e09: { rel: 1, scale: 1.016, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2C), eye/face scale, match 0.86
  nyx_e10: { rel: 1, scale: 1.021, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2C), eye/face scale, match 0.95
  // Zhao Yun (assets/src/zhaoyun_v10, 2026-10-18): base 'zhaoyun' = design 03 Changban Rescuer, zNN = costumes
  zhaoyun_z01: { rel: 1, scale: 0.894, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.9
  zhaoyun_z02: { rel: 1, scale: 0.896, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.89
  zhaoyun_z04: { rel: 1, scale: 0.887, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.9
  zhaoyun_z05: { rel: 1, scale: 0.939, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.91
  zhaoyun_z06: { rel: 1, scale: 0.873, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.9
  zhaoyun_z07: { rel: 1, scale: 0.893, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.95
  zhaoyun_z08: { rel: 1, scale: 0.875, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.93
  zhaoyun_z09: { rel: 1, scale: 0.9, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.84
  zhaoyun_z10: { rel: 1, scale: 0.869, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.89
  // Zhuge Liang (assets/src/zhugeliang_v10, 2026-10-18): base 'zhugeliang' = design 01 White Taoist Sage, zNN = costumes
  zhugeliang_z02: { rel: 1, scale: 0.979, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.88
  zhugeliang_z03: { rel: 1, scale: 0.979, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.91
  zhugeliang_z04: { rel: 1, scale: 0.956, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.81
  zhugeliang_z05: { rel: 1, scale: 0.932, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.85
  zhugeliang_z06: { rel: 1, scale: 0.966, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.82
  zhugeliang_z07: { rel: 1, scale: 0.961, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.86
  zhugeliang_z08: { rel: 1, scale: 0.984, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.91
  zhugeliang_z09: { rel: 1, scale: 0.984, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.9
  zhugeliang_z10: { rel: 1, scale: 0.979, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.86
  // Lu Bu (assets/src/lubu/hero, 2026-10-21): 7-frame walk (2-row sheet walk_c, frame 5 dropped). Walk scale between the
  // eye-line match (0.986) and the face-size match (1.095, facematch 0.90): 1.06 = head ~97% of the idle head, eyes ~7% higher
  lubu: { rel: 1, scale: 1.06, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },
  // Ma Chao (assets/src/machao_v10, 2026-10-18): base 'machao' = design 01 Splendid Lion General, zNN = costumes
  machao_z02: { rel: 1, scale: 0.871, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.91
  machao_z03: { rel: 1, scale: 0.89, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.87
  machao_z04: { rel: 1, scale: 0.922, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.85
  machao_z05: { rel: 1, scale: 0.914, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk3), eye-line scale, match 0.86
  machao_z06: { rel: 1, scale: 0.866, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk3), eye-line scale, match 0.84
  machao_z07: { rel: 1, scale: 0.956, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.92
  machao_z08: { rel: 1, scale: 0.94, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.87
  machao_z09: { rel: 1, scale: 0.909, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.91
  machao_z10: { rel: 1, scale: 0.934, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.92
  // Emma (nyx) round 2 e11-e20 (assets/src/nyx_v11, 2026-10-18)
  nyx_e11: { rel: 1, scale: 1.088, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.82
  nyx_e12: { rel: 1, scale: 1.102, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.89
  nyx_e13: { rel: 1, scale: 1.098, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.92
  nyx_e14: { rel: 1, scale: 1.067, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.79
  nyx_e15: { rel: 1, scale: 1.144, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.66
  nyx_e16: { rel: 1, scale: 1.084, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.85
  nyx_e17: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.88
  nyx: {   /* was nyx_e18 (promoted to base 2026-10-19) */ rel: 1, scale: 0.951, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walkfixB), eye-line scale, match 0.62
  nyx_e19: { rel: 1, scale: 1.029, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.65
  nyx_e20: { rel: 1, scale: 1.027, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.85
  // Alex (jinx) Milo-model looks a01-a10 (assets/src/jinx_v10, 2026-10-18)
  jinx_a01: { rel: 1, scale: 0.955, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.92
  jinx: {   /* was jinx_a02 (promoted to base 2026-10-19) */ rel: 1, scale: 0.965, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.9
  jinx_a03: { rel: 1, scale: 0.971, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.91
  jinx_a04: { rel: 1, scale: 0.971, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.92
  jinx_a05: { rel: 1, scale: 0.966, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.88
  jinx_a06: { rel: 1, scale: 0.941, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.88
  jinx_a07: { rel: 1, scale: 0.969, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.85
  jinx_a08: { rel: 1, scale: 0.974, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.9
  jinx_a09: { rel: 1, scale: 0.971, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.93
  jinx_a10: { rel: 1, scale: 0.963, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.89
  // Hana (hana) Mira-model redesigns h01-h10 (assets/src/hana_v10, 2026-10-18)
  hana_h01: { rel: 1, scale: 0.984, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.94
  hana_h02: { rel: 1, scale: 0.98, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.95
  hana_h03: { rel: 1, scale: 0.952, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.92
  hana_h04: { rel: 1, scale: 0.96, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.89
  hana_h05: { rel: 1, scale: 0.971, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.95
  hana_h06: { rel: 1, scale: 0.982, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.94
  hana_h07: { rel: 1, scale: 0.98, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.92
  hana: {   /* was hana_h08 (promoted to base 2026-10-19) */ rel: 1, scale: 0.98, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.94
  hana_h09: { rel: 1, scale: 0.971, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.91
  hana_h10: { rel: 1, scale: 0.987, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.94
  // Mei (mei) Mira-model redesigns m01-m10 (assets/src/mei_v10, 2026-10-18)
  mei_m01: { rel: 1, scale: 0.944, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.89
  mei_m02: { rel: 1, scale: 0.977, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.91
  mei_m03: { rel: 1, scale: 0.945, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.85
  mei_m04: { rel: 1, scale: 0.975, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.96
  mei: {   /* was mei_m05 (promoted to base 2026-10-19) */ rel: 1, scale: 0.966, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.9
  mei_m06: { rel: 1, scale: 0.973, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.93
  mei_m07: { rel: 1, scale: 0.972, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.89
  mei_m08: { rel: 1, scale: 0.976, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.87
  mei_m09: { rel: 1, scale: 0.959, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.93
  mei_m10: { rel: 1, scale: 0.985, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.94
  celeste: { rel: 1, scale: 0.977, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // Milo-base 7-frame walk (assets/src/walks_rma_v1, walk4), render-checked eye-line scale: eye 1.003 face 1.0 of idle
  // Isabel (briar) Mira-model redesigns i01-i10 (assets/src/briar_v10, 2026-10-18)
  briar_i01: { rel: 1, scale: 1.031, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.73
  briar_i02: { rel: 1, scale: 1.001, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.66
  briar_i03: { rel: 1, scale: 1.015, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.94
  briar_i04: { rel: 1, scale: 1.04, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.67
  briar_i05: { rel: 1, scale: 0.962, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.65
  briar: {   /* was briar_i06 (promoted to base 2026-10-19) */ rel: 1, scale: 0.998, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk4), eye-line scale, match 0.47
  briar_i07: { rel: 1, scale: 1.018, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.66
  briar_i08: { rel: 1, scale: 1.09, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.91
  briar_i09: { rel: 1, scale: 1.055, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.81
  briar_i10: { rel: 1, scale: 1.102, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.71
  // Vesper (vesper) Milo-model looks v01-v10 (assets/src/vesper_v11, 2026-10-18)
  vesper: {   /* was vesper_v01 (promoted to base 2026-10-19) */ rel: 1, scale: 0.989, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.95
  vesper_v02: { rel: 1, scale: 1.018, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.89
  vesper_v03: { rel: 1, scale: 0.998, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.89
  vesper_v04: { rel: 1, scale: 0.992, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.81
  vesper_v05: { rel: 1, scale: 0.998, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.92
  vesper_v06: { rel: 1, scale: 0.984, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.89
  vesper_v07: { rel: 1, scale: 0.948, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.74
  vesper_v08: { rel: 1, scale: 1.006, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.92
  vesper_v09: { rel: 1, scale: 0.969, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.91
  vesper_v10: { rel: 1, scale: 0.984, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.94
  coralie: { rel: 1, scale: 1.08, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // user 2026-10-18: walk looked smaller than idle -> 0.935 -> 1.08 (head/body now match idle visually). Milo-base 7-frame walk (assets/src/walks_rma_v1, walk4), render-checked eye-line scale: eye 1.003 face 0.85 of idle
  // Pang Tong (assets/src/pangtong_v10, 2026-10-18): base 'pangtong' = design 06 Mount Lumen Hermit, zNN = costumes
  pangtong_z01: { rel: 1, scale: 1.015, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.89
  pangtong_z02: { rel: 1, scale: 1.017, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.84
  pangtong_z03: { rel: 1, scale: 0.949, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.75
  pangtong_z04: { rel: 1, scale: 1.017, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.87
  pangtong_z05: { rel: 1, scale: 1.005, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.8
  pangtong_z07: { rel: 1, scale: 1.005, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.82
  pangtong_z08: { rel: 1, scale: 0.86, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.65
  pangtong_z09: { rel: 1, scale: 1.012, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.89
  pangtong_z10: { rel: 1, scale: 0.99, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.88
  // Huang Zhong (assets/src/huangzhong_v10, 2026-10-18): base 'huangzhong' = design 05 White-Crane Sage, zNN = costumes
  huangzhong_z01: { rel: 1, scale: 0.905, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.61
  huangzhong_z02: { rel: 1, scale: 0.933, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.58
  huangzhong_z03: { rel: 1, scale: 0.974, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.75
  huangzhong_z04: { rel: 1, scale: 0.882, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.79
  huangzhong_z06: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.89
  huangzhong_z07: { rel: 1, scale: 0.911, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.77
  huangzhong_z08: { rel: 1, scale: 0.898, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.7
  huangzhong_z09: { rel: 1, scale: 0.973, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.85
  huangzhong_z10: { rel: 1, scale: 0.947, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.72
  // Rook (rook) redesign looks r01-r10 (assets/src/rook_v10, 2026-10-18)
  rook_r01: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.91   // headup s 1.2
  rook_r02: { rel: 1, scale: 0.995, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.9   // headup s 1.18
  rook_r03: { rel: 1, scale: 1.009, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.87   // headup s 1.2
  rook_r04: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.85   // headup s 1.2
  rook_r05: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.72   // headup s 1.18
  rook_r06: { rel: 1, scale: 0.992, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.89   // headup s 1.2
  rook_r07: { rel: 1, scale: 0.989, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.82   // headup s 1.18
  rook_r08: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.92   // headup s 1.2
  rook_r09: { rel: 1, scale: 0.982, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.86   // headup s 1.2
  rook: {   /* was rook_r10 (promoted to base 2026-10-19) */ rel: 1, scale: 0.991, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.86   // headup s 1.18
  // Hrolf (hrolf) Milo-model looks o01-o10 (assets/src/hrolf_v10, 2026-10-18)
  hrolf_o01: { rel: 1, scale: 0.978, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.76
  hrolf_o02: { rel: 1, scale: 0.971, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.76
  hrolf_o03: { rel: 1, scale: 0.983, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.86
  hrolf_o04: { rel: 1, scale: 0.975, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.71
  hrolf: {   /* was hrolf_o05 (promoted to base 2026-10-19) */ rel: 1, scale: 0.979, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.81
  hrolf_o06: { rel: 1, scale: 0.999, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.87
  hrolf_o07: { rel: 1, scale: 0.966, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.8
  hrolf_o08: { rel: 1, scale: 0.986, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.84
  hrolf_o09: { rel: 1, scale: 0.967, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.72
  hrolf_o10: { rel: 1, scale: 1.002, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.81
  // Morgash (morgash) Milo-model looks w01-w10 (assets/src/morgash_v10, 2026-10-18)
  morgash_w01: { rel: 1, scale: 0.985, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.68
  morgash_w02: { rel: 1, scale: 0.999, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.67
  morgash_w03: { rel: 1, scale: 0.995, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.5
  morgash_w04: { rel: 1, scale: 0.97, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.73
  morgash_w05: { rel: 1, scale: 0.995, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.61
  morgash_w06: { rel: 1, scale: 0.978, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.59
  morgash_w07: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.7
  morgash_w08: { rel: 1, scale: 0.985, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.73
  morgash_w09: { rel: 1, scale: 1.015, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.66
  morgash: {   /* was morgash_w10 (promoted to base 2026-10-19) */ rel: 1, scale: 0.976, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.64
  // Kitty (kit) redesign looks k01-k10 (assets/src/kit_v10, 2026-10-18)
  kit_k01: { rel: 1, scale: 1.02, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.86   // headup s 1.2
  kit_k02: { rel: 1, scale: 0.969, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.86   // headup s 1.2
  kit_k03: { rel: 1, scale: 0.979, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.84   // headup s 1.2
  kit_k04: { rel: 1, scale: 1.013, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.79   // headup s 1.2
  kit_k05: { rel: 1, scale: 1.033, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.84   // headup s 1.2
  kit_k06: { rel: 1, scale: 1.043, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.87   // headup s 1.2
  kit_k07: { rel: 1, scale: 1.023, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.87   // headup s 1.2
  kit: {   /* was kit_k08 (promoted to base 2026-10-19) */ rel: 1, scale: 1.018, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.87   // headup s 1.2
  kit_k09: { rel: 1, scale: 1.014, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.89   // headup s 1.2
  kit_k10: { rel: 1, scale: 0.989, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.85   // headup s 1.2
  // Elf archmages (assets/src/elves_v10 <- invoker_v10/install_ready, 2026-10-18): sumi = design 07, solenne = design 10
  sumi: { rel: 1, scale: 0.946, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.91
  solenne: { rel: 1, scale: 0.973, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.89
  // Invo + Zenvoker (assets/src/invo_zen_v10, 2026-10-18): invo = zenvoker design z10, zenvoker = z00, zenvoker_zNN = costumes
  invo: { rel: 1, scale: 0.965, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.8
  zenvoker: { rel: 1, scale: 0.977, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.63
  zenvoker_z01: { rel: 1, scale: 0.96, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.7
  zenvoker_z02: { rel: 1, scale: 0.967, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.84
  zenvoker_z03: { rel: 1, scale: 0.972, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.66
  zenvoker_z04: { rel: 1, scale: 0.959, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.72
  zenvoker_z05: { rel: 1, scale: 0.974, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.78
  zenvoker_z06: { rel: 1, scale: 0.983, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.59
  zenvoker_z07: { rel: 1, scale: 1.261, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.68
  zenvoker_z08: { rel: 1, scale: 1.004, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.67
  zenvoker_z09: { rel: 1, scale: 1.015, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.42
  // Brynn (assets/src/swordsmen_v1 design 09E, 2026-10-19): walk = picks.json walk3
  brynn: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk3), eye-line scale, match 0.87
  // Raija (assets/src/mages_v1 design 18E, 2026-10-19): walk = picks_walk.json walk2
  raija: { rel: 1, scale: 0.971, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk2), eye-line scale, match 0.84
  // Ayame (assets/src/thieves_v1 design 16, 2026-10-19): walk = picks_walk.json walk3
  ayame: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk3), eye-line scale, match 0.95
  // Tobin (assets/src/archers_v1 design 09, 2026-10-19): walk = picks_walk.json walk4
  tobin: { rel: 1, scale: 0.954, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk4), eye-line scale, match 0.9
  zahra: { rel: 1, scale: 0.97, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // walks_fix_v1 2026-10-19: Milo-rule 7-frame walk (walk3h), eye-line scale, match 0.91
  sylas: { rel: 1, scale: 0.97, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // walks_fix_v1 2026-10-19: Milo-rule 7-frame walk (walk2h), eye-line scale, match 0.89
  nive: { rel: 1, scale: 0.958, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // walks_fix_v1 2026-10-19: Milo-rule 7-frame walk (walk8h), eye-line scale, match 0.78
  // Barley (assets/src/merchants_v1 design 04, 2026-10-19): walk = picks_walk.json walk3
  barley: { rel: 1, scale: 0.969, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk3), eye-line scale, match 0.91
  // Nils (assets/src/merchants_v1 design 05, 2026-10-19): walk = picks_walk.json walk
  nils: { rel: 1, scale: 0.969, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.89
  // Oren (assets/src/acolytes_v1 design 10, 2026-10-19): walk = picks_walk.json walk
  oren: { rel: 1, scale: 0.961, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walk), eye-line scale, match 0.88
  // Aurel (assets/src/acolytes_v1 design 03, 2026-10-19): walk = picks_walk.json walk
  aurel: { rel: 1, scale: 0.973, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walkv2), eye-line scale, match 0.78
  // Corin (assets/src/acolytes_v1 design 02, 2026-10-19): walk = picks_walk.json walk
  corin: { rel: 1, scale: 0.962, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walkp2), eye-line scale, match 0.74
  // Celine (assets/src/acolytes_v1 design 12, 2026-10-19): walk = picks_walk.json walk
  celine: { rel: 1, scale: 0.988, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk (walkp2), eye-line scale, match 0.69
  // Mira's pre-2026-10-19 base art (8-frame idle/run/attack) is now the costume mira_classic: rel = keep its eye-line size
  mira_classic: { rel: 1 },
  // THIEF main job (assets/JOB/thief, 2026-10-20): 3 = base, 12E = look f
  // THIEF costumes 2026-10-21 (assets/src/costumes/thief/full): look-default (boy) + look-f (girl) costumes of hero thief
  thief_thief_m_prowler: { rel: 1, scale: 0.939, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m01 7-frame walk, eye-line scale, match 0.92
  thief_thief_m_skypirate: { rel: 1, scale: 0.958, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m03 7-frame walk, eye-line scale, match 0.93
  thief_thief_m_snowfox: { rel: 1, scale: 0.962, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m06 7-frame walk, eye-line scale, match 0.89
  thief_thief_m_phantom: { rel: 1, scale: 0.945, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m07 7-frame walk, eye-line scale, match 0.88
  thief_thief_m_circus: { rel: 1, scale: 0.935, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m08 7-frame walk, eye-line scale, match 0.86
  thief_thief_f_moon: { rel: 1, scale: 0.964, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f01 7-frame walk, eye-line scale, match 0.87
  thief_thief_f_captain: { rel: 1, scale: 0.99, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f03 7-frame walk, eye-line scale, match 0.91
  thief_thief_f_masque: { rel: 1, scale: 0.992, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f04 7-frame walk, eye-line scale, match 0.87
  thief_thief_f_bunny: { rel: 1, scale: 0.966, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f06 7-frame walk, eye-line scale, match 0.9
  thief_thief_f_circus: { rel: 1, scale: 0.973, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f08 7-frame walk, eye-line scale, match 0.91
  thief_thief_f_shadow: { rel: 1, scale: 0.981, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f09 7-frame walk, eye-line scale, match 0.83
  thief_thief_f_candy: { rel: 1, scale: 0.985, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f10 7-frame walk, eye-line scale, match 0.88
  // MAGE main job (2026-10-20): base = costume 1 Ember Pyromancer (magefire) / Frost Princess (mageice) since the base
  // swap; the old JOB 1C / 15A looks (costumes *_classic) were removed 2026-10-21 (assets_archive, backups/remove_classic_2026-10-21)
  // ACOLYTE main job (assets/JOB/acolyte, 2026-10-20): 1 = acograce (Grace), 15 = acoward (Ward)
  acograce: {   /* was acograce_aco_m_dawn (promoted to base 2026-10-21, backups/acolyte_base_swap_2026-10-21) */ rel: 1, scale: 0.958, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m10 Dawnlight Squire 7-frame walk, eye-line scale, match 0.78
  acoward: { rel: 1, scale: 0.947, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // 7-frame walk, eye-line scale, match 0.91
  // ACOLYTE job costumes (assets/src/costumes/acolyte/full, 2026-10-21): inactive costumes of acograce / acoward
  acograce_aco_m_desert: { rel: 1, scale: 0.981, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m05 7-frame walk, eye-line scale, match 0.79
  acograce_aco_m_forest: { rel: 1, scale: 0.959, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m04 7-frame walk, eye-line scale, match 0.77
  acograce_aco_m_lantern: { rel: 1, scale: 0.969, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m02 7-frame walk, eye-line scale, match 0.74
  acograce_aco_m_snow: { rel: 1, scale: 0.971, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m03 7-frame walk, eye-line scale, match 0.74
  acoward_aco_f_blossom: { rel: 1, scale: 1.013, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f02 7-frame walk, eye-line scale, match 0.89
  acoward_aco_f_desert: { rel: 1, scale: 0.984, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f09 7-frame walk, eye-line scale, match 0.87
  acoward_aco_f_feather: { rel: 1, scale: 0.967, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f07 7-frame walk, eye-line scale, match 0.86
  acoward_aco_f_festival: { rel: 1, scale: 0.975, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f10 7-frame walk, eye-line scale, match 0.86
  acoward_aco_f_flower: { rel: 1, scale: 0.977, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f04 7-frame walk, eye-line scale, match 0.84
  acoward_aco_f_snow: { rel: 1, scale: 0.977, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f03 7-frame walk, eye-line scale, match 0.84
  acoward_aco_f_star: { rel: 1, scale: 0.977, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f08 7-frame walk, eye-line scale, match 0.86
  // ARCHER main job (assets/JOB/archer, 2026-10-20): 7 = base, 11 = look f
  // MERCHANT main job (assets/JOB/merchant, 2026-10-20): 2 = base, 15 = look f
  // MAGE job costumes (assets/src/costumes/mage/full, 2026-10-20): inactive costumes of magefire / mageice
  magefire_mage_m_frost: { rel: 1, scale: 0.953, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m02 7-frame walk, eye-line scale, match 0.76
  magefire_mage_m_desert: { rel: 1, scale: 0.981, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m05 7-frame walk, eye-line scale, match 0.77
  magefire_mage_m_royal: { rel: 1, scale: 0.968, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m06 7-frame walk, eye-line scale, match 0.77
  magefire_mage_m_druid: { rel: 1, scale: 0.967, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m07 7-frame walk, eye-line scale, match 0.8
  mageice_mage_f_sakura: { rel: 1, scale: 0.923, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f03 7-frame walk, eye-line scale, match 0.77
  mageice_mage_f_sweets: { rel: 1, scale: 0.938, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f08 7-frame walk, eye-line scale, match 0.72
  mageice_mage_f_idol: { rel: 1, scale: 0.969, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f09 7-frame walk, eye-line scale, match 0.77
  mageice_mage_f_fox: { rel: 1, scale: 0.964, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f10 7-frame walk, eye-line scale, match 0.72
  // ARCHER job costumes (assets/src/costumes/archer/full, 2026-10-21): per-look costumes of archer (m_* boy, f_* girl look f)
  archer_m_ranger: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m01 7-frame walk, eye-line scale, match 0.8
  archer_m_wolf: { rel: 1, scale: 0.999, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m02 7-frame walk, eye-line scale, match 0.78
  archer_m_festival: { rel: 1, scale: 1.007, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m05 7-frame walk, eye-line scale, match 0.8
  archer_m_owl: { rel: 1, scale: 0.986, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m08 7-frame walk, eye-line scale, match 0.79
  archer_m_bamboo: { rel: 1, scale: 0.987, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m09 7-frame walk, eye-line scale, match 0.79
  archer_m_mushroom: { rel: 1, scale: 0.991, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m10 7-frame walk, eye-line scale, match 0.71
  archer_f_blossom: { rel: 1, scale: 0.99, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f02 7-frame walk, eye-line scale, match 0.83
  archer_f_snow: { rel: 1, scale: 0.98, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f03 7-frame walk, eye-line scale, match 0.8
  archer_f_sunflower: { rel: 1, scale: 0.989, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f04 7-frame walk, eye-line scale, match 0.89
  archer_f_royal: { rel: 1, scale: 0.964, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f06 7-frame walk, eye-line scale, match 0.87
  archer_f_desert: { rel: 1, scale: 0.988, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f07 7-frame walk, eye-line scale, match 0.88
  archer_f_berry: { rel: 1, scale: 0.988, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f08 7-frame walk, eye-line scale, match 0.83
  archer_f_jungle: { rel: 1, scale: 0.978, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f09 7-frame walk, eye-line scale, match 0.89
  archer_f_phoenix: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f10 7-frame walk, eye-line scale, match 0.87
  // MERCHANT costumes (assets/src/costumes/merchant/full, 2026-10-21): costumes of merchant (boy = look default, girl = look f)
  merchant_merch_m_caravan: { rel: 1, scale: 0.948, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m01 7-frame walk, eye-line scale, match 0.88
  merchant_merch_m_bakery: { rel: 1, scale: 0.939, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m03 7-frame walk, eye-line scale, match 0.88
  merchant_merch_m_tea: { rel: 1, scale: 0.931, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m04 7-frame walk, eye-line scale, match 0.89
  merchant_merch_m_gem: { rel: 1, scale: 0.933, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m05 7-frame walk, eye-line scale, match 0.85
  merchant_merch_m_lantern: { rel: 1, scale: 0.96, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m06 7-frame walk, eye-line scale, match 0.88
  merchant_merch_m_toy: { rel: 1, scale: 0.951, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m09 7-frame walk, eye-line scale, match 0.9
  merchant_merch_m_treasurer: { rel: 1, scale: 0.933, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m10 7-frame walk, eye-line scale, match 0.92
  merchant_merch_f_candy: { rel: 1, scale: 0.982, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f03 7-frame walk, eye-line scale, match 0.82
  merchant_merch_f_silk: { rel: 1, scale: 0.964, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f05 7-frame walk, eye-line scale, match 0.86
  merchant_merch_f_snow: { rel: 1, scale: 0.958, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f06 7-frame walk, eye-line scale, match 0.86
  merchant_merch_f_lantern: { rel: 1, scale: 0.949, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f08 7-frame walk, eye-line scale, match 0.85
  merchant_merch_f_toy: { rel: 1, scale: 0.947, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f10 7-frame walk, eye-line scale, match 0.8
  // SWORDMAN costumes (assets/src/costumes/swordman/full, 2026-10-21): per-look costumes of swordman (boy default / girl 'f')
  swordman_sword_m_eastern: { rel: 1, scale: 1.009, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m02 7-frame walk, eye-line scale, match 0.75
  swordman_sword_m_corsair: { rel: 1, scale: 0.995, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m03 7-frame walk, eye-line scale, match 0.84
  swordman_sword_m_desert: { rel: 1, scale: 0.983, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m04 7-frame walk, eye-line scale, match 0.73
  swordman_sword_m_winter: { rel: 1, scale: 0.973, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m05 7-frame walk, eye-line scale, match 0.64
  swordman_sword_m_duelist: { rel: 1, scale: 1.004, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m07 7-frame walk, eye-line scale, match 0.67
  swordman_sword_m_gladiator: { rel: 1, scale: 0.935, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // m08 7-frame walk, eye-line scale, match 0.74
  swordman_sword_f_sky: { rel: 1, scale: 1.022, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f02 7-frame walk, eye-line scale, match 0.86
  swordman_sword_f_eastern: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f03 7-frame walk, eye-line scale, match 0.9
  swordman_sword_f_desert: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f05 7-frame walk, eye-line scale, match 0.88
  swordman_sword_f_snow: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f07 7-frame walk, eye-line scale, match 0.9
  swordman_sword_f_parade: { rel: 1, scale: 0.954, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // f09 7-frame walk, eye-line scale, match 0.83
  gunner: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords gunner 7-frame walk
  gunner_f: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords gunner 7-frame walk
  bomber: { rel: 1, scale: 0.99, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords bomber 7-frame walk
  bomber_f: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords bomber 7-frame walk
  spearman: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords spearman 7-frame walk
  spearman_f: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords spearman 7-frame walk
  swordman: { rel: 1, scale: 1.01, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords swordman = male pick gsword_m #1, 7-frame walk
  archer: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords archer = male pick bow_m #2, 7-frame walk
  magefire: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords magefire = male pick strat_m #4, 7-frame walk
  shieldman: { rel: 1, scale: 1.01, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords shieldman = male pick shield_m #10, 7-frame walk
  swordman_f: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords swordman_f = female pick gsword_f #6, 7-frame walk
  archer_f: { rel: 1, scale: 1.007, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords archer_f = female pick bow_f #6, 7-frame walk
  thief_f: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords thief_f = female pick thief_f #9, 7-frame walk
  mageice: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords mageice = female pick mage_f #2, 7-frame walk
  merchant_f: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords merchant_f = female pick merch_f #1, 7-frame walk
  shieldman_f: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords shieldman_f = female pick shield_f #3, 7-frame walk
  thief: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords thief = male pick thief2_m #7, 7-frame walk
  merchant: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords merchant = male pick merch_m #1, 7-frame walk
  liubei: { /* STUDIO-RULE walk (docs/walk_rule, user pick #3 2026-11-06): 8 even frames, walk content 300 px = idle 300 px -> 1.0 */ rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords liubei = C001 new design c001_liubei4 #4, 8-frame walk (assets/src/walk_rule_lb/lb5_03); old 7-frame walk in backup/liubei_walk_20261106
  guanyu: { /* walk drawn at the idle eye line: walk_0 content 323 px vs idle 300 (the glaive sticks up higher while walking) -> 323/300 (user 2026-10-24: walk looked smaller than idle) */ rel: 1, scale: 1.077, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords guanyu = C002 new design c002_guanyu2 #5, 7-frame walk
  zhaoyun: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zhaoyun = new design c004_zhaoyun2 #10 (walk scale = walk_0 / idle content height), 7-frame walk
  machao: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords machao = new design c005_machao2 #2 (walk scale = walk_0 / idle content height), 7-frame walk
  huangzhong: { rel: 1, scale: 1.013, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords huangzhong = new design c006_huangzhong2 #1 (walk scale = walk_0 / idle content height), 7-frame walk
  zhugeliang: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zhugeliang = new design c007_zhugeliang2 #7 (walk scale = walk_0 / idle content height), 7-frame walk
  pangtong: { rel: 1, scale: 0.987, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords pangtong = new design c008_pangtong2 #3 (walk scale = walk_0 / idle content height), 7-frame walk
  zhangfei: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zhangfei = new design c003_zhangfei2 #1 (walk scale = walk_0 / idle content height), 7-frame walk
  jiangwei: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords jiangwei = new design c009_jiangwei #7 (walk scale = walk_0 / idle content height), 7-frame walk
  caocao: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords caocao = new design c011_caocao2 #5 (walk scale = walk_0 / idle content height), 7-frame walk
  weiyan: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords weiyan = new design c010_weiyan #1 (walk scale = walk_0 / idle content height), 7-frame walk
  cap_dianwei5: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords cap_dianwei5 = captive general c013_dianwei #5 (walk scale = walk_0 / idle content height), 7-frame walk
  cap_xuzhu6: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords cap_xuzhu6 = captive general c012_xuzhu #6 (walk scale = walk_0 / idle content height), 7-frame walk
  guanhai: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords guanhai = Yellow Turban design yt_bandit_m #1 (walk scale = walk_0 / idle content height), 7-frame walk
  dengmao: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords dengmao = Yellow Turban design yt_bandit_m #5 (walk scale = walk_0 / idle content height), 7-frame walk
  caoren: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords caoren = design sh_soldier_m2 #7 (walk scale = walk_0 / idle content height), 7-frame walk
  zhangjiao: { rel: 1, scale: 0.99, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zhangjiao = design c040_zhangjiao #2 (walk scale = walk_0 / idle content height), 7-frame walk
  zhangliang: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zhangliang = design c089_zhangliang #1 (walk scale = walk_0 / idle content height), 7-frame walk
  dongmin: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords dongmin = design sh_soldier_m #6 (walk scale = walk_0 / idle content height), 7-frame walk
  jiangqin: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords jiangqin = design sh_soldier_m #8 (walk scale = walk_0 / idle content height), 7-frame walk
  heyi: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords heyi = design sh_soldier_m2 #3 (walk scale = walk_0 / idle content height), 7-frame walk
  yuanxi: { rel: 1, scale: 0.99, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords yuanxi = design sh_soldier_m2 #8 (walk scale = walk_0 / idle content height), 7-frame walk
  mengyou: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords mengyou = design sh_soldier_m2 #9 (walk scale = walk_0 / idle content height), 7-frame walk
  liaohua: { rel: 1, scale: 0.99, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords liaohua = design c089_zhangliang #10 (walk scale = walk_0 / idle content height), 7-frame walk
  yujin: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords yujin = design sh_soldier_m #10 (walk scale = walk_0 / idle content height), 7-frame walk
  gongsunyuan: { rel: 1, scale: 1.017, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords gongsunyuan = design sh_soldier_m2 #10 (walk scale = walk_0 / idle content height), 7-frame walk
  miko: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords miko = Chapter 1 Peach Blossom girl spear_f #9 (walk scale = walk_0 / idle content height), 7-frame walk
  rosethief: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords rosethief = Chapter 1 Peach Blossom girl thief2_f #8 (walk scale = walk_0 / idle content height), 7-frame walk
  xuzhu: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords xuzhu = design c012_xuzhu2 #3 (walk scale = walk_0 / idle content height), 7-frame walk; legs squashed to the idle leg length (anim/xuzhu backup: backup/xuzhu_walk_before_squash), scale 1.0 (user 2026-10-25: "ปรับเคาทูเวลาเดินให้ตัวพอๆกับ idle")
  gongsunkang: { rel: 1, scale: 1.007, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords gongsunkang = design c012_xuzhu2 #6 (walk scale = walk_0 / idle content height), 7-frame walk
  dianwei: { rel: 1, scale: 1.013, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords dianwei = design c013_dianwei2 #1 twin axes (walk scale = walk_0 / idle content height), 7-frame walk
  xiahouyuan: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords xiahouyuan = design c014_xiahouyuan #1, 7-frame walk
  hansui: { rel: 1, scale: 1.05, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords hansui = design c014_xiahouyuan #5, 7-frame walk (upper body x1.07, legs shorter: user 2026-10-25 "ตอนเดินตัวเล็กไปหน่อย")
  yuantan: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords yuantan = design c014_xiahouyuan #7, 7-frame walk
  huojun: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords huojun = NPCTOWN Wind Ranger (bow_m #3), 7-frame walk
  xuhuang: { /* walk body was 5 % smaller than idle (user 2026-10-28: "ซิหลงตอนเดินตัวเล็กกว่า idle"): body height idle 281 / walk 267 px -> 1.007 x 1.052 */ rel: 1, scale: 1.06, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords xuhuang = design c015_xuhuang #1, 7-frame walk
  zhangliao: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zhangliao = design c016_zhangliao #1, 7-frame walk
  jiling: { rel: 1, scale: 1.087, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords jiling = design c016_zhangliao #3, 7-frame walk (upper body x1.13, legs shorter: walk was smaller than the idle, tools/walk_upper_fix.py)
  guojia: { rel: 1, scale: 1.007, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords guojia = design c019_guojia #4, 7-frame walk
  xiahoudun: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords xiahoudun = design c018_xiahoudun #6, 7-frame walk
  gongsungong: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords gongsungong = design c019_guojia #9, 7-frame walk
  chendeng: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords chendeng = design c019_guojia #2, 7-frame walk
  simayi: { rel: 1, scale: 1.007, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords simayi = design c020_simayi #3, 7-frame walk
  zhugejin: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zhugejin = design c020_simayi #5, 7-frame walk
  sunquan: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords sunquan = design c021_sunquan #4, 7-frame walk
  zhoutai: { rel: 1, scale: 0.99, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zhoutai = design c023_zhoutai #1, 7-frame walk
  ganning: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords ganning = design c022_ganning #2, 7-frame walk
  taishici: { rel: 1, scale: 0.99, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords taishici = design c024_taishici #1, 7-frame walk
  sunce: { rel: 1, scale: 1.05, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords sunce = design c025_sunce #5, 7-frame walk
  caohong: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords caohong = design c025_sunce #6, 7-frame walk
  lumeng: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords lumeng = design c026_lumeng #8, 7-frame walk
  caimao: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords caimao = design c026_lumeng #7, 7-frame walk
  gongsunxi: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords gongsunxi = design c026_lumeng #4, 7-frame walk
  sunjian: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords sunjian = design c027_sunjian #6, 7-frame walk
  luxun: { rel: 1, scale: 1.01, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords luxun = design c030_luxun #3, 7-frame walk
  lingtong: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords lingtong = design c028_lingtong #9, 7-frame walk
  zhouyu: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zhouyu = design c029_zhouyu #5, 7-frame walk
  zhujun: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zhujun = design c030_luxun #6, 7-frame walk
  dingyuan: { /* walk was 13 % taller than idle (user 2026-10-28: "ding tuan ตอนเดินตัวสูงกว่า idle มาก"): body idle 299 = walk 299 px -> 1.0 */ rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords dingyuan = design c030_luxun #7, 7-frame walk
  lubu2: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords lubu2 = design c031_lubu #2, 7-frame walk
  yuanshu: { rel: 1, scale: 0.99, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords yuanshu = design c032_yuanshu #8, 7-frame walk
  yuanshao: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords yuanshao = design c033_yuanshao #1, 7-frame walk
  yuejin: { rel: 1, scale: 0.99, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords yuejin = design c033_yuanshao #6, 7-frame walk
  zhugeke: { rel: 1, scale: 0.99, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zhugeke = design c033_yuanshao #8, 7-frame walk
  dongzhuo: { rel: 1, scale: 1.04, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords dongzhuo = design c061_dongzhuo #9, 7-frame walk
  zhanghe: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zhanghe = design c034_zhanghe #2, 7-frame walk
  yangang: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords yangang = design c016_zhangliao #5, 7-frame walk
  gongsunzan: { rel: 1, scale: 1.16, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords gongsunzan = design c035_gongsunzan #2, 7-frame walk; scale 1.16 = face match idle -> walk 0.86 (user 2026-10-26: walk looked smaller than idle)
  gongsundu: { rel: 1, scale: 1.04, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords gongsundu = design c035_gongsunzan #9, 7-frame walk
  yanliang: { rel: 1, scale: 0.983, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords yanliang = design c036_yanliang #6, 7-frame walk
  gongsunfan: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords gongsunfan = design c036_yanliang #8, 7-frame walk
  zhangbao2: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zhangbao2 = design c037_wenchou #2, 7-frame walk
  guanxing: { rel: 1, scale: 1.045, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords guanxing = design c037_wenchou #5, 7-frame walk; scale 0.987 -> 1.045 (user 2026-10-28 "guan xing ตอนเดินตัวเล็กไปหน่อย": headband line idle 0.629 vs tallest walk frame 0.601 of the canvas)
  wenchou: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords wenchou = design c037_wenchou #7, 7-frame walk
  handang: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords handang = design c037_wenchou #6, 7-frame walk
  menghuo: { rel: 1, scale: 0.98, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords menghuo = design c038_menghuo #1, 7-frame walk
  chengong: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords chengong = design c039_chengong #6, 7-frame walk
  xushu: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords xushu = design c051_xushu #9, 7-frame walk
  masu: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords masu = design c052_masu #1, 7-frame walk
  maliang: { rel: 1, scale: 0.99, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords maliang = design c053_maliang #8, 7-frame walk
  zhoucang: { rel: 1, scale: 0.977, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zhoucang = design c054_zhoucang #6, 7-frame walk
  guanping: { rel: 1, scale: 1.06, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords guanping = design c055_guanping #8, 7-frame walk; scale 1.003 -> 1.06 (user 2026-10-28 "guan ping ตอนเดินตัวเล็กกว่า": overlay idle vs walk, the heads match at 1.06)
  shamoke: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords shamoke = design c056_shamoke #2, 7-frame walk
  madai: { rel: 1, scale: 1.007, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords madai = design c057_madai #2, 7-frame walk
  yanyan: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords yanyan = design c060_yanyan #6, 7-frame walk
  caopi: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords caopi = design c062_caopi #3, 7-frame walk
  caozhi: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords caozhi = design c063_caozhi #1, 7-frame walk
  jiaxu: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords jiaxu = design c064_jiaxu #6, 7-frame walk
  pangde: { rel: 1, scale: 1.007, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords pangde = design c066_pangde #4, 7-frame walk
  zumao: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zumao = NPCTOWN Glacier Blade (gsword2_m #2), 7-frame walk
  xusheng: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords xusheng = design c078_xusheng #8, 7-frame walk
  chengpu: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords chengpu = design c076_chengpu #9, 7-frame walk
  huanggai: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords huanggai = design c077_huanggai #8, 7-frame walk
  chenwu: { rel: 1, scale: 1.05, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords chenwu = design c080_chenwu #7, 7-frame walk; scale 1.0 -> 1.05 (user 2026-10-28 "chen wu เดินแล้วตัวเล็ก": the walk head is drawn smaller than idle)
  wangkuang: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords wangkuang = design c080_chenwu #10, 7-frame walk
  luzhi: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords luzhi = design c081_luzhi #6, 7-frame walk
  yushe: { rel: 1, scale: 0.977, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords yushe = female pick c081_luzhi #3, 7-frame walk; scale 1.0 -> 0.977, yushe2 1.007 -> 0.885 (user 2026-10-28 "yu she ตอนเดินตัวใหญ่มาก": helmet-gem line idle 0.695 / 0.57 vs walk 0.711 / 0.647)
  yuanshang: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords yuanshang = female pick c081_luzhi #5, 7-frame walk
  yushe2: { rel: 1, scale: 0.885, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords yushe2 = female pick c081_luzhi #9, 7-frame walk
  dingfeng: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords dingfeng = design c079_dingfeng #3, 7-frame walk
  mawan: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords mawan = female pick c079_dingfeng #6, 7-frame walk
  dengai: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords dengai = design c069_dengai #7, 7-frame walk
  huaxiong: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords huaxiong = female pick c069_dengai #4, 7-frame walk
  zangba: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zangba = female pick c069_dengai #8, 7-frame walk
  lidian: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords lidian = female pick c069_dengai #2, 7-frame walk
  xiahouba: { rel: 1, scale: 0.897, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords xiahouba = female pick c069_dengai #3, 7-frame walk // scale 1.0 -> 0.897 (user 2026-10-28 "xiahou ba เดินแล้วตัวใหญ่กว่า": crown line idle 0.706 vs walk 0.787)
  liupi: { rel: 1, scale: 0.99, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords liupi = female pick yt_dagger_m #10, 7-frame walk
  peiyuanshao: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords peiyuanshao = female pick yt_dagger_m #6, 7-frame walk
  mateng: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords mateng = design c085_mateng #9, 7-frame walk
  gaoshun: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords gaoshun = female pick c085_mateng #4, 7-frame walk
  zhangji: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zhangji = NPCTOWN Desert Blade (gsword2_m #8), 7-frame walk
  xunyu: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords xunyu = design c068_xunyu #10, 7-frame walk
  fazheng: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords fazheng = design c068_xunyu #9 (Fa Zheng), 7-frame walk
  lusu: { rel: 1, scale: 1.013, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords lusu = design c071_lusu #1, 7-frame walk
  chengyu: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords chengyu = female pick c071_lusu #2, 7-frame walk
  maxiu: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords maxiu = female pick c071_lusu #5, 7-frame walk
  huangfusong: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords huangfusong = design c083_huangfusong #2, 7-frame walk
  lijue: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords lijue = design c086_lijue #3, 7-frame walk
  guosi: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords guosi = design c087_guosi #1, 7-frame walk
  liru: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords liru = design c088_liru #3, 7-frame walk
  zoujing: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zoujing = design c129_zoujing #5, 7-frame walk
  taoqian: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords taoqian = design c119_taoqian #10, 7-frame walk
  dongtuna: { rel: 1, scale: 0.99, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords dongtuna = design c106_dongtuna #1, 7-frame walk
  mulu: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords mulu = design c102_mulu #7, 7-frame walk
  mengjie: { rel: 1, scale: 1.007, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords mengjie = female pick c102_mulu #6, 7-frame walk
  liubiao: { rel: 1, scale: 1.007, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords liubiao = design c107_liubiao #4, 7-frame walk
  wangyun: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords wangyun = female pick c107_liubiao #10, 7-frame walk
  shenpei: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords shenpei = NPCTOWN Jade Strategist 8 (strat3_m #8), 7-frame walk
  sunqian: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords sunqian = NPCTOWN Peony Strategist 13 (strat3_m #13), 7-frame walk
  zhonghui: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zhonghui = design gunner3 #9, 7-frame walk
  hejin: { rel: 1, scale: 1.007, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords hejin = design gunner3 #8, 7-frame walk
  zhangmiao: { rel: 1, scale: 1.07, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zhangmiao = design gunner3 #5, 7-frame walk // scale 1.0 -> 1.07 (user 2026-10-28 "zhang miao เดินแล้วตัวเล็กลง": overlay idle vs walk, heads match at ~1.07)
  kongrong: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords kongrong = design gunner3 #4, 7-frame walk
  ak1: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // AK-47 test hero ak1, 7-frame walk
  ak2: { rel: 1, scale: 0.987, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // AK-47 test hero ak2, 7-frame walk
  ak3: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // AK-47 test hero ak3, 7-frame walk
  ak4: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // AK-47 test hero ak4, 7-frame walk
  ak5: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // AK-47 test hero ak5, 7-frame walk
  ak6: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // AK-47 test hero ak6, 7-frame walk
  zhangbao: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zhangbao = design c090_zhangbao3 #3 (walk scale = walk_0 / idle content height), 7-frame walk
  snowjade: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords snowjade = NPCTOWN Snow Jade (gunner2f #4), 7-frame walk
  ironbloom: { rel: 1, scale: 0.993, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords ironbloom = NPCTOWN Iron Bloom (bomber2 #10), 7-frame walk
  bruno: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords bruno = NPCTOWN BRUNO (merch_m #2), 7-frame walk
  misa: { rel: 1, scale: 1.09, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords misa = NPCTOWN MISA (spear_f #6), 7-frame walk
  pip: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords pip = NPCTOWN Owl Scholar (strat_m #6), 7-frame walk
  seera: { rel: 1, scale: 1.075, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords seera = NPCTOWN Star Seer (mage_f #4), 7-frame walk
  tieping: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords tieping = story hero (NPCTOWN Iron Wall Girl, shield_f #8), 7-frame walk
  xueming: { rel: 1, scale: 0.99, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords xueming = story hero (NPCTOWN Snow Strategist, strat3_m #11), 7-frame walk
  guanyinping: { rel: 1, scale: 0.943, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords guanyinping = design c_guanyinping #3, 7-frame walk (scale = walk eye line on the idle eye line)   // walk_height_audit 2026-10-31: scale 0.847 -> 0.907 (walk head top was below the idle head top; tools/walk_height_audit.mjs)   // walk_size_audit 2026-10-31: scale 0.907 -> 0.931 (head size -19.4% -> -19.4%, head top max 0.3% -> 2.7%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31 redo K=1.08 (user: pants vanished at K=1.209) /walk_head_fix.py), scale 0.931 -> 0.956 (head size -19.4% -> 2%, head top max 2.7% -> 2%)
  huangyueying: { rel: 1, scale: 1.004, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords huangyueying = design c042_huangyueying #1, 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.964 -> 1.005 (head size -14.4% -> -11%, head top max -1.2% -> 3%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.124 (head x1.124 vs body, tools/walk_head_fix.py), scale 1.005 -> 0.989 (head size -11% -> -0.8%, head top max 3% -> 2.4%)
  zhurong: { rel: 1, scale: 1.028, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zhurong = design c043_zhurong #2, 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.961 -> 1.028 (head size -7.7% -> -2%, head top max -4.4% -> 2.9%)
  zhenji: { rel: 1, scale: 1.051, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zhenji = design c044_zhenji #1, 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.999 -> 1.051 (head size -8.1% -> -3.1%, head top max -2.6% -> 3%; walk art head drawn smaller than idle, scale capped by head top)
  huangyueying_d04: { rel: 1, scale: 1.011, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords huangyueying_d04 = costume d04 = design c042_huangyueying #4, 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.976 -> 1.015 (head size -13.5% -> -9.7%, head top max -3.3% -> 3.3%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.132 (head x1.132 vs body, tools/walk_head_fix.py), scale 1.015 -> 1.004 (head size -9.7% -> 0.8%, head top max 3.3% -> 2.6%)
  zhurong_d6: { rel: 1, scale: 1.01, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zhurong_d6 = Lady Zhurong look d6 (design c043_zhurong #6), 7-frame walk (scale = walk eye line on the idle eye line)   // walk_height_audit 2026-10-31: scale 0.909 -> 0.976 (walk head top was below the idle head top; tools/walk_height_audit.mjs)   // walk_size_audit 2026-10-31: scale 0.976 -> 1.011 (head size -15.8% -> -12.6%, head top max -0.6% -> 3.1%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.144 (head x1.144 vs body, tools/walk_head_fix.py), scale 1.011 -> 1.005 (head size -12.6% -> -0.8%, head top max 3.1% -> 2.4%)
  zhurong_d9: { rel: 1, scale: 1.014, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zhurong_d9 = Lady Zhurong look d9 (design c043_zhurong #9), 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.942 -> 1.012 (head size -11.7% -> -5.3%, head top max -4.1% -> 3.1%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.056 (head x1.056 vs body, tools/walk_head_fix.py), scale 1.012 -> 1.012 (head size -5.3% -> -0.8%, head top max 3.1% -> 2.2%)
  zhurong_d10: { rel: 1, scale: 0.975, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zhurong_d10 = Lady Zhurong look d10 (design c043_zhurong #10), 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.945 -> 0.977 (head size -15.3% -> -10.7%, head top max -2% -> 2.7%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.153 (head x1.153 vs body, tools/walk_head_fix.py), scale 0.977 -> 0.956 (head size -10.7% -> -0.8%, head top max 2.7% -> 1.7%)
  zhenji_wisteria: { rel: 1, scale: 1.112, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zhenji_wisteria = Zhen Ji costume wisteria (design c044_zhenji #6), 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 1 -> 1.101 (head size -15.5% -> -5.7%, head top max -8.5% -> 2.9%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.06 (head x1.06 vs body, tools/walk_head_fix.py), scale 1.101 -> 1.101 (head size -5.7% -> 0%, head top max 2.9% -> 1.6%)
  zhenji_courtpeony: { rel: 1, scale: 1.078, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zhenji_courtpeony = Zhen Ji costume courtpeony (design c044_zhenji #9u), 7-frame walk (scale = walk eye line on the idle eye line)   // walk_height_audit 2026-10-31: scale 0.988 -> 1.0 (walk head top was below the idle head top; tools/walk_height_audit.mjs)   // walk_size_audit 2026-10-31: scale 1 -> 1.075 (head size -12.9% -> -6%, head top max -4.2% -> 3%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.064 (head x1.064 vs body, tools/walk_head_fix.py), scale 1.075 -> 1.075 (head size -6% -> 0.4%, head top max 3% -> 3%)
  xiaoqiao: { rel: 1, scale: 1.008, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords xiaoqiao = design c047_xiaoqiao #2, 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.958 -> 1.003 (head size -13.5% -> -9.1%, head top max -1.7% -> 3%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.118 (head x1.118 vs body, tools/walk_head_fix.py), scale 1.003 -> 0.992 (head size -9.1% -> 0.8%, head top max 3% -> 2.6%)
  sunshangxiang: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords sunshangxiang = design c048_sunshangxiang #3, 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.952 -> 1.001 (head size -14.7% -> -10.1%, head top max -2.1% -> 3.1%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.112 (head x1.112 vs body, tools/walk_head_fix.py), scale 1.001 -> 1.001 (head size -10.1% -> -0.4%, head top max 3.1% -> 2.4%)
  caiwenji: { rel: 1, scale: 0.989, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords caiwenji = design c045_caiwenji #1, 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.921 -> 0.991 (head size -21.1% -> -16.7%, head top max -4.2% -> 3%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.23 (head x1.23 vs body, tools/walk_head_fix.py), scale 0.991 -> 0.975 (head size -16.7% -> 0.8%, head top max 3% -> 1.8%)
  caiwenji_amethyst: { rel: 1, scale: 1.006, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords caiwenji_amethyst = Cai Wenji costume amethyst (design c045_caiwenji #7u), 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.98 -> 1.006 (head size -4.2% -> -1.2%, head top max 0.3% -> 3.2%)
  caiwenji_silverplum: { rel: 1, scale: 1.016, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords caiwenji_silverplum = Cai Wenji costume silverplum (design c045_caiwenji #10), 7-frame walk (scale = walk eye line on the idle eye line)   // walk_height_audit 2026-10-31: scale 0.928 -> 0.978 (walk head top was below the idle head top; tools/walk_height_audit.mjs)   // walk_size_audit 2026-10-31: scale 0.978 -> 1.017 (head size -10.7% -> -7.4%, head top max -0.9% -> 3.1%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.08 (head x1.08 vs body, tools/walk_head_fix.py), scale 1.017 -> 1.011 (head size -7.4% -> -0.8%, head top max 3.1% -> 2.5%)
  sunshangxiang_d04: { rel: 1, scale: 1.016, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords sunshangxiang_d04 = costume d04 = design c048_sunshangxiang #4 (upright redraw), 7-frame walk (scale = walk eye line on the idle eye line)   // walk_height_audit 2026-10-31: scale 0.944 -> 1.0 (walk head top was below the idle head top; tools/walk_height_audit.mjs)   // walk_size_audit 2026-10-31: scale 1 -> 1.013 (head size -12.3% -> -11%, head top max 1.7% -> 3%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.124 (head x1.124 vs body, tools/walk_head_fix.py), scale 1.013 -> 1.013 (head size -11% -> -0.8%, head top max 3% -> 2%)
  xiaoqiao_heartcrystal: { rel: 1, scale: 1.014, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords xiaoqiao_heartcrystal = Xiao Qiao costume heartcrystal (design c047_xiaoqiao #7u), 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.972 -> 1.014 (head size -7.1% -> -3.5%, head top max -1.3% -> 3.2%; walk art head drawn smaller than idle, scale capped by head top)
  lulingqi: { rel: 1, scale: 0.996, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords lulingqi = design c049_lulingqi #10, 7-frame walk (scale = walk eye line on the idle eye line)   // walk_height_audit 2026-10-31: scale 0.911 -> 0.961 (walk head top was below the idle head top; tools/walk_height_audit.mjs)   // walk_size_audit 2026-10-31: scale 0.961 -> 1.001 (head size -14.7% -> -11.3%, head top max -1.1% -> 3.3%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.165 (head x1.165 vs body, tools/walk_head_fix.py), scale 1.001 -> 0.988 (head size -11.3% -> 2.5%, head top max 3.3% -> 2.5%)
  daqiao_peony: { rel: 1, scale: 0.992, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords daqiao_peony = Da Qiao costume peony (design c046_daqiao #2u), 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.963 -> 0.992 (head size -9.1% -> -6%, head top max -0.6% -> 2.9%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.064 (head x1.064 vs body, tools/walk_head_fix.py), scale 0.992 -> 0.985 (head size -6% -> 0.4%, head top max 2.9% -> 2.3%)
  daqiao_feather: { rel: 1, scale: 1.013, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords daqiao_feather = Da Qiao costume feather (design c046_daqiao #6), 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.969 -> 1.012 (head size -10.7% -> -6.7%, head top max -1.9% -> 2.9%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.072 (head x1.072 vs body, tools/walk_head_fix.py), scale 1.012 -> 1.012 (head size -6.7% -> -0.8%, head top max 2.9% -> 2.9%)
  diaochan: { rel: 1, scale: 1.002, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords diaochan = design c050_diaochan #3u Moon Feather (MAIN look since 2026-10-31), 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.964 -> 1.002 (head size -7.7% -> -3.8%, head top max -1% -> 3.2%; walk art head drawn smaller than idle, scale capped by head top)
  daqiao: { rel: 1, scale: 1.015, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords daqiao = Da Qiao design c046_daqiao #1 (upright redraw), 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.963 -> 1.015 (head size -7.4% -> -2.3%, head top max -2.3% -> 3.3%)
  diaochan_peony: { rel: 1, scale: 1.007, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords diaochan_peony = Diao Chan costume peony (design c050_diaochan #1, the old base art), 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.944 -> 1.009 (head size -10.7% -> -5.7%, head top max -4.2% -> 3.2%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.06 (head x1.06 vs body, tools/walk_head_fix.py), scale 1.009 -> 1.009 (head size -5.7% -> 0.8%, head top max 3.2% -> 2.9%)
  diaochan_silverlotus: { rel: 1, scale: 1.09, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords diaochan_silverlotus = Diao Chan costume silverlotus (design c050_diaochan #7), 7-frame walk (scale = walk eye line on the idle eye line)   // walk_height_audit 2026-10-31: scale 0.991 -> 1.0 (walk head top was below the idle head top; tools/walk_height_audit.mjs)   // walk_size_audit 2026-10-31: scale 1 -> 1.092 (head size -16.7% -> -10.7%, head top max -5.7% -> 2.8%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.12 (head x1.12 vs body, tools/walk_head_fix.py), scale 1.092 -> 1.085 (head size -10.7% -> -0.4%, head top max 2.8% -> 2.5%)
  diaochan_starmoon: { rel: 1, scale: 1.038, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords diaochan_starmoon = Diao Chan costume starmoon (design c050_diaochan #10), 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.972 -> 1.038 (head size -18.6% -> -13.2%, head top max -3.5% -> 3.2%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.174 (head x1.174 vs body, tools/walk_head_fix.py), scale 1.038 -> 1.024 (head size -13.2% -> 0.8%, head top max 3.2% -> 2.6%)
  wuguotai_d08: { rel: 1, scale: 1.012, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords wuguotai_d08 = Lady Wu costume d08 = design c092_wuguotai #8, 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.951 -> 1.013 (head size -11.7% -> -6%, head top max -3.3% -> 3%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.064 (head x1.064 vs body, tools/walk_head_fix.py), scale 1.013 -> 1.005 (head size -6% -> -0.8%, head top max 3% -> 2.6%)
  wuguotai: { rel: 1, scale: 1.007, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords wuguotai = Lady Wu design c092_wuguotai #3, 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.978 -> 1.007 (head size -3.8% -> -0.8%, head top max 0% -> 3.3%)
  xingcai: { rel: 1, scale: 1.006, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords xingcai = Zhang Xingcai design c096_xingcai #9, 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.958 -> 1.008 (head size -15.3% -> -10.7%, head top max -4.3% -> 2.7%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.146 (head x1.146 vs body, tools/walk_head_fix.py), scale 1.008 -> 0.993 (head size -10.7% -> 0.8%, head top max 2.7% -> 2.3%)
  dufuren: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords dufuren = Lady Du design c093_dufuren #5, 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.948 -> 1.01 (head size -12.3% -> -5.7%, head top max -3.7% -> 2.8%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.084 (head x1.084 vs body, tools/walk_head_fix.py), scale 1.01 -> 1.004 (head size -5.7% -> 0.4%, head top max 2.8% -> 2.5%)
  dufuren_d09: { rel: 1, scale: 1.002, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords dufuren_d09 = Lady Du costume d09 = design c093_dufuren #9, 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.977 -> 1.006 (head size -9.1% -> -5.7%, head top max 0% -> 3.2%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.06 (head x1.06 vs body, tools/walk_head_fix.py), scale 1.006 -> 0.992 (head size -5.7% -> -1.2%, head top max 3.2% -> 2.3%)
  ladymi: { rel: 1, scale: 1.027, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords ladymi = design c091_ladymi #6u, 7-frame walk (scale = walk eye line on the idle eye line)   // walk_height_audit 2026-10-31: scale 0.94 -> 0.981 (walk head top was below the idle head top; tools/walk_height_audit.mjs)   // walk_size_audit 2026-10-31: scale 0.981 -> 1.034 (head size -11% -> -6.4%, head top max -2.8% -> 3.1%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.089 (head x1.089 vs body, tools/walk_head_fix.py), scale 1.034 -> 1.022 (head size -6.4% -> -0.8%, head top max 3.1% -> 2.8%)
  bianshi: { rel: 1, scale: 1, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords bianshi = Lady Bian design c094_bianshi #3, 7-frame walk (scale = walk eye line on the idle eye line)   // walk_height_audit 2026-10-31: scale 0.913 -> 0.964 (walk head top was below the idle head top; tools/walk_height_audit.mjs)   // walk_size_audit 2026-10-31: scale 0.964 -> 1.002 (head size -20.6% -> -18.6%, head top max -0.9% -> 3.2%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.229 (head x1.229 vs body, tools/walk_head_fix.py), scale 1.002 -> 0.995 (head size -18.6% -> 2%, head top max 3.2% -> 2.5%)
  caifuren: { rel: 1, scale: 1.019, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords caifuren = design c095_caifuren #3 Golden Phoenix (MAIN look since 2026-10-31), 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.949 -> 1.024 (head size -18.6% -> -12.6%, head top max -5% -> 2.8%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.144 (head x1.144 vs body, tools/walk_head_fix.py), scale 1.024 -> 1.014 (head size -12.6% -> 0.8%, head top max 2.8% -> 2.5%)
  huatuo: { rel: 1, scale: 1.003, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords huatuo = Hua Tuo design c099_huatuo #7, 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.936 -> 1.001 (head size -18.8% -> -12.3%, head top max -3.7% -> 2.8%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.159 (head x1.159 vs body, tools/walk_head_fix.py), scale 1.001 -> 0.992 (head size -12.3% -> -0.4%, head top max 2.8% -> 2.5%)
  huatuo_emerald: { rel: 1, scale: 1.002, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords huatuo_emerald = Hua Tuo costume emerald, design c099_huatuo #10, 7-frame walk (eye-line scale 0.974 -> 0.965 so the walk head/hat top is not above the idle, walk_height_audit)   // walk_size_audit 2026-10-31: scale 0.965 -> 1.003 (head size -12.6% -> -9.1%, head top max -0.9% -> 3.1%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.1 (head x1.1 vs body, tools/walk_head_fix.py), scale 1.003 -> 0.997 (head size -9.1% -> -0.8%, head top max 3.1% -> 2.5%)
  simahui: { rel: 1, scale: 1.034, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords simahui = Sima Hui design c098_simahui #2, 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 1 -> 1.033 (head size -9.7% -> -7.1%, head top max -0.7% -> 3.1%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.094 (head x1.094 vs body, tools/walk_head_fix.py), scale 1.033 -> 1.024 (head size -7.1% -> 0.8%, head top max 3.1% -> 2%)
  simahui_crimsoncrescent: { rel: 1, scale: 1.039, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords simahui_crimsoncrescent = Sima Hui costume crimsoncrescent (design c098_simahui #3), 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.981 -> 1.038 (head size -13.2% -> -8.1%, head top max -2.6% -> 3%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.109 (head x1.109 vs body, tools/walk_head_fix.py), scale 1.038 -> 1.019 (head size -8.1% -> -0.8%, head top max 3% -> 1.6%)
  simahui_starseer: { rel: 1, scale: 0.985, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords simahui_starseer = Sima Hui costume starseer (design c098_simahui #7), 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.987 -> 0.969 (head size -9.1% -> -10.7%, head top max 4.9% -> 3.1%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.098 (head x1.098 vs body, tools/walk_head_fix.py), scale 0.969 -> 0.986 (head size -10.7% -> -0.4%, head top max 3.1% -> 2.1%)
  zhangshiping: { rel: 1, scale: 1.024, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zhangshiping = Zhang Shiping design c097_zhangshiping #3 (war hammer), 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.968 -> 1.022 (head size -14.4% -> -9.1%, head top max -2.5% -> 2.8%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.1 (head x1.1 vs body, tools/walk_head_fix.py), scale 1.022 -> 1.022 (head size -9.1% -> -0.8%, head top max 2.8% -> 2.5%)
  caifuren_plumfan: { rel: 1, scale: 1.016, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords caifuren_plumfan = Lady Cai costume plumfan (design c095_caifuren #8, the old base art), 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.946 -> 1.015 (head size -14.7% -> -8.8%, head top max -4.5% -> 2.9%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.096 (head x1.096 vs body, tools/walk_head_fix.py), scale 1.015 -> 1.005 (head size -8.8% -> -0.8%, head top max 2.9% -> 2.2%)
  caifuren_hanriver: { rel: 1, scale: 0.996, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords caifuren_hanriver = Lady Cai costume hanriver (design c095_caifuren #6), 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.929 -> 1 (head size -13.5% -> -7.1%, head top max -4.9% -> 2.9%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.076 (head x1.076 vs body, tools/walk_head_fix.py), scale 1 -> 0.992 (head size -7.1% -> -0.8%, head top max 2.9% -> 2.6%)
  zhangshiping_runestone: { rel: 1, scale: 1.007, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zhangshiping_runestone = Zhang Shiping costume runestone (design c097_zhangshiping #4, war hammer), 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.962 -> 1.005 (head size -15.3% -> -13.5%, head top max -1.4% -> 2.8%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.133 (head x1.133 vs body, tools/walk_head_fix.py), scale 1.005 -> 1.005 (head size -13.5% -> 0.4%, head top max 2.8% -> 2.8%)
  zhangshiping_goldhorse: { rel: 1, scale: 1.015, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zhangshiping_goldhorse = Zhang Shiping costume goldhorse (design c097_zhangshiping #7, war hammer), 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.966 -> 1.014 (head size -12.3% -> -7.7%, head top max -1.9% -> 2.9%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.083 (head x1.083 vs body, tools/walk_head_fix.py), scale 1.014 -> 1.001 (head size -7.7% -> -0.8%, head top max 2.9% -> 2.5%)
  zhangshiping_caravan: { rel: 1, scale: 1.008, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zhangshiping_caravan = Zhang Shiping costume caravan (design c097_zhangshiping #8, war hammer), 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.996 -> 1.008 (head size -5.7% -> -3.8%, head top max 1.7% -> 2.8%; walk art head drawn smaller than idle, scale capped by head top)
  zhangshiping_goldcoin: { rel: 1, scale: 1.011, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords zhangshiping_goldcoin = Zhang Shiping costume goldcoin (design c097_zhangshiping #9, war hammer), 7-frame walk (scale = walk eye line on the idle eye line)   // walk_size_audit 2026-10-31: scale 0.959 -> 1.011 (head size -8.1% -> -3.8%, head top max -2.3% -> 3.2%; walk art head drawn smaller than idle, scale capped by head top)
  cuizhouping: { rel: 1, scale: 1.012, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords cuizhouping = Cui Zhouping design c100_cuizhouping #5, 7-frame walk (scale = walk eye line on the idle eye line)   // walk_height_audit 2026-10-31: scale 0.934 -> 0.985 (eye-line scale left the walk head 5.4% below the idle head top)   // walk_size_audit 2026-10-31: scale 0.985 -> 1.015 (head size -15.8% -> -12.9%, head top max 0% -> 3.2%; walk art head drawn smaller than idle, scale capped by head top)   // walk_head_fix 2026-10-31: walk art legs squeezed K=1.148 (head x1.148 vs body, tools/walk_head_fix.py), scale 1.015 -> 1.008 (head size -12.9% -> -2.3%, head top max 3.2% -> 2.6%)
  cuizhouping_windchime: { rel: 1, scale: 1.007, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords cuizhouping_windchime = Cui Zhouping costume windchime (design c100_cuizhouping #8), 7-frame walk (scale = walk eye line on the idle eye line)   // walk_height_audit 2026-10-31: scale 1.0 -> 0.978 (walk head top was 2% above the idle head top)   // walk_size_audit 2026-10-31: scale 0.978 -> 1.007 (head size -9.1% -> -3.8%, head top max -0.3% -> 3.1%; walk art head drawn smaller than idle, scale capped by head top)
  swordman_sw_m_pumpkin: { rel: 1, scale: 0.917, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords swordman_sw_m_pumpkin = swordman boy fancy skin sw_m_pumpkin (Pumpkin Knight), 7-frame walk (scale = walk eye line on the idle eye line)
  swordman_sw_m_vampire: { rel: 1, scale: 0.923, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords swordman_sw_m_vampire = swordman boy fancy skin sw_m_vampire (Vampire Count Blade), 7-frame walk (scale = walk eye line on the idle eye line)
  swordman_sw_m_santa: { rel: 1, scale: 0.896, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords swordman_sw_m_santa = swordman boy fancy skin sw_m_santa (Santa Swordsman), 7-frame walk (scale = walk eye line on the idle eye line)
  swordman_sw_m_reindeer: { rel: 1, scale: 0.947, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords swordman_sw_m_reindeer = swordman boy fancy skin sw_m_reindeer (Reindeer Ranger), 7-frame walk (scale = walk eye line on the idle eye line)
  swordman_sw_m_snow: { rel: 1, scale: 0.902, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords swordman_sw_m_snow = swordman boy fancy skin sw_m_snow (Snowman Guard), 7-frame walk (scale = walk eye line on the idle eye line)
  swordman_sw_m_lunar: { rel: 1, scale: 0.952, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords swordman_sw_m_lunar = swordman boy fancy skin sw_m_lunar (Lion Dance Blade), 7-frame walk (scale = walk eye line on the idle eye line)
  swordman_sw_m_moon: { rel: 1, scale: 0.924, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords swordman_sw_m_moon = swordman boy fancy skin sw_m_moon (Moon Rabbit Knight), 7-frame walk (scale = walk eye line on the idle eye line)
  swordman_sw_m_love: { rel: 1, scale: 0.934, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords swordman_sw_m_love = swordman boy fancy skin sw_m_love (Sweetheart Blade), 7-frame walk (scale = walk eye line on the idle eye line)
  swordman_sw_m_summer: { rel: 1, scale: 0.925, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords swordman_sw_m_summer = swordman boy fancy skin sw_m_summer (Beach Fest Swordsman), 7-frame walk (scale = walk eye line on the idle eye line)
  swordman_sw_m_candy: { rel: 1, scale: 0.929, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords swordman_sw_m_candy = swordman boy fancy skin sw_m_candy (Candy Carnival Knight), 7-frame walk (scale = walk eye line on the idle eye line)
  swordman_sw_f_pumpkin: { rel: 1, scale: 0.9, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords swordman_sw_f_pumpkin = swordman girl fancy skin sw_f_pumpkin (Pumpkin Knight), 7-frame walk (scale = walk eye line on the idle eye line)
  swordman_sw_f_witch: { rel: 1, scale: 0.935, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords swordman_sw_f_witch = swordman girl fancy skin sw_f_witch (Witch Blade), 7-frame walk (scale = walk eye line on the idle eye line)
  swordman_sw_f_santa: { rel: 1, scale: 0.914, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords swordman_sw_f_santa = swordman girl fancy skin sw_f_santa (Santa Swordmaiden), 7-frame walk (scale = walk eye line on the idle eye line)
  swordman_sw_f_reindeer: { rel: 1, scale: 0.915, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords swordman_sw_f_reindeer = swordman girl fancy skin sw_f_reindeer (Reindeer Ranger), 7-frame walk (scale = walk eye line on the idle eye line)
  swordman_sw_f_snow: { rel: 1, scale: 0.948, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords swordman_sw_f_snow = swordman girl fancy skin sw_f_snow (Snow Doll Guard), 7-frame walk (scale = walk eye line on the idle eye line)
  swordman_sw_f_lunar: { rel: 1, scale: 0.938, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords swordman_sw_f_lunar = swordman girl fancy skin sw_f_lunar (Lion Dance Blade), 7-frame walk (scale = walk eye line on the idle eye line)
  swordman_sw_f_moon: { rel: 1, scale: 0.892, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords swordman_sw_f_moon = swordman girl fancy skin sw_f_moon (Moon Rabbit Maiden), 7-frame walk (scale = walk eye line on the idle eye line)
  swordman_sw_f_candy: { rel: 1, scale: 0.921, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords swordman_sw_f_candy = swordman girl fancy skin sw_f_candy (Candy Carnival Maiden), 7-frame walk (scale = walk eye line on the idle eye line)
  swordman_sw_f_love: { rel: 1, scale: 0.967, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords swordman_sw_f_love = swordman girl fancy skin sw_f_love (Sweetheart Blade), 7-frame walk (scale = walk eye line on the idle eye line)
  swordman_sw_f_summer: { rel: 1, scale: 0.935, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords swordman_sw_f_summer = swordman girl fancy skin sw_f_summer (Beach Fest Swordmaiden), 7-frame walk (scale = walk eye line on the idle eye line)
  thief_th_m_pumpkin: { rel: 1, scale: 0.991, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords thief_th_m_pumpkin = thief boy fancy skin th_m_pumpkin (Pumpkin Rogue), 7-frame walk (scale = walk eye line on the idle eye line)
  thief_th_m_vampire: { rel: 1, scale: 0.972, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords thief_th_m_vampire = thief boy fancy skin th_m_vampire (Vampire Shadow), 7-frame walk (scale = walk eye line on the idle eye line)
  thief_th_m_santa: { rel: 1, scale: 0.977, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords thief_th_m_santa = thief boy fancy skin th_m_santa (Santa Sneak), 7-frame walk (scale = walk eye line on the idle eye line)
  thief_th_m_reindeer: { rel: 1, scale: 0.985, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords thief_th_m_reindeer = thief boy fancy skin th_m_reindeer (Reindeer Prowler), 7-frame walk (scale = walk eye line on the idle eye line)
  thief_th_m_snow: { rel: 1, scale: 0.998, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords thief_th_m_snow = thief boy fancy skin th_m_snow (Snowman Thief), 7-frame walk (scale = walk eye line on the idle eye line)
  thief_th_m_lunar: { rel: 1, scale: 0.978, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords thief_th_m_lunar = thief boy fancy skin th_m_lunar (Lion Dance Rogue), 7-frame walk (scale = walk eye line on the idle eye line)
  thief_th_m_moon: { rel: 1, scale: 0.972, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords thief_th_m_moon = thief boy fancy skin th_m_moon (Moon Rabbit Thief), 7-frame walk (scale = walk eye line on the idle eye line)
  thief_th_m_love: { rel: 1, scale: 0.973, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords thief_th_m_love = thief boy fancy skin th_m_love (Sweetheart Thief), 7-frame walk (scale = walk eye line on the idle eye line)
  thief_th_m_summer: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords thief_th_m_summer = thief boy fancy skin th_m_summer (Beach Fest Rogue), 7-frame walk (scale = walk eye line on the idle eye line)
  thief_th_m_candy: { rel: 1, scale: 0.985, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords thief_th_m_candy = thief boy fancy skin th_m_candy (Candy Trickster), 7-frame walk (scale = walk eye line on the idle eye line)
  magefire_mg_m_pumpkin: { rel: 1, scale: 0.971, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords magefire_mg_m_pumpkin = mage boy fancy skin mg_m_pumpkin (Pumpkin Sage), 7-frame walk (scale = walk eye line on the idle eye line)
  magefire_mg_m_vampire: { rel: 1, scale: 0.962, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords magefire_mg_m_vampire = mage boy fancy skin mg_m_vampire (Vampire Strategist), 7-frame walk (scale = walk eye line on the idle eye line)
  magefire_mg_m_santa: { rel: 1, scale: 0.956, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords magefire_mg_m_santa = mage boy fancy skin mg_m_santa (Santa Sage), 7-frame walk (scale = walk eye line on the idle eye line)
  magefire_mg_m_reindeer: { rel: 1, scale: 0.968, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords magefire_mg_m_reindeer = mage boy fancy skin mg_m_reindeer (Reindeer Sage), 7-frame walk (scale = walk eye line on the idle eye line)
  magefire_mg_m_snow: { rel: 1, scale: 0.951, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords magefire_mg_m_snow = mage boy fancy skin mg_m_snow (Snowman Sage), 7-frame walk (scale = walk eye line on the idle eye line)
  magefire_mg_m_lunar: { rel: 1, scale: 0.963, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords magefire_mg_m_lunar = mage boy fancy skin mg_m_lunar (Lion Dance Sage), 7-frame walk (scale = walk eye line on the idle eye line)
  magefire_mg_m_moon: { rel: 1, scale: 0.971, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords magefire_mg_m_moon = mage boy fancy skin mg_m_moon (Moon Rabbit Sage), 7-frame walk (scale = walk eye line on the idle eye line)
  magefire_mg_m_love: { rel: 1, scale: 0.961, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords magefire_mg_m_love = mage boy fancy skin mg_m_love (Sweetheart Sage), 7-frame walk (scale = walk eye line on the idle eye line)
  magefire_mg_m_summer: { rel: 1, scale: 0.982, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords magefire_mg_m_summer = mage boy fancy skin mg_m_summer (Beach Fest Sage), 7-frame walk (scale = walk eye line on the idle eye line)
  magefire_mg_m_candy: { rel: 1, scale: 0.97, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords magefire_mg_m_candy = mage boy fancy skin mg_m_candy (Candy Carnival Sage), 7-frame walk (scale = walk eye line on the idle eye line)
  mageice_mg_f_pumpkin: { rel: 1, scale: 0.974, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords mageice_mg_f_pumpkin = mage girl fancy skin mg_f_pumpkin (Pumpkin Witch), 7-frame walk (scale = walk eye line on the idle eye line)
  mageice_mg_f_witch: { rel: 1, scale: 0.972, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords mageice_mg_f_witch = mage girl fancy skin mg_f_witch (Witch of the Night), 7-frame walk (scale = walk eye line on the idle eye line)
  mageice_mg_f_santa: { rel: 1, scale: 0.961, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords mageice_mg_f_santa = mage girl fancy skin mg_f_santa (Santa Snow Mage), 7-frame walk (scale = walk eye line on the idle eye line)
  mageice_mg_f_reindeer: { rel: 1, scale: 0.985, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords mageice_mg_f_reindeer = mage girl fancy skin mg_f_reindeer (Reindeer Mage), 7-frame walk (scale = walk eye line on the idle eye line)
  mageice_mg_f_snow: { rel: 1, scale: 0.961, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords mageice_mg_f_snow = mage girl fancy skin mg_f_snow (Snow Doll Mage), 7-frame walk (scale = walk eye line on the idle eye line)
  mageice_mg_f_lunar: { rel: 1, scale: 0.975, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords mageice_mg_f_lunar = mage girl fancy skin mg_f_lunar (Lion Dance Mage), 7-frame walk (scale = walk eye line on the idle eye line)
  mageice_mg_f_moon: { rel: 1, scale: 0.96, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords mageice_mg_f_moon = mage girl fancy skin mg_f_moon (Moon Rabbit Mage), 7-frame walk (scale = walk eye line on the idle eye line)
  mageice_mg_f_love: { rel: 1, scale: 0.994, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords mageice_mg_f_love = mage girl fancy skin mg_f_love (Sweetheart Mage), 7-frame walk (scale = walk eye line on the idle eye line)
  mageice_mg_f_summer: { rel: 1, scale: 0.972, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords mageice_mg_f_summer = mage girl fancy skin mg_f_summer (Beach Fest Mage), 7-frame walk (scale = walk eye line on the idle eye line)
  mageice_mg_f_candy: { rel: 1, scale: 0.966, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords mageice_mg_f_candy = mage girl fancy skin mg_f_candy (Candy Carnival Mage), 7-frame walk (scale = walk eye line on the idle eye line)
  thief_th_f_pumpkin: { rel: 1, scale: 0.963, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords thief_th_f_pumpkin = thief girl fancy skin th_f_pumpkin (Pumpkin Rogue), 7-frame walk (scale = walk eye line on the idle eye line)
  thief_th_f_witch: { rel: 1, scale: 0.955, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords thief_th_f_witch = thief girl fancy skin th_f_witch (Witch Shadow), 7-frame walk (scale = walk eye line on the idle eye line)
  thief_th_f_santa: { rel: 1, scale: 0.975, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords thief_th_f_santa = thief girl fancy skin th_f_santa (Santa Sneak), 7-frame walk (scale = walk eye line on the idle eye line)
  thief_th_f_reindeer: { rel: 1, scale: 0.984, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords thief_th_f_reindeer = thief girl fancy skin th_f_reindeer (Reindeer Prowler), 7-frame walk (scale = walk eye line on the idle eye line)
  thief_th_f_snow: { rel: 1, scale: 0.962, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords thief_th_f_snow = thief girl fancy skin th_f_snow (Snow Doll Thief), 7-frame walk (scale = walk eye line on the idle eye line)
  thief_th_f_lunar: { rel: 1, scale: 0.972, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords thief_th_f_lunar = thief girl fancy skin th_f_lunar (Lion Dance Rogue), 7-frame walk (scale = walk eye line on the idle eye line)
  thief_th_f_moon: { rel: 1, scale: 0.967, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords thief_th_f_moon = thief girl fancy skin th_f_moon (Moon Rabbit Thief), 7-frame walk (scale = walk eye line on the idle eye line)
  thief_th_f_love: { rel: 1, scale: 0.976, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords thief_th_f_love = thief girl fancy skin th_f_love (Sweetheart Thief), 7-frame walk (scale = walk eye line on the idle eye line)
  thief_th_f_summer: { rel: 1, scale: 0.966, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords thief_th_f_summer = thief girl fancy skin th_f_summer (Beach Fest Rogue), 7-frame walk (scale = walk eye line on the idle eye line)
  thief_th_f_candy: { rel: 1, scale: 0.976, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords thief_th_f_candy = thief girl fancy skin th_f_candy (Candy Trickster), 7-frame walk (scale = walk eye line on the idle eye line)
  archer_ar_f_pumpkin: { rel: 1, scale: 0.986, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords archer_ar_f_pumpkin = archer girl fancy skin ar_f_pumpkin (Pumpkin Huntress), 7-frame walk (scale = walk eye line on the idle eye line)
  archer_ar_f_witch: { rel: 1, scale: 0.978, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords archer_ar_f_witch = archer girl fancy skin ar_f_witch (Witch Archer), 7-frame walk (scale = walk eye line on the idle eye line)
  archer_ar_f_santa: { rel: 1, scale: 0.962, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords archer_ar_f_santa = archer girl fancy skin ar_f_santa (Santa Huntress), 7-frame walk (scale = walk eye line on the idle eye line)
  archer_ar_f_reindeer: { rel: 1, scale: 0.963, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords archer_ar_f_reindeer = archer girl fancy skin ar_f_reindeer (Reindeer Huntress), 7-frame walk (scale = walk eye line on the idle eye line)
  archer_ar_f_snow: { rel: 1, scale: 0.958, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords archer_ar_f_snow = archer girl fancy skin ar_f_snow (Snow Doll Archer), 7-frame walk (scale = walk eye line on the idle eye line)
  archer_ar_f_lunar: { rel: 1, scale: 0.98, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords archer_ar_f_lunar = archer girl fancy skin ar_f_lunar (Lion Dance Archer), 7-frame walk (scale = walk eye line on the idle eye line)
  archer_ar_f_moon: { rel: 1, scale: 0.964, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords archer_ar_f_moon = archer girl fancy skin ar_f_moon (Moon Rabbit Archer), 7-frame walk (scale = walk eye line on the idle eye line)
  archer_ar_f_love: { rel: 1, scale: 0.979, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords archer_ar_f_love = archer girl fancy skin ar_f_love (Sweetheart Archer), 7-frame walk (scale = walk eye line on the idle eye line)
  archer_ar_f_summer: { rel: 1, scale: 0.962, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords archer_ar_f_summer = archer girl fancy skin ar_f_summer (Beach Fest Huntress), 7-frame walk (scale = walk eye line on the idle eye line)
  archer_ar_f_candy: { rel: 1, scale: 0.974, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords archer_ar_f_candy = archer girl fancy skin ar_f_candy (Candy Carnival Archer), 7-frame walk (scale = walk eye line on the idle eye line)
  archer_ar_m_pumpkin: { rel: 1, scale: 0.96, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords archer_ar_m_pumpkin = archer boy fancy skin ar_m_pumpkin (Pumpkin Archer), 7-frame walk (scale = walk eye line on the idle eye line)
  archer_ar_m_vampire: { rel: 1, scale: 0.969, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords archer_ar_m_vampire = archer boy fancy skin ar_m_vampire (Vampire Archer), 7-frame walk (scale = walk eye line on the idle eye line)
  archer_ar_m_santa: { rel: 1, scale: 0.966, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords archer_ar_m_santa = archer boy fancy skin ar_m_santa (Santa Archer), 7-frame walk (scale = walk eye line on the idle eye line)
  archer_ar_m_reindeer: { rel: 1, scale: 0.962, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords archer_ar_m_reindeer = archer boy fancy skin ar_m_reindeer (Reindeer Archer), 7-frame walk (scale = walk eye line on the idle eye line)
  archer_ar_m_snow: { rel: 1, scale: 0.965, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords archer_ar_m_snow = archer boy fancy skin ar_m_snow (Snowman Archer), 7-frame walk (scale = walk eye line on the idle eye line)
  archer_ar_m_lunar: { rel: 1, scale: 0.964, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords archer_ar_m_lunar = archer boy fancy skin ar_m_lunar (Lion Dance Archer), 7-frame walk (scale = walk eye line on the idle eye line)
  archer_ar_m_moon: { rel: 1, scale: 0.955, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords archer_ar_m_moon = archer boy fancy skin ar_m_moon (Moon Rabbit Archer), 7-frame walk (scale = walk eye line on the idle eye line)
  archer_ar_m_love: { rel: 1, scale: 0.962, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords archer_ar_m_love = archer boy fancy skin ar_m_love (Sweetheart Archer), 7-frame walk (scale = walk eye line on the idle eye line)
  archer_ar_m_summer: { rel: 1, scale: 0.977, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords archer_ar_m_summer = archer boy fancy skin ar_m_summer (Beach Fest Archer), 7-frame walk (scale = walk eye line on the idle eye line)
  archer_ar_m_candy: { rel: 1, scale: 0.979, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords archer_ar_m_candy = archer boy fancy skin ar_m_candy (Candy Carnival Archer), 7-frame walk (scale = walk eye line on the idle eye line)
  merchant_me_m_pumpkin: { rel: 1, scale: 0.987, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords merchant_me_m_pumpkin = merchant boy fancy skin me_m_pumpkin (Pumpkin Peddler), 7-frame walk (scale = walk eye line on the idle eye line)
  merchant_me_m_vampire: { rel: 1, scale: 0.961, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords merchant_me_m_vampire = merchant boy fancy skin me_m_vampire (Vampire Trader), 7-frame walk (scale = walk eye line on the idle eye line)
  merchant_me_m_santa: { rel: 1, scale: 0.969, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords merchant_me_m_santa = merchant boy fancy skin me_m_santa (Santa Peddler), 7-frame walk (scale = walk eye line on the idle eye line)
  merchant_me_m_reindeer: { rel: 1, scale: 0.986, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords merchant_me_m_reindeer = merchant boy fancy skin me_m_reindeer (Reindeer Peddler), 7-frame walk (scale = walk eye line on the idle eye line)
  merchant_me_m_snow: { rel: 1, scale: 0.957, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords merchant_me_m_snow = merchant boy fancy skin me_m_snow (Snowman Peddler), 7-frame walk (scale = walk eye line on the idle eye line)
  merchant_me_m_lunar: { rel: 1, scale: 0.977, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords merchant_me_m_lunar = merchant boy fancy skin me_m_lunar (Lion Dance Trader), 7-frame walk (scale = walk eye line on the idle eye line)
  merchant_me_m_moon: { rel: 1, scale: 0.968, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords merchant_me_m_moon = merchant boy fancy skin me_m_moon (Moon Rabbit Trader), 7-frame walk (scale = walk eye line on the idle eye line)
  merchant_me_m_love: { rel: 1, scale: 0.957, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords merchant_me_m_love = merchant boy fancy skin me_m_love (Sweetheart Trader), 7-frame walk (scale = walk eye line on the idle eye line)
  merchant_me_m_summer: { rel: 1, scale: 0.974, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords merchant_me_m_summer = merchant boy fancy skin me_m_summer (Beach Fest Peddler), 7-frame walk (scale = walk eye line on the idle eye line)
  merchant_me_m_candy: { rel: 1, scale: 0.97, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords merchant_me_m_candy = merchant boy fancy skin me_m_candy (Candy Carnival Peddler), 7-frame walk (scale = walk eye line on the idle eye line)
  merchant_me_f_pumpkin: { rel: 1, scale: 0.972, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords merchant_me_f_pumpkin = merchant girl fancy skin me_f_pumpkin (Pumpkin Bun Seller), 7-frame walk (scale = walk eye line on the idle eye line)
  merchant_me_f_witch: { rel: 1, scale: 0.966, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords merchant_me_f_witch = merchant girl fancy skin me_f_witch (Witch Bun Seller), 7-frame walk (scale = walk eye line on the idle eye line)
  merchant_me_f_santa: { rel: 1, scale: 0.947, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords merchant_me_f_santa = merchant girl fancy skin me_f_santa (Santa Bun Seller), 7-frame walk (scale = walk eye line on the idle eye line)
  merchant_me_f_reindeer: { rel: 1, scale: 0.968, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords merchant_me_f_reindeer = merchant girl fancy skin me_f_reindeer (Reindeer Bun Seller), 7-frame walk (scale = walk eye line on the idle eye line)
  merchant_me_f_snow: { rel: 1, scale: 0.971, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords merchant_me_f_snow = merchant girl fancy skin me_f_snow (Snow Doll Bun Seller), 7-frame walk (scale = walk eye line on the idle eye line)
  merchant_me_f_lunar: { rel: 1, scale: 0.99, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords merchant_me_f_lunar = merchant girl fancy skin me_f_lunar (Lion Dance Bun Seller), 7-frame walk (scale = walk eye line on the idle eye line)
  merchant_me_f_moon: { rel: 1, scale: 0.962, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords merchant_me_f_moon = merchant girl fancy skin me_f_moon (Moon Rabbit Bun Seller), 7-frame walk (scale = walk eye line on the idle eye line)
  merchant_me_f_love: { rel: 1, scale: 0.957, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords merchant_me_f_love = merchant girl fancy skin me_f_love (Sweetheart Bun Seller), 7-frame walk (scale = walk eye line on the idle eye line)
  merchant_me_f_summer: { rel: 1, scale: 0.983, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords merchant_me_f_summer = merchant girl fancy skin me_f_summer (Beach Fest Bun Seller), 7-frame walk (scale = walk eye line on the idle eye line)
  merchant_me_f_candy: { rel: 1, scale: 0.961, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords merchant_me_f_candy = merchant girl fancy skin me_f_candy (Candy Carnival Bun Seller), 7-frame walk (scale = walk eye line on the idle eye line)
  gunner_gu_f_pumpkin: { rel: 1, scale: 0.98, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords gunner_gu_f_pumpkin = gunner girl fancy skin gu_f_pumpkin (Pumpkin Gunner), 7-frame walk (scale = walk eye line on the idle eye line)
  gunner_gu_f_witch: { rel: 1, scale: 0.944, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords gunner_gu_f_witch = gunner girl fancy skin gu_f_witch (Witch Gunner), 7-frame walk (scale = walk eye line on the idle eye line)
  gunner_gu_f_santa: { rel: 1, scale: 0.982, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords gunner_gu_f_santa = gunner girl fancy skin gu_f_santa (Santa Gunner), 7-frame walk (scale = walk eye line on the idle eye line)
  gunner_gu_f_reindeer: { rel: 1, scale: 0.939, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords gunner_gu_f_reindeer = gunner girl fancy skin gu_f_reindeer (Reindeer Gunner), 7-frame walk (scale = walk eye line on the idle eye line)
  gunner_gu_f_snow: { rel: 1, scale: 0.976, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords gunner_gu_f_snow = gunner girl fancy skin gu_f_snow (Snow Doll Gunner), 7-frame walk (scale = walk eye line on the idle eye line)
  gunner_gu_f_lunar: { rel: 1, scale: 0.956, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords gunner_gu_f_lunar = gunner girl fancy skin gu_f_lunar (Lion Dance Gunner), 7-frame walk (scale = walk eye line on the idle eye line)
  gunner_gu_f_moon: { rel: 1, scale: 0.981, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords gunner_gu_f_moon = gunner girl fancy skin gu_f_moon (Moon Rabbit Gunner), 7-frame walk (scale = walk eye line on the idle eye line)
  gunner_gu_f_love: { rel: 1, scale: 0.983, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords gunner_gu_f_love = gunner girl fancy skin gu_f_love (Sweetheart Gunner), 7-frame walk (scale = walk eye line on the idle eye line)
  gunner_gu_f_summer: { rel: 1, scale: 0.961, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords gunner_gu_f_summer = gunner girl fancy skin gu_f_summer (Beach Fest Gunner), 7-frame walk (scale = walk eye line on the idle eye line)
  gunner_gu_f_candy: { rel: 1, scale: 0.984, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords gunner_gu_f_candy = gunner girl fancy skin gu_f_candy (Candy Carnival Gunner), 7-frame walk (scale = walk eye line on the idle eye line)
  gunner_gu_m_pumpkin: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords gunner_gu_m_pumpkin = gunner boy fancy skin gu_m_pumpkin (Pumpkin Gunslinger), 7-frame walk (scale = walk eye line on the idle eye line)
  gunner_gu_m_vampire: { rel: 1, scale: 0.976, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords gunner_gu_m_vampire = gunner boy fancy skin gu_m_vampire (Vampire Gunslinger), 7-frame walk (scale = walk eye line on the idle eye line)
  gunner_gu_m_santa: { rel: 1, scale: 0.949, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords gunner_gu_m_santa = gunner boy fancy skin gu_m_santa (Santa Gunslinger), 7-frame walk (scale = walk eye line on the idle eye line)
  gunner_gu_m_reindeer: { rel: 1, scale: 0.939, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords gunner_gu_m_reindeer = gunner boy fancy skin gu_m_reindeer (Reindeer Gunslinger), 7-frame walk (scale = walk eye line on the idle eye line)
  gunner_gu_m_snow: { rel: 1, scale: 0.964, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords gunner_gu_m_snow = gunner boy fancy skin gu_m_snow (Snowman Gunslinger), 7-frame walk (scale = walk eye line on the idle eye line)
  gunner_gu_m_lunar: { rel: 1, scale: 0.957, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords gunner_gu_m_lunar = gunner boy fancy skin gu_m_lunar (Lion Dance Gunslinger), 7-frame walk (scale = walk eye line on the idle eye line)
  gunner_gu_m_moon: { rel: 1, scale: 0.983, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords gunner_gu_m_moon = gunner boy fancy skin gu_m_moon (Moon Rabbit Gunslinger), 7-frame walk (scale = walk eye line on the idle eye line)
  gunner_gu_m_love: { rel: 1, scale: 0.95, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords gunner_gu_m_love = gunner boy fancy skin gu_m_love (Sweetheart Gunslinger), 7-frame walk (scale = walk eye line on the idle eye line)
  gunner_gu_m_summer: { rel: 1, scale: 0.976, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords gunner_gu_m_summer = gunner boy fancy skin gu_m_summer (Beach Fest Gunslinger), 7-frame walk (scale = walk eye line on the idle eye line)
  gunner_gu_m_candy: { rel: 1, scale: 0.95, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords gunner_gu_m_candy = gunner boy fancy skin gu_m_candy (Candy Carnival Gunslinger), 7-frame walk (scale = walk eye line on the idle eye line)
  bomber_bo_f_pumpkin: { rel: 1, scale: 0.978, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords bomber_bo_f_pumpkin = bomber girl fancy skin bo_f_pumpkin (Pumpkin Bomber), 7-frame walk (scale = walk eye line on the idle eye line)
  bomber_bo_f_witch: { rel: 1, scale: 0.959, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords bomber_bo_f_witch = bomber girl fancy skin bo_f_witch (Witch Bomber), 7-frame walk (scale = walk eye line on the idle eye line)
  bomber_bo_f_santa: { rel: 1, scale: 0.968, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords bomber_bo_f_santa = bomber girl fancy skin bo_f_santa (Santa Bomber), 7-frame walk (scale = walk eye line on the idle eye line)
  bomber_bo_f_reindeer: { rel: 1, scale: 0.97, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords bomber_bo_f_reindeer = bomber girl fancy skin bo_f_reindeer (Reindeer Bomber), 7-frame walk (scale = walk eye line on the idle eye line)
  bomber_bo_f_snow: { rel: 1, scale: 0.967, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords bomber_bo_f_snow = bomber girl fancy skin bo_f_snow (Snow Doll Bomber), 7-frame walk (scale = walk eye line on the idle eye line)
  bomber_bo_f_lunar: { rel: 1, scale: 0.965, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords bomber_bo_f_lunar = bomber girl fancy skin bo_f_lunar (Lion Dance Bomber), 7-frame walk (scale = walk eye line on the idle eye line)
  bomber_bo_f_moon: { rel: 1, scale: 0.968, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords bomber_bo_f_moon = bomber girl fancy skin bo_f_moon (Moon Rabbit Bomber), 7-frame walk (scale = walk eye line on the idle eye line)
  bomber_bo_f_love: { rel: 1, scale: 0.969, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords bomber_bo_f_love = bomber girl fancy skin bo_f_love (Sweetheart Bomber), 7-frame walk (scale = walk eye line on the idle eye line)
  bomber_bo_f_summer: { rel: 1, scale: 0.964, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords bomber_bo_f_summer = bomber girl fancy skin bo_f_summer (Beach Fest Bomber), 7-frame walk (scale = walk eye line on the idle eye line)
  bomber_bo_f_candy: { rel: 1, scale: 0.962, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords bomber_bo_f_candy = bomber girl fancy skin bo_f_candy (Candy Carnival Bomber), 7-frame walk (scale = walk eye line on the idle eye line)
  bomber_bo_m_pumpkin: { rel: 1, scale: 0.968, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords bomber_bo_m_pumpkin = bomber boy fancy skin bo_m_pumpkin (Pumpkin Bomber), 7-frame walk (scale = walk eye line on the idle eye line)
  bomber_bo_m_vampire: { rel: 1, scale: 0.962, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords bomber_bo_m_vampire = bomber boy fancy skin bo_m_vampire (Vampire Bomber), 7-frame walk (scale = walk eye line on the idle eye line)
  bomber_bo_m_santa: { rel: 1, scale: 0.957, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords bomber_bo_m_santa = bomber boy fancy skin bo_m_santa (Santa Bomber), 7-frame walk (scale = walk eye line on the idle eye line)
  bomber_bo_m_reindeer: { rel: 1, scale: 0.975, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords bomber_bo_m_reindeer = bomber boy fancy skin bo_m_reindeer (Reindeer Bomber), 7-frame walk (scale = walk eye line on the idle eye line)
  bomber_bo_m_snow: { rel: 1, scale: 0.971, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords bomber_bo_m_snow = bomber boy fancy skin bo_m_snow (Snowman Bomber), 7-frame walk (scale = walk eye line on the idle eye line)
  bomber_bo_m_lunar: { rel: 1, scale: 0.968, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords bomber_bo_m_lunar = bomber boy fancy skin bo_m_lunar (Lion Dance Bomber), 7-frame walk (scale = walk eye line on the idle eye line)
  bomber_bo_m_moon: { rel: 1, scale: 0.956, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords bomber_bo_m_moon = bomber boy fancy skin bo_m_moon (Moon Rabbit Bomber), 7-frame walk (scale = walk eye line on the idle eye line)
  bomber_bo_m_love: { rel: 1, scale: 0.956, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords bomber_bo_m_love = bomber boy fancy skin bo_m_love (Sweetheart Bomber), 7-frame walk (scale = walk eye line on the idle eye line)
  bomber_bo_m_summer: { rel: 1, scale: 0.978, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords bomber_bo_m_summer = bomber boy fancy skin bo_m_summer (Beach Fest Bomber), 7-frame walk (scale = walk eye line on the idle eye line)
  bomber_bo_m_candy: { rel: 1, scale: 0.95, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords bomber_bo_m_candy = bomber boy fancy skin bo_m_candy (Candy Carnival Bomber), 7-frame walk (scale = walk eye line on the idle eye line)
  spearman_sp_m_pumpkin: { rel: 1, scale: 0.957, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords spearman_sp_m_pumpkin = spearman boy fancy skin sp_m_pumpkin (Pumpkin Lancer), 7-frame walk (scale = walk eye line on the idle eye line)
  spearman_sp_m_vampire: { rel: 1, scale: 0.961, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords spearman_sp_m_vampire = spearman boy fancy skin sp_m_vampire (Vampire Lancer), 7-frame walk (scale = walk eye line on the idle eye line)
  spearman_sp_m_santa: { rel: 1, scale: 0.956, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords spearman_sp_m_santa = spearman boy fancy skin sp_m_santa (Santa Lancer), 7-frame walk (scale = walk eye line on the idle eye line)
  spearman_sp_m_reindeer: { rel: 1, scale: 0.972, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords spearman_sp_m_reindeer = spearman boy fancy skin sp_m_reindeer (Reindeer Lancer), 7-frame walk (scale = walk eye line on the idle eye line)
  spearman_sp_m_snow: { rel: 1, scale: 0.962, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords spearman_sp_m_snow = spearman boy fancy skin sp_m_snow (Snowman Lancer), 7-frame walk (scale = walk eye line on the idle eye line)
  spearman_sp_m_lunar: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords spearman_sp_m_lunar = spearman boy fancy skin sp_m_lunar (Lion Dance Lancer), 7-frame walk (scale = walk eye line on the idle eye line)
  spearman_sp_m_moon: { rel: 1, scale: 0.971, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords spearman_sp_m_moon = spearman boy fancy skin sp_m_moon (Moon Rabbit Lancer), 7-frame walk (scale = walk eye line on the idle eye line)
  spearman_sp_m_love: { rel: 1, scale: 0.965, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords spearman_sp_m_love = spearman boy fancy skin sp_m_love (Sweetheart Lancer), 7-frame walk (scale = walk eye line on the idle eye line)
  spearman_sp_m_summer: { rel: 1, scale: 0.964, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords spearman_sp_m_summer = spearman boy fancy skin sp_m_summer (Beach Fest Lancer), 7-frame walk (scale = walk eye line on the idle eye line)
  spearman_sp_m_candy: { rel: 1, scale: 0.999, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords spearman_sp_m_candy = spearman boy fancy skin sp_m_candy (Candy Carnival Lancer), 7-frame walk (scale = walk eye line on the idle eye line)
  spearman_sp_f_pumpkin: { rel: 1, scale: 0.994, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords spearman_sp_f_pumpkin = spearman girl fancy skin sp_f_pumpkin (Pumpkin Spear Maiden), 7-frame walk (scale = walk eye line on the idle eye line)
  spearman_sp_f_witch: { rel: 1, scale: 0.961, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords spearman_sp_f_witch = spearman girl fancy skin sp_f_witch (Witch Spear Maiden), 7-frame walk (scale = walk eye line on the idle eye line)
  spearman_sp_f_santa: { rel: 1, scale: 0.95, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords spearman_sp_f_santa = spearman girl fancy skin sp_f_santa (Santa Spear Maiden), 7-frame walk (scale = walk eye line on the idle eye line)
  spearman_sp_f_reindeer: { rel: 1, scale: 0.998, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords spearman_sp_f_reindeer = spearman girl fancy skin sp_f_reindeer (Reindeer Spear Maiden), 7-frame walk (scale = walk eye line on the idle eye line)
  spearman_sp_f_snow: { rel: 1, scale: 0.957, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords spearman_sp_f_snow = spearman girl fancy skin sp_f_snow (Snow Doll Spear Maiden), 7-frame walk (scale = walk eye line on the idle eye line)
  spearman_sp_f_lunar: { rel: 1, scale: 0.965, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords spearman_sp_f_lunar = spearman girl fancy skin sp_f_lunar (Lion Dance Spear Maiden), 7-frame walk (scale = walk eye line on the idle eye line)
  spearman_sp_f_moon: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords spearman_sp_f_moon = spearman girl fancy skin sp_f_moon (Moon Rabbit Spear Maiden), 7-frame walk (scale = walk eye line on the idle eye line)
  spearman_sp_f_love: { rel: 1, scale: 0.969, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords spearman_sp_f_love = spearman girl fancy skin sp_f_love (Sweetheart Spear Maiden), 7-frame walk (scale = walk eye line on the idle eye line)
  spearman_sp_f_summer: { rel: 1, scale: 1.0, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords spearman_sp_f_summer = spearman girl fancy skin sp_f_summer (Beach Fest Spear Maiden), 7-frame walk (scale = walk eye line on the idle eye line)
  spearman_sp_f_candy: { rel: 1, scale: 0.979, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords spearman_sp_f_candy = spearman girl fancy skin sp_f_candy (Candy Carnival Spear Maiden), 7-frame walk (scale = walk eye line on the idle eye line)
  shieldman_sh_f_pumpkin: { rel: 1, scale: 0.956, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords shieldman_sh_f_pumpkin = shieldman girl fancy skin sh_f_pumpkin (Pumpkin Shield Maiden), 7-frame walk (scale = walk eye line on the idle eye line)
  shieldman_sh_f_witch: { rel: 1, scale: 0.986, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords shieldman_sh_f_witch = shieldman girl fancy skin sh_f_witch (Witch Shield Maiden), 7-frame walk (scale = walk eye line on the idle eye line)
  shieldman_sh_f_santa: { rel: 1, scale: 0.959, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords shieldman_sh_f_santa = shieldman girl fancy skin sh_f_santa (Santa Shield Maiden), 7-frame walk (scale = walk eye line on the idle eye line)
  shieldman_sh_f_reindeer: { rel: 1, scale: 0.967, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords shieldman_sh_f_reindeer = shieldman girl fancy skin sh_f_reindeer (Reindeer Shield Maiden), 7-frame walk (scale = walk eye line on the idle eye line)
  shieldman_sh_f_snow: { rel: 1, scale: 0.96, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords shieldman_sh_f_snow = shieldman girl fancy skin sh_f_snow (Snow Doll Shield Maiden), 7-frame walk (scale = walk eye line on the idle eye line)
  shieldman_sh_f_lunar: { rel: 1, scale: 0.944, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords shieldman_sh_f_lunar = shieldman girl fancy skin sh_f_lunar (Lion Dance Shield Maiden), 7-frame walk (scale = walk eye line on the idle eye line)
  shieldman_sh_f_moon: { rel: 1, scale: 0.968, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords shieldman_sh_f_moon = shieldman girl fancy skin sh_f_moon (Moon Rabbit Shield Maiden), 7-frame walk (scale = walk eye line on the idle eye line)
  shieldman_sh_f_love: { rel: 1, scale: 0.969, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords shieldman_sh_f_love = shieldman girl fancy skin sh_f_love (Sweetheart Shield Maiden), 7-frame walk (scale = walk eye line on the idle eye line)
  shieldman_sh_f_summer: { rel: 1, scale: 0.97, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords shieldman_sh_f_summer = shieldman girl fancy skin sh_f_summer (Beach Fest Shield Maiden), 7-frame walk (scale = walk eye line on the idle eye line)
  shieldman_sh_f_candy: { rel: 1, scale: 0.967, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords shieldman_sh_f_candy = shieldman girl fancy skin sh_f_candy (Candy Carnival Shield Maiden), 7-frame walk (scale = walk eye line on the idle eye line)
  shieldman_sh_m_pumpkin: { rel: 1, scale: 0.955, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords shieldman_sh_m_pumpkin = shieldman boy fancy skin sh_m_pumpkin (Pumpkin Guardian), 7-frame walk (scale = walk eye line on the idle eye line)
  shieldman_sh_m_vampire: { rel: 1, scale: 0.988, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords shieldman_sh_m_vampire = shieldman boy fancy skin sh_m_vampire (Vampire Guardian), 7-frame walk (scale = walk eye line on the idle eye line)
  shieldman_sh_m_santa: { rel: 1, scale: 0.982, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords shieldman_sh_m_santa = shieldman boy fancy skin sh_m_santa (Santa Guardian), 7-frame walk (scale = walk eye line on the idle eye line)
  shieldman_sh_m_reindeer: { rel: 1, scale: 0.962, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords shieldman_sh_m_reindeer = shieldman boy fancy skin sh_m_reindeer (Reindeer Guardian), 7-frame walk (scale = walk eye line on the idle eye line)
  shieldman_sh_m_snow: { rel: 1, scale: 0.958, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords shieldman_sh_m_snow = shieldman boy fancy skin sh_m_snow (Snowman Guardian), 7-frame walk (scale = walk eye line on the idle eye line)
  shieldman_sh_m_lunar: { rel: 1, scale: 0.957, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords shieldman_sh_m_lunar = shieldman boy fancy skin sh_m_lunar (Lion Dance Guardian), 7-frame walk (scale = walk eye line on the idle eye line)
  shieldman_sh_m_moon: { rel: 1, scale: 0.976, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords shieldman_sh_m_moon = shieldman boy fancy skin sh_m_moon (Moon Rabbit Guardian), 7-frame walk (scale = walk eye line on the idle eye line)
  shieldman_sh_m_love: { rel: 1, scale: 0.984, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords shieldman_sh_m_love = shieldman boy fancy skin sh_m_love (Sweetheart Guardian), 7-frame walk (scale = walk eye line on the idle eye line)
  shieldman_sh_m_summer: { rel: 1, scale: 0.983, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords shieldman_sh_m_summer = shieldman boy fancy skin sh_m_summer (Beach Fest Guardian), 7-frame walk (scale = walk eye line on the idle eye line)
  shieldman_sh_m_candy: { rel: 1, scale: 0.97, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // MyTeam Warlords shieldman_sh_m_candy = shieldman boy fancy skin sh_m_candy (Candy Carnival Guardian), 7-frame walk (scale = walk eye line on the idle eye line)
  milo: { rel: 1, scale: 0.997, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },
  // example: bram_royalguard: { scale: 1, run: { cycle: 0.6 } },
  // STORY mode companions (assets/src/story_ch1, 2026-10-20): 7-frame walks (Milo / Mira body, weapon carry pattern 1), eye-line scale
  story_odo: { rel: 1, scale: 0.986, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // Sergeant Odo, facematch 0.77
  story_nell: { rel: 1, scale: 0.961, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },   // Nell, facematch 0.92
  // STORY heroes Odo / Nell (2026-10-21): heroes/odo_N + anim/odo/walk_N = copies of the story_odo / story_nell art
  odo: { rel: 1, scale: 0.986, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },
  nell: { rel: 1, scale: 0.961, walk: { cycle: 0.38, blend: 0.2, extBounce: 0, contact: 0.008 } },
};
/** Set inheritance: the active set id -> sets searched in order per action (first one that has the action wins). */
export const SET_ALIAS = {
  bram_royalguard: ['bram_royalguard_hd', 'bram_royalguard'],
};
