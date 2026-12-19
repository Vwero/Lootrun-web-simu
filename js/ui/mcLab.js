/* Monte Carlo Lab & Dual A/B Benchmarking (Advisor A/B + Warrior Build A/B) */
import { runMonteCarlo } from '../advisor/autoRunner.js';

export function drawMcCharts(rep) {
  const c1 = document.getElementById('chart-pulls');
  const c2 = document.getElementById('chart-curses');
  if (!c1 || !c2 || !rep) return;

  const ctx1 = c1.getContext('2d');
  const W1 = c1.width = c1.clientWidth || 460;
  const H1 = c1.height = 240;
  ctx1.clearRect(0, 0, W1, H1);
  const bins = [0, 500, 1000, 1500, 2500, 4000, 999999];
  const labels = ['<500', '500-1k', '1k-1.5k', '1.5k-2.5k', '2.5k-4k', '4k+'];
  const counts = new Array(labels.length).fill(0);
  for (const r of rep.results) {
    for (let i = 0; i < labels.length; i++) {
      if (r.effPulls >= bins[i] && r.effPulls < bins[i + 1]) { counts[i]++; break; }
    }
  }
  const maxC = Math.max(1, ...counts);
  const barW = (W1 - 60) / labels.length;
  ctx1.fillStyle = '#9ca3af';
  ctx1.font = '11px sans-serif';
  ctx1.fillText('Phân phối Effective Pulls (' + rep.count + ' runs)', 14, 18);
  counts.forEach((cnt, i) => {
    const h = ((H1 - 65) * cnt) / maxC;
    const x = 32 + i * barW;
    const y = H1 - 32 - h;
    ctx1.fillStyle = i >= 2 ? '#10b981' : '#dc2626';
    ctx1.fillRect(x + 6, y, barW - 14, h);
    ctx1.fillStyle = '#f3f4f6';
    ctx1.fillText(String(cnt), x + 10, y - 4);
    ctx1.fillStyle = '#9ca3af';
    ctx1.fillText(labels[i], x + 4, H1 - 14);
  });

  const ctx2 = c2.getContext('2d');
  const W2 = c2.width = c2.clientWidth || 460;
  const H2 = c2.height = 240;
  ctx2.clearRect(0, 0, W2, H2);
  const cBins = [0, 15, 35, 60, 100, 999];
  const cLabels = ['0-14', '15-34', '35-59', '60-99', '100+'];
  const cFails = new Array(cLabels.length).fill(0);
  const cTotals = new Array(cLabels.length).fill(0);
  for (const r of rep.results) {
    for (let i = 0; i < cLabels.length; i++) {
      if (r.curses >= cBins[i] && r.curses < cBins[i + 1]) {
        cFails[i] += r.fails;
        cTotals[i] += Math.max(1, r.challenges);
        break;
      }
    }
  }
  const rates = cLabels.map((_, i) => cTotals[i] > 0 ? (cFails[i] / cTotals[i]) * 100 : 0);
  const maxR = Math.max(5, ...rates);
  const bW2 = (W2 - 60) / cLabels.length;
  ctx2.fillStyle = '#9ca3af';
  ctx2.font = '11px sans-serif';
  ctx2.fillText('Tỉ lệ Fail/Chall (%) theo Mốc Curses (eHP/DPS + Rad Threat)', 14, 18);
  rates.forEach((rt, i) => {
    const h = ((H2 - 65) * rt) / maxR;
    const x = 32 + i * bW2;
    const y = H2 - 32 - h;
    ctx2.fillStyle = '#f59e0b';
    ctx2.fillRect(x + 8, y, bW2 - 18, h);
    ctx2.fillStyle = '#f3f4f6';
    ctx2.fillText(rt.toFixed(1) + '%', x + 10, y - 4);
    ctx2.fillStyle = '#9ca3af';
    ctx2.fillText(cLabels[i] + 'C', x + 10, H2 - 14);
  });
}

export function executeMonteCarlo(opts) {
  const rep = runMonteCarlo(opts);
  document.getElementById('mc-summary').innerHTML =
    '<div class="wb-stats-strip">' +
      '<div class="stat-card accent-emerald"><div class="lbl">Trung Vị Eff Pulls</div><div class="val" style="color:#6ee7b7">' + rep.medEff.toLocaleString('en-US') + '</div><div class="sub">P90: ' + rep.p90Eff.toLocaleString('en-US') + ' · TB: ' + rep.avgEff.toLocaleString('en-US') + '</div></div>' +
      '<div class="stat-card accent-gold"><div class="lbl">Đạt &gt;1,000 Eff</div><div class="val" style="color:#fcd34d">' + rep.over1000Pct + '%</div><div class="sub">Chạm C90+: ' + rep.c90Pct + '% · Ra Mythic: ' + rep.mythicRunPct + '%</div></div>' +
      '<div class="stat-card accent-crimson"><div class="lbl">Chiều Sâu &amp; Fail</div><div class="val">C' + rep.avgChal + '</div><div class="sub">Tỉ lệ Fail/Chall: ' + rep.failRate + '%</div></div>' +
    '</div>';
  drawMcCharts(rep);
  return rep;
}

export function executeAbBenchmark(baseOpts) {
  const r268 = runMonteCarlo(Object.assign({}, baseOpts, { count: 200, advisorMode: 'v268' }));
  const r266 = runMonteCarlo(Object.assign({}, baseOpts, { count: 200, advisorMode: 'v266' }));
  const rAsc = runMonteCarlo(Object.assign({}, baseOpts, { count: 200, warriorBuild: 'ASCENDANCY', advisorMode: 'v268' }));
  const rIdol = runMonteCarlo(Object.assign({}, baseOpts, { count: 200, warriorBuild: 'IDOL', advisorMode: 'v268' }));

  document.getElementById('ab-summary').innerHTML =
    '<table><thead><tr><th>Cấu Hình Benchmark (200 Runs/nhánh)</th><th>Trung Vị Eff Pulls</th><th>P90 Eff Pulls</th><th>Đạt &gt;1,000 Eff</th><th>Chạm C90+</th><th>Fail/Chall</th></tr></thead><tbody>' +
    '<tr><td><b>🧠 v2.6.8 Stage-Risk</b> (' + baseOpts.warriorBuild + ')</td><td style="color:#6ee7b7"><b>' + r268.medEff.toLocaleString('en-US') + '</b></td><td>' + r268.p90Eff.toLocaleString('en-US') + '</td><td><b>' + r268.over1000Pct + '%</b></td><td>' + r268.c90Pct + '%</td><td>' + r268.failRate + '%</td></tr>' +
    '<tr><td>📐 v2.6.6 Legacy (' + baseOpts.warriorBuild + ')</td><td>' + r266.medEff.toLocaleString('en-US') + '</td><td>' + r266.p90Eff.toLocaleString('en-US') + '</td><td>' + r266.over1000Pct + '%</td><td>' + r266.c90Pct + '%</td><td>' + r266.failRate + '%</td></tr>' +
    '<tr><td><b>🛡️ Warrior Ascendancy</b> (v2.6.8)</td><td style="color:#fcd34d"><b>' + rAsc.medEff.toLocaleString('en-US') + '</b></td><td>' + rAsc.p90Eff.toLocaleString('en-US') + '</td><td>' + rAsc.over1000Pct + '%</td><td>' + rAsc.c90Pct + '%</td><td>' + rAsc.failRate + '%</td></tr>' +
    '<tr><td><b>⚡ Warrior Idol</b> (v2.6.8)</td><td style="color:#6ee7b7"><b>' + rIdol.medEff.toLocaleString('en-US') + '</b></td><td>' + rIdol.p90Eff.toLocaleString('en-US') + '</td><td>' + rIdol.over1000Pct + '%</td><td>' + rIdol.c90Pct + '%</td><td>' + rIdol.failRate + '%</td></tr>' +
    '</tbody></table>';
}
