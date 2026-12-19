/* Tab 3: Logs Archive, Weight Reinforcement, AI Token Packer, Manual Chest Tester & Camp Table */
import { CALIB } from '../data/calibration.js';
import { rollSingleChestBatch } from '../engine/chestEngine.js';
import { getSavedRuns, buildRunLogPayload } from '../analytics/runLogger.js';
import { computeReinforceSuggestions, applyReinforcedOverrides } from '../analytics/weightReinforcer.js';
import { buildAiTokenBundle } from '../analytics/tokenPacker.js';
import { getWeightOverrides } from '../advisor/weightEngine.js';
import { esc } from './uiHelpers.js';

export function renderAnalyticsTab(s) {
  const camps = CALIB[s.calibMode].camps;
  document.getElementById('camp-table-body').innerHTML = Object.entries(camps).map(([k, v]) =>
    '<tr><td><b>' + esc(v.display_name) + '</b></td><td>+' + Math.round(v.mob_hp_per_chal * 100) + '%/ch</td><td>+' + Math.round(v.mob_dmg_per_chal * 100) + '%/ch</td><td>+' + v.time_per_chal_sec + 's</td><td>' + v.median_sec_per_challenge + 's</td><td>' + (((v.elite_fail_rate != null ? v.elite_fail_rate : v.empirical_fail_rate) || 0) * 100).toFixed(2) + '%</td></tr>'
  ).join('');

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
  const pulls = Math.max(1, Number(document.getElementById('man-pulls').value) || 400);
  const rrs = Math.max(0, Number(document.getElementById('man-rr').value) || 5);
  const sacs = Math.max(0, Number(document.getElementById('man-sac').value) || 1);
  let curPulls = pulls;
  let totMyth = 0;
  let totShiny = 0;
  let totAug = 0;
  const lines = [];

  for (let i = 0; i <= rrs; i++) {
    const b = rollSingleChestBatch(curPulls);
    totMyth += b.mythics; totShiny += b.shinies; totAug += b.augments;
    lines.push('Roll #' + (i + 1) + ' (' + curPulls + 'P): ' + (b.shinies ? '✨Shiny x' + b.shinies : (b.mythics ? '🔥Mythic x' + b.mythics : '0 Mythic')) + ' · Aug ' + b.augments);
  }
  for (let j = 1; j <= sacs; j++) {
    curPulls = Math.floor(curPulls * 0.80);
    const b = rollSingleChestBatch(curPulls);
    totMyth += b.mythics; totShiny += b.shinies; totAug += b.augments;
    lines.push('Sac #' + j + ' (' + curPulls + 'P): ' + (b.shinies ? '✨Shiny x' + b.shinies : (b.mythics ? '🔥Mythic x' + b.mythics : '0 Mythic')) + ' · Aug ' + b.augments);
  }

  document.getElementById('man-chest-out').innerHTML =
    '<div style="margin-bottom:6px">Tổng kết: <b style="color:#6ee7b7">' + totMyth + ' Mythic</b> (<b style="color:#fcd34d">' + totShiny + ' Shiny</b>) · <b>' + totAug + ' Augments</b></div>' +
    '<div style="font-size:11px;color:var(--muted)">' + lines.join(' | ') + '</div>';
}
