/** Execute the publicly shipped paid-action rules against this installation's save. */
export function runActWithModules(input, { ACTS, rng, loadProfiles }) {
  const { save, pid, name, args = {}, now = Date.now() } = input;
  if (!Object.hasOwn(ACTS, name)) { const error = new Error(`Unknown action: ${name}`); error.code = 'unknown_act'; throw error; }
  const game = { save: structuredClone(save), params: {}, persist() {}, audio: { sfx() {} } };
  if (loadProfiles) loadProfiles(game);
  const p = game.save.profiles?.find((item) => item.id === pid);
  if (!p) throw new Error('Adventurer not found');
  game.profile = p;
  const seed = crypto.getRandomValues(new Uint32Array(1))[0] || 1;
  const tape = { seed, r: [] };
  const originalRandom = Math.random, originalNow = Date.now, priorRng = rng.state;
  Math.random = () => {
    if (tape.r.length > 100000) throw new Error('Action exceeded the random draw budget');
    const value = originalRandom(); tape.r.push(value); return value;
  };
  Date.now = () => now; rng.state = seed;
  try {
    const result = ACTS[name](game, p, args, Math.random, now);
    if (result?.then) throw new Error('Asynchronous game actions are unsupported');
    return { save: game.save, result: result ?? null, tape, now };
  } finally { Math.random = originalRandom; Date.now = originalNow; rng.state = priorRng; }
}

export async function createActsRuntime({ sourceRoot = new URL('../dist/src/', import.meta.url) } = {}) {
  const root = sourceRoot instanceof URL ? sourceRoot : new URL(sourceRoot.endsWith('/') ? sourceRoot : `${sourceRoot}/`);
  const [{ ACTS }, { rng }, { loadProfiles }] = await Promise.all([
    import(new URL('game/acts_table.js', root).href),
    import(new URL('core/math.js', root).href),
    import(new URL('game/profile.js', root).href),
  ]);
  return (input) => runActWithModules(input, { ACTS, rng, loadProfiles });
}
