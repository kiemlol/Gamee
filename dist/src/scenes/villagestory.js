// VILLAGE EVENT: the story and the choice before the fight (game/village_story.js, data/village_story.js). params {from}. Help / teach / pay -> the fight; refuse -> back to the camp, no Stamina.
import { activeProfile } from '../game/profile.js';
import { startEvent } from '../game/qilin_event.js';
import { StoryBox, VT, trustOf, addTrust, trustWord, giveSilver } from '../game/village_story.js';
import { vsOpening, VS_AFTER } from '../data/village_story.js';

export default class VillageStoryScene {
  constructor(game) { this.game = game; }
  enter(params = {}) {
    const g = this.game, p = this.p = activeProfile(g);
    this.from = params.from || 'hub'; this.left = false; this.err = '';
    g.audio.music('calm');
    let back = null;
    if (p && p.villageChiefFree) { back = Math.random() < 0.5 ? 'foe' : 'gift'; p.villageChiefFree = false; if (back === 'gift') giveSilver(g, p, null, VT.gift); if (g.persist) g.persist(); }
    this.back = back;
    this.box = new StoryBox(vsOpening(trustOf(p), back), p && p.name, { onChoice: (id) => this.choose(id), note: `ความไว้ใจของหมู่บ้าน: ${trustWord(trustOf(p))}` });
  }
  choose(id) {
    const g = this.game, p = this.p;
    g.audio.sfx('ui_confirm');
    if (id === 'pay' && p) giveSilver(g, p, null, VT.pay);
    if (id === 'pay' || id === 'refuse') addTrust(p, VT.trust[id]);
    if (g.persist) g.persist();
    this.box = new StoryBox(VS_AFTER[id], p && p.name, { onDone: () => this.after(id) });
  }
  async after(id) {
    if (this.left) return;
    this.left = true;
    const g = this.game;
    if (id === 'refuse') { g.goto('hub', { from: 'results' }, 'fade'); return; }
    g.villageChoice = { id, back: this.back };
    const err = await startEvent('village', g, this.from);
    if (err) { g.villageChoice = null; g.goto('hub', { from: 'results' }, 'fade'); }
  }
  update(dt) { if (!this.left && this.box) this.box.update(dt); }
  render(ctx) { if (this.box) this.box.render(ctx); }
}
