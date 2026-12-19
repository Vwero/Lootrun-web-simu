/* Tab 3: Logs Archive, Weight Reinforcement, AI Token Packer, Camp Banks & Manual Chest Tester (v4.2) */
import { CALIB } from '../data/calibration.js';
import { rollSingleChestBatch } from '../engine/chestEngine.js';
import { getSavedRuns, buildRunLogPayload } from '../analytics/runLogger.js';
import { computeReinforceSuggestions, applyReinforcedOverrides } from '../analytics/weightReinforcer.js';
import { buildAiTokenBundle } from '../analytics/tokenPacker.js';
import { getAllCampBanks, sacrificeRetentionRatio, computeSacrificedPulls } from '../analytics/campBank.js';
import { getWeightOverrides } from '../advisor/weightEngine.js';
import { esc } from './uiHelpers.js';

export function renderAnalyticsTab(s) {
  const camps = CALIB[s.calibMode].camps;
  const banks = getAllCampBanks();
  document.getElementById('camp-table-body').innerHTML = Object.entries(camps).map(([k, v]) => {
    const bp = (banks[k] && banks[k].bankedPulls) ? banks[k].bankedPulls : 0;
    return '<tr><td><b>' + esc(v.display_name) + '</b></td><td>+' + Math.round(v.mob_hp_per_chal * 100) + '%/ch</td><td>+' + Math.round(v.mob_dmg_per_chal * 100) + '%/ch</td><td>+' + v.time_per_chal_sec + 's</td><td>' + v.median_sec_per_challenge + 's</td><td>' + (((v.elite_fail_rate != null ? v.elite_fail_rate : v.empirical_fail_rate) || 0) * 100).toFixed(2) + '%</td><td style="color:' + (bp > 0 ? '#fcd34d' : 'var(--muted)') + '"><b>' + bp + 'P</b></td></tr>';
  }).join('');

  const saved = getSavedRuns();
  const reinf = computeReinforceSuggestions(buildRunLogPayload(s));
  const curOv = getWeightOverrides();

  document.getElementById('archive-meta').textContent =
    'Đã lưu ' + saved.length + ' simu run trong trình duyệt · Phân tích ' + reinf.totalDecs + ' quyết định (' + reinf.totalOverrides + ' lần chọn khác Advisor)';

  const ovRows = reinf.details.length
    ? reinf.details.map(d =>
        '<tr><td><b>' + esc(d.beacon) + '</b></td><td style="color:' + (d.delta > 0 ? '#6ee7b7' : '#fca5a5') + '"><b>' + (d.delta > 0 ? '+' : '') + d.delta + 'đ</b></td><td>' + d.overriddenTo + '</td><td>' + d.rejectedAsTop1 + '</td><td>' + (curOv[d.beacon] != null ? curOv[d.beacon] + 'đ' : '0') + '</td></tr>'
      ).join('')
    : '<tr><td colspan="5" style="color:var(--muted)">Chưa có đủ lượt chọn khác Advisor để đề xuất chỉnh weight. Hãy tự chơi vài lượt hoặc lưu thêm run!</td></tr>';
  document.getElementById('reinforce-table-body').innerHTML = ovRows;

  const bundle = buildAiTokenBundle(s);
  document.getElementById('ai-token-meta').textContent = 'Ước tính: ~' + bundle.estTokens + ' tokens (đã nén từ ' + bundle.compactJson.runs_aggregated + ' run)';
  document.getElementById('ai-prompt-preview').value = bundle.promptText;
}

export function applyCurrentReinforce(s) {
  const reinf = computeReinforceSuggestions(buildRunLogPayload(s));
  applyReinforcedOverrides(reinf.overrides);
  return reinf.overrides;
}

export function runManualChestTest() {
  const basePulls = Math.max(1, Number(document.getElementById('man-pulls').value) || 450);
  const baseRrs = Math.max(0, Number(document.getElementById('man-rr').value) || 5);
  const sacs = Math.max(0, Number(document.getElementById('man-sac').value) || 1);
  const tokens = Math.max(0, Math.min(3, Math.floor(Number(document.getElementById('man-tokens').value) || 0)));

  const totalPulls = basePulls + tokens * 10;
  const totalRrs = baseRrs + tokens;
  const effPulls = totalPulls * (1 + totalRrs);
  const sacRatio = sacrificeRetentionRatio(sacs);
  const bankedNext = computeSacrificedPulls(totalPulls, sacs);

  let totMyth = 0;
  let totShiny = 0;
  let totAug = 0;
  const lines = [];

  for (let i = 0; i <= totalRrs; i++) {
    const b = rollSingleChestBatch(totalPulls);
    totMyth += b.mythics; totShiny += b.shinies; totAug += b.augments;
    lines.push('Roll #' + (i + 1) + ' (' + totalPulls + 'P): ' + (b.shinies ? '✨Shiny x' + b.shinies : (b.mythics ? '🔥Mythic x' + b.mythics : '0 Mythic')) + ' · Aug ' + b.augments);
  }

  const sacNote = sacs > 0
    ? ('<div style="margin-top:6px;color:#e9d5ff">🩸 Nếu không ưng và bấm <b>Sacrifice (' + sacs + 'x)</b>: Giữ <b>' + sacs + '/' + (sacs + 1) + ' (' + (sacRatio * 100).toFixed(1) + '%)</b> → Chuyển <b>+' + bankedNext.toLocaleString('en-US') + ' Pulls</b> sang run tiếp theo!</div>')
    : '<div style="margin-top:6px;color:var(--muted)">🩸 Sacrifice = 0 (không thể chuyển pulls sang run sau)</div>';

  document.getElementById('man-chest-out').innerHTML =
    '<div style="margin-bottom:5px">Sau cộng ' + tokens + ' Token (+' + (tokens * 10) + 'P, +' + tokens + ' RR): <b>' + totalPulls + 'P × ' + (1 + totalRrs) + ' lượt = ' + effPulls.toLocaleString('en-US') + ' Effective Pulls</b></div>' +
    '<div style="margin-bottom:6px">Kết quả Roll: <b style="color:#6ee7b7">' + totMyth + ' Mythic</b> (<b style="color:#fcd34d">' + totShiny + ' Shiny</b>) · <b>' + totAug + ' Augments</b></div>' +
    '<div style="font-size:11px;color:var(--muted)">' + lines.join(' | ') + '</div>' +
    sacNote;
}
