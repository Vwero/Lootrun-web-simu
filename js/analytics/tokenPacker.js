/* AI Token Packer — Compress Simu Runs Into Token-Efficient Context Bundle */
import { getSavedRuns, buildRunLogPayload } from './runLogger.js';
import { computeReinforceSuggestions } from './weightReinforcer.js';

export function buildAiTokenBundle(currentState) {
  const current = buildRunLogPayload(currentState);
  const archived = getSavedRuns();
  const runs = [current].concat(archived.filter(r => r.run_id !== current.run_id));
  const reinf = computeReinforceSuggestions(current);

  const byBuild = {};
  const byCamp = {};
  const stageOverrides = {};

  for (const r of runs) {
    const bk = r.warrior_build || 'ASCENDANCY';
    if (!byBuild[bk]) byBuild[bk] = { runs: 0, effSum: 0, chalSum: 0, failSum: 0 };
    byBuild[bk].runs++;
    byBuild[bk].effSum += r.summary.effective_pulls || 0;
    byBuild[bk].chalSum += r.summary.challenges_completed || 0;
    byBuild[bk].failSum += r.summary.failed_challenges || 0;

    const ck = r.camp;
    if (!byCamp[ck]) byCamp[ck] = { runs: 0, effSum: 0, failSum: 0 };
    byCamp[ck].runs++;
    byCamp[ck].effSum += r.summary.effective_pulls || 0;
    byCamp[ck].failSum += r.summary.failed_challenges || 0;

    for (const d of (r.decisions || [])) {
      if (d.isOverride) {
        const key = d.stage + ': ' + d.advisorTop1 + ' -> ' + d.picked;
        stageOverrides[key] = (stageOverrides[key] || 0) + 1;
      }
    }
  }

  const topOverrides = Object.entries(stageOverrides)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([pattern, count]) => ({ pattern, count }));

  const compactJson = {
    bundle_type: 'wynnlootrun_ai_compact_v4',
    runs_aggregated: runs.length,
    build_matrix: Object.fromEntries(Object.entries(byBuild).map(([k, v]) => [
      k, { runs: v.runs, avg_eff_pulls: Math.round(v.effSum / v.runs), avg_chals: Number((v.chalSum / v.runs).toFixed(1)), avg_fails: Number((v.failSum / v.runs).toFixed(2)) }
    ])),
    camp_matrix: Object.fromEntries(Object.entries(byCamp).map(([k, v]) => [
      k, { runs: v.runs, avg_eff_pulls: Math.round(v.effSum / v.runs), avg_fails: Number((v.failSum / v.runs).toFixed(2)) }
    ])),
    top_player_overrides: topOverrides,
    suggested_weight_overrides: reinf.overrides
  };

  const promptText = [
    '# AI WEIGHT OPTIMIZATION PROMPT (TOKEN-PACKED)',
    'Phân tích gói dữ liệu nén dưới đây từ WynnLootrun Simulator v4.0 (Patch 2.2.7, Warrior Ascendancy / Idol @ 12 CPS).',
    'Nhiệm vụ:',
    '1. Đối chiếu các điểm người chơi chọn khác Advisor (`top_player_overrides`) theo từng Stage.',
    '2. Đề xuất bảng JSON `weight_overrides` mới (tối đa ±20đ/beacon) để tối ưu Effective Pulls và giữ tỉ lệ fail < 2.2%.',
    '',
    '```json',
    JSON.stringify(compactJson, null, 2),
    '```'
  ].join('\n');

  return { compactJson, promptText, estTokens: Math.round(promptText.length / 4) };
}
