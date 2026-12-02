# Phân tích cập nhật Samkok Monster — 02/12/2026

Bản đang chạy trên web gốc khai báo snapshot `v/1e1bb17917d1`, thay cho `v/eb72336e322b` của bản clone. Đã tải 731 tệp công khai gồm danh sách preload, các import tương đối có đường dẫn literal, balance overrides và rig JSON; tất cả tải thành công. So sánh có chuẩn hóa CRLF/LF cho thấy 15 tệp cũ thay đổi thực sự và 2 module mới. Một khác biệt khác, `game/gacha_net.js`, chỉ là bản vá riêng đã có trên clone; không nên ghi đè nó.

## Thay đổi quan sát được

- **20 nhân vật Bitmon (`b001`–`b020`)**: hai module mới `data/heroes_bitmon.js` và `game/abilities_bitmon.js`; mỗi nhân vật có bộ bốn kỹ năng, hỗ trợ hai phím E/R bên cạnh skill và ultimate. Player và NPC trại dùng hình đi bộ tám hướng khi tài nguyên tương ứng đã tải. Roster đăng ký các nhân vật này. Mã nguồn chỉ tự cấp quyền sở hữu Bitmon trên localhost; không tự mở khóa chúng trên bản hosted.
- **Training Arena**: reset cả cooldown `skill3Cd`/`skill4Cd`, cho phép thử E/R liên tục.
- **Vào chơi bằng tài khoản khách**: `guestStart()` gọi `POST /api/guest`. `cloudGate()` tự yêu cầu phiên khách khi chưa có token, sau đó vẫn đọc `/api/me` và tải save bình thường. Backend riêng cần bổ sung endpoint với cấu trúc phiên giống đăng ký/đăng nhập, trước khi cập nhật client; nếu thiếu thì người mới vẫn bị đưa về login/down.
- **Thư thưởng vé triệu hồi**: thư không phải thư người chơi có thể mang `tickets:{SSR,SS,A}`. Client chuẩn hóa tối đa 999 vé mỗi tier, hiển thị vé và số lượt đổi, cộng vào `profile.gacha.tickets` đúng một lần nhờ trạng thái `paid`; claim-all tổng hợp số vé. Đây là khả năng hỗ trợ dữ liệu thư, không phải bằng chứng bản clone cần tự phát chiến dịch đền bù CBT của máy chủ gốc.
- **Phần thưởng Explore**: `STORY_BATTLE_REWARD.star` giảm từ 1 về 0. Gold và `perChapter` giữ 150. Chú thích trong tệp ghi ngày 01/12 và mục đích trước OBT; đây là chú thích của phía upstream, chưa được xác nhận bằng phiên chơi trực tiếp.
- **Cân bằng vật phẩm**: balance override thêm 55 cấu hình chỉ số cho đồ hunt/relic, gồm HP, ATK, MATK, DEF, MDEF, SPD và crit; các khóa cũ khác không thay đổi. `savedAt` thay từ ngày 06/11 sang 09/11 nhưng không được dùng như ngày phát hành của toàn bản snapshot.
- `boss_signatures.SHAPES` được export để trang prototype khác có thể gọi; HUD có cờ `noHeroPanels`; trại cập nhật hướng `vx/vy` khi đi bằng bàn phím.

## Tương thích với backend riêng

Chỉ thấy **một endpoint mới `/api/guest`**, không thấy endpoint cũ bị bỏ trong đồ thị mã đã tải. Các contract chợ/PvP/World Boss/paid actions/gacha khác giữ nguyên. Phải giữ nguyên bản vá canonical-profile trong `gacha_net.js`: backend riêng đã trao tướng và trả profile; nếu lấy nguyên bản upstream sẽ trao tướng lần hai ở client và thay đổi traits/copies.

Các số liệu balance dùng chung cần được áp dụng cho Node backend và Worker trước khi nạp rule modules, giống thứ tự `overrides_boot.js` của client. Không thay định dạng save cũ; các trường Bitmon cooldown là trạng thái trận đấu, còn thư vé được chuẩn hóa và có cờ claim-once.

## Bằng chứng và giới hạn

- `current-changes.json`: danh sách tệp đổi/thêm và phân loại bản vá riêng.
- `changes.diff`: diff đã chuẩn hóa xuống dòng.
- `balance-changes.json`: mọi đường dẫn JSON thay đổi với giá trị trước/sau.
- `download-current.json`, `extra-downloads.json`, `source-provenance.json`: URL nguồn, kích thước và SHA-256.

Đây là phân tích mã được máy chủ gửi công khai, không phải kiểm chứng chạy từng tính năng trên tài khoản game gốc. Không đăng nhập, không thay đổi dữ liệu máy chủ gốc và không đọc mã backend riêng của họ. Các trang prototype không được main game tham chiếu chưa được xem là phần cập nhật bắt buộc.

## Independent backend integration

Implemented POST /api/guest with durable private sessions, authenticated-session reuse, isolation and rate limiting. Existing registered accounts keep their credentials and saves. Guest sessions are temporary; no unobserved account-upgrade API was invented. No database wipe or schema migration is required.

Preserved canonical-profile gacha handling to avoid duplicate grants. Imported all 55 new item stat overrides through the same balance bootstrap used by the browser and server. Ticket mail claiming is tested across save/reload; historical CBT/OBT compensation was not fabricated for this installation.

Bitmon ownership follows upstream: all20 are available for local testing; hosted accounts are not automatically granted monsters that the original public server does not grant.

Existing changed sprite packs use versioned R2 keys so cached old atlases can still retrieve their original bytes. Previous asset files are retained. This is static public-client comparison and independent-backend integration; it is not an inspection of the original private server.
