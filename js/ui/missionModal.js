/* Pending Selection Menu (Mission / Trial / Boon / Delete) & Mission Completion Reward Banner */
import { formatObjective } from '../data/missions.js';
import { rankMenuItems } from '../advisor/rerollAdvisor.js';
import { esc } from './uiHelpers.js';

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
    MISSION: '📜 Chọn 1 Mission (1/' + s.pendingMenu.options.length + ')',
    TRIAL: '⚔️ Chọn 1 Trial (1/' + s.pendingMenu.options.length + ')',
    DELETE_MISSION: '🗑️ Dark Gray: Chọn 1 Mission để Xóa',
    BOON: '🔷 Chọn 1 Boon (+' + s.pendingMenu.options[0].potencyPct + '% Potency)'
  };
  container.innerHTML =
    '<div class="menu-box">' +
      '<div style="font-weight:800;font-size:13px;color:var(--gold)">' + titles[s.pendingMenu.type] + '</div>' +
      '<div class="menu-grid">' +
      rankedMenu.map((entry, rIdx) => {
        const it = entry.item;
        const subObj = it.objType
          ? '<div style="font-size:11px;color:#6ee7b7;margin-top:3px">Mục tiêu: ' + esc(formatObjective(it.objType, it.target)) + '</div>'
          : '';
        return '<button class="menu-item" data-midx="' + entry.idx + '">' +
          '<div style="display:flex;justify-content:space-between;font-weight:800;font-size:12px">' +
            '<span>' + (rIdx === 0 ? '⭐ ' : '') + esc(it.name) + '</span>' +
            '<span style="color:var(--gold)">' + Math.round(entry.score) + 'đ</span>' +
          '</div>' +
          subObj +
          '<div style="font-size:11px;color:var(--muted);margin-top:4px">' + esc(it.desc) + '</div>' +
          (entry.note ? '<div style="font-size:10px;color:#fcd34d;margin-top:3px">💡 ' + esc(entry.note) + '</div>' : '') +
        '</button>';
      }).join('') +
      '</div>' +
    '</div>';

  container.querySelectorAll('.menu-item').forEach(btn => {
    btn.onclick = function() {
      onSelectOption(Number(btn.getAttribute('data-midx')));
    };
  });
}
