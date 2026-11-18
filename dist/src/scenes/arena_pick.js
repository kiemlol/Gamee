// Training Arena mode picker (overlay): Dummies (the no-cooldown practice room) / Bot Battle 1v1 / 4v4 / 8v8
// (game/bot_battle.js) + the 'Test HP' option (OFF/+300/+500/+1000/+5000/+9999 MAX HP for every Bot Battle hero). Opened from the camp's wooden dummy (station 'arena', key Y) and from the pause menu inside the
// arena ('Arena Mode'). params {hero, dev, back: 'hub'|'room', current: 0|1|4|8}. Keys: 1-4 pick directly.
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { text, panel, vignette, roundRect } from '../core/render.js';
import { easeOutBack, clamp } from '../core/math.js';
import { L } from '../core/i18n.js';
import { launchTraining, TEST_HP_STEPS, testHpBonus } from '../game/training.js';
import { canBotBattle } from '../game/online.js';
import { chunky, chunkyMenu, hintRow, anyTok, navList, Pointer, INK_SOFT } from './screens_ui.js';

const ITEMS = [
  { id: 0, label: 'Dummies', desc: 'No cooldowns · test every skill on training dummies', th: 'ไม่มีคูลดาวน์ · ลองทุกสกิลกับหุ่นซ้อม' },
  { id: 1, label: 'Bot Battle 1v1', desc: 'Your hero vs one random hero', th: 'ฮีโร่ของคุณ ปะทะ ฮีโร่สุ่ม 1 ตัว' },
  { id: 4, label: 'Bot Battle 4v4', desc: 'You + 3 bots vs 4 random heroes', th: 'คุณ + บอท 3 ตัว ปะทะ ฮีโร่สุ่ม 4 ตัว' },
  { id: 8, label: 'Bot Battle 8v8', desc: 'You + 7 bots vs 8 random heroes', th: 'คุณ + บอท 7 ตัว ปะทะ ฮีโร่สุ่ม 8 ตัว' },
  { id: 'hp', label: 'Test HP', desc: 'Bot Battle: every hero gets bonus MAX HP (longer tests) · ←/→ or click to change',
    th: 'Bot Battle: ฮีโร่ทุกตัวได้ MAX HP เพิ่ม (ทดสอบได้นานขึ้น) · ←/→ หรือคลิกเพื่อเปลี่ยน' },   // OFF/+300/+500/+1000/+5000/+9999, settings.arenaTestHp
  { id: 'cancel', label: 'Cancel' },
];

/** What this account may pick (user 2026-11-05): a normal player only tests on the dummies, staff and GM also fight bots. */
export const arenaItems = (game) => (canBotBattle(game) ? ITEMS : ITEMS.filter((it) => it.id === 0 || it.id === 'cancel'));

export default class ArenaPickScene {
  constructor(game) { this.game = game; this.sel = 0; this.t = 0; this.ptr = new Pointer(); this.rects = []; }
  enter(params = {}) {
    this.params = params; this.items = arenaItems(this.game);
    const i = this.items.findIndex((it) => it.id === (params.current || 0));
    this.sel = i >= 0 ? i : 0;
    this.game.audio.sfx('ui_card', { vol: 0.5 });
  }
  close() { this.game.audio.sfx('ui_back'); this.game.popOverlay(); if (this.params.onCancel) this.params.onCancel(); }
  pick(it) {
    const g = this.game, P = this.params;
    if (it.id === 'cancel') { this.close(); return; }
    if (it.id === 'hp') { this.cycleHp(1); return; }   // stays on this screen
    g.audio.sfx('ui_confirm');
    g.popOverlay();
    const go = (battle, cfg) => {
      if (P.onPick) P.onPick(battle, cfg);
      else launchTraining(g, cfg ? cfg.hero : P.hero, Object.assign({ dev: P.dev, battle, transition: 'fade' }, cfg ? { blueIds: cfg.blueIds, redIds: cfg.redIds, pick: cfg.pick } : {}));
    };
    if (!it.id) { go(0, null); return; }
    // Bot Battle: team pick first (scenes/team_pick.js); Back returns to this picker
    g.pushOverlay('teampick', { battle: it.id, hero: P.hero, dev: P.dev, pick: P.pick && P.pick.blue && P.pick.blue.length === it.id ? P.pick : null,
      onStart: (cfg) => go(it.id, cfg), onBack: () => g.pushOverlay('arenapick', Object.assign({}, P, { current: it.id })) });
  }
  /** Test HP option: step through OFF / +300 / +500 / +1000 / +5000 / +9999 (saved in settings.arenaTestHp). */
  cycleHp(d) {
    const g = this.game, st = g.settings;
    if (!st) return;
    const i = Math.max(0, TEST_HP_STEPS.indexOf(testHpBonus(g)));
    st.arenaTestHp = TEST_HP_STEPS[(i + d + TEST_HP_STEPS.length) % TEST_HP_STEPS.length];
    if (g.persist) g.persist();
    g.audio.sfx(st.arenaTestHp ? 'ui_confirm' : 'ui_back');
  }
  update(dt) {
    this.t += dt;
    if (this.t < 0.15) return;
    const m = input.menuAny(), p = this.ptr.update();
    if (m.back || m.start) { this.close(); return; }
    for (let k = 0; k < 4; k++) if (this.items[k] && input.pressedKey('Digit' + (k + 1))) { this.pick(this.items[k]); return; }
    this.sel = navList(this.game, this.sel, this.items.length, m, 'y');
    if (this.items[this.sel].id === 'hp' && (m.left || m.right)) this.cycleHp(m.left ? -1 : 1);
    if (p.moved) { const k = p.pick(this.rects); if (k >= 0 && k !== this.sel) { this.sel = k; this.game.audio.sfx('ui_move'); } }
    if (m.confirm || (p.click && p.pick(this.rects) === this.sel)) this.pick(this.items[this.sel]);
  }
  render(ctx) {
    const t = this.t, a = Math.min(1, t * 6);
    ctx.fillStyle = `rgba(5,3,10,${0.62 * a})`; ctx.fillRect(0, 0, W, H);
    vignette(ctx, 0.7 * a);
    const k = easeOutBack(clamp(t / 0.35, 0, 1));
    const cx = W / 2, top = 150;
    ctx.save();
    ctx.translate(0, (1 - k) * -120); ctx.globalAlpha = a;
    panel(ctx, cx - 380, top, 760, 760, 'parchment', { seed: 18 });
    panel(ctx, cx - 280, top - 46, 560, 100, 'wood', { seed: 19 });
    chunky(ctx, 'TRAINING ARENA', cx, top + 4, 58);
    ctx.restore();
    ctx.fillStyle = `rgba(30,18,10,${0.82 * a})`; roundRect(ctx, cx - 330, top + 84, 660, 540, 18); ctx.fill();
    const hp = testHpBonus(this.game);
    const items = this.items.map((it) => (it.id === 'hp' ? Object.assign({}, it, { label: `Test HP: ${hp ? '+' + hp : 'OFF'}` }) : it));
    this.rects = chunkyMenu(ctx, items, this.sel, { x: cx, y: top + 140, gap: 86, w: 540, h: 68, size: 36, selSize: 42 }, t,
      (i) => easeOutBack(clamp((t - 0.05 - i * 0.05) / 0.3, 0, 1)));
    const it = this.items[this.sel];
    if (it && it.desc) text(ctx, L(it.desc, it.th), cx, top + 668, { size: 26, font: 'body', weight: 800, color: INK_SOFT, sw: 0, maxWidth: 680 });
    text(ctx, '1-4 quick pick', cx, top + 712, { size: 20, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0 });
    hintRow(ctx, [[[anyTok('move')], 'Select'], [[anyTok('confirm')], 'Start'], [[anyTok('back')], 'Cancel']]);
  }
}
