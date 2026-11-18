// Browser page entry (index.html): apply the dev balance overrides (src/data/balance_overrides.json, edited with
// editor.html) to the data tables BEFORE any game module reads them, then start the game (main.js boots itself).
// No file / an empty file / any error here -> the game starts exactly as before.
import { loadOverridesJson, applyOverrides, applyExploreOverrides } from './data/overrides.js';
import { isEmptyOverrides } from './data/overrides_schema.js';

let json = null;
try {
  json = await loadOverridesJson();
  if (json && !isEmptyOverrides(json)) {
    const r = applyOverrides(json);
    console.info(`[overrides] balance_overrides.json: ${r.applied.length} entries applied`, r.errors.length ? r.errors : '');
  }
} catch (e) { console.warn('[overrides] not applied', e); }

try { await import('./main.js'); } finally { const pl = typeof document !== 'undefined' && document.getElementById('gu-preload'); if (pl) pl.remove(); }   // the page's first-second loader (index.html)

// Explore story monsters live in game/explore_monsters.js (game code): patch them once the game graph is loaded,
// long before the first Explore room registers them. Only loaded when the file actually has something to apply.
if (json && !isEmptyOverrides(json)) {
  try { applyExploreOverrides(json, (await import('./game/explore_monsters.js')).EXPLORE_MONSTERS); }
  catch (e) { console.warn('[overrides] explore monsters not patched', e); }
}
