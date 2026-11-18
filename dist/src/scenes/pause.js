// Pause overlay — Resume / Controls / Codex (V4 encyclopedia overlay) / Options / Abandon Run (with a confirm dialog). Any player can drive it;
// Start / Back resumes. Left side shows the party and the run so far.
import { slotHero } from '../game/hero_names.js';
import { heroDrawScale } from '../data/heroes.js';
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { text, panel, glow, vignette, drawSprite, roundRect, bar } from '../core/render.js';
import { header, playerTag, partyColor } from '../core/ui.js';
import { easeOutBack, clamp } from '../core/math.js';
import { HEROES } from '../data/heroes.js';
import { finishRun } from '../game/run.js';
import { exploreAbandon } from '../game/explore_battle.js';
import { storyAbandon } from '../game/story_room.js';   // STORY mode stages
import { trainingExit } from '../game/training.js';
import { wbRetreat } from '../game/wb_fight.js';   // WORLD BOSS hunt: Retreat (the damage counts)
import { tutorialSkipBattle } from '../game/tutorial.js';   // new-adventurer tutorial: 'Skip Tutorial'   // Training Arena: 'Leave Arena' -> camp
import { chunky, cream, ink, chunkyMenu, controlsChart, hintRow, anyTok, navList, Pointer, glyph, icon, INK_SOFT } from './screens_ui.js';

const ITEMS = [
  { id: 'resume', label: 'Resume' }, { id: 'controls', label: 'Controls' }, { id: 'codex', label: 'Book' },
  { id: 'options', label: 'Options' }, { id: 'abandon', label: 'Abandon Run', danger: true },
];

export default class PauseScene {
  constructor(game) {
    this.game = game; this.sel = 0; this.t = 0; this.view = 'menu'; this.viewT = 0; this.confirmSel = 0;
    this.ptr = new Pointer(); this.rects = []; this.crects = [];
  }
  enter() { const a = this.game.audio; a.sfx('ui_back'); a.sfx('ui_card', { vol: 0.4 }); if (a.muffle) a.muffle(true); }
  exit() { const a = this.game.audio; if (a.muffle) a.muffle(false); }
  setView(v) { this.view = v; this.viewT = 0; }
  /** Menu items (Training Arena: 'Leave Arena' instead of 'Abandon Run'). */
  items() {
    if (this.game.run && this.game.run.tutorial) return ITEMS.map((it) => (it.id === 'abandon' ? { id: 'abandon', label: 'Skip Tutorial' } : it));
    if (this.game.run && this.game.run.worldBoss) return ITEMS.filter((it) => it.id !== 'codex').map((it) => (it.id === 'abandon' ? { id: 'abandon', label: 'Retreat' } : it));   // WORLD BOSS: damage still counts
    if (this.game.run && this.game.run.story) return ITEMS.map((it) => (it.id === 'abandon' ? { id: 'abandon', label: 'Leave Stage' } : it));   // STORY: Stamina refunded
    if (!(this.game.run && this.game.run.training)) return ITEMS;
    if (this.game.run.training.pvp) return ITEMS.filter((it) => it.id !== 'codex').map((it) => (it.id === 'abandon' ? { id: 'abandon', label: 'Forfeit Match' } : it));   // PVP: leaving = a loss
    const out = ITEMS.map((it) => (it.id === 'abandon' ? { id: 'abandon', label: 'Leave Arena' } : it));
    out.splice(out.length - 1, 0, { id: 'arenamode', label: 'Arena Mode' });   // Dummies / Bot Battle 1v1 / 4v4 / 8v8
    return out;
  }
  resume() { this.game.audio.sfx('ui_confirm'); this.game.popOverlay(); }
  abandon() {
    const g = this.game;
    g.audio.sfx('curse');
    g.popOverlay();
    if (tutorialSkipBattle(g)) return;   // tutorial battle: straight to the Starter Pack
    if (trainingExit(g)) return;   // Training Arena: straight back to the camp
    if (wbRetreat(g)) return;   // WORLD BOSS hunt: stop now, the damage so far counts
    if (exploreAbandon(g)) return;   // Explore battle: back to the Explore page, the fight stays pending
    if (storyAbandon(g)) return;   // STORY stage: back to the Story page, Stamina refunded
    if (g.run && !g.run.result) finishRun(g, 'lose');
    else { g.run = null; g.goto(g.profile ? 'hub' : 'title'); }
  }
  update(dt) {
    const g = this.game;
    this.t += dt; this.viewT += dt;
    if (this.t < 0.15) return;
    const m = input.menuAny(), p = this.ptr.update();
    if (this.view === 'controls') {
      if ((m.back || m.confirm || m.start || p.click) && this.viewT > 0.15) { g.audio.sfx('ui_back'); this.setView('menu'); }
      return;
    }
    if (this.view === 'confirm') {
      this.confirmSel = navList(g, this.confirmSel, 2, m, 'x');
      if (p.moved) { const k = p.pick(this.crects); if (k >= 0) this.confirmSel = k; }
      if (m.back || m.start) { g.audio.sfx('ui_back'); this.setView('menu'); return; }
      if ((m.confirm || (p.click && p.pick(this.crects) >= 0)) && this.viewT > 0.2) {
        if (this.confirmSel === 1) this.abandon();
        else { g.audio.sfx('ui_back'); this.setView('menu'); }
      }
      return;
    }
    if (m.start || m.back) { this.resume(); return; }
    this.sel = navList(g, this.sel, this.items().length, m, 'y');
    if (p.moved) { const k = p.pick(this.rects); if (k >= 0 && k !== this.sel) { this.sel = k; g.audio.sfx('ui_move'); } }
    if (m.confirm || (p.click && p.pick(this.rects) === this.sel)) {
      const id = this.items()[this.sel].id;
      if (id === 'resume') this.resume();
      else if (id === 'controls') { g.audio.sfx('ui_confirm'); this.setView('controls'); }
      else if (id === 'options') { g.audio.sfx('ui_confirm'); g.pushOverlay('options', { overlay: true }); }
      else if (id === 'arenamode') {   // Training Arena: switch mode (scenes/arena_pick.js restarts the arena)
        const T = g.run.training;
        g.audio.sfx('ui_confirm'); g.popOverlay();
        g.pushOverlay('arenapick', { hero: T.hero, dev: T.dev, back: 'room', current: T.battle || 0 });
      }
      else if (id === 'codex') { g.audio.sfx('ui_confirm'); g.pushOverlay('codex', { overlay: true, back: 'pause', from: 'pause' }); }
      else if (g.run && g.run.tutorial) this.abandon();   // tutorial: skip the battle without a confirm (same rewards)
      else if (g.run && g.run.training && !g.run.training.pvp) this.abandon();   // Training Arena: leave without a confirm (PVP: confirm a forfeit)
      else { g.audio.sfx('ui_confirm'); this.confirmSel = 0; this.setView('confirm'); }
    }
  }
  renderParty(ctx, k) {
    const run = this.game.run;
    if (!run) return;
    const x = 120 - (1 - k) * 500, y = 240, w = 470;
    panel(ctx, x, y, w, 500, 'dark', { seed: 81, alpha: 0.95 });   // user 2026-11-08: nothing under the names (difficulty, act, depth, blessings, curses were the old game's)
    cream(ctx, 'THE PARTY', x + w / 2, y + 46, 40);
    // V4.3: 5-8 heroes -> half-height rows (same panel)
    const n = run.players.length, big = n > 4, rh = big ? Math.min(92, Math.floor(368 / n)) : 92;
    run.players.forEach((p, i) => {
      const ci = p.colorIdx != null ? p.colorIdx : i, py = y + (big ? 96 : 120) + i * rh;
      const hero = slotHero(p) || HEROES.bram;   // main jobs: the owner's name
      if (big) {
        ctx.fillStyle = i % 2 ? 'rgba(255,240,210,0.03)' : 'rgba(255,240,210,0.07)'; roundRect(ctx, x + 20, py - rh / 2 + 2, w - 40, rh - 4, 8); ctx.fill();
        ctx.save(); roundRect(ctx, x + 26, py - rh / 2 + 4, rh - 8, rh - 8, 6); ctx.clip();
        ctx.fillStyle = partyColor(ci); ctx.globalAlpha = 0.35; ctx.fillRect(x + 26, py - rh / 2 + 4, rh - 8, rh - 8); ctx.globalAlpha = 1;
        drawSprite(ctx, `heroes/${p.heroId}_0`, x + 26 + (rh - 8) / 2, py + rh * 1.2, { h: rh * 2.2 * heroDrawScale(p.heroId) * 110 / 108 });
        ctx.restore();
        playerTag(ctx, ci, x + 104, py, { size: 15, text: p.isBot ? 'HERO' : 'H' + (ci + 1) });
        text(ctx, hero.name, x + 136, py, { size: 22, color: '#fff3c4', sw: 4, align: 'left', maxWidth: 120 });
        bar(ctx, x + 262, py - 6, 100, 12, clamp(p.hpFrac == null ? 1 : p.hpFrac, 0, 1), { fill: partyColor(ci), skew: 4 });
        text(ctx, `${(p.track && p.track.kills) || 0}`, x + w - 34, py + 1, { size: 20, font: 'body', weight: 800, color: '#cfc2a8', sw: 0, align: 'right' });
        return;
      }
      ctx.fillStyle = 'rgba(255,240,210,0.06)'; roundRect(ctx, x + 20, py - 38, w - 40, 80, 12); ctx.fill();
      ctx.save(); roundRect(ctx, x + 26, py - 34, 72, 72, 10); ctx.clip();
      ctx.fillStyle = partyColor(ci); ctx.globalAlpha = 0.35; ctx.fillRect(x + 26, py - 34, 72, 72); ctx.globalAlpha = 1;
      drawSprite(ctx, `heroes/${p.heroId}_0`, x + 62, py + 120, { h: 190 * heroDrawScale(p.heroId) });
      ctx.restore();
      playerTag(ctx, ci, x + 130, py - 14, { size: 20, text: p.isBot ? 'HERO' : 'H' + (ci + 1) });
      text(ctx, hero.name, x + 160, py - 13, { size: 28, color: '#fff3c4', sw: 5, align: 'left' });
      bar(ctx, x + 120, py + 14, 200, 14, clamp(p.hpFrac == null ? 1 : p.hpFrac, 0, 1), { fill: partyColor(ci), skew: 5 });
      text(ctx, `${(p.track && p.track.kills) || 0} kills`, x + w - 40, py + 1, { size: 22, font: 'body', weight: 800, color: '#cfc2a8', sw: 0, align: 'right' });
    });
  }
  render(ctx) {
    const t = this.t;
    const a = Math.min(1, t * 6);
    ctx.fillStyle = `rgba(5,3,10,${0.62 * a})`; ctx.fillRect(0, 0, W, H);
    vignette(ctx, 0.7 * a);
    const k = easeOutBack(clamp(t / 0.35, 0, 1));
    this.renderParty(ctx, k);
    // menu board
    const cx = W / 2 + 120, top = 210;
    ctx.save();
    ctx.translate(0, (1 - k) * -120); ctx.globalAlpha = a;
    panel(ctx, cx - 340, top, 680, 640, 'parchment', { seed: 8 });
    panel(ctx, cx - 250, top - 46, 500, 100, 'wood', { seed: 9 });
    chunky(ctx, 'PAUSED', cx, top + 4, 70);
    ctx.restore();
    // dark plate under items so the chunky menu reads on parchment
    ctx.fillStyle = `rgba(30,18,10,${0.82 * a})`; roundRect(ctx, cx - 300, top + 90, 600, 470, 18); ctx.fill();
    const its = this.items(), six = its.length > 5;   // Training Arena: + 'Arena Mode' -> a tighter list
    this.rects = chunkyMenu(ctx, its, this.sel, { x: cx, y: top + (six ? 140 : 150), gap: six ? 78 : 92, w: 470, h: six ? 68 : 76, size: six ? 38 : 42, selSize: six ? 46 : 50 }, t,
      (i) => easeOutBack(clamp((t - 0.05 - i * 0.05) / 0.3, 0, 1)));
    text(ctx, 'Silver Tokens earned so far are kept if you abandon.', cx, top + 600, { size: 22, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0 });
    if (this.view === 'controls') {
      const vk = easeOutBack(clamp(this.viewT / 0.3, 0, 1));
      ctx.fillStyle = 'rgba(5,3,10,0.6)'; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.translate(0, (1 - vk) * 160);
      controlsChart(ctx, 230, 70, W - 460, 900);
      ctx.restore();
      hintRow(ctx, [[[anyTok('back')], 'Back']]);
      return;
    }
    if (this.view === 'confirm') {
      const vk = easeOutBack(clamp(this.viewT / 0.3, 0, 1));
      ctx.fillStyle = 'rgba(5,3,10,0.55)'; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(vk, vk);
      panel(ctx, -420, -200, 840, 400, 'red', { seed: 12 });
      glyph(ctx, 'skull', 0, -120, 70, '#2a0808');
      const pvp = !!(this.game.run && this.game.run.training && this.game.run.training.pvp);
      chunky(ctx, pvp ? 'FORFEIT THE MATCH?' : 'ABANDON THE RUN?', 0, -42, 60, { gradient: ['#fff0e0', '#ffc0a0'] });
      text(ctx, pvp ? 'Leaving counts as a LOSS (Rank: Star Score / Hardcore: items).' : 'The party retreats to the camp. This quest counts as failed (you still earn some EXP).', 0, 18, { size: 26, font: 'body', weight: 700, color: '#fff2e0', stroke: '#2a0808', sw: 4, maxWidth: 760 });
      ctx.restore();
      this.crects = [];
      [pvp ? 'Keep Fighting' : 'Keep Playing', pvp ? 'Forfeit' : 'Abandon'].forEach((label, i) => {
        const bx = W / 2 + (i ? 190 : -190), by = H / 2 + 110, sel = i === this.confirmSel;
        this.crects.push({ x: bx - 160, y: by - 38, w: 320, h: 76 });
        if (sel) glow(ctx, bx, by, 220, i ? '#ff4a3a' : '#ffd36b', 0.35);
        panel(ctx, bx - 160, by - 38, 320, 76, sel ? 'wood' : 'dark', { seed: 13 + i });
        if (sel) chunky(ctx, label, bx, by + 2, 42, i ? { gradient: ['#ffb6a0', '#ff4a32'] } : {});
        else cream(ctx, label, bx, by + 2, 36, { alpha: 0.8 });
      });
      hintRow(ctx, [[[anyTok('move')], 'Choose'], [[anyTok('confirm')], 'Confirm'], [[anyTok('back')], 'Cancel']]);
      return;
    }
    const bt = anyTok('back'), pt = anyTok('pause');
    hintRow(ctx, [[[anyTok('move')], 'Select'], [[anyTok('confirm')], 'Confirm'], [bt === pt ? [bt] : [bt, '/', pt], 'Resume']]);
  }
}
