/* Weight Reinforcer — Learn Player Overrides & Suggest Weight Deltas */
import { getSavedRuns } from './runLogger.js';
import { setWeightOverrides } from '../advisor/weightEngine.js';

export function computeReinforceSuggestions(extraRun) {
  const runs = getSavedRuns();
  const all = extraRun ? [extraRun].concat(runs.filter(r => r.run_id !== extraRun.run_id)) : runs;
  const stats = {};
  let totalDecs = 0;
  let totalOverrides = 0;

  for (const r of all) {
    for (const d of (r.decisions || [])) {
      totalDecs++;
      if (!stats[d.picked]) stats[d.picked] = { picked: 0, overriddenTo: 0, rejectedAsTop1: 0 };
      stats[d.picked].picked++;
      if (d.isOverride) {
        totalOverrides++;
        stats[d.picked].overriddenTo++;
        if (d.advisorTop1) {
          if (!stats[d.advisorTop1]) stats[d.advisorTop1] = { picked: 0, overriddenTo: 0, rejectedAsTop1: 0 };
          stats[d.advisorTop1].rejectedAsTop1++;
        }
      }
    }
  }

  const overrides = {};
  const details = [];
  for (const [bId, st] of Object.entries(stats)) {
    const net = st.overriddenTo - st.rejectedAsTop1;
    if (net !== 0) {
      const delta = Math.max(-18, Math.min(18, Math.round(net * 2.5)));
      if (delta !== 0) {
        overrides[bId] = delta;
        details.push({ beacon: bId, delta, overriddenTo: st.overriddenTo, rejectedAsTop1: st.rejectedAsTop1 });
      }
    }
  }
  details.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  return { runsAnalyzed: all.length, totalDecs, totalOverrides, overrides, details };
}

export function applyReinforcedOverrides(overrides) {
  setWeightOverrides(overrides);
}
