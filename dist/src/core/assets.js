// Asset registry. Images are addressed by id = path under assets/img without extension.
// img(id) NEVER returns null: missing art gets a cached, generated placeholder.
import { createCanvas, loadImageEl, urlParams } from './env.js';
import { FOOT_X_AUTO } from '../data/foot_x.js';   // BODY-CENTRE stand points (tools/body_center.py, rule for every hero)

// Sprite atlases (tools/build_atlas.py -> assets/atlas/: atlas.json index, atlas_<group>_<k>.png sheets and
// pack_<group>.bin packs = the group's ORIGINAL PNG files back to back). Two ways to use them:
//  'packs' (default): one request per group; every sprite is decoded from its own original PNG bytes (blob
//      slice -> <img>; headless: napi Image), so drawing, bounds scans and GPU uploads are bit-identical to
//      loading the files, and decoded-image memory is exactly what it was (the browser may still discard it).
//  'sheets': each sprite is cut from its sheet once (ImageBitmap / headless Image). Same pixels, but Chrome's
//      software downscale of a bitmap differs from an <img>, so the opaque-bounds scan (sprite anchoring) can
//      move a pixel or two, and every cut stays decoded in memory. Kept for experiments / a future GPU batcher.
// Ids missing from the index (new / edited art: the server drops stale entries) load from their own file.
// Switches: ATLAS_MODE below, URL ?atlas=0|packs|sheets, env TK4_ATLAS=0|packs|sheets (headless tools),
// or delete assets/atlas/.
const ATLAS_MODE = 'packs';   // 'packs' | 'sheets' | 'off'
function atlasMode() {
  let m = ATLAS_MODE;
  try { const q = urlParams().atlas; if (q != null) m = q; } catch (e) { /* no location */ }
  try { if (typeof process !== 'undefined' && process.env && process.env.TK4_ATLAS) m = process.env.TK4_ATLAS; } catch (e) { /* no process */ }
  return m === 'sheets' ? 'sheets' : (m === '0' || m === 'off' || m === 'false' || ATLAS_MODE === 'off') ? 'off' : 'packs';
}
// title-screen sprites outside ui/ (scenes/title.js + boot.js) - loaded in the first phase of the two-phase load
const TITLE_IDS = new Set(['pets/taro_0', 'pets/taro_1', 'pets/taro_2', 'bg/keyart_title', 'bg/keyart_title_back', 'bg/keyart_title_dragon', 'bg/keyart_title_panda', 'bg/keyart_title_qilin', 'enemies/yt_spear_0', 'enemies/yt_archer_0', 'icons/feather', 'props/flag_yellow', 'props/floating_rock']);
/** HERO COPIES: drop the '~N' of a copy id inside an asset id ('heroes/zhangjiao~2_0' -> 'heroes/zhangjiao_0', 'anim/x~3/walk_1'). */
// ART BY SCENE (user 2026-11-06 "ทำต่อเลย": a new player should not download every backdrop): backdrops, story stills, event + big card art load when first shown. Until then img() gives a clear canvas of the right size, and engine.js holds a new scene until its art is in. Headless tools and ?lazy=0 load everything first.
// + (2026-11-08 "ลดขนาด" / start faster) screen-only UI art: comes when its screen opens (army_table_bg is only the army page's CSS)
const LAZY_UI = /^ui\/(gacha|huntbook|fashion|mybook|army|story_pins)(\/|_table_bg)/;
const LAZY_ART = /^(bg|cg|event|cards2)\/|^ui\/(gacha|huntbook|fashion|mybook|army|story_pins)(\/|_table_bg)/;
const deCopy = (id) => id.replace(/~\d+(?=[_/.]|$)/g, '');
function urlParamsSafe() { try { return Object.fromEntries(new URLSearchParams(location.search)); } catch (e) { return {}; } }
/** Image from a pack slice (the original PNG bytes). */
async function imageFromBytes(blobOrBuf, off, len, a) {
  if (globalThis.__loadImageBytes) return globalThis.__loadImageBytes(new Uint8Array(blobOrBuf, off, len), a.iw, a.ih);
  const part = blobOrBuf.slice(off, off + len, 'image/png');
  const url = URL.createObjectURL(part);
  try {
    const img = await loadImageEl(url);
    // gl2d prepAsync: an ImageBitmap made from the BYTES is decoded off the main thread (from the <img> it was decoded on it, 2026-11-08
    // slow tablet); the slice is dropped once the picture is on the GPU
    if (img && typeof createImageBitmap === 'function') img.__blob = part;
    return img;
  } finally { URL.revokeObjectURL(url); }
}
/** Original-size drawable of atlas entry a ({x,y,w,h,ox,oy,iw,ih}) cut from sheet; scratch: per-sheet canvas or null. */
async function cutSprite(sheet, a, scratch) {
  // (always via the scratch canvas: createImageBitmap(<img>, rect) re-decodes the whole sheet on every call)
  const bitmaps = !globalThis.__HEADLESS__ && typeof createImageBitmap === 'function';
  const c = bitmaps ? scratch.get(a.iw, a.ih) : createCanvas(a.iw, a.ih);
  // CPU-backed scratch: a GPU canvas would make every cut (and the bounds scan of the bitmap) a GPU readback
  const g = c.getContext('2d', bitmaps ? { willReadFrequently: true } : undefined);
  if (bitmaps) g.clearRect(0, 0, a.iw, a.ih);
  g.drawImage(sheet, a.x, a.y, a.w, a.h, a.ox, a.oy, a.w, a.h);
  if (bitmaps) return createImageBitmap(c, 0, 0, a.iw, a.ih, { premultiplyAlpha: 'premultiply' });
  return globalThis.__canvasToImage ? globalThis.__canvasToImage(c) : c;   // headless: same source type as a file
}
function makeScratch() {
  let c = null;
  return { get(w, h) { if (!c) c = createCanvas(w, h); if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); } return c; } };
}

const PH_SIZE = {
  heroes: [200, 240], enemies: [200, 240], bosses: [440, 440], props: [200, 220], bg: [1536, 1024],
  ui: [512, 256], cards: [400, 400], icons: [128, 128],
};
const PH_COLOR = {
  heroes: '#4f8fd8', enemies: '#5f8f3a', bosses: '#8a2e4a', props: '#6b5a48', bg: '#1d1828',
  ui: '#7a5a3a', cards: '#3a2f48', icons: '#3d6b8a',
};
const SCAN_CATS = new Set(['heroes', 'enemies', 'bosses', 'props']);

function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

let scanCanvas = null;

// Hand-set stand point (share of the image width) for pose frames whose weapon reaches into the bottom foot strip, so the
// automatic footX (mean of the bottom 8 % rows) slid the hero sideways (user 2026-10-24: "ตัวเตียนอุยยืนเบี้ยวกว่าจุดกลาง").
// Value = centre of the legs (80-90 % of the content height).
// RULE (user 2026-10-24, "ตัวละครดาบใหญ่ ... ปรับให้อยู่ตรงกลาง ... ตั้งกฏไว้เลยเป็นทุกตัว"): tools/body_center.py measures the BOOTS centre
// of every hero frame (a weapon tip in front of the boots is left out) -> data/foot_x.js; the hand-set values below win.
const FOOT_X = { ...FOOT_X_AUTO,
  'heroes/dianwei_0': 167 / 351, 'heroes/dianwei_1': 210 / 325, 'heroes/dianwei_2': 135 / 257, 'heroes/dianwei_3': 197 / 383,
  'heroes/caocao_0': 157 / 352, 'heroes/caocao_1': 220 / 318, 'heroes/caocao_2': 130 / 263, 'heroes/caocao_3': 161 / 361,
};
/** The bounds scan itself (tools/bounds_table.mjs runs it ahead of time, so the same numbers ship in assets/atlas/bounds.json). */
export function scanBoundsOf(img) { return scanBounds(img); }
function scanBounds(img) {
  // Opaque bounding box + foot x (mean x of the lowest opaque rows). Downsampled scan for speed.
  const iw = img.width || 1, ih = img.height || 1;
  const full = { x: 0, y: 0, w: iw, h: ih, footX: iw / 2, iw, ih };
  try {
    const k = Math.max(1, Math.round(Math.max(iw, ih) / 160));
    const sw = Math.max(1, Math.round(iw / k)), sh = Math.max(1, Math.round(ih / k));
    if (!scanCanvas) scanCanvas = createCanvas(256, 256);
    if (!scanCanvas) return full;
    if (scanCanvas.width < sw || scanCanvas.height < sh) { scanCanvas.width = Math.max(sw, scanCanvas.width); scanCanvas.height = Math.max(sh, scanCanvas.height); }
    const c = scanCanvas.getContext('2d', { willReadFrequently: true });
    c.clearRect(0, 0, scanCanvas.width, scanCanvas.height);
    c.drawImage(img, 0, 0, sw, sh);
    const data = c.getImageData(0, 0, sw, sh).data;
    if (!data || !data.length) return full;
    let minX = sw, minY = sh, maxX = -1, maxY = -1;
    for (let y = 0; y < sh; y++) {
      const row = y * sw * 4;
      for (let x = 0; x < sw; x++) {
        if (data[row + x * 4 + 3] > 40) {
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) return full;
    const footRows = Math.max(1, Math.round((maxY - minY + 1) * 0.08));
    let sx = 0, n = 0;
    for (let y = maxY - footRows + 1; y <= maxY; y++) {
      const row = y * sw * 4;
      for (let x = minX; x <= maxX; x++) if (data[row + x * 4 + 3] > 40) { sx += x; n++; }
    }
    const fx = n ? sx / n : (minX + maxX) / 2;
    const sxk = iw / sw, syk = ih / sh;
    return { x: minX * sxk, y: minY * syk, w: (maxX - minX + 1) * sxk, h: (maxY - minY + 1) * syk,
      footX: (fx + 0.5) * sxk, iw, ih };
  } catch (e) { return full; }
}

function drawPlaceholder(id) {
  const cat = id.split('/')[0];
  const name = id.split('/').slice(1).join('/') || id;
  const [w, h] = PH_SIZE[cat] || [160, 160];
  const c = createCanvas(w, h);
  if (!c) return null;
  const g = c.getContext('2d');
  const base = PH_COLOR[cat] || '#555';
  const hue = hashStr(name) % 360;
  try {
    g.lineJoin = 'round';
    if (cat === 'bg') {
      const grd = g.createLinearGradient(0, 0, 0, h);
      grd.addColorStop(0, '#231c33'); grd.addColorStop(1, '#14101e');
      g.fillStyle = grd; g.fillRect(0, 0, w, h);
      // flagstone pattern
      g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 3;
      for (let y = 0; y < h; y += 96) {
        const off = (y / 96) % 2 ? 64 : 0;
        for (let x = -off; x < w; x += 128) {
          const j = hashStr(name + x + ',' + y) % 20;
          g.fillStyle = `hsla(${(hue + j) % 360}, 14%, ${15 + (j % 7)}%, 1)`;
          g.fillRect(x + 3, y + 3, 122, 90);
          g.strokeRect(x + 3, y + 3, 122, 90);
        }
      }
      const v = g.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.7);
      v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.65)');
      g.fillStyle = v; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,0.25)'; g.font = 'bold 36px Georgia, serif'; g.textAlign = 'center';
      g.fillText(name, w / 2, h - 30);
      return c;
    }
    const fill = `hsl(${hue}, 45%, 45%)`;
    g.strokeStyle = '#140c18'; g.lineWidth = Math.max(4, w / 40);
    if (cat === 'heroes' || cat === 'enemies' || cat === 'bosses') {
      // chibi silhouette: body + big head, frame number changes pose slightly
      const frame = +(name.match(/_(\d)$/) || [0, 0])[1];
      const lean = frame === 1 ? 0.06 : frame === 2 ? -0.08 : frame === 3 ? 0.12 : 0;
      g.translate(w / 2, h * 0.98); g.rotate(lean);
      g.fillStyle = 'rgba(0,0,0,0)';
      const bw = w * 0.42, bh = h * 0.42;
      g.beginPath(); g.ellipse(0, -bh * 0.55, bw / 2, bh / 2, 0, 0, Math.PI * 2);
      g.fillStyle = cat === 'enemies' ? `hsl(${hue}, 40%, 35%)` : fill; g.fill(); g.stroke();
      g.beginPath(); g.arc(0, -bh - h * 0.2, w * 0.27, 0, Math.PI * 2);
      g.fillStyle = cat === 'heroes' ? '#f2d2b0' : `hsl(${(hue + 30) % 360}, 40%, 48%)`; g.fill(); g.stroke();
      g.fillStyle = cat === 'heroes' ? '#2a1a20' : '#ffe14d';
      g.beginPath(); g.arc(-w * 0.09, -bh - h * 0.2, w * 0.035, 0, Math.PI * 2); g.arc(w * 0.09, -bh - h * 0.2, w * 0.035, 0, Math.PI * 2); g.fill();
      if (frame === 3) { g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.arc(w * 0.1, -bh, w * 0.4, -1.2, 0.4); g.stroke(); }
      g.setTransform(1, 0, 0, 1, 0, 0);
    } else if (cat === 'props') {
      g.fillStyle = fill;
      g.beginPath(); g.moveTo(w * 0.2, h * 0.98); g.lineTo(w * 0.28, h * 0.25); g.lineTo(w * 0.72, h * 0.25); g.lineTo(w * 0.8, h * 0.98); g.closePath();
      g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(w * 0.3, h * 0.3, w * 0.12, h * 0.6);
    } else if (cat === 'icons') {
      g.fillStyle = fill; g.beginPath(); g.arc(w / 2, h / 2, w * 0.44, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#fff'; g.font = `bold ${Math.round(w * 0.5)}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(name[0].toUpperCase(), w / 2, h / 2 + 2);
      return c;
    } else if (cat === 'cards') {
      const grd = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.7);
      grd.addColorStop(0, `hsl(${hue}, 35%, 40%)`); grd.addColorStop(1, '#141018');
      g.fillStyle = grd; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 3;
      for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 + Math.cos(a) * w, h / 2 + Math.sin(a) * w); g.stroke(); }
      g.fillStyle = `hsl(${hue}, 60%, 70%)`; g.strokeStyle = '#140c18'; g.lineWidth = 8;
      g.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? w * 0.13 : w * 0.3; g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); }
      g.closePath(); g.stroke(); g.fill();
      return c;
    } else {
      g.fillStyle = base; g.fillRect(4, 4, w - 8, h - 8); g.strokeRect(4, 4, w - 8, h - 8);
    }
    g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 3;
    g.font = `bold ${Math.max(12, Math.round(w / 12))}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'top';
    const label = name.replace(/_\d$/, '');
    g.strokeText(label, w / 2, 6, w - 8); g.fillText(label, w / 2, 6, w - 8);
  } catch (e) { /* stub ctx */ }
  return c;
}

export const assets = {
  manifest: {},          // id -> {src, w, h}
  images: new Map(),     // id -> loaded image
  placeholders: new Map(),
  boundsCache: new Map(),
  loaded: false,
  skinScale: {},         // '<hero>_<skin>' -> draw scale of that costume (src/data/skins.js entry .scale)
  skinMap: {},           // heroId -> skin id (see src/data/skins.js); remaps heroes/<id>_N
  base: '',              // url prefix (headless sets project root)
  failed: [],
  lazyIds: new Map(),    // LAZY SKINS: id -> its atlas pack, not fetched yet (a fancy costume nobody wears; ensure(id) loads it)
  lazyGroups: new Map(), // pack name -> loader (null once requested)
  onLazyLoaded: [],      // callbacks after a lazy pack arrived (core/anim.js clears its frame-set cache)
  lazySingles: new Set(), // ART BY SCENE: ids known to exist but not fetched yet
  lazyPackIds: new Map(), // ART BY SCENE: foe sprite -> its family pack, not fetched yet
  lazyPacks: new Map(),   // family pack -> its loader
  fightHold: new Set(),   // family packs a fight is waiting for (engine.js): a foe is never fighting unseen
  lazyLoading: new Map(), // id or 'pack:<name>' -> its fetch
  lazyBlank: new Map(),   // id -> clear canvas shown until the art arrives
  lazyRetry: new Map(),   // id -> when to try again after a failed fetch
  rigs: {},              // v2 cut-out rigs: set id -> rig JSON (src/data/rigs/<id>.json, listed in index.json)

  async load(onProgress) {
    let man = { images: {} };
    try {
      const res = await fetch(this.base + 'assets/manifest.json', { cache: 'no-cache' });   // (no-cache: asks, and the server answers 304 when nothing changed)
      if (res && res.ok) man = await res.json();
    } catch (e) { /* no manifest: everything is a placeholder */ }
    this.manifest = (man && man.images) || {};
    const ids = Object.keys(this.manifest);
    let done = 0;
    let total = ids.length;
    if (onProgress) onProgress(0, total);
    const loadOne = async (id) => {
      const entry = this.manifest[id];
      try {
        const img = await loadImageEl(this.base + entry.src);
        this.images.set(id, img);
        const cat = id.split('/')[0];
        if (SCAN_CATS.has(cat)) this.scanLater(id);
      } catch (e) {
        this.failed.push(id);
      }
      done++;
      if (onProgress) onProgress(done, total);
    };
    // sprite atlases: ids whose index entry still matches the manifest (src + size) come from a pack / sheet
    const mode = atlasMode();
    const btP = this.loadBoundsTable();   // sprite boxes computed ahead of time (tools/bounds_table.mjs): no scan on the device for those
    const atlas = mode !== 'off' ? await this.loadAtlasIndex() : null;
    this.boundsTable = await btP;
    const key = mode === 'sheets' ? 'sheet' : 'pack';
    const table = atlas && (mode === 'sheets' ? atlas.sheets : atlas.packs);
    const groups = new Map();
    const singles = [];
    for (const id of ids) {
      const a = table && atlas.images[id], e = this.manifest[id];
      if (a && a[key] && table[a[key]] && (a.src == null || a.src === e.src) && a.iw === e.w && a.ih === e.h) {
        let l = groups.get(a[key]); if (!l) groups.set(a[key], l = []); l.push([id, a]);
      } else singles.push(id);
    }
    const put = (id, img) => {
      this.images.set(id, img);
      const cat = id.split('/')[0];
      if (SCAN_CATS.has(cat)) this.scanLater(id);
      done++;
      if (onProgress) onProgress(done, total);
    };
    const loadGroup = async (name) => {
      const list = groups.get(name);
      const gi = mode !== 'sheets' && table[name] && atlas.groups && atlas.groups[table[name].group];
      const url = this.base + 'assets/atlas/' + name + (gi && gi.sig ? '?v=' + gi.sig : '');   // versioned: the browser keeps a pack until its group changes (server.js: immutable)
      if (mode === 'sheets') {
        let sheet = null;
        try { sheet = await loadImageEl(url); } catch (e) { sheet = null; }
        if (!sheet) { for (const [id] of list) await loadOne(id); return; }   // sheet missing: fall back to the files
        const scratch = makeScratch();
        for (const [id, a] of list) {
          let img = null;
          try { img = await cutSprite(sheet, a, scratch); } catch (e) { img = null; }
          if (img) put(id, img); else await loadOne(id);
        }
      } else {
        let data = null;
        try {
          const res = await fetch(url);
          if (res && res.ok) data = await res.arrayBuffer();
        } catch (e) { data = null; }
        if (!data) { for (const [id] of list) await loadOne(id); return; }   // pack missing: fall back to the files
        const src = globalThis.__loadImageBytes ? data : new Blob([data]);
        // DECODED BEFORE THE FIGHT (2026-11-10, tablet on Canvas2D: 400-900 ms a second of long tasks as a fight opened - the browser decoded
        // each new general / foe picture on the main thread the first time it was drawn). A pack fetched during play (a foe family, a
        // general's own pack) is decoded in the background (img.decode()) before its promise ends, so a fight held for it starts decoded.
        const ahead = this.decodeAhead && this.allLoaded && typeof document !== 'undefined', dec = [];
        await Promise.all(list.map(async ([id, a]) => {
          let img = null;
          try { if (a.off + a.len <= data.byteLength) img = await imageFromBytes(src, a.off, a.len, a); } catch (e) { img = null; }
          if (img) { this.packLen.set(id, a.len); put(id, img); if (ahead && typeof img.decode === 'function') dec.push(img.decode().catch(() => null)); } else await loadOne(id);
        }));
        if (dec.length) await Promise.all(dec);
      }
      this.atlasStats.groups++; this.atlasStats.sprites += list.length;
    };
    this.atlasStats = { mode: atlas ? mode : 'off', groups: 0, sprites: 0, files: singles.length };
    // limited concurrency keeps the browser responsive and the progress bar meaningful (big groups first)
    const order = [...groups.keys()].sort((p, q) => groups.get(q).length - groups.get(p).length || (p < q ? -1 : 1));
    const run = async (queue) => {
      const workers = [];
      for (let i = 0; i < 8; i++) workers.push((async () => { while (queue.length) await queue.shift()(); })());
      await Promise.all(workers);
    };
    // TWO-PHASE load (user 2026-10-28 "ทำให้โหลดไวขึ้น" item 3): in a browser only the title-screen art loads before "Ready!"
    // (ui/ groups + a few title sprites as single files); everything else streams in the background (this.rest). engine.goto()
    // holds any scene but the title / intro until this.allLoaded. Headless tools (no document) still load everything first.
    const twoPhase = typeof document !== 'undefined' && !globalThis.__loadImageBytes && !(urlParamsSafe().lazy === '0');   // headless tools (they set __loadImageBytes) load everything first
    if (!twoPhase) {
      await run([...order.map((g) => () => loadGroup(g)), ...singles.map((id) => () => loadOne(id))]);
      await this.loadRigs();
      this.loaded = true; this.allLoaded = true; this.rest = Promise.resolve();
      return this;
    }
    const crit = (id) => (id.startsWith('ui/') && !LAZY_UI.test(id)) || TITLE_IDS.has(id);
    // LAZY SKINS (user 2026-11-01 "ทำยังไงให้สกินไม่หนัก"): the fancy-costume packs (tools/build_atlas.py group skin_<hero>_<skin>)
    // are NOT loaded at boot; ensure(id) fetches one when a hero wears / previews that costume (skinned / img below).
    const isLazy = (g) => !!(table[g] && String(table[g].group || '').startsWith('skin_'));
    for (const g of order) if (isLazy(g)) {
      const list = groups.get(g);
      for (const [id] of list) this.lazyIds.set(id, g);
      total -= list.length;
      this.lazyGroups.set(g, async () => {
        await loadGroup(g);
        for (const [id] of list) this.lazyIds.delete(id);
        for (const f of this.onLazyLoaded) { try { f(g); } catch (e) { /* keep going */ } }
      });
    }
    // ART BY SCENE: foes by family, and (2026-11-07 "มาทำเกมให้เล็กลงก่อน") every general's own pack (hero_<id>: poses, walk, skill icons) -
    // a new player downloaded all 170 of them (~100 MB) before the camp; now a general's pack comes when he is first on screen
    for (const g of order) if (/^(enemies_|hero_|boss_|pet_|items|props|cards|ui_(mybook|gacha|army|huntbook|fashion|story_pins)|anim_story|intro_modern|event|farm|icons_boss|icons_place)/.test(String((table[g] || {}).group || ''))) {   // + (2026-11-08) every foe set, props by family, the trait cards
        // + bosses and pets one by one, item icon packs when an item is first shown (2026-11-07)
      const list = groups.get(g);
      for (const [id] of list) this.lazyPackIds.set(id, g);
      total -= list.length;
      this.lazyPacks.set(g, () => loadGroup(g));
    }
    const eagerSingles = singles.filter((id) => { if (crit(id) || !LAZY_ART.test(id)) return true; this.lazySingles.add(id); total--; return false; });
    const firstGroups = order.filter((g) => !isLazy(g) && !this.lazyPacks.has(g) && groups.get(g).some(([id]) => id.startsWith('ui/')));
    const laterGroups = order.filter((g) => !isLazy(g) && !this.lazyPacks.has(g) && !firstGroups.includes(g));
    const early = [];   // title sprites that live in a big later group: fetched as their own files now (the pack reloads them later)
    for (const g of [...laterGroups, ...this.lazyPacks.keys()]) for (const [id] of groups.get(g)) if (crit(id)) early.push(id);
    await run([...firstGroups.map((g) => () => loadGroup(g)), ...early.map((id) => () => loadOne(id)), ...eagerSingles.filter(crit).map((id) => () => loadOne(id))]);
    this.loaded = true; this.allLoaded = false; this.mainLoaded = false;
    // START FASTER (2026-11-08): main screens wait for restMain only; boss-variant animations + costume rigs keep arriving while the player is in the camp
    const late = (g) => /^(anim_|rig_)/.test(String((table[g] || {}).group || ''));
    const mainG = laterGroups.filter((g) => !late(g)), lateG = laterGroups.filter(late);
    const lateN = lateG.reduce((a, g) => a + groups.get(g).length, 0);
    let mainDone; this.restMain = new Promise((r) => { mainDone = r; });
    this.rest = (async () => {
      await run([...mainG.map((g) => () => loadGroup(g)), ...eagerSingles.filter((id) => !crit(id)).map((id) => () => loadOne(id))]);
      this.mainLoaded = true; mainDone();
      await run(lateG.map((g) => () => loadGroup(g)));
      await this.loadRigs();
      this.allLoaded = true;
    })().catch((e) => { console.error('[assets] background load failed', e); this.mainLoaded = true; mainDone(); this.allLoaded = true; });
    this.restProgress = () => ({ done, total: this.mainLoaded ? total : Math.max(1, total - lateN) });
    return this;
  },

  /** assets/atlas/atlas.json ({sheets, images}) or null. Never throws. */
  async loadBoundsTable() {
    try {
      const res = await fetch(this.base + 'assets/atlas/bounds.json', { cache: 'no-cache' });
      if (!res || !res.ok) return null;
      const j = await res.json();
      return j && typeof j === 'object' ? j : null;
    } catch (e) { return null; }
  },
  /** The ahead-of-time box of a sprite, only when the loaded picture is the one it was made from (same size, same bytes in its pack). */
  tableBounds(id, img) {
    const T = this.boundsTable && this.boundsTable[id];
    if (!T || !img || img.width !== T[5] || img.height !== T[6] || this.packLen.get(id) !== T[7]) return null;
    return { x: T[0], y: T[1], w: T[2], h: T[3], footX: T[4], iw: T[5], ih: T[6] };
  },
  async loadAtlasIndex() {
    try {
      const res = await fetch(this.base + 'assets/atlas/atlas.json' + (atlasMode() === 'packs' && !globalThis.__HEADLESS__ ? '?slim=1' : ''), { cache: 'no-cache' });   // slim: only what pack mode reads (server.js slimAtlas)
      if (!res || !res.ok) return null;
      const j = await res.json();
      return j && j.images && j.sheets ? j : null;
    } catch (e) { return null; }
  },

  /** v2 rigs (src/core/rig2.js): src/data/rigs/index.json = {"rigs": ["bram_royalguard", ...]}. Never throws. */
  async loadRigs() {
    try {
      const res = await fetch(this.base + 'src/data/rigs/index.json', { cache: 'no-cache' });
      if (!res || !res.ok) return;
      const idx = await res.json();
      await Promise.all((idx.rigs || []).map(async (id) => {
        try {
          const r = await fetch(this.base + `src/data/rigs/${id}.json`, { cache: 'no-cache' });
          if (r && r.ok) { const j = await r.json(); if (j && j.bones && j.slots && j.disabled !== true) this.rigs[id] = j; }
        } catch (e) { /* bad rig json: frames / v1 rig stay in use */ }
      }));
    } catch (e) { /* no rigs */ }
  },

  /** -> HTMLImageElement | canvas. Never null (placeholder for missing ids). */
  /** heroes/<hero>_N -> heroes/skins/<hero>_<skin>_N when a template is active and its art exists. */
  skinned(id) {
    if (id.indexOf('~') > 0) id = deCopy(id);   // HERO COPIES (game/hero_copies.js): 'heroes/zhangjiao~2_0' = the base hero's art
    if (id.charCodeAt(0) !== 104 || !id.startsWith('heroes/')) return id;
    const m = /^heroes\/([a-z]+)_(\d+)$/.exec(id);
    const sk = m && this.skinMap[m[1]];
    if (!sk) return id;
    const alt = `heroes/skins/${m[1]}_${sk}_${m[2]}`;
    if (this.images.has(alt)) return alt;
    if (this.lazyIds.has(alt)) this.ensure(alt);   // lazy costume: base art until its pack arrives
    return id;
  },
  /** LAZY SKINS: start loading the pack that holds `id` (no-op when loaded / already requested). -> Promise | null */
  ensure(id) {
    const g = this.lazyIds.get(id);
    if (!g) return null;
    const fn = this.lazyGroups.get(g);
    if (!fn) return this.lazyGroups.get(g + '#p') || null;
    this.lazyGroups.set(g, null);
    const p = fn().catch((e) => console.error('[assets] lazy skin failed', g, e));
    this.lazyGroups.set(g + '#p', p);
    return p;
  },
  /** LAZY SKINS: preload a costume's art ('<hero>', '<skin>') before it is shown (shop preview / equip). */
  ensureSkin(hero, skin) {
    if (!hero || !skin || skin === 'default') return null;
    return this.ensure(`heroes/skins/${hero}_${skin}_0`) || this.ensure(`anim/${hero}_${skin}/walk_0`);
  },
  /** ART BY SCENE: fetch this backdrop / still now, if it is one still to come. -> Promise | null */
  ensureArt(id) {
    const fam = this.lazyPackIds.get(id);
    if (fam) return this.ensureFamily(fam);
    if (!this.lazySingles.has(id)) return null;
    const on = this.lazyLoading.get(id);
    if (on) return on;
    const again = this.lazyRetry.get(id);
    if (again && Date.now() < again) return null;
    const p = loadImageEl(this.base + this.manifest[id].src).then((img) => {
      this.images.set(id, img); this.lazySingles.delete(id); this.lazyBlank.delete(id); this.lazyRetry.delete(id); this.boundsCache.delete(id);
      if (LAZY_UI.test(id)) for (const f of this.onLazyLoaded) { try { f(id); } catch (e) { /* keep going */ } }   // UI art may sit in baked canvases (hud_util cached / render bake)
    }).catch((e) => { this.lazyRetry.set(id, Date.now() + 5000); console.warn('[assets] could not load', id, e); }).finally(() => { this.lazyLoading.delete(id); });
    this.lazyLoading.set(id, p);
    return p;
  },
  ensureFamily(g) {
    const k = 'pack:' + g, on = this.lazyLoading.get(k);
    if (on) return on;
    const again = this.lazyRetry.get(k), fn = this.lazyPacks.get(g);
    if (!fn || (again && Date.now() < again)) return null;
    this.packLoads = (this.packLoads || 0) + 1;   // (perf report: family packs fetched)
    const p = fn().then(() => {
      for (const [id, x] of this.lazyPackIds) if (x === g) { this.lazyPackIds.delete(id); this.lazyBlank.delete(id); }
      this.lazyPacks.delete(g); this.lazyRetry.delete(k);
      for (const f of this.onLazyLoaded) { try { f(g); } catch (e) { /* keep going */ } }
    }).catch((e) => { this.lazyRetry.set(k, Date.now() + 5000); console.warn('[assets] could not load', g, e); }).finally(() => { this.lazyLoading.delete(k); this.fightHold.delete(g); });
    this.lazyLoading.set(k, p);
    return p;
  },
  /** A foe is about to fight: its family must be here first. engine.js freezes the fight while fightHold has anything. */
  fightArt(id) { const g = this.lazyPackIds.get(id); if (g && this.ensureFamily(g)) this.fightHold.add(g); },
  /** ART BY SCENE: fetch a list before it is needed (a battle's whole strip, not only the panels on screen). */
  preload(ids) { return Promise.all((ids || []).map((id) => this.ensureArt(id))); },
  /** ART BY SCENE: something is on its way (engine.js holds a scene that has just opened). */
  holding(skip, own) {   // skip (regex on the loading key): art the scene does not wait for, except `own`
    if (!skip) return this.lazyLoading.size > 0;
    for (const k of this.lazyLoading.keys()) if (k === own || !skip.test(k)) return true;
    return false;
  },
  /** The real pixels are here. has() also says yes for art still on its way: code that copies an image into a cache asks this instead. */
  ready(id) { return !!id && this.images.has(this.skinned(id)); },
  /** Known sprite that is not a still-unloaded lazy one (frame-set lookups treat those as missing for now). */
  known(id) { return this.images.has(id) || (!!this.manifest[id] && !this.lazyIds.has(id)); },
  /** COSTUMES (game/costumes.js): run fn() while hero `heroId` wears `skin` ('default' = base look, null / undefined =
   *  keep the global skinMap). Entities that carry their own costume (a PvP opponent, another player's build) draw
   *  through this; the global map is restored afterwards (also on a throw). */
  withSkin(heroId, skin, fn) {
    if (skin == null || !heroId) return fn();
    const prev = this.skinMap[heroId], next = skin === 'default' ? undefined : skin;
    if (prev === next) return fn();
    this.skinMap[heroId] = next;
    try { return fn(); } finally { this.skinMap[heroId] = prev; }
  },
  /** Draw scale of the active costume for a hero sprite id (heroes/<hero>_N), 1 when none. */
  skinK(id) {
    const m = /^heroes\/([a-z]+)_\d+$/.exec(id || '');
    const sk = m && this.skinMap[m[1]];
    return (sk && this.skinScale[`${m[1]}_${sk}`]) || 1;
  },
  img(id) {
    if (!id) id = 'ui/missing';
    if (typeof id !== 'string') return id; // already an image/canvas
    id = this.skinned(id);
    const im = this.images.get(id);
    if (im) return im;
    if (this.lazyIds.size && this.lazyIds.has(id)) this.ensure(id);
    if ((this.lazySingles.size && this.lazySingles.has(id)) || (this.lazyPackIds.size && this.lazyPackIds.has(id))) {   // on its way: clear, never the missing-art box
      this.ensureArt(id);
      let c = this.lazyBlank.get(id);
      if (!c) { const m = this.manifest[id] || {}; c = createCanvas(m.w || 1, m.h || 1) || { width: m.w || 1, height: m.h || 1 }; this.lazyBlank.set(id, c); }
      return c;
    }
    let ph = this.placeholders.get(id);
    if (!ph) {
      ph = drawPlaceholder(id) || { width: 64, height: 64 };
      this.placeholders.set(id, ph);
    }
    return ph;
  },
  has(id) { if (!id) return false; const k = this.skinned(id); return this.images.has(k) || this.lazySingles.has(k) || this.lazyPackIds.has(k); },
  size(id) {
    if (id) id = this.skinned(id);
    const im = this.images.get(id);
    if (im) return { w: im.width, h: im.height };
    const m = this.manifest[id];
    if (m) return { w: m.w, h: m.h };
    const cat = (id || '').split('/')[0];
    const s = PH_SIZE[cat] || [160, 160];
    return { w: s[0], h: s[1] };
  },
  /** ids `${prefix}_0`.. that exist (contiguous). */
  frames(prefix) {
    if (prefix && prefix.indexOf('~') > 0) prefix = deCopy(prefix);   // hero copies use the base hero's frames
    const out = [];
    for (let i = 0; i < 16; i++) {
      const id = `${prefix}_${i}`;
      if (this.known(id)) out.push(id); else break;
    }
    return out;
  },
  /** Opaque content box of a sprite: {x,y,w,h,footX,iw,ih} (whole image if unknown). */
  bounds(id) {
    if (typeof id !== 'string') { const w = id.width || 1, h = id.height || 1; return { x: 0, y: 0, w, h, footX: w / 2, iw: w, ih: h }; }
    const img = this.img(id);
    let b = this.boundsCache.get(id);
    if (b && b.src === img) return b;   // keyed on the resolved image: a skin swap (skinMap) re-scans instead of reusing the base sprite's box
    const w = img.width || 1, h = img.height || 1;
    if (!this.images.has(id)) {
      // placeholders: content fills the canvas (silhouettes are bottom anchored)
      b = { x: 0, y: 0, w, h, footX: w / 2, iw: w, ih: h };
    } else if ((b = this.tableBounds(id, img))) { /* from assets/atlas/bounds.json: nothing to scan */ } else { const t0 = typeof performance !== 'undefined' ? performance.now() : 0; b = scanBounds(img); if (t0) { this.scanMs = (this.scanMs || 0) + performance.now() - t0; this.scanN = (this.scanN || 0) + 1; } }   // (perf report: scan ms / count)
    if (FOOT_X[id] != null) b = Object.assign({}, b, { footX: FOOT_X[id] * b.iw });   // weapon tip low in the foot strip: stand on the boots
    b = Object.assign({}, b, { src: img });
    this.boundsCache.set(id, b);
    return b;
  },
  // BOUNDS SCANS IN SMALL BITES (2026-11-10, tablet reports: 200-300 ms a second of long tasks in late fights): when a foe family's pack
  // arrived mid-fight, every sprite in it (dozens of poses / walk frames) was scanned at once - a small draw + a pixel read-back each - and
  // then scanned AGAIN on first use (the early box had no `src`, so bounds() did not trust it). Now each sprite is scanned once, through
  // bounds(), ~3 ms of them at a time between frames; a sprite drawn before its turn is scanned right then, as before.
  scanQ: [], scanOn: false, boundsTable: null, packLen: new Map(),
  scanLater(id) {
    if (typeof document === 'undefined' || globalThis.__loadImageBytes || this.tableBounds(id, this.images.get(id))) { this.bounds(id); return; }   // headless tools / a box from the table: at once (no scan)
    this.scanQ.push(id);
    if (this.scanOn) return;
    this.scanOn = true;
    // (2026-11-10 tablet reports: ~13 ms a sprite - the scan's small draw made the browser DECODE the whole picture on the main thread first.
    //  Now the picture is decoded in the background (img.decode()) and only then scanned: the same pixels and the same box, ~1-2 ms each.)
    const need = (id2) => { const b = this.boundsCache.get(id2); return !b || b.src !== this.images.get(id2); };
    const pump = async () => {
      while (this.scanQ.length) {
        const id2 = this.scanQ.shift();
        if (!need(id2)) continue;
        const img = this.images.get(id2);
        if (img && typeof img.decode === 'function') { try { await img.decode(); } catch (e) { /* scanned as it is */ } }
        if (need(id2)) this.bounds(id2);
        await new Promise((r) => setTimeout(r, 4));   // one sprite, then the frame gets its turn
      }
      this.scanOn = false;
    };
    setTimeout(pump, 0);
  },
  /** Add/replace an image at runtime (e.g. generated textures). */
  set(id, img) { this.images.set(id, img); this.boundsCache.delete(id); },
};
