// Guarded loader for the optional mission-mode system (src/game/modes/, docs/ARCH.md "Mission modes").
// Shared files only ever touch `MODE.api` (null until the folder has loaded, or forever when it was deleted), so the
// game runs exactly as before without it. `modeReady` resolves to the api (or null) for code that must wait for it.
export const MODE = { api: null };
export const modeReady = import('./modes/index.js')
  .then((m) => { MODE.api = m; return m; })
  .catch((e) => {
    MODE.api = null;
    const msg = String((e && e.message) || e);
    // a deleted folder is fine (silent); a broken module is worth a warning (the game still runs without modes)
    if (!/Cannot find|Failed to fetch|not found|ERR_MODULE_NOT_FOUND|404/i.test(msg)) console.warn('[modes] disabled:', msg);
    return null;
  });
