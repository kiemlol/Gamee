export function runEconomyWithModules(input, { gachaPull, gachaExchange, gachaState, rerollTrait, heroTraits, loadProfiles }) {
  const { save, pid, path, body, now = Date.now() } = input;
  const game = { save: structuredClone(save), params: {}, persist() {} };
  loadProfiles(game);
  const p = game.save.profiles?.find((item) => item.id === pid);
  if (!p) throw new Error('Adventurer not found');
  const originalNow = Date.now; Date.now = () => now;
  try {
    let result;
    if (path === '/api/gacha/pull') result = gachaPull(game, p, body.n, Math.random);
    else if (path === '/api/gacha/exchange') result = gachaExchange(game, p, body.tier, body.id);
    else if (path === '/api/trait/reroll') { heroTraits(p, body.hero); result = rerollTrait(p, body.hero, body.slot, Math.random); }
    else throw new Error('Unknown economy action');
    return { save: game.save, payload: { ...result, stars: p.stars, gacha: structuredClone(gachaState(p)), ...(path === '/api/trait/reroll' ? { traits: heroTraits(p, body.hero) } : { profile: structuredClone(p) }) }, now };
  } finally { Date.now = originalNow; }
}

export async function createEconomyRuntime({ sourceRoot = new URL('../dist/src/', import.meta.url) } = {}) {
  const [gacha, traits, profile] = await Promise.all([
    import(new URL('game/gacha.js', sourceRoot)), import(new URL('mtw/hero_sheet.js', sourceRoot)), import(new URL('game/profile.js', sourceRoot)),
  ]);
  return (input) => runEconomyWithModules(input, { ...gacha, ...traits, loadProfiles: profile.loadProfiles });
}
