// THE STORE (user 2026-11-04: "ออกแบบหน้าระบบขายของ", the pack list "5000 บาท รับ star token 7500 ..."). Screen scenes/hub_store.js, art assets/src/store_ui.
// No real payment is connected yet (user: "รอทำระบบเติมเงิน", "สร้างไว้รอเลย"): the buttons only say so. `grant` is what game/store.js grantPack pays once a payment is confirmed.
// A pet gift's bonus is never written here: hub_store.js reads the live stats (หลังบ้าน overrides pets.js).
const G = (art, text, pet = null) => ({ art, text, pet });
export const TOPUPS = [
  { id: 'star100', grant: { items: [['store_food', 1]] }, baht: 100, stars: 100, bonus: 0, art: 'ui/pack_1', title: 'ถุงดาว', front: true, gifts: [G('ui/pack_food', 'อาหาร พลังงาน +20')] },
  { id: 'star320', grant: { pets: ['sparky'] }, baht: 300, stars: 320, bonus: 20, art: 'ui/pack_2', title: 'กล่องดาว', front: true, gifts: [G('pets/sparky_0', 'จิ้งจอกน้อย', 'sparky')] },
  { id: 'star600', grant: { pets: ['taro'] }, baht: 500, stars: 600, bonus: 100, art: 'ui/pack_3', title: 'ถาดดาว', gifts: [G('pets/taro_0', 'แพนด้าน้อย', 'taro')] },
  { id: 'star1300', grant: { items: [['pet_egg', 1]] }, baht: 1000, stars: 1300, bonus: 300, art: 'ui/pack_4', title: 'หีบดาว', gifts: [G('ui/pack_egg', 'ไข่สุ่มสัตว์เลี้ยง 1 ฟอง')] },
  { id: 'star7500', grant: { premium: true, bp: true, items: [['boss_pet_egg', 1]] }, baht: 5000, stars: 7500, bonus: 2500, art: 'ui/pack_5', title: 'คลังมังกรทอง', best: true, gifts: [G('ui/premium_seal', 'บัญชีพรีเมียมฟรี'), G('icons/hub/battlepass_v1', 'Battle Pass ฟรี'), G('ui/pack_boss_egg', 'ไข่สัตว์ระดับบอส 1 ฟอง')] },
];
export const STORE_PACKS = Object.fromEntries(TOPUPS.map((u) => [u.id, u]));
