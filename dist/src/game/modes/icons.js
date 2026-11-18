// Procedural mode icons (map nodes, Options page, HUD discs). Real art at assets/img/icons/node_<id>.png wins on the map.
import { iconLantern, iconGem, iconStorm, iconFlame, iconShovel, iconSkullFlame } from './common.js';

export const ICONS = {
  lantern_escort: iconLantern,
  gem_grab: (ctx, x, y, s) => iconGem(ctx, x, y, s, '#c07aff'),
  closing_dark: iconStorm,
  hold_hearth: iconFlame,
  treasure_dig: iconShovel,
  heat_gauntlet: iconSkullFlame,
};
