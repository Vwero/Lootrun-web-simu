/* Lower Workspace: Warrior Spell & Boon Breakdown + Run Log */
import { WARRIOR_BUILDS } from '../data/warriorBuilds.js';
import { hasMission } from '../engine/state.js';
import { evaluateChallengeHazard } from '../engine/challengeEngine.js';
import { esc } from './uiHelpers.js';

export function renderWarriorBreakdown(container, s, metrics) {
  const build = WARRIOR_BUILDS[s.warriorBuild] || WARRIOR_BUILDS.ASCENDANCY;
  const p = metrics.playerStats;

  const spellRows = p.spellBreakdown.map(sp =>
    '<tr>' +
      '<td style="' + (sp.highlight ? 'color:#6ee7b7;font-weight:700' : '') + '">' + esc(sp.name) + '</td>' +
      '<td style="font-family:var(--font-mono);font-weight:800">' +
        (typeof sp.val === 'number' ? sp.val.toLocaleString('en-US') : esc(sp.val)) + (sp.suffix || '') +
      '</td>' +
      '<td style="font-size:11px;color:var(--muted)">' + esc(sp.extra || '') + '</td>' +
    '</tr>'
  ).join('');

  const boonsHtml = s.boons.length
    ? s.boons.map(b => {
        const effP = Math.round(Math.min(1000, b.potencyPct * (hasMission(s, 'ORPHIONS_GRACE') ? 1.5 : 1.0)));
        return '<span class="chip chip-purple">' + esc(b.name) + ' (' + effP + '%)</span>';
      }).join(' ')
    : '<span style="color:var(--muted);font-size:11px">Chưa có Boon (lấy Blue Beacon để scale eHP &amp; DPS)</span>';

  const taskChips = ['Loot Chests', 'Slay', 'Defend', 'Destroy Objective'].map(tt => {
    const hz = evaluateChallengeHazard(s, tt);
    return '<span class="chip">' + tt + ': <b>' + (hz.failProb * 100).toFixed(1) + '%</b> (~' + hz.estDurationSec + 's)</span>';
  }).join(' ');

  container.innerHTML =
    '<div style="font-size:11px;color:var(--muted);margin-bottom:6px">' +
      '<b>' + esc(build.name) + '</b> · ' + esc(build.cycleDesc) +
    '</div>' +
    '<table style="margin-bottom:9px"><thead><tr><th>Kỹ Năng / Cycle (Patch 2.2.7.0)</th><th>Giá Trị Live</th><th>Ghi Chú</th></tr></thead><tbody>' + spellRows + '</tbody></table>' +
    '<div style="font-size:10.5px;color:var(--muted);margin-bottom:4px">4 LOẠI TASK — TỈ LỆ FAIL &amp; THỜI GIAN DỰ KIẾN</div>' +
    '<div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:9px">' + taskChips + '</div>' +
    '<div style="font-size:10.5px;color:var(--muted);margin-bottom:4px">BOONS ĐANG SỞ HỮU (' + s.boons.length + '/30)</div>' +
    '<div style="display:flex;flex-wrap:wrap;gap:5px">' + boonsHtml + '</div>';
}

export function renderRunLog(listEl, countEl, s) {
  countEl.textContent = s.logs.length + ' dòng';
  listEl.innerHTML = s.logs.map(l =>
    '<div class="log-line ' + esc(l.cls) + '">' + esc(l.text) + '</div>'
  ).join('');
}
