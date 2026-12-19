# WynnLootrun Tactical Simulator v4.4 (Full 6-Layer Weight Port — GitHub Pages)

Web giả lập chiến thuật **Wynncraft Lootrun (Patch 2.2.7 / Full Port Hệ Thống Weight 6 Tầng từ `WynLootrun-main`)** viết theo kiến trúc **ES Modules thuần** tối ưu cho **GitHub Pages**.

## Nâng cấp nổi bật ở v4.4
- **Port trọn bộ kiến trúc Weight 6 tầng từ `WynLootrun-main`:**
  - `weightsConfig.js`: Giữ nguyên bộ hằng số chuẩn (`requireAquaBeforeWhite = true`, delta tiers `3/7/14/20/28/45`, `maxModifierCap = ±60`, ngưỡng Reroll `74/66`).
  - `dynamicWeights.js`: Ma trận 8 trục động theo 4 `Goal` (`MAX_PULL`, `CASHOUT`, `SACRIFICE_STACK`, `FLYING_CHEST`) + 4 hệ số `PoolMultipliers`.
  - `synergyMatrix.js`: Tách `normalDelta` (kẹp ±60) và `overrideDelta` (xuyên trần cho `Emergency Save` White `+75/+115`, Green `+115`).
  - `stageEvaluator.js` + `stageRiskOverlay.js`: 7 giai đoạn vòng đời, rủi ro 4 trục kèm `PaceMetrics`, bộ lọc `Skip Crimson 1/2 (-68)`, bảo trì xuyên giai đoạn (`lowRunwayCritical/Warning`, `Orange 6->5`, `Dark Gray 1/k`).
  - `beaconCycleController.js` + `aquaAndScarcity.js` + `nextOfferProb.js`: Chu kỳ `Porphy/Equilibrium`, `Chronotrigger`, `Jester's Scheme`, `Ostinato`, chi phí cơ hội 2 lượt của `Aqua` và mô hình xác suất without-replacement.
- **Sửa dứt điểm lỗi kẹt C12–C24 ở Auto Run:** Mở khóa `WHITE` ở `Rem = 1` và khôi phục trọng số spawn `WHITE` không bị pha loãng khi chưa dùng hết lượt; thêm badge hạng **`S+ / S / A / B / C / AVOID`** ngay trên từng thẻ Beacon.
- **Giữ nguyên toàn bộ tính năng v4.0–v4.3:** Build **Warrior Ascendancy** (HPR-balanced CPS) & **Idol** chuẩn WynnBuilder 2.2.7, đủ **33/33 Missions** & **14/14 Trials**, **Lootrun Tokens (0–3)**, **True Sacrifice `S / (S+1)` + Camp Bank**, bảng tóm tắt sau challenge kiểu Minecraft chat, Monte Carlo A/B và Export Log.
