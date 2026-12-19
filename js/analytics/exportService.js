/* Export Service — JSON & CSV Download for GitHub /logs/ Push */
import { buildRunLogPayload, getSavedRuns } from './runLogger.js';

export function downloadText(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType || 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(function() { URL.revokeObjectURL(url); }, 1000);
}

export function exportCurrentRunJson(s) {
  const payload = buildRunLogPayload(s);
  downloadText(JSON.stringify(payload, null, 2), payload.run_id + '.json', 'application/json');
}

export function exportCurrentRunCsv(s) {
  const headers = ['step','challenge','mobScaleLevel','stage','timerSec','eHP','dps1T','dpsAoE','curses','radPower','radChancePct','advisorTop1','picked','isOverride','taskType','durationSec','failProbPct','failed','pullsDelta'];
  const rows = [headers.join(',')];
  for (const d of (s.decisionTrace || [])) {
    rows.push(headers.map(h => JSON.stringify(d[h] != null ? d[h] : '')).join(','));
  }
  downloadText(rows.join('\n'), s.runId + '_decisions.csv', 'text/csv');
}

export function exportAllArchivedRunsJson() {
  const runs = getSavedRuns();
  downloadText(JSON.stringify({ schema_version: '4.0.0', count: runs.length, runs: runs }, null, 2), 'simu_runs_archive.json', 'application/json');
}
