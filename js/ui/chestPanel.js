/* End Reward Chest Interactive & Auto Panel */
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

  container.innerHTML =
    '<div class="menu-box" style="border-color:var(--emerald)">' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px">' +
        '<div>' +
          '<strong style="color:#6ee7b7;font-size:14px">🏁 Run Kết Thúc: ' + esc(s.endReason) + '</strong>' +
          '<div style="font-size:12px;margin-top:3px">Effective Pulls: <b>' + cs.totalEffectivePulls.toLocaleString('en-US') + '</b> · Pulls/Lượt: <b>' + cs.pullsPerRoll + '</b> · Đã Roll: <b>' + cs.totalPullsRolled.toLocaleString('en-US') + 'P</b> (' + cs.rollCount + ' lần)</div>' +
          '<div style="font-size:11px;color:var(--muted);margin-top:2px">Xác suất cả run — Mythic: <b>' + cs.pMythicTotal + '%</b> · Shiny: <b>' + cs.pShinyTotal + '%</b> · Augment: <b>' + cs.pAugTotal + '%</b></div>' +
        '</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:6px">' +
          '<button class="btn btn-gold" id="btn-chest-rr" ' + (cs.rerollsLeft <= 0 ? 'disabled' : '') + '>🎲 Reroll (' + cs.rerollsLeft + ')</button>' +
          '<button class="btn btn-crimson" id="btn-chest-sac" ' + (cs.sacrificesLeft <= 0 ? 'disabled' : '') + '>🩸 Sacrifice 80% (' + cs.sacrificesLeft + ')</button>' +
          '<button class="btn btn-emerald" id="btn-chest-auto" ' + (cs.rerollsLeft <= 0 ? 'disabled' : '') + '>⚡ Auto Săn Mythic</button>' +
          '<button class="btn" id="btn-chest-burn" ' + ((cs.rerollsLeft <= 0 && cs.sacrificesLeft <= 0) ? 'disabled' : '') + '>🔥 Đốt Hết Rương</button>' +
          '<button class="btn" id="btn-chest-save">💾 Lưu &amp; Xuất Log</button>' +
        '</div>' +
      '</div>' +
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
  const bSave = container.querySelector('#btn-chest-save');
  if (bSave) bSave.onclick = handlers.onSaveExport;
}
