/* Pending Selection Menu (Mission / Trial / Boon / Delete) & Mission Completion Reward Banner (v4.5) */
import { formatObjective } from '../data/missions.js';
import { rankMenuItems } from '../advisor/rerollAdvisor.js';
import { esc } from './uiHelpers.js';

function tierBadgeClass(t) {
  if (t === 'S+') return 'tier-sp';
  if (t === 'S') return 'tier-s';
  if (t === 'A') return 'tier-a';
  if (t === 'B') return 'tier-b';
  if (t === 'C') return 'tier-c';
  return 'tier-avoid';
}

export function renderMissionNotice(container, s, onDismiss) {
  if (!s.lastCompletedMissionNotice) {
    container.innerHTML = '';
    return;
  }
  const n = s.lastCompletedMissionNotice;
  container.innerHTML =
    '<div class="mission-reward-banner">' +
      '<div>' +
        '<div style="font-size:13px;font-weight:800;color:#6ee7b7">🎉 Hoàn Thành ' + esc(n.name) + ' (C' + n.challenge + ')</div>' +
        '<ul style="margin:4px 0 0 18px;font-size:12px;color:#f3f4f6">' +
          n.rewards.map(r => '<li>' + esc(r) + '</li>').join('') +
        '</ul>' +
      '</div>' +
      '<button class="btn" id="btn-dismiss-notice">✖ Ẩn</button>' +
    '</div>';

  const btn = container.querySelector('#btn-dismiss-notice');
  if (btn) btn.onclick = onDismiss;
}

export function renderPendingMenu(container, s, onSelectOption) {
  if (!s.pendingMenu || s.runEnded) {
    container.innerHTML = '';
    return;
  }
  const rankedMenu = rankMenuItems(s);
  const titles = {
    MISSION: '📜 Chọn 1 Mission (1/' + s.pendingMenu.options.length + ') · 8-Axis Combo & Bảo Hiểm RR/Sac/Token',
    TRIAL: '⚔️ Chọn 1 Trial (1/' + s.pendingMenu.options.length + ') · 8-Axis Combo & Bảo Hiểm RR/Sac/Token',
    DELETE_MISSION: '🗑️ Dark Gray: Chọn 1 Mission để Xóa',
    BOON: '🔷 Chọn 1 Boon (+' + s.pendingMenu.options[0].potencyPct + '% Potency)'
  };
  container.innerHTML =
    '<div class="menu-box">' +
      '<div style="font-weight:800;font-size:13px;color:var(--gold)">' + titles[s.pendingMenu.type] + '</div>' +
      '<div class="menu-grid">' +
      rankedMenu.map((entry, rIdx) => {
        const it = entry.item;
        const sTier = entry.scoreTier || 'B';
        const subObj = it.objType
          ? '<div style="font-size:11px;color:#6ee7b7;margin-top:3px">Mục tiêu: ' + esc(formatObjective(it.objType, it.target)) + '</div>'
          : '';
        const tagsHtml = (entry.tags || []).map(t => '<span class="tag tag-good">' + esc(t) + '</span>').join('') +
          (entry.warnings || []).map(w => '<span class="tag tag-warn">' + esc(w) + '</span>').join('');
        const terms = entry.terms || [];
        const bdHtml = terms.length > 0
          ? '<details class="bd-details" style="margin-top:6px"><summary>🔍 Chi tiết điểm (' + terms.length + ')</summary><div class="bd-list">' +
              terms.map(t => {
                const lCol = t.layer === 'ovr' ? '#fcd34d' : (t.layer === 'stage' ? '#7dd3fc' : (t.layer === 'syn' ? '#e9d5ff' : '#a1a1aa'));
                return '<div class="bd-row"><span style="color:' + lCol + '">' + esc(t.label) + '</span><span style="color:' + (t.delta >= 0 ? '#6ee7b7' : '#fca5a5') + '">' + (t.delta >= 0 ? '+' : '') + t.delta + '</span></div>';
              }).join('') +
            '</div></details>'
          : '';
        return '<div class="menu-item" style="cursor:default;display:flex;flex-direction:column;justify-content:space-between;gap:5px' + (rIdx === 0 ? ';border-color:var(--emerald)' : '') + '">' +
          '<div>' +
            '<div style="display:flex;justify-content:space-between;align-items:center;font-weight:800;font-size:12px;gap:6px">' +
              '<span>' + (rIdx === 0 ? '⭐ ' : '') + esc(it.name) + '</span>' +
              '<span style="display:inline-flex;align-items:center;gap:4px">' +
                '<span class="tier-badge ' + tierBadgeClass(sTier) + '">' + esc(sTier) + '</span>' +
                '<span style="color:var(--gold);font-family:var(--font-mono)">' + Math.round(entry.score) + 'đ</span>' +
              '</span>' +
            '</div>' +
            subObj +
            '<div style="font-size:11px;color:var(--muted);margin-top:4px">' + esc(it.desc) + '</div>' +
            (tagsHtml ? '<div class="b-tags" style="margin-top:5px">' + tagsHtml + '</div>' : '') +
            (entry.note ? '<div style="font-size:10px;color:#fcd34d;margin-top:3px">💡 ' + esc(entry.note) + '</div>' : '') +
            bdHtml +
          '</div>' +
          '<button class="btn ' + (rIdx === 0 ? 'btn-emerald' : '') + '" style="width:100%;margin-top:4px" data-midx="' + entry.idx + '">Chọn ' + esc(it.name) + '</button>' +
        '</div>';
      }).join('') +
      '</div>' +
    '</div>';

  container.querySelectorAll('button[data-midx]').forEach(btn => {
    btn.onclick = function() {
      onSelectOption(Number(btn.getAttribute('data-midx')));
    };
  });
}
