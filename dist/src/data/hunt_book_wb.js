// The 7 World Bosses as book bosses (user 2026-11-04: "เอาบอสเวิดที่เหลือมาเป็นบอส ด้วย ทำไอเทมวิเศษแล้วก็ไอเทม 4 ชิ้น", "เอาเข้าเกมเลย"): merged into HB_ROWS, same meaning as there. Not on the book's page yet (the user: only the 24 minibosses for now), so no tab.
// They never die in their hunt room, so a counted hunt pays the rolls instead of a kill (game/hunt_book_drops.js wbHuntDrops). Art: assets/src/wb_pets/install_wb.py; parts in icon order, relic budget as the other rows.
const W = (boss, set, th, slot, stats, parts) => ({ boss, tab: 'wb', where: { kind: 'wb' }, hint: 'เจอได้ในการล่าบอสโลก', pet: 'wbp_' + boss, set, relic: { th, slot, stats }, parts: parts.map(([t, stat]) => ({ th: t, stat })) });
export const HB_WB_ROWS = [
  W('thunder_qilin', 'aspd', 'ไข่มุกพายุอัสนี', 'gem', { matk: 7, crit: 0.02 }, [['ขนแผงคอ', 'hp'], ['เขาทอง', 'atk'], ['เกล็ดมรกต', 'def'], ['กีบทอง', 'aspd']]),
  W('jade_dragon', 'hp', 'ไข่มุกมังกรหยก', 'gem', { hp: 50, matk: 6 }, [['เกล็ดหยกฟ้า', 'def'], ['เขากวางทอง', 'atk'], ['หนวดมังกร', 'crit'], ['ขนเมฆขาว', 'hp']]),
  W('black_tortoise', 'def', 'รูปสลักเต่างูหยกดำ', 'accessory', { hp: 35, def: 7 }, [['เกล็ดกระดอง', 'def'], ['เคราขาว', 'hp'], ['มอสวิญญาณ', 'crit'], ['เขี้ยวงู', 'atk']]),
  W('vermilion_phoenix', 'atk', 'ปิ่นหงอนหงส์เพลิง', 'accessory', { atk: 8, matk: 4 }, [['ขนเพลิง', 'aspd'], ['หงอนทอง', 'hp'], ['กรงเล็บเพลิง', 'atk'], ['เถ้าถ่านอมตะ', 'def']]),
  W('dream_baku', 'def', 'ฟองฝันดาราจันทร์', 'gem', { matk: 8, mdef: 4 }, [['ขนลายดาว', 'hp'], ['งาเล็ก', 'atk'], ['หมวกนอน', 'def'], ['ฟองความฝัน', 'crit']]),
  W('lion_dog', 'hp', 'รูปปั้นสิงโตทอง', 'accessory', { hp: 40, def: 5 }, [['ขนแผงเขียว', 'hp'], ['กระดิ่งทอง', 'aspd'], ['ลูกบอลหิน', 'def'], ['กรงเล็บทอง', 'atk']]),
  W('scarab_pharaoh', 'atk', 'เข็มกลัดด้วงสุริยะ', 'accessory', { atk: 6, matk: 6 }, [['กระดองมรกต', 'def'], ['ผ้าโพกลายทอง', 'hp'], ['เขาทองแมลง', 'atk'], ['ขาแมลงทอง', 'aspd']]),
];
