/* End Reward Chest Interactive & Auto Panel (True S/(S+1) Sacrifice & Tokens — v4.2) */
import { MAX_TOKENS_PER_RUN } from '../engine/state.js';
import { openEndChest } from '../engine/chestEngine.js';
import { esc } from './uiHelpers.js';

export function renderChestPanel(container, s, handlers) {
  if (!s.runEnded) {
    container.innerHTML = '';
    return;
  }
  if (!s.chestOpened) openEndChest(s);
  const cr = s.chestRewards;
  const cs = s.chestState;

  const histRows = cs.history.map(h =>
    '<tr>' +
      '<td>#' + h.rollNum + '</td>' +
      '<td>' + esc(h.action) + '</td>' +
      '<td><b>' + h.pulls + '</b></td>' +
      '<td>' + (h.shinies > 0 ? '<b style="color:#fcd34d">✨ Shiny x' + h.shinies + '</b>' : (h.mythics > 0 ? '<b style="color:#6ee7b7">🔥 Mythic x' + h.mythics + '</b>' : '—')) + '</td>' +
      '<td>' + h.augments + '</td>' +
      '<td>' + h.fabled + '</td>' +
      '<td>' + h.tomes + '</td>' +
      '<td>' + h.legendary + '</td>' +
    '</tr>'
  ).join('');

  const canToken = (s.tokensUsed || 0) < MAX_TOKENS_PER_RUN && !cs.sacrificed;
  const canReroll = !cs.sacrificed && cs.rerollsLeft > 0;
  const canSac = !cs.sacrificed && cs.sacrificesLeft > 0;

  let sacBtnLabel = '🩸 Sacrifice (0)';
  if (cs.allInConverted) {
    sacBtnLabel = '🩸 Sacrifice (All In → +3 RR/Sac)';
  } else if (cs.sacrificed) {
    sacBtnLabel = '🩸 Đã Sacrifice (+' + cs.sacrificedPullsBanked + 'P)';
  } else if (cs.sacrificesLeft > 0) {
    sacBtnLabel = '🩸 Sacrifice ' + cs.sacrificesLeft + 'x (Lưu ' + cs.sacrificeRetentionPct + '% → +' + cs.sacrificePreviewPulls + 'P run sau)';
  }

  const sacrificedBanner = cs.sacrificed
    ? '<div style="margin-top:8px;padding:10px;border-radius:8px;background:rgba(192,132,252,0.14);border:1px solid #a855f7;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
        '<div style="font-size:12px;color:#f3e8ff">🏦 <b>Đã Sacrifice (' + cs.sacrificedCountUsed + '/' + (cs.sacrificedCountUsed + 1) + ' = ' + cs.sacrificeRetentionPct + '%):</b> Bỏ toàn bộ rương hiện tại và chuyển <b style="color:#fcd34d">+' + cs.sacrificedPullsBanked.toLocaleString('en-US') + ' Pulls</b> vào Camp Bank (<b>' + esc(s.camp) + '</b>) cho run tiếp theo!</div>' +
        '<button class="btn btn-emerald" id="btn-chest-next-run">🚀 Chạy Run Kế Tiếp (+' + cs.sacrificedPullsBanked + 'P)</button>' +
      '</div>'
    : '';

  container.innerHTML =
    '<div class="menu-box" style="border-color:' + (cs.sacrificed ? '#a855f7' : 'var(--emerald)') + '">' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px">' +
        '<div>' +
          '<strong style="color:#6ee7b7;font-size:14px">🏁 Run Kết Thúc: ' + esc(s.endReason) + '</strong>' +
          '<div style="font-size:12px;margin-top:3px">Effective Pulls: <b>' + cs.totalEffectivePulls.toLocaleString('en-US') + '</b> · Pulls/Lượt: <b>' + cs.pullsPerRoll + '</b> · Tokens: <b>' + (s.tokensUsed || 0) + '/' + MAX_TOKENS_PER_RUN + '</b> · Đã Roll: <b>' + cs.totalPullsRolled.toLocaleString('en-US') + 'P</b> (' + cs.rollCount + ' lần)</div>' +
          '<div style="font-size:11px;color:var(--muted);margin-top:2px">Xác suất cả run — Mythic: <b>' + cs.pMythicTotal + '%</b> · Shiny: <b>' + cs.pShinyTotal + '%</b> · Augment: <b>' + cs.pAugTotal + '%</b>' +
            (cs.sacrificesLeft > 0 ? ' · Sacrifice giữ <b>' + cs.sacrificesLeft + '/' + (cs.sacrificesLeft + 1) + ' (' + cs.sacrificeRetentionPct + '%)</b> = <b>+' + cs.sacrificePreviewPulls + 'P</b>' : '') +
          '</div>' +
        '</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:6px">' +
          '<button class="btn btn-gold" id="btn-chest-rr" ' + (canReroll ? '' : 'disabled') + '>🎲 Reroll (' + cs.rerollsLeft + ')</button>' +
          '<button class="btn btn-emerald" id="btn-chest-auto" ' + (canReroll ? '' : 'disabled') + '>⚡ Auto Săn Mythic</button>' +
          '<button class="btn" id="btn-chest-burn" ' + (canReroll ? '' : 'disabled') + '>🔥 Đốt Hết Reroll</button>' +
          '<button class="btn btn-crimson" id="btn-chest-sac" ' + (canSac ? '' : 'disabled') + '>' + sacBtnLabel + '</button>' +
          '<button class="btn" id="btn-chest-token" ' + (canToken ? '' : 'disabled') + '>🎟️ Token (' + (s.tokensUsed || 0) + '/' + MAX_TOKENS_PER_RUN + ')</button>' +
          '<button class="btn" id="btn-chest-save">💾 Lưu &amp; Xuất Log</button>' +
        '</div>' +
      '</div>' +
      sacrificedBanner +
      '<div style="margin-top:8px;padding:9px;background:var(--panel-2);border-radius:7px;font-size:12px;display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px">' +
        '<div>🎁 <b>Lượt #' + cr.rollNum + ':</b> ' +
          (cr.gotShiny ? '<strong style="color:#fcd34d">✨ SHINY MYTHIC x' + cr.shinies + '!</strong>' : (cr.gotMythic ? '<strong style="color:#6ee7b7">🔥 MYTHIC x' + cr.mythics + '!</strong>' : 'Chưa ra Mythic')) +
          ' · Aug: <b>' + cr.augments + '</b> · Fabled: <b>' + cr.fabled + '</b> · Tome: <b>' + cr.tomes + '</b>' +
        '</div>' +
        '<div style="color:#fcd34d">Tổng Mythic: <b>' + cs.totalMythics + '</b> (Shiny: <b>' + cs.totalShinies + '</b>) · Tổng Aug: <b>' + cs.totalAugments + '</b></div>' +
      '</div>' +
      '<div style="margin-top:8px;max-height:170px;overflow-y:auto">' +
        '<table><thead><tr><th>#</th><th>Hành Động</th><th>Pulls</th><th>Mythic / Shiny</th><th>Aug</th><th>Fabled</th><th>Tome</th><th>Leg</th></tr></thead><tbody>' + histRows + '</tbody></table>' +
      '</div>' +
    '</div>';

  const bRr = container.querySelector('#btn-chest-rr');
  if (bRr) bRr.onclick = handlers.onReroll;
  const bSac = container.querySelector('#btn-chest-sac');
  if (bSac) bSac.onclick = handlers.onSacrifice;
  const bAuto = container.querySelector('#btn-chest-auto');
  if (bAuto) bAuto.onclick = handlers.onAutoMythic;
  const bBurn = container.querySelector('#btn-chest-burn');
  if (bBurn) bBurn.onclick = handlers.onBurnAll;
  const bTok = container.querySelector('#btn-chest-token');
  if (bTok) bTok.onclick = handlers.onUseToken;
  const bSave = container.querySelector('#btn-chest-save');
  if (bSave) bSave.onclick = handlers.onSaveExport;
  const bNext = container.querySelector('#btn-chest-next-run');
  if (bNext) bNext.onclick = handlers.onNextRunWithBank;
}
