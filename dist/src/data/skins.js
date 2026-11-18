// Hero templates (alternate costumes). Art: assets/img/heroes/skins/<hero>_<skin>_0..3 (idle, run, windup, strike),
// same size/anchor as the base hero frames. The gallery page /templates.html shows every template; the chosen one
// per hero is set in ACTIVE_SKINS below ('default' = the original art). Applied at boot by src/main.js through
// assets.skinMap, so every screen (camp, lobby, HUD, rooms, results) uses it automatically.

import { EYE_K } from './eyes.js';
// ARCHIVED 2026-10-20: every spare costume (not 'default', not a main-job look) was moved out of the game to
// assets_archive/ (art) with the full old SKINS list in assets_archive/skins_backup.js. Restore one costume (art +
// its SKINS entry) with: python -I tools/archive_restore.py <hero> <skin>   (or --all; see assets_archive/README.txt)
export const SKINS = {
  // MAIN JOB #1 Swordman: the girl look (Rose Knight since the base swap 2026-10-21; was JOB 6B) is the costume 'f'; the player picks it per profile
  // (game/looks.js, Heroes screen), so it is not set in ACTIVE_SKINS
  // MAIN JOB #2 THIEF: the cat-ear aviator cap look (assets/JOB/thief 12E) is the costume 'f' (game/looks.js)
  // MAIN JOB #5 ARCHER: the headband huntress look (assets/JOB/archer 11) is the costume 'f' (game/looks.js)
  // MAIN JOB #6 MERCHANT: the tassel-hood traveller look (assets/JOB/merchant 15) is the costume 'f' (game/looks.js)
  // MAIN JOB #3 MAGE costumes (user picks 2026-10-20, assets/src/costumes/mage/full): the boy (magefire) and the girl
  // (mageice) are separate hero ids, so a boy costume can only ever apply to the boy and a girl costume to the girl.
  // BASE SWAP 2026-10-20 (user): costume 1 of each became the base art (boy Ember Pyromancer, girl Frost Princess); the old
  // bases became the costumes mage_m_classic / mage_f_classic (backups/mage_base_swap_2026-10-20), REMOVED 2026-10-21 (user: the
  // current base looks only; art in assets_archive, backups/remove_classic_2026-10-21). These 4 per gender are
  // the stock for the camp costume shop. NOT in ACTIVE_SKINS; preview via ?skin=magefire:mage_m_frost.
  // Art heroes/skins/<hero>_<id>_0..3 + 7-frame walk anim/<hero>_<id>/walk_0..6 (SET_TUNE in data/anims.js), eye line tools/eyes.py.
  magefire: [
    { id: 'default', name: 'Sleeping Dragon Sage', th: 'กุนซือมังกรหลับ', desc: 'Green-and-white robe with a dragon embroidery, scholar crown, wooden dragon-head staff (male pick strat_m #4).' },
    { id: 'mage_m_frost', name: 'Frost Warden', th: 'ผู้พิทักษ์น้ำแข็ง', desc: 'Ice-blue padded coat with white fur trim, fur-rimmed hood with a snowflake clasp.' },
    { id: 'mage_m_desert', name: 'Desert Sage', th: 'ปราชญ์ทะเลทราย', desc: 'Sand-beige layered robe with a teal sash, white turban with a teal gem and gold plume.' },
    { id: 'mage_m_royal', name: 'Royal Archmage', th: 'อาร์คเมจหลวง', desc: 'White and gold ceremonial robe, royal-blue half cape, golden circlet with a blue jewel.' },
    { id: 'mage_m_druid', name: 'Grove Druid', th: 'ดรูอิดแห่งพงไพร', desc: 'Leaf-green tunic, bark-brown hooded cape, leaf wreath with twig antlers and berries.' },
    // FANCY (festive) skins mage_m 2026-11-01 (docs/skins_fancy/mage_m_sheet.png): ON SALE in Pip's shop, 100 Star Tokens (user 2026-11-01 "ร้านค้า pip ปรับราคากลับมาเท่าเดิม"; was free 0 for a while); art heroes/skins/magefire_<id>_0..3 + anim/magefire_<id>/walk_0..6 (assets/src/skins_fancy/anim_fancy.py + install_fancy.py)
    { id: 'mg_m_pumpkin', price: 100, currency: 'star', name: 'Pumpkin Sage', th: 'กุนซือฟักทอง', desc: 'An orange-and-black outfit with pumpkin patterns, a little jack-o-lantern hat or pumpkin hood, purple trim, small bats and candy charms, festive staff to match.' },
    { id: 'mg_m_vampire', price: 100, currency: 'star', name: 'Vampire Strategist', th: 'กุนซือแวมไพร์', desc: 'A dark-purple and black outfit with a high-collar cape lined in red, bat-wing details, festive staff to match.' },
    { id: 'mg_m_santa', price: 100, currency: 'star', name: 'Santa Sage', th: 'กุนซือซานต้า', desc: 'A red velvet outfit with fluffy white fur trim, a Santa hat with a pompom, a black belt with a gold buckle, little bells, festive staff to match.' },
    { id: 'mg_m_reindeer', price: 100, currency: 'star', name: 'Reindeer Sage', th: 'กุนซือเรนเดียร์', desc: 'A cozy brown outfit with cream fur, a hood or headband with soft antlers and a red nose charm, holly and jingle bells, a green scarf, festive staff to match.' },
    { id: 'mg_m_snow', price: 100, currency: 'star', name: 'Snowman Sage', th: 'กุนซือตุ๊กตาหิมะ', desc: 'A puffy white-and-ice-blue padded outfit, a knitted scarf in red, a little top hat or earmuffs, snowflake patterns, festive staff to match.' },
    { id: 'mg_m_lunar', price: 100, currency: 'star', name: 'Lion Dance Sage', th: 'กุนซือเชิดสิงโต', desc: 'A bright red-and-gold festive outfit with lion-dance motifs, a lion-head hood or headpiece with fur, gold coins and red lantern-shaped (not lit) charms, festive staff to match.' },
    { id: 'mg_m_moon', price: 100, currency: 'star', name: 'Moon Rabbit Sage', th: 'กุนซือกระต่ายจันทร์', desc: 'A white-and-soft-gold outfit with moon and cloud patterns, bunny-ear hood or hair ornament, a mooncake charm, festive staff to match.' },
    { id: 'mg_m_love', price: 100, currency: 'star', name: 'Sweetheart Sage', th: 'กุนซือหวานใจ', desc: 'A pink-and-white outfit with red hearts and ribbons, a rose pin, a heart-shaped accessory, festive staff to match.' },
    { id: 'mg_m_summer', price: 100, currency: 'star', name: 'Beach Fest Sage', th: 'กุนซือซัมเมอร์', desc: 'A light tropical outfit (open shirt / sundress style but modest), flower lei, sun hat or sunglasses on the head, shells and starfish charms, sea-blue and coral colours, festive staff to match.' },
    { id: 'mg_m_candy', price: 100, currency: 'star', name: 'Candy Carnival Sage', th: 'กุนซือคาร์นิวัลขนมหวาน', desc: 'A pastel candy-striped outfit with lollipop and macaron details, a frosting-swirl hat or big bow, sprinkles patterns, festive staff to match.' },
  ],
  mageice: [
    { id: 'default', name: 'Frost Maiden', th: 'สาวเวทหิมะ', desc: 'Silver-white hair with a snowflake circlet, pale-blue winter robe, ice-crystal staff (female pick mage_f #2, 2026-10-23; was Frost Princess, backups/women6_install_2026-10-23).' },   // was costume 'mage_f_frost' (made the base art 2026-10-20, backups/mage_base_swap_2026-10-20)
    { id: 'mage_f_sakura', name: 'Sakura Spring Mage', th: 'เวทซากุระ', desc: 'Pink and white blossom wrap robe with a red sash, wide straw hat with a cherry-blossom sprig.' },
    { id: 'mage_f_sweets', name: 'Sweets Sorceress', th: 'แม่มดขนมหวาน', desc: 'Chocolate and cream layered-cake dress, cherry apron, frosting-swirl beret with a cherry.' },
    { id: 'mage_f_idol', name: 'Starlight Idol', th: 'ไอดอลแสงดาว', desc: 'Sunshine-yellow and white frilly stage dress with gold stars, tilted mini top hat.' },
    { id: 'mage_f_fox', name: 'Fox Spirit Mage', th: 'เวทจิ้งจอกวิญญาณ', desc: 'White and red layered robe, red pleated skirt, white hood with orange-tipped fox ears.' },
    // FANCY (festive) skins mage_f 2026-11-01 (docs/skins_fancy/mage_f_sheet.png): ON SALE in Pip's shop, 100 Star Tokens (user 2026-11-01 "ร้านค้า pip ปรับราคากลับมาเท่าเดิม"; was free 0 for a while); art heroes/skins/mageice_<id>_0..3 + anim/mageice_<id>/walk_0..6 (assets/src/skins_fancy/anim_fancy.py + install_fancy.py)
    { id: 'mg_f_pumpkin', price: 100, currency: 'star', name: 'Pumpkin Witch', th: 'แม่มดฟักทอง', desc: 'An orange-and-black outfit with pumpkin patterns, a little jack-o-lantern hat or pumpkin hood, purple trim, small bats and candy charms, festive staff to match.' },
    { id: 'mg_f_witch', price: 100, currency: 'star', name: 'Witch of the Night', th: 'แม่มดราตรีฮาโลวีน', desc: 'A dark-purple and black outfit with a high-collar cape lined in red, bat-wing details, a pointy witch hat with a moon pin, festive staff to match.' },
    { id: 'mg_f_santa', price: 100, currency: 'star', name: 'Santa Snow Mage', th: 'สาวเวทซานต้า', desc: 'A red velvet outfit with fluffy white fur trim, a Santa hat with a pompom, a black belt with a gold buckle, little bells, festive staff to match.' },
    { id: 'mg_f_reindeer', price: 100, currency: 'star', name: 'Reindeer Mage', th: 'สาวเวทเรนเดียร์', desc: 'A cozy brown outfit with cream fur, a hood or headband with soft antlers and a red nose charm, holly and jingle bells, a green scarf, festive staff to match.' },
    { id: 'mg_f_snow', price: 100, currency: 'star', name: 'Snow Doll Mage', th: 'สาวเวทตุ๊กตาหิมะ', desc: 'A puffy white-and-ice-blue padded outfit, a knitted scarf in red, a little top hat or earmuffs, snowflake patterns, festive staff to match.' },
    { id: 'mg_f_lunar', price: 100, currency: 'star', name: 'Lion Dance Mage', th: 'สาวเวทเชิดสิงโต', desc: 'A bright red-and-gold festive outfit with lion-dance motifs, a lion-head hood or headpiece with fur, gold coins and red lantern-shaped (not lit) charms, festive staff to match.' },
    { id: 'mg_f_moon', price: 100, currency: 'star', name: 'Moon Rabbit Mage', th: 'สาวเวทกระต่ายจันทร์', desc: 'A white-and-soft-gold outfit with moon and cloud patterns, bunny-ear hood or hair ornament, a mooncake charm, festive staff to match.' },
    { id: 'mg_f_love', price: 100, currency: 'star', name: 'Sweetheart Mage', th: 'สาวเวทหวานใจ', desc: 'A pink-and-white outfit with red hearts and ribbons, a rose pin, a heart-shaped accessory, festive staff to match.' },
    { id: 'mg_f_summer', price: 100, currency: 'star', name: 'Beach Fest Mage', th: 'สาวเวทซัมเมอร์', desc: 'A light tropical outfit (open shirt / sundress style but modest), flower lei, sun hat or sunglasses on the head, shells and starfish charms, sea-blue and coral colours, festive staff to match.' },
    { id: 'mg_f_candy', price: 100, currency: 'star', name: 'Candy Carnival Mage', th: 'สาวเวทคาร์นิวัลขนมหวาน', desc: 'A pastel candy-striped outfit with lollipop and macaron details, a frosting-swirl hat or big bow, sprinkles patterns, festive staff to match.' },
  ],
  // MAIN JOB #4 ACOLYTE costumes (user picks 2026-10-21, assets/src/costumes/acolyte/full): the boy (acograce) and the girl
  // (acoward) are separate hero ids. Shop stock (regular price); art heroes/skins/<hero>_<id>_0..3 + anim/<hero>_<id>/walk_0..6.
  // BASE SWAP 2026-10-21 (user): boy costume #10 Dawnlight Squire became the acograce base art; the old base is the costume
  // aco_m_classic (backups/acolyte_base_swap_2026-10-21), REMOVED 2026-10-21 (archived, backups/remove_classic_2026-10-21).
  acograce: [
    { id: 'default', name: 'Dawnlight Squire', th: 'อัศวินฝึกหัดแห่งแสง', desc: 'White and sky-blue tabard over silver armour with a sun emblem, winged silver squire helm.' },   // was costume 'aco_m_dawn' (made the base art 2026-10-21, backups/acolyte_base_swap_2026-10-21)
    { id: 'aco_m_lantern', name: 'Lantern Monk', th: 'นักพรตโคมไฟ', desc: 'Dark red and mustard wrap tunic with a paper-lantern charm, wide conical straw hat.' },   // m02
    { id: 'aco_m_snow', name: 'Snow Chapel Novice', th: 'ศิษย์โบสถ์หิมะ', desc: 'Ice-blue padded winter robe with white fur trim and a scarf, striped knit cap with a pompom.' },   // m03
    { id: 'aco_m_forest', name: 'Forest Shrine Keeper', th: 'ผู้เฝ้าศาลไพร', desc: 'Moss-green tunic under a leaf-trimmed bark cape, leaf wreath with a tiny sapling and flowers.' },   // m04
    { id: 'aco_m_desert', name: 'Desert Pilgrim', th: 'ผู้แสวงบุญทะเลทราย', desc: 'Sand-beige layered travelling robe with a teal sash and water gourd, white head scarf with a teal band.' },   // m05
  ],
  acoward: [
    { id: 'default', name: 'Winged Acolyte', th: 'ชุดเดิม', desc: 'Winged white headband, white and blue robe, silver hand bell (JOB 15, the base look).' },
    { id: 'aco_f_blossom', name: 'Blossom Shrine Keeper', th: 'ผู้ดูแลศาลซากุระ', desc: 'Pink blossom kimono top with a red pleated hakama, cherry-blossom hair ornament with a red bow.' },   // f02
    { id: 'aco_f_snow', name: 'Snow Chapel Singer', th: 'นักร้องโบสถ์หิมะ', desc: 'Pale-blue winter dress with fur trim and a snowflake capelet, fur-rimmed white hood.' },   // f03
    { id: 'aco_f_flower', name: 'Flower Garden Healer', th: 'หมอยาสวนดอกไม้', desc: 'Leaf-green dress with a cream flower apron, wide straw sun hat with a yellow ribbon and flowers.' },   // f04
    { id: 'aco_f_feather', name: 'Feather Choir', th: 'คณะนักร้องขนนก', desc: 'White and gold choir robe with a feather collar, golden halo and small white wings.' },   // f07
    { id: 'aco_f_star', name: 'Star Oracle', th: 'ผู้หยั่งรู้ดวงดาว', desc: 'Starry purple robe and sheer veil with gold stars, star-studded hood circlet.' },   // f08
    { id: 'aco_f_desert', name: 'Desert Pilgrim', th: 'ผู้แสวงบุญทะเลทราย', desc: 'Cream travelling dress with a brown cape and teal sash, head scarf with a gold-coin band.' },   // f09
    { id: 'aco_f_festival', name: 'Festival Choir', th: 'คณะประสานเสียงเทศกาล', desc: 'Red and white festival choir dress with fur trim and bells, red cap with holly.' },   // f10
  ],
  merchant: [
    { id: 'default', name: 'Silk Road Trader', th: 'พ่อค้าเส้นทางสายไหม', desc: 'Sand-beige cross-collar jacket, red cloud sash, carrying frame of silk rolls, bronze hammer (male pick merch_m #1, 2026-10-23; was the JOB 2 flat cap) + Lucky the brown chihuahua.' },
    { id: 'f', name: 'Bun Seller', th: 'แม่ค้าซาลาเปา', desc: 'Red apron, steamer basket on the back, wooden mallet (female pick merch_f #1, 2026-10-23; was the JOB 15 tassel hood) + Cola the black-and-white chihuahua.' },
    // MERCHANT costumes (user picks 2026-10-21: boy 1 3 4 5 6 9 10 / girl 3 5 6 8 10; assets/src/costumes/merchant/full):
    // per-look costumes (data/costumes.js): boy = look 'default', girl = look 'f'. The chihuahua pups stay separate sprites.
    { id: 'merch_m_caravan', look: 'default', name: 'Caravan Trader', th: 'พ่อค้ากองคาราวาน', desc: 'Sand-beige trader tunic with turquoise trim, turquoise sash with a coin purse, white turban with a turquoise gem.' },
    { id: 'merch_m_bakery', look: 'default', name: 'Bakery Shopkeeper', th: 'เจ้าของร้านขนมปัง', desc: 'White baker jacket, caramel apron with a wheat embroidery, red neckerchief, puffy baker\'s cap with a wheat sprig.' },
    { id: 'merch_m_tea', look: 'default', name: 'Tea House Host', th: 'เจ้าบ้านโรงน้ำชา', desc: 'Jade-green high-collar jacket with gold cloud trim, dark green sash, black skullcap with a red knot and tassel.' },
    { id: 'merch_m_gem', look: 'default', name: 'Gem Appraiser', th: 'นักประเมินอัญมณี', desc: 'Burgundy velvet waistcoat and gold-trimmed cape, ruby cravat pin, tilted beret with a gem pin and a white feather.' },
    { id: 'merch_m_lantern', look: 'default', name: 'Lantern Festival Seller', th: 'พ่อค้าโคมเทศกาล', desc: 'Red festival coat with gold lantern prints, gold rope belt, twisted festival headband with a paper-lantern charm.' },
    { id: 'merch_m_toy', look: 'default', name: 'Toy Maker', th: 'ช่างทำของเล่น', desc: 'Denim dungarees with a toy soldier in the pocket, striped shirt and yellow bow tie, patchwork cap with a pinwheel.' },
    { id: 'merch_m_treasurer', look: 'default', name: 'Guild Treasurer', th: 'เหรัญญิกกิลด์การค้า', desc: 'Navy tailcoat with gold coin buttons, cream waistcoat with a watch chain, small navy top hat with a coin badge.' },
    { id: 'merch_f_candy', look: 'f', name: 'Candy Shop Girl', th: 'แม่ค้าร้านลูกกวาด', desc: 'Pink and white candy-striped dress, frilly apron, striped stockings, pink beret with a wrapped-candy bow.' },
    { id: 'merch_f_silk', look: 'f', name: 'Desert Silk Trader', th: 'แม่ค้าผ้าไหมทะเลทราย', desc: 'Turquoise silk tunic with gold embroidery, orange coin sash, turquoise veil with a gold coin circlet.' },
    { id: 'merch_f_snow', look: 'f', name: 'Snow Fur Trader', th: 'แม่ค้าขนสัตว์หิมะ', desc: 'Red wool coat with white fur trim and gold toggles, fur mittens and boots, tall white fur hat.' },
    { id: 'merch_f_lantern', look: 'f', name: 'Lantern Festival Seller', th: 'แม่ค้าโคมเทศกาล', desc: 'Red festival jacket with gold lantern prints, dark red pleated skirt, lantern-shaped red cap with a gold tassel.' },
    { id: 'merch_f_toy', look: 'f', name: 'Toy Maker', th: 'ช่างทำของเล่น', desc: 'Patched denim overall shorts with a teddy bear in the pocket, striped stockings, big patchwork beret with a wind-up key.' },
    // FANCY (festive) skins merchant_m 2026-11-01 (docs/skins_fancy/merchant_m_sheet.png): NOT on sale (onSale false, user 2026-11-01: not picked yet); art heroes/skins/merchant_<id>_0..3 + anim/merchant_<id>/walk_0..6 (assets/src/skins_fancy/anim_fancy.py + install_fancy.py)
    { id: 'me_m_pumpkin', price: 100, currency: 'star', look: 'default', name: 'Pumpkin Peddler', th: 'พ่อค้าฟักทอง', desc: 'An orange-and-black outfit with pumpkin patterns, a little jack-o-lantern hat or pumpkin hood, purple trim, small bats and candy charms, festive weapon to match.' },
    { id: 'me_m_vampire', price: 100, currency: 'star', look: 'default', name: 'Vampire Trader', th: 'พ่อค้าแวมไพร์', desc: 'A dark-purple and black outfit with a high-collar cape lined in red, bat-wing details, festive weapon to match.' },
    { id: 'me_m_santa', price: 100, currency: 'star', look: 'default', name: 'Santa Peddler', th: 'พ่อค้าซานต้า', desc: 'A red velvet outfit with fluffy white fur trim, a Santa hat with a pompom, a black belt with a gold buckle, little bells, festive weapon to match.' },
    { id: 'me_m_reindeer', price: 100, currency: 'star', look: 'default', name: 'Reindeer Peddler', th: 'พ่อค้าเรนเดียร์', desc: 'A cozy brown outfit with cream fur, a hood or headband with soft antlers and a red nose charm, holly and jingle bells, a green scarf, festive weapon to match.' },
    { id: 'me_m_snow', price: 100, currency: 'star', look: 'default', name: 'Snowman Peddler', th: 'พ่อค้าตุ๊กตาหิมะ', desc: 'A puffy white-and-ice-blue padded outfit, a knitted scarf in red, a little top hat or earmuffs, snowflake patterns, festive weapon to match.' },
    { id: 'me_m_lunar', price: 100, currency: 'star', look: 'default', name: 'Lion Dance Trader', th: 'พ่อค้าเชิดสิงโต', desc: 'A bright red-and-gold festive outfit with lion-dance motifs, a lion-head hood or headpiece with fur, gold coins and red lantern-shaped (not lit) charms, festive weapon to match.' },
    { id: 'me_m_moon', price: 100, currency: 'star', look: 'default', name: 'Moon Rabbit Trader', th: 'พ่อค้ากระต่ายจันทร์', desc: 'A white-and-soft-gold outfit with moon and cloud patterns, bunny-ear hood or hair ornament, a mooncake charm, festive weapon to match.' },
    { id: 'me_m_love', price: 100, currency: 'star', look: 'default', name: 'Sweetheart Trader', th: 'พ่อค้าหวานใจ', desc: 'A pink-and-white outfit with red hearts and ribbons, a rose pin, a heart-shaped accessory, festive weapon to match.' },
    { id: 'me_m_summer', price: 100, currency: 'star', look: 'default', name: 'Beach Fest Peddler', th: 'พ่อค้าซัมเมอร์', desc: 'A light tropical outfit (open shirt / sundress style but modest), flower lei, sun hat or sunglasses on the head, shells and starfish charms, sea-blue and coral colours, festive weapon to match.' },
    { id: 'me_m_candy', price: 100, currency: 'star', look: 'default', name: 'Candy Carnival Peddler', th: 'พ่อค้าคาร์นิวัลขนมหวาน', desc: 'A pastel candy-striped outfit with lollipop and macaron details, a frosting-swirl hat or big bow, sprinkles patterns, festive weapon to match.' },
    // FANCY (festive) skins merchant_f 2026-11-01 (docs/skins_fancy/merchant_f_sheet.png): NOT on sale (onSale false, user 2026-11-01: not picked yet); art heroes/skins/merchant_<id>_0..3 + anim/merchant_<id>/walk_0..6 (assets/src/skins_fancy/anim_fancy.py + install_fancy.py)
    { id: 'me_f_pumpkin', price: 100, currency: 'star', look: 'f', name: 'Pumpkin Bun Seller', th: 'แม่ค้าฟักทอง', desc: 'An orange-and-black outfit with pumpkin patterns, a little jack-o-lantern hat or pumpkin hood, purple trim, small bats and candy charms, festive weapon to match.' },
    { id: 'me_f_witch', price: 100, currency: 'star', look: 'f', name: 'Witch Bun Seller', th: 'แม่ค้าแม่มด', desc: 'A dark-purple and black outfit with a high-collar cape lined in red, bat-wing details, a pointy witch hat with a moon pin, festive weapon to match.' },
    { id: 'me_f_santa', price: 100, currency: 'star', look: 'f', name: 'Santa Bun Seller', th: 'แม่ค้าซานต้า', desc: 'A red velvet outfit with fluffy white fur trim, a Santa hat with a pompom, a black belt with a gold buckle, little bells, festive weapon to match.' },
    { id: 'me_f_reindeer', price: 100, currency: 'star', look: 'f', name: 'Reindeer Bun Seller', th: 'แม่ค้าเรนเดียร์', desc: 'A cozy brown outfit with cream fur, a hood or headband with soft antlers and a red nose charm, holly and jingle bells, a green scarf, festive weapon to match.' },
    { id: 'me_f_snow', price: 100, currency: 'star', look: 'f', name: 'Snow Doll Bun Seller', th: 'แม่ค้าตุ๊กตาหิมะ', desc: 'A puffy white-and-ice-blue padded outfit, a knitted scarf in red, a little top hat or earmuffs, snowflake patterns, festive weapon to match.' },
    { id: 'me_f_lunar', price: 100, currency: 'star', look: 'f', name: 'Lion Dance Bun Seller', th: 'แม่ค้าเชิดสิงโต', desc: 'A bright red-and-gold festive outfit with lion-dance motifs, a lion-head hood or headpiece with fur, gold coins and red lantern-shaped (not lit) charms, festive weapon to match.' },
    { id: 'me_f_moon', price: 100, currency: 'star', look: 'f', name: 'Moon Rabbit Bun Seller', th: 'แม่ค้ากระต่ายจันทร์', desc: 'A white-and-soft-gold outfit with moon and cloud patterns, bunny-ear hood or hair ornament, a mooncake charm, festive weapon to match.' },
    { id: 'me_f_love', price: 100, currency: 'star', look: 'f', name: 'Sweetheart Bun Seller', th: 'แม่ค้าหวานใจ', desc: 'A pink-and-white outfit with red hearts and ribbons, a rose pin, a heart-shaped accessory, festive weapon to match.' },
    { id: 'me_f_summer', price: 100, currency: 'star', look: 'f', name: 'Beach Fest Bun Seller', th: 'แม่ค้าซัมเมอร์', desc: 'A light tropical outfit (open shirt / sundress style but modest), flower lei, sun hat or sunglasses on the head, shells and starfish charms, sea-blue and coral colours, festive weapon to match.' },
    { id: 'me_f_candy', price: 100, currency: 'star', look: 'f', name: 'Candy Carnival Bun Seller', th: 'แม่ค้าคาร์นิวัลขนมหวาน', desc: 'A pastel candy-striped outfit with lollipop and macaron details, a frosting-swirl hat or big bow, sprinkles patterns, festive weapon to match.' },
  ],
  // MyTeam Warlords SWORD + SHIELD: base = Snow Sentinel (male design #10)
  shieldman: [
    { id: 'default', name: 'GUARDIAN (Snow Sentinel)', desc: 'White padded coat, silver armour, round snowflake shield, silver sword.' },
    { id: 'f', name: 'GUARDIAN (Turtle Lass)', th: 'สาวโล่เต่า', desc: 'Jade-green armour, green headband, turtle-shell shield, short sword (female pick shield_f #3, 2026-10-23).' },
    // FANCY (festive) skins shieldman_m 2026-11-01 (docs/skins_fancy/shieldman_m_sheet.png): NOT on sale (onSale false, user 2026-11-01: not picked yet); art heroes/skins/shieldman_<id>_0..3 + anim/shieldman_<id>/walk_0..6 (assets/src/skins_fancy/anim_fancy.py + install_fancy.py)
    { id: 'sh_m_pumpkin', price: 100, currency: 'star', look: 'default', name: 'Pumpkin Guardian', th: 'ผู้พิทักษ์ฟักทอง', desc: 'An orange-and-black outfit with pumpkin patterns, a little jack-o-lantern hat or pumpkin hood, purple trim, small bats and candy charms, festive sword and shield to match.' },
    { id: 'sh_m_vampire', price: 100, currency: 'star', look: 'default', name: 'Vampire Guardian', th: 'ผู้พิทักษ์แวมไพร์', desc: 'A dark-purple and black outfit with a high-collar cape lined in red, bat-wing details, festive sword and shield to match.' },
    { id: 'sh_m_santa', price: 100, currency: 'star', look: 'default', name: 'Santa Guardian', th: 'ผู้พิทักษ์ซานต้า', desc: 'A red velvet outfit with fluffy white fur trim, a Santa hat with a pompom, a black belt with a gold buckle, little bells, festive sword and shield to match.' },
    { id: 'sh_m_reindeer', price: 100, currency: 'star', look: 'default', name: 'Reindeer Guardian', th: 'ผู้พิทักษ์เรนเดียร์', desc: 'A cozy brown outfit with cream fur, a hood or headband with soft antlers and a red nose charm, holly and jingle bells, a green scarf, festive sword and shield to match.' },
    { id: 'sh_m_snow', price: 100, currency: 'star', look: 'default', name: 'Snowman Guardian', th: 'ผู้พิทักษ์ตุ๊กตาหิมะ', desc: 'A puffy white-and-ice-blue padded outfit, a knitted scarf in red, a little top hat or earmuffs, snowflake patterns, festive sword and shield to match.' },
    { id: 'sh_m_lunar', price: 100, currency: 'star', look: 'default', name: 'Lion Dance Guardian', th: 'ผู้พิทักษ์เชิดสิงโต', desc: 'A bright red-and-gold festive outfit with lion-dance motifs, a lion-head hood or headpiece with fur, gold coins and red lantern-shaped (not lit) charms, festive sword and shield to match.' },
    { id: 'sh_m_moon', price: 100, currency: 'star', look: 'default', name: 'Moon Rabbit Guardian', th: 'ผู้พิทักษ์กระต่ายจันทร์', desc: 'A white-and-soft-gold outfit with moon and cloud patterns, bunny-ear hood or hair ornament, a mooncake charm, festive sword and shield to match.' },
    { id: 'sh_m_love', price: 100, currency: 'star', look: 'default', name: 'Sweetheart Guardian', th: 'ผู้พิทักษ์หวานใจ', desc: 'A pink-and-white outfit with red hearts and ribbons, a rose pin, a heart-shaped accessory, festive sword and shield to match.' },
    { id: 'sh_m_summer', price: 100, currency: 'star', look: 'default', name: 'Beach Fest Guardian', th: 'ผู้พิทักษ์ซัมเมอร์', desc: 'A light tropical outfit (open shirt / sundress style but modest), flower lei, sun hat or sunglasses on the head, shells and starfish charms, sea-blue and coral colours, festive sword and shield to match.' },
    { id: 'sh_m_candy', price: 100, currency: 'star', look: 'default', name: 'Candy Carnival Guardian', th: 'ผู้พิทักษ์คาร์นิวัลขนมหวาน', desc: 'A pastel candy-striped outfit with lollipop and macaron details, a frosting-swirl hat or big bow, sprinkles patterns, festive sword and shield to match.' },
    // FANCY (festive) skins shieldman_f 2026-11-01 (docs/skins_fancy/shieldman_f_sheet.png): NOT on sale (onSale false, user 2026-11-01: not picked yet); art heroes/skins/shieldman_<id>_0..3 + anim/shieldman_<id>/walk_0..6 (assets/src/skins_fancy/anim_fancy.py + install_fancy.py)
    { id: 'sh_f_pumpkin', price: 100, currency: 'star', look: 'f', name: 'Pumpkin Shield Maiden', th: 'สาวโล่ฟักทอง', desc: 'An orange-and-black outfit with pumpkin patterns, a little jack-o-lantern hat or pumpkin hood, purple trim, small bats and candy charms, festive sword and shield to match.' },
    { id: 'sh_f_witch', price: 100, currency: 'star', look: 'f', name: 'Witch Shield Maiden', th: 'สาวโล่แม่มด', desc: 'A dark-purple and black outfit with a high-collar cape lined in red, bat-wing details, a pointy witch hat with a moon pin, festive sword and shield to match.' },
    { id: 'sh_f_santa', price: 100, currency: 'star', look: 'f', name: 'Santa Shield Maiden', th: 'สาวโล่ซานต้า', desc: 'A red velvet outfit with fluffy white fur trim, a Santa hat with a pompom, a black belt with a gold buckle, little bells, festive sword and shield to match.' },
    { id: 'sh_f_reindeer', price: 100, currency: 'star', look: 'f', name: 'Reindeer Shield Maiden', th: 'สาวโล่เรนเดียร์', desc: 'A cozy brown outfit with cream fur, a hood or headband with soft antlers and a red nose charm, holly and jingle bells, a green scarf, festive sword and shield to match.' },
    { id: 'sh_f_snow', price: 100, currency: 'star', look: 'f', name: 'Snow Doll Shield Maiden', th: 'สาวโล่ตุ๊กตาหิมะ', desc: 'A puffy white-and-ice-blue padded outfit, a knitted scarf in red, a little top hat or earmuffs, snowflake patterns, festive sword and shield to match.' },
    { id: 'sh_f_lunar', price: 100, currency: 'star', look: 'f', name: 'Lion Dance Shield Maiden', th: 'สาวโล่เชิดสิงโต', desc: 'A bright red-and-gold festive outfit with lion-dance motifs, a lion-head hood or headpiece with fur, gold coins and red lantern-shaped (not lit) charms, festive sword and shield to match.' },
    { id: 'sh_f_moon', price: 100, currency: 'star', look: 'f', name: 'Moon Rabbit Shield Maiden', th: 'สาวโล่กระต่ายจันทร์', desc: 'A white-and-soft-gold outfit with moon and cloud patterns, bunny-ear hood or hair ornament, a mooncake charm, festive sword and shield to match.' },
    { id: 'sh_f_love', price: 100, currency: 'star', look: 'f', name: 'Sweetheart Shield Maiden', th: 'สาวโล่หวานใจ', desc: 'A pink-and-white outfit with red hearts and ribbons, a rose pin, a heart-shaped accessory, festive sword and shield to match.' },
    { id: 'sh_f_summer', price: 100, currency: 'star', look: 'f', name: 'Beach Fest Shield Maiden', th: 'สาวโล่ซัมเมอร์', desc: 'A light tropical outfit (open shirt / sundress style but modest), flower lei, sun hat or sunglasses on the head, shells and starfish charms, sea-blue and coral colours, festive sword and shield to match.' },
    { id: 'sh_f_candy', price: 100, currency: 'star', look: 'f', name: 'Candy Carnival Shield Maiden', th: 'สาวโล่คาร์นิวัลขนมหวาน', desc: 'A pastel candy-striped outfit with lollipop and macaron details, a frosting-swirl hat or big bow, sprinkles patterns, festive sword and shield to match.' },
  ],
  // MyTeam Warlords SPEARMAN: base = White Horse Lancer (boy #3), look 'f' = Plum Blossom Spear (girl #1)
  spearman: [
    { id: 'default', name: 'SPEARMAN (White Horse Lancer)', desc: 'Silver-white armour over a sky-blue robe, white cape, silver spear with a white tassel.' },
    { id: 'f', name: 'SPEARMAN (Plum Blossom Spear)', desc: 'White tunic with red plum blossoms, red armoured vest, spear with a crimson tassel.' },
    // FANCY (festive) skins spearman_m 2026-11-01 (docs/skins_fancy/spearman_m_sheet.png): NOT on sale (onSale false, user 2026-11-01: not picked yet); art heroes/skins/spearman_<id>_0..3 + anim/spearman_<id>/walk_0..6 (assets/src/skins_fancy/anim_fancy.py + install_fancy.py)
    { id: 'sp_m_pumpkin', price: 100, currency: 'star', look: 'default', name: 'Pumpkin Lancer', th: 'ทวนกรฟักทอง', desc: 'An orange-and-black outfit with pumpkin patterns, a little jack-o-lantern hat or pumpkin hood, purple trim, small bats and candy charms, festive spear to match.' },
    { id: 'sp_m_vampire', price: 100, currency: 'star', look: 'default', name: 'Vampire Lancer', th: 'ทวนกรแวมไพร์', desc: 'A dark-purple and black outfit with a high-collar cape lined in red, bat-wing details, festive spear to match.' },
    { id: 'sp_m_santa', price: 100, currency: 'star', look: 'default', name: 'Santa Lancer', th: 'ทวนกรซานต้า', desc: 'A red velvet outfit with fluffy white fur trim, a Santa hat with a pompom, a black belt with a gold buckle, little bells, festive spear to match.' },
    { id: 'sp_m_reindeer', price: 100, currency: 'star', look: 'default', name: 'Reindeer Lancer', th: 'ทวนกรเรนเดียร์', desc: 'A cozy brown outfit with cream fur, a hood or headband with soft antlers and a red nose charm, holly and jingle bells, a green scarf, festive spear to match.' },
    { id: 'sp_m_snow', price: 100, currency: 'star', look: 'default', name: 'Snowman Lancer', th: 'ทวนกรตุ๊กตาหิมะ', desc: 'A puffy white-and-ice-blue padded outfit, a knitted scarf in red, a little top hat or earmuffs, snowflake patterns, festive spear to match.' },
    { id: 'sp_m_lunar', price: 100, currency: 'star', look: 'default', name: 'Lion Dance Lancer', th: 'ทวนกรเชิดสิงโต', desc: 'A bright red-and-gold festive outfit with lion-dance motifs, a lion-head hood or headpiece with fur, gold coins and red lantern-shaped (not lit) charms, festive spear to match.' },
    { id: 'sp_m_moon', price: 100, currency: 'star', look: 'default', name: 'Moon Rabbit Lancer', th: 'ทวนกรกระต่ายจันทร์', desc: 'A white-and-soft-gold outfit with moon and cloud patterns, bunny-ear hood or hair ornament, a mooncake charm, festive spear to match.' },
    { id: 'sp_m_love', price: 100, currency: 'star', look: 'default', name: 'Sweetheart Lancer', th: 'ทวนกรหวานใจ', desc: 'A pink-and-white outfit with red hearts and ribbons, a rose pin, a heart-shaped accessory, festive spear to match.' },
    { id: 'sp_m_summer', price: 100, currency: 'star', look: 'default', name: 'Beach Fest Lancer', th: 'ทวนกรซัมเมอร์', desc: 'A light tropical outfit (open shirt / sundress style but modest), flower lei, sun hat or sunglasses on the head, shells and starfish charms, sea-blue and coral colours, festive spear to match.' },
    { id: 'sp_m_candy', price: 100, currency: 'star', look: 'default', name: 'Candy Carnival Lancer', th: 'ทวนกรคาร์นิวัลขนมหวาน', desc: 'A pastel candy-striped outfit with lollipop and macaron details, a frosting-swirl hat or big bow, sprinkles patterns, festive spear to match.' },
    // FANCY (festive) skins spearman_f 2026-11-01 (docs/skins_fancy/spearman_f_sheet.png): NOT on sale (onSale false, user 2026-11-01: not picked yet); art heroes/skins/spearman_<id>_0..3 + anim/spearman_<id>/walk_0..6 (assets/src/skins_fancy/anim_fancy.py + install_fancy.py)
    { id: 'sp_f_pumpkin', price: 100, currency: 'star', look: 'f', name: 'Pumpkin Spear Maiden', th: 'สาวทวนฟักทอง', desc: 'An orange-and-black outfit with pumpkin patterns, a little jack-o-lantern hat or pumpkin hood, purple trim, small bats and candy charms, festive spear to match.' },
    { id: 'sp_f_witch', price: 100, currency: 'star', look: 'f', name: 'Witch Spear Maiden', th: 'สาวทวนแม่มด', desc: 'A dark-purple and black outfit with a high-collar cape lined in red, bat-wing details, a pointy witch hat with a moon pin, festive spear to match.' },
    { id: 'sp_f_santa', price: 100, currency: 'star', look: 'f', name: 'Santa Spear Maiden', th: 'สาวทวนซานต้า', desc: 'A red velvet outfit with fluffy white fur trim, a Santa hat with a pompom, a black belt with a gold buckle, little bells, festive spear to match.' },
    { id: 'sp_f_reindeer', price: 100, currency: 'star', look: 'f', name: 'Reindeer Spear Maiden', th: 'สาวทวนเรนเดียร์', desc: 'A cozy brown outfit with cream fur, a hood or headband with soft antlers and a red nose charm, holly and jingle bells, a green scarf, festive spear to match.' },
    { id: 'sp_f_snow', price: 100, currency: 'star', look: 'f', name: 'Snow Doll Spear Maiden', th: 'สาวทวนตุ๊กตาหิมะ', desc: 'A puffy white-and-ice-blue padded outfit, a knitted scarf in red, a little top hat or earmuffs, snowflake patterns, festive spear to match.' },
    { id: 'sp_f_lunar', price: 100, currency: 'star', look: 'f', name: 'Lion Dance Spear Maiden', th: 'สาวทวนเชิดสิงโต', desc: 'A bright red-and-gold festive outfit with lion-dance motifs, a lion-head hood or headpiece with fur, gold coins and red lantern-shaped (not lit) charms, festive spear to match.' },
    { id: 'sp_f_moon', price: 100, currency: 'star', look: 'f', name: 'Moon Rabbit Spear Maiden', th: 'สาวทวนกระต่ายจันทร์', desc: 'A white-and-soft-gold outfit with moon and cloud patterns, bunny-ear hood or hair ornament, a mooncake charm, festive spear to match.' },
    { id: 'sp_f_love', price: 100, currency: 'star', look: 'f', name: 'Sweetheart Spear Maiden', th: 'สาวทวนหวานใจ', desc: 'A pink-and-white outfit with red hearts and ribbons, a rose pin, a heart-shaped accessory, festive spear to match.' },
    { id: 'sp_f_summer', price: 100, currency: 'star', look: 'f', name: 'Beach Fest Spear Maiden', th: 'สาวทวนซัมเมอร์', desc: 'A light tropical outfit (open shirt / sundress style but modest), flower lei, sun hat or sunglasses on the head, shells and starfish charms, sea-blue and coral colours, festive spear to match.' },
    { id: 'sp_f_candy', price: 100, currency: 'star', look: 'f', name: 'Candy Carnival Spear Maiden', th: 'สาวทวนคาร์นิวัลขนมหวาน', desc: 'A pastel candy-striped outfit with lollipop and macaron details, a frosting-swirl hat or big bow, sprinkles patterns, festive spear to match.' },
  ],
  // MyTeam Warlords BOMBER: base = Firecracker Kid (round 1 #1), look 'f' = Spark Peony (round 1 #6)
  bomber: [
    { id: 'default', name: 'BOMBER (Firecracker Kid)', desc: 'Red padded jacket, firecracker bandolier, round black bombs.' },
    { id: 'f', name: 'BOMBER (Spark Peony)', desc: 'Red peony qipao tunic, twin hair buns, red flower bombs.' },
    // FANCY (festive) skins bomber_m 2026-11-01 (docs/skins_fancy/bomber_m_sheet.png): NOT on sale (onSale false, user 2026-11-01: not picked yet); art heroes/skins/bomber_<id>_0..3 + anim/bomber_<id>/walk_0..6 (assets/src/skins_fancy/anim_fancy.py + install_fancy.py)
    { id: 'bo_m_pumpkin', price: 100, currency: 'star', look: 'default', name: 'Pumpkin Bomber', th: 'มือระเบิดฟักทอง', desc: 'An orange-and-black outfit with pumpkin patterns, a little jack-o-lantern hat or pumpkin hood, purple trim, small bats and candy charms, festive bombs to match.' },
    { id: 'bo_m_vampire', price: 100, currency: 'star', look: 'default', name: 'Vampire Bomber', th: 'มือระเบิดแวมไพร์', desc: 'A dark-purple and black outfit with a high-collar cape lined in red, bat-wing details, festive bombs to match.' },
    { id: 'bo_m_santa', price: 100, currency: 'star', look: 'default', name: 'Santa Bomber', th: 'มือระเบิดซานต้า', desc: 'A red velvet outfit with fluffy white fur trim, a Santa hat with a pompom, a black belt with a gold buckle, little bells, festive bombs to match.' },
    { id: 'bo_m_reindeer', price: 100, currency: 'star', look: 'default', name: 'Reindeer Bomber', th: 'มือระเบิดเรนเดียร์', desc: 'A cozy brown outfit with cream fur, a hood or headband with soft antlers and a red nose charm, holly and jingle bells, a green scarf, festive bombs to match.' },
    { id: 'bo_m_snow', price: 100, currency: 'star', look: 'default', name: 'Snowman Bomber', th: 'มือระเบิดตุ๊กตาหิมะ', desc: 'A puffy white-and-ice-blue padded outfit, a knitted scarf in red, a little top hat or earmuffs, snowflake patterns, festive bombs to match.' },
    { id: 'bo_m_lunar', price: 100, currency: 'star', look: 'default', name: 'Lion Dance Bomber', th: 'มือระเบิดเชิดสิงโต', desc: 'A bright red-and-gold festive outfit with lion-dance motifs, a lion-head hood or headpiece with fur, gold coins and red lantern-shaped (not lit) charms, festive bombs to match.' },
    { id: 'bo_m_moon', price: 100, currency: 'star', look: 'default', name: 'Moon Rabbit Bomber', th: 'มือระเบิดกระต่ายจันทร์', desc: 'A white-and-soft-gold outfit with moon and cloud patterns, bunny-ear hood or hair ornament, a mooncake charm, festive bombs to match.' },
    { id: 'bo_m_love', price: 100, currency: 'star', look: 'default', name: 'Sweetheart Bomber', th: 'มือระเบิดหวานใจ', desc: 'A pink-and-white outfit with red hearts and ribbons, a rose pin, a heart-shaped accessory, festive bombs to match.' },
    { id: 'bo_m_summer', price: 100, currency: 'star', look: 'default', name: 'Beach Fest Bomber', th: 'มือระเบิดซัมเมอร์', desc: 'A light tropical outfit (open shirt / sundress style but modest), flower lei, sun hat or sunglasses on the head, shells and starfish charms, sea-blue and coral colours, festive bombs to match.' },
    { id: 'bo_m_candy', price: 100, currency: 'star', look: 'default', name: 'Candy Carnival Bomber', th: 'มือระเบิดคาร์นิวัลขนมหวาน', desc: 'A pastel candy-striped outfit with lollipop and macaron details, a frosting-swirl hat or big bow, sprinkles patterns, festive bombs to match.' },
    // FANCY (festive) skins bomber_f 2026-11-01 (docs/skins_fancy/bomber_f_sheet.png): NOT on sale (onSale false, user 2026-11-01: not picked yet); art heroes/skins/bomber_<id>_0..3 + anim/bomber_<id>/walk_0..6 (assets/src/skins_fancy/anim_fancy.py + install_fancy.py)
    { id: 'bo_f_pumpkin', price: 100, currency: 'star', look: 'f', name: 'Pumpkin Bomber', th: 'สาวมือระเบิดฟักทอง', desc: 'An orange-and-black outfit with pumpkin patterns, a little jack-o-lantern hat or pumpkin hood, purple trim, small bats and candy charms, festive bombs to match.' },
    { id: 'bo_f_witch', price: 100, currency: 'star', look: 'f', name: 'Witch Bomber', th: 'แม่มดมือระเบิด', desc: 'A dark-purple and black outfit with a high-collar cape lined in red, bat-wing details, a pointy witch hat with a moon pin, festive bombs to match.' },
    { id: 'bo_f_santa', price: 100, currency: 'star', look: 'f', name: 'Santa Bomber', th: 'สาวมือระเบิดซานต้า', desc: 'A red velvet outfit with fluffy white fur trim, a Santa hat with a pompom, a black belt with a gold buckle, little bells, festive bombs to match.' },
    { id: 'bo_f_reindeer', price: 100, currency: 'star', look: 'f', name: 'Reindeer Bomber', th: 'สาวมือระเบิดเรนเดียร์', desc: 'A cozy brown outfit with cream fur, a hood or headband with soft antlers and a red nose charm, holly and jingle bells, a green scarf, festive bombs to match.' },
    { id: 'bo_f_snow', price: 100, currency: 'star', look: 'f', name: 'Snow Doll Bomber', th: 'สาวมือระเบิดตุ๊กตาหิมะ', desc: 'A puffy white-and-ice-blue padded outfit, a knitted scarf in red, a little top hat or earmuffs, snowflake patterns, festive bombs to match.' },
    { id: 'bo_f_lunar', price: 100, currency: 'star', look: 'f', name: 'Lion Dance Bomber', th: 'สาวมือระเบิดเชิดสิงโต', desc: 'A bright red-and-gold festive outfit with lion-dance motifs, a lion-head hood or headpiece with fur, gold coins and red lantern-shaped (not lit) charms, festive bombs to match.' },
    { id: 'bo_f_moon', price: 100, currency: 'star', look: 'f', name: 'Moon Rabbit Bomber', th: 'สาวมือระเบิดกระต่ายจันทร์', desc: 'A white-and-soft-gold outfit with moon and cloud patterns, bunny-ear hood or hair ornament, a mooncake charm, festive bombs to match.' },
    { id: 'bo_f_love', price: 100, currency: 'star', look: 'f', name: 'Sweetheart Bomber', th: 'สาวมือระเบิดหวานใจ', desc: 'A pink-and-white outfit with red hearts and ribbons, a rose pin, a heart-shaped accessory, festive bombs to match.' },
    { id: 'bo_f_summer', price: 100, currency: 'star', look: 'f', name: 'Beach Fest Bomber', th: 'สาวมือระเบิดซัมเมอร์', desc: 'A light tropical outfit (open shirt / sundress style but modest), flower lei, sun hat or sunglasses on the head, shells and starfish charms, sea-blue and coral colours, festive bombs to match.' },
    { id: 'bo_f_candy', price: 100, currency: 'star', look: 'f', name: 'Candy Carnival Bomber', th: 'สาวมือระเบิดคาร์นิวัลขนมหวาน', desc: 'A pastel candy-striped outfit with lollipop and macaron details, a frosting-swirl hat or big bow, sprinkles patterns, festive bombs to match.' },
  ],
  // MyTeam Warlords GUNNER: base = Moon Shadow (round 2 M6), look 'f' = Twin Peony (round 2 F1)
  gunner: [
    { id: 'default', name: 'GUNNER (Moon Shadow)', desc: 'Black high-collar suit with silver moons, twin silver-crescent flintlock pistols.' },
    { id: 'f', name: 'GUNNER (Twin Peony)', desc: 'Black peony qipao tunic, twin golden flintlock pistols.' },
    // FANCY (festive) skins gunner_m 2026-11-01 (docs/skins_fancy/gunner_m_sheet.png): NOT on sale (onSale false, user 2026-11-01: not picked yet); art heroes/skins/gunner_<id>_0..3 + anim/gunner_<id>/walk_0..6 (assets/src/skins_fancy/anim_fancy.py + install_fancy.py)
    { id: 'gu_m_pumpkin', price: 100, currency: 'star', look: 'default', name: 'Pumpkin Gunslinger', th: 'มือปืนฟักทอง', desc: 'An orange-and-black outfit with pumpkin patterns, a little jack-o-lantern hat or pumpkin hood, purple trim, small bats and candy charms, festive guns to match.' },
    { id: 'gu_m_vampire', price: 100, currency: 'star', look: 'default', name: 'Vampire Gunslinger', th: 'มือปืนแวมไพร์', desc: 'A dark-purple and black outfit with a high-collar cape lined in red, bat-wing details, festive guns to match.' },
    { id: 'gu_m_santa', price: 100, currency: 'star', look: 'default', name: 'Santa Gunslinger', th: 'มือปืนซานต้า', desc: 'A red velvet outfit with fluffy white fur trim, a Santa hat with a pompom, a black belt with a gold buckle, little bells, festive guns to match.' },
    { id: 'gu_m_reindeer', price: 100, currency: 'star', look: 'default', name: 'Reindeer Gunslinger', th: 'มือปืนเรนเดียร์', desc: 'A cozy brown outfit with cream fur, a hood or headband with soft antlers and a red nose charm, holly and jingle bells, a green scarf, festive guns to match.' },
    { id: 'gu_m_snow', price: 100, currency: 'star', look: 'default', name: 'Snowman Gunslinger', th: 'มือปืนตุ๊กตาหิมะ', desc: 'A puffy white-and-ice-blue padded outfit, a knitted scarf in red, a little top hat or earmuffs, snowflake patterns, festive guns to match.' },
    { id: 'gu_m_lunar', price: 100, currency: 'star', look: 'default', name: 'Lion Dance Gunslinger', th: 'มือปืนเชิดสิงโต', desc: 'A bright red-and-gold festive outfit with lion-dance motifs, a lion-head hood or headpiece with fur, gold coins and red lantern-shaped (not lit) charms, festive guns to match.' },
    { id: 'gu_m_moon', price: 100, currency: 'star', look: 'default', name: 'Moon Rabbit Gunslinger', th: 'มือปืนกระต่ายจันทร์', desc: 'A white-and-soft-gold outfit with moon and cloud patterns, bunny-ear hood or hair ornament, a mooncake charm, festive guns to match.' },
    { id: 'gu_m_love', price: 100, currency: 'star', look: 'default', name: 'Sweetheart Gunslinger', th: 'มือปืนหวานใจ', desc: 'A pink-and-white outfit with red hearts and ribbons, a rose pin, a heart-shaped accessory, festive guns to match.' },
    { id: 'gu_m_summer', price: 100, currency: 'star', look: 'default', name: 'Beach Fest Gunslinger', th: 'มือปืนซัมเมอร์', desc: 'A light tropical outfit (open shirt / sundress style but modest), flower lei, sun hat or sunglasses on the head, shells and starfish charms, sea-blue and coral colours, festive guns to match.' },
    { id: 'gu_m_candy', price: 100, currency: 'star', look: 'default', name: 'Candy Carnival Gunslinger', th: 'มือปืนคาร์นิวัลขนมหวาน', desc: 'A pastel candy-striped outfit with lollipop and macaron details, a frosting-swirl hat or big bow, sprinkles patterns, festive guns to match.' },
    // FANCY (festive) skins gunner_f 2026-11-01 (docs/skins_fancy/gunner_f_sheet.png): NOT on sale (onSale false, user 2026-11-01: not picked yet); art heroes/skins/gunner_<id>_0..3 + anim/gunner_<id>/walk_0..6 (assets/src/skins_fancy/anim_fancy.py + install_fancy.py)
    { id: 'gu_f_pumpkin', price: 100, currency: 'star', look: 'f', name: 'Pumpkin Gunner', th: 'สาวมือปืนฟักทอง', desc: 'An orange-and-black outfit with pumpkin patterns, a little jack-o-lantern hat or pumpkin hood, purple trim, small bats and candy charms, festive guns to match.' },
    { id: 'gu_f_witch', price: 100, currency: 'star', look: 'f', name: 'Witch Gunner', th: 'แม่มดมือปืน', desc: 'A dark-purple and black outfit with a high-collar cape lined in red, bat-wing details, a pointy witch hat with a moon pin, festive guns to match.' },
    { id: 'gu_f_santa', price: 100, currency: 'star', look: 'f', name: 'Santa Gunner', th: 'สาวมือปืนซานต้า', desc: 'A red velvet outfit with fluffy white fur trim, a Santa hat with a pompom, a black belt with a gold buckle, little bells, festive guns to match.' },
    { id: 'gu_f_reindeer', price: 100, currency: 'star', look: 'f', name: 'Reindeer Gunner', th: 'สาวมือปืนเรนเดียร์', desc: 'A cozy brown outfit with cream fur, a hood or headband with soft antlers and a red nose charm, holly and jingle bells, a green scarf, festive guns to match.' },
    { id: 'gu_f_snow', price: 100, currency: 'star', look: 'f', name: 'Snow Doll Gunner', th: 'สาวมือปืนตุ๊กตาหิมะ', desc: 'A puffy white-and-ice-blue padded outfit, a knitted scarf in red, a little top hat or earmuffs, snowflake patterns, festive guns to match.' },
    { id: 'gu_f_lunar', price: 100, currency: 'star', look: 'f', name: 'Lion Dance Gunner', th: 'สาวมือปืนเชิดสิงโต', desc: 'A bright red-and-gold festive outfit with lion-dance motifs, a lion-head hood or headpiece with fur, gold coins and red lantern-shaped (not lit) charms, festive guns to match.' },
    { id: 'gu_f_moon', price: 100, currency: 'star', look: 'f', name: 'Moon Rabbit Gunner', th: 'สาวมือปืนกระต่ายจันทร์', desc: 'A white-and-soft-gold outfit with moon and cloud patterns, bunny-ear hood or hair ornament, a mooncake charm, festive guns to match.' },
    { id: 'gu_f_love', price: 100, currency: 'star', look: 'f', name: 'Sweetheart Gunner', th: 'สาวมือปืนหวานใจ', desc: 'A pink-and-white outfit with red hearts and ribbons, a rose pin, a heart-shaped accessory, festive guns to match.' },
    { id: 'gu_f_summer', price: 100, currency: 'star', look: 'f', name: 'Beach Fest Gunner', th: 'สาวมือปืนซัมเมอร์', desc: 'A light tropical outfit (open shirt / sundress style but modest), flower lei, sun hat or sunglasses on the head, shells and starfish charms, sea-blue and coral colours, festive guns to match.' },
    { id: 'gu_f_candy', price: 100, currency: 'star', look: 'f', name: 'Candy Carnival Gunner', th: 'สาวมือปืนคาร์นิวัลขนมหวาน', desc: 'A pastel candy-striped outfit with lollipop and macaron details, a frosting-swirl hat or big bow, sprinkles patterns, festive guns to match.' },
  ],
  archer: [
    { id: 'default', name: 'Jade Arrow', th: 'ศรหยก', desc: 'Jade-green tunic with gold trim, jade bow with gold tips, green quiver (male pick bow_m #2).' },
    { id: 'f', name: 'Bamboo Archer', th: 'นักธนูไผ่', desc: 'Sage-green hair, green and gold tunic, bamboo bow (female pick bow_f #6, 2026-10-23; was the JOB 11 huntress).' },
    // ARCHER costumes (user picks 2026-10-21, assets/src/costumes/archer/full): ONE hero id for the boy and the girl, so
    // every costume names its LOOK (data/costumes.js costumeLook): look 'default' = the antler-hood boy, look 'f' = the
    // huntress girl. A costume is worn only with its look; the girl costumes replace the 'f' look art. Shop stock, regular
    // price. Art heroes/skins/archer_<id>_0..3 + 7-frame walk anim/archer_<id>/walk_0..6 (SET_TUNE), eye line data/eyes.js.
    { id: 'm_ranger', look: 'default', name: 'Greenwood Ranger', th: 'พรานป่าเขียว', desc: 'Moss-green tunic and shoulder cape with a leaf clasp, wide-brim ranger hat with oak leaves.' },
    { id: 'm_wolf', look: 'default', name: 'Snow Wolf Hunter', th: 'นักล่าหมาป่าหิมะ', desc: 'White and grey fur parka with a bone toggle, wolf-pelt hood with pointed ears.' },
    { id: 'm_festival', look: 'default', name: 'Festival Champion', th: 'แชมป์ธนูงานเทศกาล', desc: 'Red and white festival tunic with a gold winner sash and medal, feathered red cap.' },
    { id: 'm_owl', look: 'default', name: 'Night Owl Stalker', th: 'นักล่าเงานกฮูก', desc: 'Indigo cloak with silver feather trim, owl-head hood with ear tufts.' },
    { id: 'm_bamboo', look: 'default', name: 'Bamboo Wanderer', th: 'นักธนูป่าไผ่', desc: 'Jade and ivory wrap tunic with a green sash, wide conical straw hat.' },
    { id: 'm_mushroom', look: 'default', name: 'Mushroom Forest Scout', th: 'หน่วยสอดแนมป่าเห็ด', desc: 'Earthy vest with mushroom buttons and a moss neckerchief, big red spotted mushroom-cap hat.' },
    { id: 'f_blossom', look: 'f', name: 'Blossom Archer', th: 'นักธนูบุปผา', desc: 'Pink and white petal-layered dress with a leaf belt, flower crown of roses.' },
    { id: 'f_snow', look: 'f', name: 'Snowfield Huntress', th: 'นางพรานทุ่งหิมะ', desc: 'Ice-blue fur-trimmed coat dress, knit leg warmers, snowflake beanie with a pompom.' },
    { id: 'f_sunflower', look: 'f', name: 'Sunflower Archer', th: 'นักธนูทานตะวัน', desc: 'Sunshine-yellow dress with a leaf-green bodice, straw sunhat with a big sunflower.' },
    { id: 'f_royal', look: 'f', name: 'Royal Hunt Lady', th: 'นางพรานราชสำนัก', desc: 'Burgundy riding jacket with a lace jabot, short skirt, tilted riding hat with a cream feather.' },
    { id: 'f_desert', look: 'f', name: 'Desert Rose Archer', th: 'นักธนูกุหลาบทะเลทราย', desc: 'Sand wrap tunic with teal and gold trim, teal head scarf with gold coins.' },
    { id: 'f_berry', look: 'f', name: 'Berry Hood Archer', th: 'นักธนูฮู้ดเบอร์รี่', desc: 'Red hooded capelet with a strawberry, red gingham dress, berry basket.' },
    { id: 'f_jungle', look: 'f', name: 'Jungle Explorer', th: 'นักสำรวจป่าดิบ', desc: 'Khaki explorer shirt dress with a green neckerchief, pith helmet with a monstera leaf.' },
    { id: 'f_phoenix', look: 'f', name: 'Phoenix Feather Archer', th: 'นักธนูขนนกฟีนิกซ์', desc: 'Red and gold feather-layered dress, gold crest of fiery feathers in the hair.' },
    // FANCY (festive) skins archer_m 2026-11-01 (docs/skins_fancy/archer_m_sheet.png): NOT on sale (onSale false, user 2026-11-01: not picked yet); art heroes/skins/archer_<id>_0..3 + anim/archer_<id>/walk_0..6 (assets/src/skins_fancy/anim_fancy.py + install_fancy.py)
    { id: 'ar_m_pumpkin', price: 100, currency: 'star', look: 'default', name: 'Pumpkin Archer', th: 'นักธนูฟักทอง', desc: 'An orange-and-black outfit with pumpkin patterns, a little jack-o-lantern hat or pumpkin hood, purple trim, small bats and candy charms, festive bow to match.' },
    { id: 'ar_m_vampire', price: 100, currency: 'star', look: 'default', name: 'Vampire Archer', th: 'นักธนูแวมไพร์', desc: 'A dark-purple and black outfit with a high-collar cape lined in red, bat-wing details, festive bow to match.' },
    { id: 'ar_m_santa', price: 100, currency: 'star', look: 'default', name: 'Santa Archer', th: 'นักธนูซานต้า', desc: 'A red velvet outfit with fluffy white fur trim, a Santa hat with a pompom, a black belt with a gold buckle, little bells, festive bow to match.' },
    { id: 'ar_m_reindeer', price: 100, currency: 'star', look: 'default', name: 'Reindeer Archer', th: 'นักธนูเรนเดียร์', desc: 'A cozy brown outfit with cream fur, a hood or headband with soft antlers and a red nose charm, holly and jingle bells, a green scarf, festive bow to match.' },
    { id: 'ar_m_snow', price: 100, currency: 'star', look: 'default', name: 'Snowman Archer', th: 'นักธนูตุ๊กตาหิมะ', desc: 'A puffy white-and-ice-blue padded outfit, a knitted scarf in red, a little top hat or earmuffs, snowflake patterns, festive bow to match.' },
    { id: 'ar_m_lunar', price: 100, currency: 'star', look: 'default', name: 'Lion Dance Archer', th: 'นักธนูเชิดสิงโต', desc: 'A bright red-and-gold festive outfit with lion-dance motifs, a lion-head hood or headpiece with fur, gold coins and red lantern-shaped (not lit) charms, festive bow to match.' },
    { id: 'ar_m_moon', price: 100, currency: 'star', look: 'default', name: 'Moon Rabbit Archer', th: 'นักธนูกระต่ายจันทร์', desc: 'A white-and-soft-gold outfit with moon and cloud patterns, bunny-ear hood or hair ornament, a mooncake charm, festive bow to match.' },
    { id: 'ar_m_love', price: 100, currency: 'star', look: 'default', name: 'Sweetheart Archer', th: 'นักธนูหวานใจ', desc: 'A pink-and-white outfit with red hearts and ribbons, a rose pin, a heart-shaped accessory, festive bow to match.' },
    { id: 'ar_m_summer', price: 100, currency: 'star', look: 'default', name: 'Beach Fest Archer', th: 'นักธนูซัมเมอร์', desc: 'A light tropical outfit (open shirt / sundress style but modest), flower lei, sun hat or sunglasses on the head, shells and starfish charms, sea-blue and coral colours, festive bow to match.' },
    { id: 'ar_m_candy', price: 100, currency: 'star', look: 'default', name: 'Candy Carnival Archer', th: 'นักธนูคาร์นิวัลขนมหวาน', desc: 'A pastel candy-striped outfit with lollipop and macaron details, a frosting-swirl hat or big bow, sprinkles patterns, festive bow to match.' },
    // FANCY (festive) skins archer_f 2026-11-01 (docs/skins_fancy/archer_f_sheet.png): NOT on sale (onSale false, user 2026-11-01: not picked yet); art heroes/skins/archer_<id>_0..3 + anim/archer_<id>/walk_0..6 (assets/src/skins_fancy/anim_fancy.py + install_fancy.py)
    { id: 'ar_f_pumpkin', price: 100, currency: 'star', look: 'f', name: 'Pumpkin Huntress', th: 'นางพรานฟักทอง', desc: 'An orange-and-black outfit with pumpkin patterns, a little jack-o-lantern hat or pumpkin hood, purple trim, small bats and candy charms, festive bow to match.' },
    { id: 'ar_f_witch', price: 100, currency: 'star', look: 'f', name: 'Witch Archer', th: 'แม่มดนักธนู', desc: 'A dark-purple and black outfit with a high-collar cape lined in red, bat-wing details, a pointy witch hat with a moon pin, festive bow to match.' },
    { id: 'ar_f_santa', price: 100, currency: 'star', look: 'f', name: 'Santa Huntress', th: 'นางพรานซานต้า', desc: 'A red velvet outfit with fluffy white fur trim, a Santa hat with a pompom, a black belt with a gold buckle, little bells, festive bow to match.' },
    { id: 'ar_f_reindeer', price: 100, currency: 'star', look: 'f', name: 'Reindeer Huntress', th: 'นางพรานเรนเดียร์', desc: 'A cozy brown outfit with cream fur, a hood or headband with soft antlers and a red nose charm, holly and jingle bells, a green scarf, festive bow to match.' },
    { id: 'ar_f_snow', price: 100, currency: 'star', look: 'f', name: 'Snow Doll Archer', th: 'สาวนักธนูตุ๊กตาหิมะ', desc: 'A puffy white-and-ice-blue padded outfit, a knitted scarf in red, a little top hat or earmuffs, snowflake patterns, festive bow to match.' },
    { id: 'ar_f_lunar', price: 100, currency: 'star', look: 'f', name: 'Lion Dance Archer', th: 'สาวนักธนูเชิดสิงโต', desc: 'A bright red-and-gold festive outfit with lion-dance motifs, a lion-head hood or headpiece with fur, gold coins and red lantern-shaped (not lit) charms, festive bow to match.' },
    { id: 'ar_f_moon', price: 100, currency: 'star', look: 'f', name: 'Moon Rabbit Archer', th: 'สาวนักธนูกระต่ายจันทร์', desc: 'A white-and-soft-gold outfit with moon and cloud patterns, bunny-ear hood or hair ornament, a mooncake charm, festive bow to match.' },
    { id: 'ar_f_love', price: 100, currency: 'star', look: 'f', name: 'Sweetheart Archer', th: 'สาวนักธนูหวานใจ', desc: 'A pink-and-white outfit with red hearts and ribbons, a rose pin, a heart-shaped accessory, festive bow to match.' },
    { id: 'ar_f_summer', price: 100, currency: 'star', look: 'f', name: 'Beach Fest Huntress', th: 'นางพรานซัมเมอร์', desc: 'A light tropical outfit (open shirt / sundress style but modest), flower lei, sun hat or sunglasses on the head, shells and starfish charms, sea-blue and coral colours, festive bow to match.' },
    { id: 'ar_f_candy', price: 100, currency: 'star', look: 'f', name: 'Candy Carnival Archer', th: 'สาวนักธนูคาร์นิวัลขนมหวาน', desc: 'A pastel candy-striped outfit with lollipop and macaron details, a frosting-swirl hat or big bow, sprinkles patterns, festive bow to match.' },
  ],
  thief: [
    { id: 'default', name: 'Crow Thief', th: 'โจรอีกา', desc: 'Grey hair in a topknot, black feather-trimmed short cape over a grey cross-collar top, twin daggers (male pick thief2_m #7, 2026-10-23; was the JOB 3 hooded sneak, backups/women6_install_2026-10-23).' },
    { id: 'f', name: 'Ink Shadow', th: 'เงาหมึก', desc: 'White ponytail, ink-splashed scarf and robe, twin daggers (female pick thief_f #9, 2026-10-23; was the JOB 12E cat cap).' },
    // THIEF costumes (user picks 2026-10-21, assets/src/costumes/thief/full): ONE hero id for the boy and the girl, so
    // every costume names its LOOK (data/costumes.js costumeLook): look 'default' = the hooded boy, look 'f' = the cat-cap
    // girl (her costumes drop the cap and goggles). Shop stock, regular price. Art heroes/skins/thief_<id>_0..3 + 7-frame
    // walk anim/thief_<id>/walk_0..6 (SET_TUNE), eye line data/eyes.js.
    { id: 'thief_m_prowler', look: 'default', name: 'Night Prowler', th: 'จอมโจรรัตติกาล', desc: 'Midnight-navy buckled jacket and grey scarf, pointed navy hood with a silver crescent-moon clasp.' },
    { id: 'thief_m_skypirate', look: 'default', name: 'Sky Pirate', th: 'โจรสลัดเวหา', desc: 'Teal tailcoat with gold buttons, ruffled shirt and crossbelt, brown tricorn with a white feather.' },
    { id: 'thief_m_snowfox', look: 'default', name: 'Snow Fox Thief', th: 'โจรจิ้งจอกหิมะ', desc: 'Ice-blue padded coat with white fur trim, white fur hat with pointed fox ears.' },
    { id: 'thief_m_phantom', look: 'default', name: 'Phantom Gentleman', th: 'จอมโจรสุภาพบุรุษ', desc: 'Black tailcoat with a red vest and red-lined cape, small top hat with a mask ornament.' },
    { id: 'thief_m_circus', look: 'default', name: 'Circus Acrobat', th: 'นักกายกรรมละครสัตว์', desc: 'Red and gold diamond vest, striped trousers, two-pointed harlequin cap with gold bells.' },
    { id: 'thief_f_moon', look: 'f', name: 'Moonlight Burglar', th: 'จอมโจรแสงจันทร์', desc: 'Midnight-navy star-button jacket and short skirt, navy hood with a silver crescent-moon clasp.' },
    { id: 'thief_f_captain', look: 'f', name: 'Sky Pirate Captain', th: 'กัปตันโจรสลัดเวหา', desc: 'Red gold-trimmed captain coat over a frilly blouse, black tricorn with a curled red feather.' },
    { id: 'thief_f_masque', look: 'f', name: 'Masquerade Phantom', th: 'สาวลึกลับงานหน้ากาก', desc: 'Violet ruffled tail-coat with gold trim, black frilly skirt, tilted mini top hat with a mask ornament.' },
    { id: 'thief_f_bunny', look: 'f', name: 'Snow Bunny Thief', th: 'โจรกระต่ายหิมะ', desc: 'Ice-blue fur-trimmed coat with a pom-pom, white fur bonnet hood with long rabbit ears.' },
    { id: 'thief_f_circus', look: 'f', name: 'Circus Acrobat', th: 'นักกายกรรมสาว', desc: 'Teal and gold diamond acrobat top, ruffled skirt, striped stockings, big red bow with a gold star.' },
    { id: 'thief_f_shadow', look: 'f', name: 'Shadow Dancer', th: 'นักระบำเงา', desc: 'Black wrap top with a crimson sash and flowing scarf, headband with long crimson ribbon tails.' },
    { id: 'thief_f_candy', look: 'f', name: 'Candy Trickster', th: 'จอมแสบขนมหวาน', desc: 'Strawberry-pink striped candy-button jacket, pink ruffled skirt, pink beret with a lollipop pin.' },
    // FANCY (festive) skins 2026-10-31 (docs/skins_fancy/thief_<g>_sheet.png): ON SALE in Pip's shop, 100 Star Tokens (user 2026-11-01 "ร้านค้า pip ปรับราคากลับมาเท่าเดิม"; was free 0 for a while). Boy = look 'default',
    // girl = look 'f'. Art heroes/skins/thief_<id>_0..3 + 7-frame walk anim/thief_<id>/walk_0..6 (SET_TUNE), eye line EYE_K;
    // made by assets/src/skins_fancy/anim_fancy.py + install_fancy.py thief_<g>.
    { id: 'th_m_pumpkin', price: 100, currency: 'star', look: 'default', name: 'Pumpkin Rogue', th: 'โจรฟักทอง', desc: 'Orange-and-black pumpkin-print robe with a bat-wing cape and purple trim, jack-o-lantern hair ornament, pumpkin-charm daggers.' },
    { id: 'th_m_vampire', price: 100, currency: 'star', look: 'default', name: 'Vampire Shadow', th: 'เงาแวมไพร์', desc: 'Black-and-crimson vampire coat with a high-collar red-lined cape and white cravat, ruby daggers.' },
    { id: 'th_m_santa', price: 100, currency: 'star', look: 'default', name: 'Santa Sneak', th: 'โจรซานต้า', desc: 'Red velvet robe with white fur and gold snowflakes, Santa hat, holly-and-bell daggers.' },
    { id: 'th_m_reindeer', price: 100, currency: 'star', look: 'default', name: 'Reindeer Prowler', th: 'โจรเรนเดียร์', desc: 'Brown fur-trimmed coat with a green scarf and jingle bells, antler headband with holly.' },
    { id: 'th_m_snow', price: 100, currency: 'star', look: 'default', name: 'Snowman Thief', th: 'โจรตุ๊กตาหิมะ', desc: 'Puffy white-and-ice-blue snowflake coat, red knitted scarf, earmuffs, ice-crystal daggers.' },
    { id: 'th_m_lunar', price: 100, currency: 'star', look: 'default', name: 'Lion Dance Rogue', th: 'โจรเชิดสิงโต', desc: 'Red-and-gold Lunar New Year robe with fur trim and gold coins, lion-dance headpiece, red-tasselled daggers.' },
    { id: 'th_m_moon', price: 100, currency: 'star', look: 'default', name: 'Moon Rabbit Thief', th: 'โจรกระต่ายจันทร์', desc: 'Cream-and-gold cloud-pattern robe, bunny-ear hair ornament with a crescent moon, mooncake charm.' },
    { id: 'th_m_love', price: 100, currency: 'star', look: 'default', name: 'Sweetheart Thief', th: 'จอมโจรหัวใจ', desc: 'Pink-and-white heart robe with a red sash and rose pin, heart hair bow, heart-guard daggers.' },
    { id: 'th_m_summer', price: 100, currency: 'star', look: 'default', name: 'Beach Fest Rogue', th: 'โจรซัมเมอร์ชายหาด', desc: 'Sea-blue flower shirt with a lei, coral shorts and sandals, sunglasses and a hibiscus in the hair, shell-charm daggers.' },
    { id: 'th_m_candy', price: 100, currency: 'star', look: 'default', name: 'Candy Trickster', th: 'จอมแสบขนมหวาน', desc: 'Pastel candy-striped robe with macaron and lollipop charms, big candy bow in the hair.' },
    { id: 'th_f_pumpkin', price: 100, currency: 'star', look: 'f', name: 'Pumpkin Rogue', th: 'สาวโจรฟักทอง', desc: 'Orange-and-purple pumpkin-print robe with a tattered cape, little pumpkin hat with a bat, pumpkin daggers.' },
    { id: 'th_f_witch', price: 100, currency: 'star', look: 'f', name: 'Witch Shadow', th: 'แม่มดเงา', desc: 'Black-and-purple witch robe with a bat-wing cape, wide pointy witch hat with a gold moon.' },
    { id: 'th_f_santa', price: 100, currency: 'star', look: 'f', name: 'Santa Sneak', th: 'สาวโจรซานต้า', desc: 'Red velvet coat dress with white fur and bells, Santa hat with holly, red boots.' },
    { id: 'th_f_reindeer', price: 100, currency: 'star', look: 'f', name: 'Reindeer Prowler', th: 'สาวโจรเรนเดียร์', desc: 'Brown fur-trimmed coat with a green scarf, holly and bells, little antler headband.' },
    { id: 'th_f_snow', price: 100, currency: 'star', look: 'f', name: 'Snow Doll Thief', th: 'สาวโจรตุ๊กตาหิมะ', desc: 'White-and-ice-blue snow coat with a red scarf, tiny top hat with a snowflake, ice-blue daggers.' },
    { id: 'th_f_lunar', price: 100, currency: 'star', look: 'f', name: 'Lion Dance Rogue', th: 'สาวโจรเชิดสิงโต', desc: 'Red-and-gold Lunar New Year robe with fur trim, lion-dance headpiece with gold coins.' },
    { id: 'th_f_moon', price: 100, currency: 'star', look: 'f', name: 'Moon Rabbit Thief', th: 'สาวโจรกระต่ายจันทร์', desc: 'Cream-and-gold cloud-pattern robe and scarf, bunny-ear hair ornament with a crescent moon.' },
    { id: 'th_f_love', price: 100, currency: 'star', look: 'f', name: 'Sweetheart Thief', th: 'จอมโจรสาวหัวใจ', desc: 'Pink heart-print robe with red ribbons and a rose, heart hair bow, heart daggers, pink boots.' },
    { id: 'th_f_summer', price: 100, currency: 'star', look: 'f', name: 'Beach Fest Rogue', th: 'สาวโจรซัมเมอร์', desc: 'Sea-blue flower robe with a lei, sandals, sunglasses and a hibiscus in the hair, shell charms.' },
    { id: 'th_f_candy', price: 100, currency: 'star', look: 'f', name: 'Candy Trickster', th: 'สาวจอมแสบขนมหวาน', desc: 'Pastel candy-striped robe and scarf with macaron charms, big candy bow in the hair.' },
  ],
  swordman: [
    { id: 'default', name: 'Iron Wolf Blade', th: 'ดาบใหญ่หมาป่าเหล็ก', desc: 'Grey wolf-fur mantle over dark iron armour, huge iron sword with a wolf-head guard (male pick gsword_m #1).' },
    { id: 'f', name: 'Storm Ronin', th: 'ดาบใหญ่พายุ', desc: 'Navy padded robe, straw hat on the back, huge sword on the shoulder (female pick gsword_f #6, 2026-10-23; was Rose Knight, backups/women6_install_2026-10-23).' },   // was costume 'sword_f_rose' (made the girl look art 2026-10-21, backups/swordman_base_swap_2026-10-21)
    // BASE SWAP 2026-10-21 (user): costume 1 of each look became that look's base art (boy Royal Guard, girl Rose Knight); the old
    // bases (JOB 4B / 6B) became the costumes sword_m_classic / sword_f_classic (backups/swordman_base_swap_2026-10-21),
    // REMOVED 2026-10-21 (user: current looks only; art in assets_archive, backups/remove_classic_2026-10-21).
    // SWORDMAN costumes (user picks 2026-10-21: boy 1 2 3 4 5 7 8 / girl 1 2 3 5 7 9; assets/src/costumes/swordman/full):
    // per-look costumes (data/costumes.js): boy = look 'default' (JOB 4B art), girl = look 'f' (JOB 6B art).
    // Art heroes/skins/swordman_<id>_0..3 + 7-frame walk anim/swordman_<id>/walk_0..6 (SET_TUNE in data/anims.js), eye line tools/eyes.py.
    { id: 'sword_m_eastern', look: 'default', name: 'Eastern Wanderer', th: 'นักดาบพเนจรตะวันออก', desc: 'Indigo wrap jacket with a red sash, dark pleated trousers, wide woven straw hat with a red cord.' },   // m02
    { id: 'sword_m_corsair', look: 'default', name: 'Sea Corsair', th: 'โจรสลัดทะเลคราม', desc: 'Long red coat with gold buttons, ruffled shirt, striped trousers, black tricorne with a skull badge.' },   // m03
    { id: 'sword_m_desert', look: 'default', name: 'Desert Blade Dancer', th: 'นักดาบเริงระบำทะเลทราย', desc: 'Sand-beige vest with gold trim, teal sash, puffy cream trousers, white turban with a teal gem.' },   // m04
    { id: 'sword_m_winter', look: 'default', name: 'Winter Sentinel', th: 'ทหารยามเหมันต์', desc: 'Grey-blue padded coat with white fur trim, fur boots, fur ear-flap hat with a silver star.' },   // m05
    { id: 'sword_m_duelist', look: 'default', name: 'Duelist Musketeer', th: 'นักดาบดวลเกียรติยศ', desc: 'Burgundy tunic with a lace collar, short cape, tall boots, cavalier hat with a white plume.' },   // m07
    { id: 'sword_m_gladiator', look: 'default', name: 'Bronze Gladiator', th: 'กลาดิเอเตอร์สำริด', desc: 'Red tunic with a bronze shoulder guard, studded belt, strip kilt, bronze helmet with a red crest.' },   // m08
    { id: 'sword_f_sky', look: 'f', name: 'Sky Shieldmaiden', th: 'นักรบหญิงแห่งเวหา', desc: 'Ice-blue tunic dress with silver scale armor, white fur mantle, winged silver helmet.' },   // f02
    { id: 'sword_f_eastern', look: 'f', name: 'Eastern Blade Maiden', th: 'นักดาบหญิงตะวันออก', desc: 'White wrap top with red trim, red pleated skirt-trousers, black woven hat with a red tassel and white ribbon.' },   // f03
    { id: 'sword_f_desert', look: 'f', name: 'Desert Blade Dancer', th: 'นักดาบเริงระบำทะเลทราย', desc: 'Teal and gold dancer top, layered sand skirt, gold hip chain, gold circlet with a teal scarf.' },   // f05
    { id: 'sword_f_snow', look: 'f', name: 'Snow Guard', th: 'ผู้พิทักษ์หิมะ', desc: 'White padded coat dress with ice-blue trim and fur, fur boots, fluffy white beret with a snowflake pin.' },   // f07
    { id: 'sword_f_parade', look: 'f', name: 'Parade Captain', th: 'กัปตันขบวนพาเหรด', desc: 'Red marching-band jacket with gold epaulettes, white pleated skirt, tall red shako with a white plume.' },   // f09
    // FANCY (festive) skins 2026-10-31 (user: "โอเครผ่าน ทำทีละอาชีพ เอาไปทำท่านทางก่อน"; docs/skins_fancy/swordman_<g>_sheet.png):
    // ON SALE in Pip's shop, 100 Star Tokens (user 2026-11-01 "ร้านค้า pip ปรับราคากลับมาเท่าเดิม"; was free 0 for a while). Boy = look 'default', girl = look 'f'. Art heroes/skins/swordman_<id>_0..3 + 7-frame walk
    // anim/swordman_<id>/walk_0..6 (SET_TUNE), eye line EYE_K; made by assets/src/skins_fancy/anim_swordman.py + install_fancy_swordman.py.
    { id: 'sw_m_pumpkin', price: 100, currency: 'star', look: 'default', name: 'Pumpkin Knight', th: 'อัศวินฟักทอง', desc: 'Orange-and-black Halloween outfit with jagged pumpkin-leaf cape, jack-o-lantern hair pin and belt, pumpkin-painted great sword.' },
    { id: 'sw_m_vampire', price: 100, currency: 'star', look: 'default', name: 'Vampire Count Blade', th: 'ดาบเคานต์แวมไพร์', desc: 'Dark-purple vampire coat with a red-lined bat-wing cape and white cravat, ruby-studded great sword.' },
    { id: 'sw_m_santa', price: 100, currency: 'star', look: 'default', name: 'Santa Swordsman', th: 'นักดาบซานต้า', desc: 'Red velvet Santa coat with white fur and jingle bells, Santa hat with a pompom, holly-tied great sword.' },
    { id: 'sw_m_reindeer', price: 100, currency: 'star', look: 'default', name: 'Reindeer Ranger', th: 'นักดาบเรนเดียร์', desc: 'Brown fur-trimmed coat, green knitted scarf, antler headband with holly and bells.' },
    { id: 'sw_m_snow', price: 100, currency: 'star', look: 'default', name: 'Snowman Guard', th: 'ผู้พิทักษ์ตุ๊กตาหิมะ', desc: 'Puffy white-and-ice-blue snowman suit, red snowflake scarf, ice-crystal great sword with a tiny top hat.' },
    { id: 'sw_m_lunar', price: 100, currency: 'star', look: 'default', name: 'Lion Dance Blade', th: 'ดาบเชิดสิงโต', desc: 'Red-and-gold Lunar New Year coat with fur trim, lion-dance headpiece, red tassel charms, golden dragon-guard sword.' },
    { id: 'sw_m_moon', price: 100, currency: 'star', look: 'default', name: 'Moon Rabbit Knight', th: 'อัศวินกระต่ายจันทร์', desc: 'White-and-gold cloud-pattern robe and cape, bunny-ear hair ornament with a crescent moon, moon-engraved great sword.' },
    { id: 'sw_m_love', price: 100, currency: 'star', look: 'default', name: 'Sweetheart Blade', th: 'ดาบหวานใจวาเลนไทน์', desc: 'Pink-and-white Valentine coat with red hearts, ribbons and a rose pin, heart-guard great sword.' },
    { id: 'sw_m_summer', price: 100, currency: 'star', look: 'default', name: 'Beach Fest Swordsman', th: 'นักดาบซัมเมอร์ชายหาด', desc: 'Tropical flower shirt with a lei, coral shorts and sandals, sunglasses on the head, wave-painted great sword with a starfish.' },
    { id: 'sw_m_candy', price: 100, currency: 'star', look: 'default', name: 'Candy Carnival Knight', th: 'อัศวินคาร์นิวัลขนมหวาน', desc: 'Pastel candy-striped outfit with lollipop and macaron charms, big mint bow, candy-cane striped great sword.' },
    { id: 'sw_f_pumpkin', price: 100, currency: 'star', look: 'f', name: 'Pumpkin Knight', th: 'อัศวินสาวฟักทอง', desc: 'Orange jack-o-lantern haori with purple trim and bat charms, pumpkin hair ornament, pumpkin-guard long sword.' },
    { id: 'sw_f_witch', price: 100, currency: 'star', look: 'f', name: 'Witch Blade', th: 'ดาบแม่มดฮาโลวีน', desc: 'Dark-purple witch robe with a bat-wing cape, wide pointy witch hat with a gold moon, bat-tassel long sword.' },
    { id: 'sw_f_santa', price: 100, currency: 'star', look: 'f', name: 'Santa Swordmaiden', th: 'นักดาบสาวซานต้า', desc: 'Red velvet coat dress with white fur and bells, Santa hat with holly, red-tasselled long sword.' },
    { id: 'sw_f_reindeer', price: 100, currency: 'star', look: 'f', name: 'Reindeer Ranger', th: 'นักดาบสาวเรนเดียร์', desc: 'Brown fur-trimmed coat with a green scarf and jingle bells, little antler headband with holly.' },
    { id: 'sw_f_snow', price: 100, currency: 'star', look: 'f', name: 'Snow Doll Guard', th: 'สาวผู้พิทักษ์ตุ๊กตาหิมะ', desc: 'Puffy white-and-ice-blue snow coat, red snowflake scarf, snowflake earmuffs, frost-patterned long sword.' },
    { id: 'sw_f_lunar', price: 100, currency: 'star', look: 'f', name: 'Lion Dance Blade', th: 'ดาบสาวเชิดสิงโต', desc: 'Red-and-gold Lunar New Year robe with fur trim, lion-dance headpiece with gold coins, red-handled long sword.' },
    { id: 'sw_f_moon', price: 100, currency: 'star', look: 'f', name: 'Moon Rabbit Maiden', th: 'สาวกระต่ายจันทร์', desc: 'Cream-and-gold cloud-pattern robe, bunny-ear hair ornament with a crescent moon, moon-engraved long sword.' },
    { id: 'sw_f_love', price: 100, currency: 'star', look: 'f', name: 'Sweetheart Blade', th: 'ดาบสาวหวานใจวาเลนไทน์', desc: 'Pink-and-white heart kimono dress with red ribbons, heart hair bow, heart-tasselled long sword.' },
    { id: 'sw_f_summer', price: 100, currency: 'star', look: 'f', name: 'Beach Fest Swordmaiden', th: 'นักดาบสาวซัมเมอร์', desc: 'Sea-blue flower robe and lei, coral skirt and sandals, sunglasses and hibiscus in the hair, wave-handled long sword.' },
    { id: 'sw_f_candy', price: 100, currency: 'star', look: 'f', name: 'Candy Carnival Maiden', th: 'สาวคาร์นิวัลขนมหวาน', desc: 'Pastel candy-striped frilly dress with macaron charms, big candy bow, sweets-handled long sword.' },
  ],
  durgan: [
    { id: 'default', name: 'Star-Forge Cosmic Gunner', desc: 'Thorgar design t20 given to this hero (user 2026-10-18).' },   // was costume 'd20' (made the base art 2026-10-19, assets/src/skin_promote_backup/durgan)
  ],
  rurik: [
    { id: 'default', name: 'Deep-Sea Harpooner', desc: 'Thorgar design t13 given to this hero (user 2026-10-18).' },   // was costume 'd13' (made the base art 2026-10-19, assets/src/skin_promote_backup/rurik)
  ],
  hawke: [
    { id: 'default', name: 'Clockwork Bounty Hunter', desc: 'Thorgar design t14 given to this hero (user 2026-10-18).' },   // was costume 'd14' (made the base art 2026-10-19, assets/src/skin_promote_backup/hawke)
  ],
  // V10 Zhao Yun (assets/src/zhaoyun_v10, 2026-10-18): base art = design 03 Changban Rescuer; the other 9 Milo-model
  // designs are costumes (4 poses + 7-frame walk anim/zhaoyun_zNN, walk sheet per picks.json)
  // V10 Zhuge Liang (assets/src/zhugeliang_v10, 2026-10-18): base art = design 01 White Taoist Sage; the other 9 Milo-model
  // designs are costumes (4 poses + 7-frame walk anim/zhugeliang_zNN, walk sheet per picks.json)
  // V10 Ma Chao (assets/src/machao_v10, 2026-10-18): base art = design 01 Splendid Lion General; the other 9 Milo-model
  // designs are costumes (4 poses + 7-frame walk anim/machao_zNN, walk sheet per picks.json)
  // V10 Huang Zhong (assets/src/huangzhong_v10, 2026-10-18): base art = design 05 White-Crane Sage; the other 9 Milo-model
  // designs are costumes (4 poses + 7-frame walk anim/huangzhong_zNN, walk sheet per picks.json)
  huangzhong: [
    { id: 'default', name: 'White-Crane Sage (original)', desc: 'High white bun with a crane hairpin, very long white beard, white-and-teal sage robe with cloud hems, pale-wood bow with crane-wing tips.' },
  ],
  // V10 Zenvoker (assets/src/invo_zen_v10 <- zenvoker_v10/install_ready, 2026-10-18): base art = z00 Starveil Prince
  // (orbmage o01); outfits z01..z09 are costumes (4 poses + 7-frame walk anim/zenvoker_zNN). z10 is Invo's own look.
  zenvoker: [
    { id: 'default', name: 'Starveil Prince (original)', desc: 'Platinum-white hair, starry elf-prince robes, three floating orbs of red, blue and purple light.' },
  ],
  // V10 Pang Tong (assets/src/pangtong_v10, 2026-10-18): base art = design 06 Mount Lumen Hermit; the other 9 Milo-model
  // designs are costumes (4 poses + 7-frame walk anim/pangtong_zNN, walk sheet per picks.json)
  pangtong: [
    { id: 'default', name: 'Mount Lumen Hermit (original)', desc: 'Wild top knot pinned with a twig, straw rain cape, faded grey-blue Taoist robe with a yin-yang patch, crooked phoenix-head staff.' },
  ],
  machao: [
    { id: 'default', name: 'Splendid Lion General (original)', desc: 'Silver lion-head helmet, silver-and-gold lamellar armour with lion pauldrons, crimson cape, red-shafted spear.' },
  ],
  zhugeliang: [
    { id: 'default', name: 'White Taoist Sage (original)', desc: 'Small black scholar cap, white Taoist robe with dark-green trim, jade pendant, white crane-feather fan.' },
  ],
  zhaoyun: [
    { id: 'default', name: 'Changban Rescuer (original)', desc: 'Torn white headband, scuffed white-and-silver armour, baby Adou tied to his back, silver Dragon Spear.' },
  ],
  liubei: [
    { id: 'default', name: 'Twin Dragon Lord', th: 'เจ้าเมืองมังกรคู่', desc: 'Emerald general armour with twin-dragon shoulder guards, long green cape, red + blue swords (C001 new design c001_liubei4 #4, 2026-10-24; was Peach Oath Brother, backups/women6_install_2026-10-23).' },   // was costume 'l03' (made the base art 2026-10-19, assets/src/skin_promote_backup/liubei)
    // V7: ten more costumes (#11-20)
    // Milo-model redesigns 2026-10-17 (assets/src/liubei_v10): 4 poses + 7-frame walk (anim/liubei_lNN)
  ],
  brakka: [
    { id: 'default', name: 'Orc Berserker (original)', desc: 'Red skin, black topknot, bone pauldron, double axe.' },
  ],
  bram: [
    { id: 'default', name: 'Wayfarer Knight', desc: 'Orange hair, steel helm, red scarf, leather straps, star shield.' },   // was costume 'wayfarer' (made the base art 2026-10-19, assets/src/skin_promote_backup/bram)
    // V7: ten more costumes (#21-30)
    // V7: classic MMO swordsman class line (#31-40, original designs in that spirit)
  ],
  fen: [
    { id: 'default', name: 'Hooded Hunter', desc: 'Green hood up with the ears poking out, pouch belt, wooden bow.' },   // was costume 'hunter' (made the base art 2026-10-19, assets/src/skin_promote_backup/fen)
  ],
  gus: [
    { id: 'default', name: 'Faun Bard', desc: 'Milo-model redesign #8 (2026-10-17).' },   // was costume 'g08' (made the base art 2026-10-19, assets/src/skin_promote_backup/gus)
  ],
  garrick: [
    { id: 'default', name: 'Musketeer II', desc: 'Milo-model redesign #1 (2026-10-17).' },   // was costume 'g01' (made the base art 2026-10-19, assets/src/skin_promote_backup/garrick)
  ],
  sora: [
    { id: 'default', name: 'Stargazer Student', desc: 'Mira-frame redesign #3 (2026-10-17).' },   // was costume 's03' (made the base art 2026-10-19, assets/src/skin_promote_backup/sora)
  ],
  sera: [
    { id: 'default', name: 'Fire Princess', desc: 'Mira-frame redesign #8 (2026-10-17).' },   // was costume 'l08' (made the base art 2026-10-19, assets/src/skin_promote_backup/sera)
  ],
  // V5: 10 Mira costumes (bookish fire mage with round glasses), art heroes/skins/mira_<id>_0..3
  mira: [
    { id: 'default', name: 'Storybook Mira', desc: 'Redrawn with the new character rules: red headband, red capelet, round glasses, green skirt, fire tome.' },   // was costume 'storybook' (made the base art 2026-10-19, assets/src/skin_promote_backup/mira)
    // V7: ten more costumes (#11-20)
  ],
  // V5.1: 10 Milo costumes (cheerful merchant with round glasses + Pip), art heroes/skins/milo_<id>_0..3.
  // Winter Trader, Caravan Trader and Festival Vendor keep Milo's own face.
  milo: [
    { id: 'default', name: 'Traveling Merchant (original)', desc: 'Round glasses, green coat, huge backpack of bargains, Pip on his shoulder.' },
  ],
  // V5.1: 10 Rei costumes (silent white-haired assassin, two daggers), art heroes/skins/rei_<id>_0..3.
  // Shinobi, Crimson Night and Sand Wraith keep Rei's own face.
  rei: [
    { id: 'default', name: 'Silent White', desc: 'Mira-model redesign #2 (2026-10-17).' },   // was costume 'n02' (made the base art 2026-10-19, assets/src/skin_promote_backup/rei)
    // V7: ten Sakura costumes
    // V7b: ten NEW Sakura heroines in the Yuki / Mira style (smaller chibi), twin daggers
  ],
  // V5.1: 10 Thorgar costumes (red-bearded dwarf gunner), art heroes/skins/thorgar_<id>_0..3.
  yuki: [
    { id: 'default', name: 'Frost Witch II', desc: 'New-rules original outfit redraw #1 (2026-10-17).' },   // was costume 'n01' (made the base art 2026-10-19, assets/src/skin_promote_backup/yuki)
  ],
  rosa: [
    { id: 'default', name: 'Bell Angel', desc: 'New-rules redraw #10 (2026-10-17).' },   // was costume 'n10' (made the base art 2026-10-19, assets/src/skin_promote_backup/rosa)
  ],
  nyx: [
    { id: 'default', name: 'Ghost Lantern Witch', desc: 'Silver half-up hair, tattered grey-violet hat and dress, ghost paper-lantern staff.' },   // was costume 'e18' (made the base art 2026-10-19, assets/src/skin_promote_backup/nyx)
    // Mira-model redesigns 2026-10-18 (assets/src/nyx_v10): 4 poses + 7-frame walk (anim/nyx_eNN)
    // Round 2 (2026-10-18, assets/src/nyx_v11): Mira model, new faces + hairstyles, Milo-base 7-frame walk (anim/nyx_eNN)
  ],
  thorgar: [
    { id: 'default', name: 'Moss Ranger', desc: 'Leaf hood, camo face paint, leafy cloak, cloth-wrapped scoped rifle (ghillie v2).' },   // was costume 't10' (made the base art 2026-10-19, assets/src/skin_promote_backup/thorgar)
    // Milo-model redesigns 2026-10-17 (assets/src/thorgar_v10): 4 poses + 7-frame walk (anim/thorgar_tNN)
    // round 2 2026-10-18 (assets/src/thorgar_v11): new faces + hairstyles, Milo body model, 4 poses + Milo-base 7-frame walk (anim/thorgar_tNN)   // assets/src/thorgar_v11
  ],
  jinx: [   // assets/src/jinx_v10
    { id: 'default', name: 'Stage Magician', desc: 'Slicked black hair with a curl, mini top hat, red tailcoat and bow tie, black-gold cards.' },   // was costume 'a02' (made the base art 2026-10-19, assets/src/skin_promote_backup/jinx)
    // Milo-model looks 2026-10-18 (assets/src/jinx_v10): new faces + hairstyles, 4 poses + Milo-base 7-frame walk (anim/jinx_aNN)
  ],   // assets/src/jinx_v10
  // >>> Hana (hana) Mira-model redesigns h01-h10 (assets/src/hana_v10, 2026-10-18): 4 poses + 7-frame walk (anim/hana_hNN)
  hana: [
    { id: 'default', name: 'Snow Camellia Girl', desc: 'Long white hime-cut hair with red camellia, fur-collared white kimono, camellia fans.' },   // was costume 'h08' (made the base art 2026-10-19, assets/src/skin_promote_backup/hana)
  ],
  // <<< hana redesigns
  // >>> Mei (mei) Mira-model redesigns m01-m10 (assets/src/mei_v10, 2026-10-18): 4 poses + 7-frame walk (anim/mei_mNN)
  mei: [
    { id: 'default', name: 'Red Lantern Night Thief', desc: 'Black twin buns with red lantern charms, red-black qipao, black-steel blades with red tassels.' },   // was costume 'm05' (made the base art 2026-10-19, assets/src/skin_promote_backup/mei)
  ],
  // <<< mei redesigns
  // >>> Isabel (briar) Mira-model redesigns i01-i10 (assets/src/briar_v10, 2026-10-18): 4 poses + 7-frame walk (anim/briar_iNN)
  briar: [
    { id: 'default', name: 'Willow Spirit Druid', desc: 'Very long straight sage hair with willow circlet, flowing pale leaf dress, willow staff with spirit wisp.' },   // was costume 'i06' (made the base art 2026-10-19, assets/src/skin_promote_backup/briar)
  ],
  // <<< briar redesigns
  vesper: [   // assets/src/vesper_v11
    { id: 'default', name: 'Crimson Night Hunter', desc: 'Shaggy black hair, red scarf over the mouth, black crimson-lined coat, silver-cross hand crossbow.' },   // was costume 'v01' (made the base art 2026-10-19, assets/src/skin_promote_backup/vesper)
    // Milo-model looks 2026-10-18 round 2 (assets/src/vesper_v11: Milo-size head, pistol-grip crossbow; round 1 = assets/src/vesper_v10), 4 poses + Milo-base 7-frame walk (anim/vesper_vNN)
  ],   // assets/src/vesper_v11
  rook: [   // assets/src/rook_v10
    { id: 'default', name: 'Golden Gull Treasure Seeker', desc: 'Wavy auburn hair with gold gull feather, teal tricorn and waistcoat, doubloon necklace.' },   // was costume 'r10' (made the base art 2026-10-19, assets/src/skin_promote_backup/rook)
    // full REDESIGN 2026-10-18 (assets/src/rook_v10): new faces + hairstyles on the Milo body model (head ratio within Milo +-5 %), 4 poses + Milo-base 7-frame walk (anim/rook_rNN)
  ],   // assets/src/rook_v10
  hrolf: [   // assets/src/hrolf_v10
    { id: 'default', name: 'Storm Rune Jarl', desc: 'Long black braid, gold circlet, navy jarl cloak, lightning-rune shield.' },   // was costume 'o05' (made the base art 2026-10-19, assets/src/skin_promote_backup/hrolf)
    // Milo-model REDESIGN 2026-10-18 (assets/src/hrolf_v10: new faces / hairstyles on Milo's body model, Milo-size head), 4 poses + Milo-base 7-frame walk (anim/hrolf_oNN)
  ],   // assets/src/hrolf_v10
  morgash: [   // assets/src/morgash_v10
    { id: 'default', name: 'Storm-Shadow Reaver', desc: 'Braided silver mohawk, chainmail and violet tabard, lightning axe.' },   // was costume 'w10' (made the base art 2026-10-19, assets/src/skin_promote_backup/morgash)
    // Milo-model REDESIGN 2026-10-18 (assets/src/morgash_v10: new faces / hairstyles on Milo's body model, Milo-size head), 4 poses + Milo-base 7-frame walk (anim/morgash_wNN)
  ],   // assets/src/morgash_v10
  // C042 HUANG YUEYING (assets/src/c042_huangyueying, 2026-10-31, user picked designs 1 + 4): base art = design 1 (Yin-Yang
  // Inventor); design 4 = costume 'd04' (4 poses heroes/skins/huangyueying_d04_0..3 + 7-frame walk anim/huangyueying_d04,
  // SET_TUNE huangyueying_d04, EYE_K heroes/skins/huangyueying_d04). install_hyy_d04.py.
  huangyueying: [
    { id: 'default', name: 'Yin-Yang Inventor', th: 'นักประดิษฐ์หยินหยาง', desc: 'Tall black-and-gold scholar hat, purple-and-white yin-yang robe with a grey fur mantle, engraved silver-brass revolver (design c042 #1).' },
    { id: 'd04', name: 'Crystal Tinker', th: 'ช่างกลคริสตัล', desc: 'Black hair in a side bun with a purple ribbon, small black-and-gold hat, purple qipao battle robe with a white over-jacket and tool belt, steel pistol with a violet crystal (design c042 #4).' },
  ],
  // C092 LADY WU งอก๊กไถ้ (assets/src/c092_wuguotai, 2026-10-31, user picked designs 3 + 8): base art = design 3 (Tiger of Wu);
  // design 8 = costume 'd08' (4 poses heroes/skins/wuguotai_d08_0..3 + 7-frame walk anim/wuguotai_d08, SET_TUNE wuguotai_d08,
  // EYE_K heroes/skins/wuguotai_d08). install_wgt_hero.py 8. Both hold TWIN flintlock pistols.
  wuguotai: [
    { id: 'default', name: 'Tiger of Wu', th: 'พยัคฆ์แห่งง่อ', desc: 'Teal-and-white battle robe with gold tiger emblems, a short fur-trimmed cape, a high dark-blue ponytail with a gold circlet; two gold-engraved flintlock pistols (design c092 #3).' },
    { id: 'd08', name: 'Golden Tide', th: 'กระแสคลื่นทองคำ', desc: 'Dark teal robe with gold scale trim, a long black-and-teal fur cape, a dark-blue bob with a gold gem headpiece; two black flintlock pistols with gold barrels (design c092 #8).' },
  ],
  // C093 LADY DU ตู้ฮูหยิน (assets/src/c093_dufuren, 2026-10-31, user picked designs 5 + 9): base art = design 5 (White Rose Lady);
  // design 9 = costume 'd09' (4 poses heroes/skins/dufuren_d09_0..3 + 7-frame walk anim/dufuren_d09, SET_TUNE dufuren_d09,
  // EYE_K heroes/skins/dufuren_d09). install_dfr_hero.py 9. Both hold ONE round ornate bomb.
  dufuren: [
    { id: 'default', name: 'White Rose Lady', th: 'นางกุหลาบขาว', desc: 'Lilac robe with silver-white rose embroidery and crimson lining, a white fur stole, black hair in a high bun with white roses and a pearl chain; a pearl-white bomb with silver roses (design c093 #5).' },
    { id: 'd09', name: 'Golden Rose Shawl', th: 'ผ้าคลุมกุหลาบทอง', desc: 'Purple-and-gold layered robe with gold rose patterns, a fur-trimmed shawl, long black hair with red roses, gold pins and tassels; a black bomb wrapped in a gold rose vine (design c093 #9).' },
  ],
  // C043 LADY ZHURONG looks (user picked designs 2, 6, 9, 10, 2026-10-31): the player picks one per profile (game/looks.js, HEROES.zhurong.looks).
  // Art heroes/skins/zhurong_dN_0..3 + 7-frame walk anim/zhurong_dN/walk_0..6 (assets/src/c043_zhurong/install_zr_looks.py), eye line EYE_K.
  zhurong: [
    { id: 'default', name: 'Leopard Cape', th: 'ผ้าคลุมเสือดาว', desc: 'Orange-red leather armour, fire sash, short leopard cape, high black ponytail; two tasselled daggers (design c043_zhurong #2).' },
    { id: 'd6', name: 'Feather Crown', th: 'มงกุฎขนนก', desc: "Red-and-gold queen's tribal gown with a feather mantle, tall gold feather crown, long dark-red hair; two ornate gold daggers (design #6)." },
    { id: 'd9', name: 'Jungle Flame Katars', th: 'กะตาร์เปลวไฟแห่งพงไพร', desc: 'Orange-gold jungle outfit with leaf-and-flame patterns, short cape, gold flame crown; two bronze katars with flame blades (design #9).' },
    { id: 'd10', name: 'Sun Guard Katars', th: 'กะตาร์สุริยัน', desc: 'Ornate red-and-gold warrior-queen outfit, feather mantle, gold sun shoulder guards; two ruby-studded gold katars (design #10).' },
  ],
  kit: [   // assets/src/kit_v10
    { id: 'default', name: 'Frost Jewel Thief', desc: 'Silver-white low bun, ice-blue cap and fur coat, sapphire daggers.' },   // was costume 'k08' (made the base art 2026-10-19, assets/src/skin_promote_backup/kit)
    // full REDESIGN 2026-10-18 (assets/src/kit_v10): new faces + hairstyles on the Mira body model (head ratio within Milo +-5 %), 4 poses + Milo-base 7-frame walk (anim/kit_kNN)
  ],   // assets/src/kit_v10
  // ZHEN JI เอียนสี (C044, 2026-10-31): the user picked designs 1, 6 and 9 of c044_zhenji - #1 is the base art, #6 / #9 are her costumes
  // (assets/src/c044_zhenji/install_zj_skins.py; #9 redrawn with the head upright). Art heroes/skins/zhenji_<id>_0..3 + anim/zhenji_<id>/walk_0..6.
  zhenji: [
    { id: 'default', name: 'Rose of Wei', th: 'กุหลาบแห่งวุย', desc: 'Purple-and-white layered robe with gold flowers, a purple cape, a red rose in her hair, a black staff with a golden curled-feather head (design c044_zhenji #1).' },
    { id: 'wisteria', name: 'Wisteria Lady', th: 'นางพญาดอกวิสทีเรีย', desc: 'White-and-gold robe with purple wisteria embroidery, a purple cape, wisteria and a red rose in her long wavy hair, a staff hung with tiny gold bells (design c044_zhenji #6).' },
    { id: 'courtpeony', name: 'Wei Court Empress', th: 'จักรพรรดินีราชสำนักวุย', desc: 'Royal purple Wei court robe with gold cloud patterns and a long white train, a tall updo with a gold crown and a red peony, a gold staff with a jade orb (design c044_zhenji #9).' },
  ],
  // CAI WENJI ไช่เหวินจี (C045, 2026-10-31): the user picked designs 1, 7 and 10 of c045_caiwenji - #1 is the base art (fan), #7 / #10 are her
  // costumes (sceptre; assets/src/c045_caiwenji/install_cwj_skins.py; #7 redrawn with the head upright). Art heroes/skins/caiwenji_<id>_0..3 + anim/caiwenji_<id>/walk_0..6.
  caiwenji: [
    { id: 'default', name: 'Plum Blossom Fan', th: 'พัดดอกเหมย', desc: 'Purple-and-lilac robe with gold cloud patterns, a red sash and a short purple cape, a high ponytail with a gold-emerald crown, a large folding fan painted with plum blossoms (design c045_caiwenji #1).' },
    { id: 'amethyst', name: 'Amethyst Song', th: 'บทเพลงอเมทิสต์', desc: 'White robe with purple string-music embroidery and a gold belt, long straight dark hair with a gold headband, a short gold sceptre with a purple amethyst (design c045_caiwenji #7).' },
    { id: 'silverplum', name: 'Silver Plum', th: 'เหมยเงิน', desc: 'Light purple robe with silver plum-blossom patterns and a red sash, long wavy brown hair with a white plum blossom, a short silver sceptre with a deep-blue sapphire (design c045_caiwenji #10).' },
  ],
  // DA QIAO ไต้เกี้ยว (C046, 2026-10-31): the user picked designs 1, 2 and 6 of c046_daqiao - #1 (redrawn with the head upright) is the base art,
  // #2 (redrawn upright) / #6 are her costumes (assets/src/c046_daqiao/install_dq_skins.py). All three hold an open folding fan.
  // Art heroes/skins/daqiao_<id>_0..3 + anim/daqiao_<id>/walk_0..6.
  daqiao: [
    { id: 'default', name: 'Blossom of Wu', th: 'บุปผาแห่งง่อ', desc: 'White-and-pink robe with pink blossom patterns and crimson-gold trim, a white fur stole and a dark green sash, a high ponytail with a gold crown, a pink folding fan with black ribs (design c046_daqiao #1).' },
    { id: 'peony', name: 'Peony Fan', th: 'พัดโบตั๋น', desc: 'Pale pink robe with white plum blossoms and crimson cape-sleeves, long straight hair with a small gold crown, a white folding fan painted with pink peonies (design c046_daqiao #2).' },
    { id: 'feather', name: 'Feather Fan', th: 'พัดขนนก', desc: 'Pink-and-white robe with cherry-blossom patterns and a dark green sash, long wavy hair with a pink blossom and a gold crown, a feather-edged fan with a pink handle (design c046_daqiao #6).' },
  ],
  // HUA TUO ฮัวโต๋ (C099, 2026-10-31): the user picked designs 7 and 10 of c099_huatuo - #7 is the base art, #10 his costume
  // (assets/src/c099_huatuo/install_hto_hero.py). Both hold a green feather whisk. Art heroes/skins/huatuo_<id>_0..3 + anim/huatuo_<id>/walk_0..6.
  huatuo: [
    { id: 'default', name: 'Feather Cape Healer', th: 'หมอเสื้อคลุมขนนก', desc: 'Pale green physician robe with a golden-brown feather rain-cape, a herb pouch, grey hair in a bun under a tall black scholar hat with a green gem, a green feather whisk with a wooden handle (design c099_huatuo #7).' },
    { id: 'emerald', name: 'Emerald Cloud', th: 'เมฆมรกต', desc: 'Ornate dark green robe with gold cloud patterns, a black cape with a jagged gold hem, long wavy grey hair under a tall black scholar hat with a green gem, a big green feather whisk with a gold handle (design c099_huatuo #10).' },
  ],
  // LADY CAI ชัวฮูหยิน (C095, 2026-10-31): the user picked designs 3, 6 and 8 of c095_caifuren. MAIN look = #3 Golden Phoenix (user:
  // "ชัวฮูหยิน 3 ให้เป็น C095"; assets/src/c095_caifuren/swap_main_cfr3.py); #8 = costume 'plumfan' (the old base art), #6 = 'hanriver'.
  // All three hold an open folding fan. Art heroes/skins/caifuren_<id>_0..3 + anim/caifuren_<id>/walk_0..6. Old 'phoenix' saves -> default (PROMOTED_SKINS).
  caifuren: [
    { id: 'default', name: 'Golden Phoenix', th: 'หงส์ทอง', desc: 'Dark green court robe with gold phoenix embroidery and a white fur collar, a tall updo with a gold phoenix crown, an ornate gold fan with a phoenix and a jade gem (design c095_caifuren #3).' },
    { id: 'plumfan', name: 'Plum Blossom Fan', th: 'พัดดอกเหมย', desc: 'Jade-green robe with white plum blossoms and a gold belt, dark-brown hair in a side braid with jade beads and a gold crown, an open cream fan painted with plum blossoms (design c095_caifuren #8).' },
    { id: 'hanriver', name: 'Han River', th: 'สายน้ำฮั่น', desc: 'Sea-green robe with wave embroidery (the Han river of Jing) and a cream sash, a low side bun with pearls and a gold crown, an open fan painted with a river landscape (design c095_caifuren #6).' },
  ],
  // XIAO QIAO เสียวเกี้ยว (C047, 2026-10-31): the user picked designs 2 and 7 of c047_xiaoqiao - #2 is the base art, #7 (redrawn with the head
  // upright) is her costume 'heartcrystal' (assets/src/c047_xiaoqiao/install_xq_skin.py). Art heroes/skins/xiaoqiao_heartcrystal_0..3 + anim/xiaoqiao_heartcrystal/walk_0..6.
  xiaoqiao: [
    { id: 'default', name: 'Twin Ribbon Crystal', th: 'คริสตัลริบบิ้นคู่', desc: 'Red robe with gold cloud patterns and a magenta shawl, two high pigtails with red ribbons and a small gold crown, a short gold sceptre with a rose-pink crystal (design c047_xiaoqiao #2).' },
    { id: 'heartcrystal', name: 'Heart Crystal', th: 'คริสตัลหัวใจ', desc: 'Red-gold robe with purple flower trim and gold shoulder plates, a high braided ponytail with gold rings, a short gold sceptre with a heart-cut pink crystal (design c047_xiaoqiao #7).' },
  ],
  // C048 SUN SHANGXIANG ซุนซ่างเซียง (2026-10-31, user picked designs 3 + 4 of c048_sunshangxiang): base art = design 3; design 4 (redrawn with the
  // head upright) = costume 'd04' (heroes/skins/sunshangxiang_d04_0..3 + 7-frame walk anim/sunshangxiang_d04, SET_TUNE sunshangxiang_d04,
  // EYE_K heroes/skins/sunshangxiang_d04). assets/src/c048_sunshangxiang/install_ssx_d04.py.
  sunshangxiang: [
    { id: 'default', name: 'Crimson Lamellar', th: 'เกราะเกล็ดสีชาด', desc: 'Crimson lamellar armour with gold trim and a white fur collar, a long red cape, long chestnut twin tails with gold rings and a gold headband, a black-and-gold bow with red tassels (design c048_sunshangxiang #3).' },
    { id: 'd04', name: 'Phoenix Princess', th: 'เจ้าหญิงหงส์เพลิง', desc: 'Red-and-white princess battle dress with gold shoulder guards and a red sash, a short red cape, a short brown bob with a red headband and a gold flower pin, a slim gold-and-red bow with a phoenix tip (design c048_sunshangxiang #4).' },
  ],
  // C050 DIAO CHAN เตียวเสี้ยน (2026-10-31): the user picked designs 1, 3, 7 and 10 of c050_diaochan. MAIN look = #3 Moon Feather (user: "เตียวเสี้ยน 3
  // ให้เป็น C050"; assets/src/c050_diaochan/swap_main_dc3.py, upright redraw, white feather fan); #1 / #7 / #10 her costumes (#1 = 'peony', the old
  // base art; install_dc_skins.py). Each costume holds its OWN weapon in every frame (#1 pink silk fan, #7 silver lotus staff, #10 gold star-moon
  // staff). Art heroes/skins/diaochan_<id>_0..3 + anim/diaochan_<id>/walk_0..6. Old 'moonfeather' saves -> default (PROMOTED_SKINS).
  diaochan: [
    { id: 'default', name: 'Moon Feather', th: 'ขนนกจันทรา', desc: 'Lilac robe with silver crescent-moon embroidery and a white ribbon shawl, a crescent-moon hairpin, a round white feather fan with a gold handle (design c050_diaochan #3).' },
    { id: 'peony', name: 'Peony Dancer', th: 'นางรำโบตั๋น', desc: 'Pink-and-white dancer robe with gold peony patterns and long ribbon sleeves, a red sash, a pink peony in her half-up hair, an open pink silk fan with gold ribs (design c050_diaochan #1).' },
    { id: 'silverlotus', name: 'Silver Lotus', th: 'บัวเงิน', desc: 'White-and-lilac dancer robe with silver lotus patterns and floating ribbons, a white lotus in her hair, a long silver staff with a lotus-crystal head (design c050_diaochan #7).' },
    { id: 'starmoon', name: 'Star-Moon Dancer', th: 'นางรำดาราจันทรา', desc: 'Lavender-and-gold robe with star embroidery and a purple ribbon cape, a gold star crown, a long gold staff with a star-and-moon crystal head (design c050_diaochan #10).' },
  ],
  // C100 CUI ZHOUPING ซุยเป๋ง (2026-10-31, user picked designs 5 + 8 of c100_cuizhouping): base art = design 5 (open black-and-white feather fan);
  // design 8 = costume 'windchime' that holds its OWN weapon (a long twisted wooden staff with a wind-chime) in every frame, like the Diao Chan staff
  // costumes. Art heroes/skins/cuizhouping_windchime_0..3 + 7-frame walk anim/cuizhouping_windchime (SET_TUNE cuizhouping_windchime,
  // EYE_K heroes/skins/cuizhouping_windchime). assets/src/c100_cuizhouping/install_czp_hero.py.
  cuizhouping: [
    { id: 'default', name: 'Ink-Wash Fan', th: 'พัดหมึกจีน', desc: 'White robe with grey ink-wash mountain patterns and a black sash, slate-blue sleeves, a gourd and a scroll at the belt, a long low ponytail with blue-grey and white ribbons, an open black-and-white feather fan (design c100_cuizhouping #5).' },
    { id: 'windchime', name: 'Wind-Chime Staff', th: 'ไม้เท้ากระดิ่งลม', desc: 'Blue-and-white robe with wave patterns and a straw-feather rain-cape, a white headband and a small gold crown on a top bun, a gourd and a scroll at the belt, a long twisted wooden staff with a cloud head and a hanging wind-chime (design c100_cuizhouping #8).' },
  ],
  // C097 ZHANG SHIPING เตียวสิเพง (2026-10-31): the user picked designs 3, 4, 7, 8 and 9 of c097_zhangshiping - #3 is the base art, #4 / #7 / #8 / #9
  // his costumes (assets/src/c097_zhangshiping/install_zsp_skins.py). Each costume holds its OWN war hammer in every frame (#4 stone rune hammer,
  // #7 gold horse-emblem hammer, #8 rope-wrapped rough iron hammer, #9 gold-banded horse hammer). Art heroes/skins/zhangshiping_<id>_0..3 +
  // anim/zhangshiping_<id>/walk_0..6.
  zhangshiping: [
    { id: 'default', name: 'Bronze Scale Merchant', th: 'พ่อค้าเกราะเกล็ดสำริด', desc: 'Dark bronze scale armour with a brown fur collar and a long brown cape, a low ponytail and a cloth headband, a heavy black iron war hammer with gold bands (design c097_zhangshiping #3).' },
    { id: 'runestone', name: 'Rune Hammer Rider', th: 'ขุนค้อนศิลาอักขระ', desc: 'Black battle robe with gold horse emblems and leather straps, a torn brown cape, a steel headband, a stone-and-iron war hammer carved with runes (design c097_zhangshiping #4).' },
    { id: 'goldhorse', name: 'Golden Horse General', th: 'ขุนพลอาชาทองคำ', desc: 'Gold-trimmed black lamellar armour with a feather plume, a brown cape, a steel headband with a gold horse badge, an ornate iron war hammer with a gold horse emblem (design c097_zhangshiping #7).' },
    { id: 'caravan', name: 'Caravan Brawler', th: 'นักสู้กองคาราวาน', desc: 'Sleeveless brown tunic over chainmail, leather bracers and a rope belt, a steel headband, a huge rough iron war hammer wrapped with rope (design c097_zhangshiping #8).' },
    { id: 'goldcoin', name: 'Gold Coin Tycoon', th: 'เศรษฐีเหรียญทอง', desc: "Rich merchant's black-and-gold robe with gold coin trim over armour, a fur-lined brown cape, a short ponytail with a gold hair band, a gold-banded iron war hammer with a horse engraving (design c097_zhangshiping #9)." },
  ],
  // C098 SIMA HUI สุมาเต็กโช (2026-10-31): the user picked designs 2, 3 and 7 of c098_simahui - #2 is the base art, #3 / #7 are his costumes
  // (assets/src/c098_simahui/install_smh_hero.py). Each holds his own long orb staff. Art heroes/skins/simahui_<id>_0..3 + anim/simahui_<id>/walk_0..6.
  simahui: [
    { id: 'default', name: 'Silver Mirror', th: 'กระจกเงิน', desc: 'Crimson scholar robe with gold swirls and black trim, a short purple cape, red hair in a high ponytail with a gold clasp, a long gold staff with a red orb before a silver mirror disc (design c098_simahui #2).' },
    { id: 'crimsoncrescent', name: 'Crimson Crescent', th: 'จันทร์เสี้ยวชาด', desc: 'Red-and-black layered robe with gold cloud patterns and a long black-and-purple cape, a high red ponytail with a gold crown, a black staff with a gold crescent holding a red orb (design c098_simahui #3).' },
    { id: 'starseer', name: 'Star Seer', th: 'ผู้หยั่งดารา', desc: 'Red-and-gold robe with star embroidery and a black hooded cape, short messy red hair, a black-and-gold staff with a gold ring head holding a glowing red star-orb (design c098_simahui #7).' },
  ],
}

/** The template in use for each hero (edit to switch; 'default' = original). */
// 2026-10-30: the old game's main-job costumes left the game (Fashion Shop emptied, art in assets_archive/costumes_job_2026-10-30)
const JOB_COSTUME_DROP = {"magefire": ["mage_m_frost", "mage_m_desert", "mage_m_royal", "mage_m_druid"], "mageice": ["mage_f_sakura", "mage_f_sweets", "mage_f_idol", "mage_f_fox"], "acograce": ["aco_m_lantern", "aco_m_snow", "aco_m_forest", "aco_m_desert"], "acoward": ["aco_f_blossom", "aco_f_snow", "aco_f_flower", "aco_f_feather", "aco_f_star", "aco_f_desert", "aco_f_festival"], "merchant": ["merch_m_caravan", "merch_m_bakery", "merch_m_tea", "merch_m_gem", "merch_m_lantern", "merch_m_toy", "merch_m_treasurer", "merch_f_candy", "merch_f_silk", "merch_f_snow", "merch_f_lantern", "merch_f_toy"], "archer": ["m_ranger", "m_wolf", "m_festival", "m_owl", "m_bamboo", "m_mushroom", "f_blossom", "f_snow", "f_sunflower", "f_royal", "f_desert", "f_berry", "f_jungle", "f_phoenix"], "thief": ["thief_m_prowler", "thief_m_skypirate", "thief_m_snowfox", "thief_m_phantom", "thief_m_circus", "thief_f_moon", "thief_f_captain", "thief_f_masque", "thief_f_bunny", "thief_f_circus", "thief_f_shadow", "thief_f_candy"], "swordman": ["sword_m_eastern", "sword_m_corsair", "sword_m_desert", "sword_m_winter", "sword_m_duelist", "sword_m_gladiator", "sword_f_sky", "sword_f_eastern", "sword_f_desert", "sword_f_snow", "sword_f_parade"]};
for (const [h, ids] of Object.entries(JOB_COSTUME_DROP)) if (Array.isArray(SKINS[h])) SKINS[h] = SKINS[h].filter((s) => !ids.includes(s.id));

export const ACTIVE_SKINS = {
  rosa: 'default',
  yuki: 'default',
  bram: 'default',
  fen: 'default',
  sera: 'default',
  mira: 'default',
  milo: 'default',
  rei: 'default',
  sora: 'default',
  garrick: 'default',
  gus: 'default',
  thorgar: 'default',
  briar: 'default',   // Isabel: Willow Spirit Druid (user pick 2026-10-18)
  hana: 'default',   // Hana: Snow Camellia Girl (user pick 2026-10-18)
  mei: 'default',   // Mei: Red Lantern Night Thief (user pick 2026-10-18)
  vesper: 'default',   // Vesper: Crimson Night Hunter (user pick 2026-10-18; was v02)
  hrolf: 'default',   // Hrolf: Storm Rune Jarl (user pick 2026-10-18)
  morgash: 'default',   // Morgash: Storm-Shadow Reaver (user pick 2026-10-18)
  rook: 'default',   // Rook: Golden Gull Treasure Seeker (user pick 2026-10-18)
  kit: 'default',   // Kitty: Frost Jewel Thief (user pick 2026-10-18)
  hawke: 'default',   // user 2026-10-18: Thorgar t14 look
  rurik: 'default',   // user 2026-10-18: Thorgar t13 look
  durgan: 'default',   // user 2026-10-18: Thorgar t20 look
  jinx: 'default',   // Alex: Stage Magician (user pick 2026-10-18)
  nyx: 'default',   // Emma: Ghost Lantern Witch (user pick 2026-10-18; was e02)
  brakka: 'default',
  liubei: 'default',
}

/** Skin promotion 2026-10-19: these costumes became the hero's BASE art (heroes/<hero>_N, anim/<hero>/walk_N); the old
 *  base art is the costume 'classic'. Old ids still resolve (?skin=bram:wayfarer -> default). Backups:
 *  assets/src/skin_promote_backup/<hero>/. */
export const PROMOTED_SKINS = {
  rosa: 'n10', yuki: 'n01', bram: 'wayfarer', fen: 'hunter', sera: 'l08', mira: 'storybook', rei: 'n02', sora: 's03', garrick: 'g01', gus: 'g08', thorgar: 't10', briar: 'i06', hana: 'h08', mei: 'm05', vesper: 'v01', hrolf: 'o05', morgash: 'w10', rook: 'r10', kit: 'k08', hawke: 'd14', rurik: 'd13', durgan: 'd20', jinx: 'a02', nyx: 'e18', liubei: 'l03',
  diaochan: 'moonfeather',   // 2026-10-31: design #3 became Diao Chan's main look (assets/src/c050_diaochan/swap_main_dc3.py)
  caifuren: 'phoenix',   // 2026-10-31: design #3 Golden Phoenix became Lady Cai's main look (assets/src/c095_caifuren/swap_main_cfr3.py)
};
/** A requested costume id -> the id to use now ('default' for a promoted costume). */
export function skinAlias(hero, sk) { return sk && PROMOTED_SKINS[hero] === sk ? 'default' : sk; }

// Retired from Lisa's (id sera) list: 'redwitch' became her base art, 'moonmage' became the hero Sora, 'shrinemaiden'
// became the camp shop-keeper NPC Neko (art kept in assets/img/heroes/skins/).

/** heroId -> skin id map for assets.skinMap (only non-default entries). */
/** Per-costume draw scale {'<hero>_<skin>': k} from SKINS entries with `scale` (hero sprites are drawn so the idle
 *  frame's content is HEROES.height tall; a bulky costume uses scale < 1 to look as big as the others). */
export function skinScales() {
  const out = {};
  for (const [hero, list] of Object.entries(SKINS)) for (const s of list) {
    if (s.id === 'default') continue;
    // EYE-LINE rule first (tools/eyes.py), then the old hand-set scale
    const ke = EYE_K['heroes/skins/' + hero + '_' + s.id], kb = EYE_K['heroes/' + hero];
    // `boost`: a hand-set multiplier on top of the eye line, for costumes whose small head makes them look short
    const k = (ke && kb ? ke / kb : s.scale || 1) * (s.boost || 1);
    if (k && Math.abs(k - 1) > 0.005) out[`${hero}_${s.id}`] = Math.round(k * 1000) / 1000;
  }
  return out;
}
export function skinMap() {
  const out = {}
  for (const [hero, sk] of Object.entries(ACTIVE_SKINS)) if (sk && sk !== 'default') out[hero] = sk
  return out
}
