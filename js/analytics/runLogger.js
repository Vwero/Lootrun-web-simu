/* Run Logger — LocalStorage Archive for Simu Runs (GitHub Push Ready) */
import { computeDerivedMetrics } from '../engine/challengeEngine.js';

const STORAGE_KEY = 'wynnlootrun_v4_saved_runs';

export function buildRunLogPayload(s) {
  const m = computeDerivedMetrics(s);
  const overrides = (s.decisionTrace || []).filter(d => d.isOverride).length;
  return {
    schema_version: '4.0.0',
    run_id: s.runId,
    started_at: s.startedAtIso,
    exported_at: new Date().toISOString(),
    camp: s.camp,
    goal: s.goal,
    warrior_build: s.warriorBuild,
    cast_cps: s.castCps,
    aoe_targets: s.aoeTargets,
    calib_mode: s.calibMode,
    advisor_mode: s.advisorMode,
    summary: {
      challenges_completed: s.challengesCompleted,
      failed_challenges: s.failedChallenges,
      mob_scale_level: s.mobScaleLevel,
      green_no_scale_saved: s.greenNoScaleCount,
      final_pulls: s.currentPulls,
      effective_pulls: m.effectivePulls,
      end_rerolls: m.effRerolls,
      end_sacrifices: m.effSac,
      sacrifice_retention_pct: Number((m.sacrificeRetentionRatio * 100).toFixed(1)),
      tokens_used: s.tokensUsed || 0,
      banked_pulls_loaded: s.bankedPullsFromPrevRun || 0,
      final_curses: s.totalCurses,
      rad_power: m.radPower,
      rad_chance_pct: Math.round(m.radChanceFraction * 100),
      final_ehp: m.playerStats.scaledEhp,
      final_dps_1t: m.playerStats.dpsSingle,
      final_dps_aoe: m.playerStats.dpsMulti,
      boon_count: s.boons.length,
      boon_potency_pct: Math.round(m.totalBoonPotencyPct),
      completed_missions: s.completedMissions,
      completed_trials: s.completedTrials,
      override_count: overrides,
      end_reason: s.endReason
    },
    used_counts: s.usedCounts,
    decisions: s.decisionTrace || []
  };
}

export function getSavedRuns() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

export function saveRunToArchive(s) {
  const payload = buildRunLogPayload(s);
  const list = getSavedRuns().filter(r => r.run_id !== payload.run_id);
  list.unshift(payload);
  if (list.length > 60) list.length = 60;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch (e) {
    // ignore storage quota errors
  }
  return payload;
}

export function clearSavedRuns() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (e) {}
}
