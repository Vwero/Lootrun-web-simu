# WynnLootrun Tactical Simulator v4.0 (Modular ES Modules — GitHub Pages)

Web giả lập chiến thuật **Wynncraft Lootrun (Patch 2.2.7 / Mod v2.6.8 Stage-Risk Engine)** viết theo kiến trúc **ES Modules thuần** (không cần server/bundler), tối ưu cho **GitHub Pages**.

## Điểm nâng cấp chính ở v4.0
- **Kiến trúc chia nhỏ file hoàn toàn (`/css/`, `/js/data/`, `/js/engine/`, `/js/advisor/`, `/js/ui/`, `/js/analytics/`):** Tách riêng dữ liệu, lõi mô phỏng, thuật toán weight, giao diện và công cụ xuất log.
- **Lõi Warrior `eHP` & `DPS` chuẩn WynnBuilder 2.2.7.0:**
  - **Warrior Ascendancy (Paladin / Fallen):** Giữ nguyên combo `War Scream` liên tục → `Uppercut` (`Sacred Surge` + `Consecration` + `Fireworks` + `Hallowed Blaze`) + `Bash` kích `Radiance` (+12% IDs), **tự điều tiết CPS cân bằng giữa Blood Pact & HPR** để cast liên tục không tụt máu; `Divine Right` chuyển HP Boons thành cả eHP lẫn sát thương Smite hàng triệu.
  - **Warrior Idol (Battle Monk Generalist):** Main cycle `[Bash(P) > Upper > Charge] + 2x [Upper(P) > Charge > Scream]` + `Cyclone` đạt `200k+ DPS` đơn mục tiêu ở 12 CPS và giảm ~14% thời gian di chuyển.
- **Scale quái chuẩn Patch 2.2.7:**
  - Tách biến `mobScaleLevel`: **PASS Green Beacon không tăng scale quái**; **FAIL Challenge vẫn trừ thời gian và tăng scale quái**.
  - Cập nhật Mission/Trial 2.2.7 (`Gain Time` 7–10p, `Open Chests` 7–10, `Blue` 1 Boon, `Sacrificial Ritual` +2, `Sprezzatura` 6 chals/RR).
- **Revamp UI phong cách Wynnbuilder:** Thanh chỉ số (`DPS 1T/AoE`, `eHP`, `Boon Potency`, `Curse`, `Radiance Power`, `Radiance Chance`) nằm trên cùng; bên trái là Beacon Offer; sát bên phải là bảng `Red / Orange / Rainbow / Requiem Remain` và ngay bên dưới là `Active Gray` / `Complete Gray` / `Crimson`; có banner thưởng hoàn thành Mission.
- **Export Log, Reinforce Weight & AI Token Packer:** Xuất `.json`/`.csv` để đẩy vào `/logs/` trên GitHub, đề xuất chỉnh weight từ hành vi chọn khác Advisor, kèm `sql/schema_neon.sql` và script `tools/pack_analytics.py` tiết kiệm token cho AI.

## Triển khai lên GitHub Pages
1. Giải nén toàn bộ thư mục này vào gốc nhánh `main` của kho GitHub.
2. Vào **Settings → Pages → Build and deployment**: chọn `Deploy from a branch`, nhánh `main`, thư mục `/ (root)` rồi bấm **Save**.
3. Mở `https://<username>.github.io/<repo>/` (Lưu ý: ES Modules `type="module"` yêu cầu chạy qua HTTP như GitHub Pages hoặc `python -m http.server`, không mở bằng `file://`).
