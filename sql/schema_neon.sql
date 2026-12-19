-- WynnLootrun Simulator v4.0 — Neon PostgreSQL Schema (Reinforce Weight & Run Logs)
CREATE TABLE IF NOT EXISTS simu_runs (
  run_id TEXT PRIMARY KEY,
  started_at TIMESTAMPTZ NOT NULL,
  camp TEXT NOT NULL,
  goal TEXT NOT NULL,
  warrior_build TEXT NOT NULL,
  cast_cps INT NOT NULL DEFAULT 12,
  calib_mode TEXT NOT NULL,
  advisor_mode TEXT NOT NULL,
  challenges_completed INT NOT NULL,
  failed_challenges INT NOT NULL,
  mob_scale_level INT NOT NULL,
  final_pulls INT NOT NULL,
  effective_pulls INT NOT NULL,
  final_curses INT NOT NULL,
  rad_power INT NOT NULL,
  final_ehp INT NOT NULL,
  final_dps_1t INT NOT NULL,
  final_dps_aoe INT NOT NULL,
  completed_missions JSONB NOT NULL DEFAULT '[]',
  completed_trials JSONB NOT NULL DEFAULT '[]',
  end_reason TEXT
);

CREATE TABLE IF NOT EXISTS simu_decisions (
  id BIGSERIAL PRIMARY KEY,
  run_id TEXT NOT NULL REFERENCES simu_runs(run_id) ON DELETE CASCADE,
  step INT NOT NULL,
  challenge INT NOT NULL,
  stage TEXT NOT NULL,
  offer JSONB NOT NULL,
  advisor_top1 TEXT,
  picked TEXT NOT NULL,
  is_override BOOLEAN NOT NULL DEFAULT FALSE,
  task_type TEXT NOT NULL,
  duration_sec INT NOT NULL,
  fail_prob_pct NUMERIC(5,2) NOT NULL,
  failed BOOLEAN NOT NULL,
  pulls_delta INT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_simu_decisions_override ON simu_decisions(stage, is_override, picked);
