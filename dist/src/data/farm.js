// FARM (prototype, user 2026-10-22): the Sakura camp (biome 'campsakura', a calm Training room) is our farm - dig plots,
// pick a seed, water, harvest; a chicken coop lays eggs when fed; farm food is eaten at the campfire for a little
// Stamina with a DAILY CAP (user approved: "ให้อาหารจากฟาร์มฟื้น stamina ได้นิดหน่อย มีเพดานต่อวัน").
// Logic: src/game/farm.js. State lives on the adventurer profile (profile.farm), growth runs on real time.

/** Crops. grow = real minutes from planting to ready (only while watered); waters = waterings needed (the growth is cut
 *  into that many parts, each part needs one watering); seedBack = seeds returned on harvest (+ chance of one more);
 *  regrow = harvests before the plant is used up (strawberry). food = how much it feeds (campfire / chickens). */
export const CROPS = {
  carrot: { id: 'carrot', th: 'แครอท', grow: 10, waters: 1, yield: 2, seedBack: 1, seedChance: 0.4, food: 1, color: '#ff9a3a' },
  cabbage: { id: 'cabbage', th: 'กะหล่ำ', grow: 30, waters: 2, yield: 2, seedBack: 1, seedChance: 0.4, food: 2, color: '#8fd85a' },
  rice: { id: 'rice', th: 'ข้าว', grow: 120, waters: 2, yield: 4, seedBack: 1, seedChance: 0.5, food: 1, chickenFeed: true, color: '#f0d060' },
  pumpkin: { id: 'pumpkin', th: 'ฟักทอง', grow: 240, waters: 3, yield: 1, seedBack: 1, seedChance: 0.6, food: 4, color: '#ff8a20' },
  strawberry: { id: 'strawberry', th: 'สตรอว์เบอร์รี่', grow: 60, waters: 1, yield: 2, seedBack: 0, seedChance: 0.3, regrow: 3, food: 1, color: '#ff4a5a' },
};
export const CROP_ORDER = ['carrot', 'cabbage', 'rice', 'pumpkin', 'strawberry'];

export const FARM_RULES = {
  startPlots: 6,          // plots that may be dug at first
  maxPlots: 24,           // the field grid (6 x 4)
  starterSeeds: { carrot: 5, cabbage: 3, rice: 3, pumpkin: 1, strawberry: 2 },
  // campfire meal: one meal = the best food in storage (eggs first) -> +staminaPerMeal Stamina, at most dailyStamina a day
  staminaPerMeal: 1,
  dailyStamina: 3,
  // chickens: fed once a day at the coop (1 rice or any veg each), a fed hen lays one egg layMinutes later
  startChickens: 2,
  maxChickens: 6,
  layMinutes: 60,
  goldenEggChance: 0.05,
};

/** Storage item names (Thai) for the HUD. */
export const FARM_ITEMS = { egg: 'ไข่', goldegg: 'ไข่ทองคำ', ...Object.fromEntries(CROP_ORDER.map((id) => [id, CROPS[id].th])) };
