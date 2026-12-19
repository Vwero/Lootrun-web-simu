#!/usr/bin/env python3
"""
WynnLootrun v4.0 — Offline Data Aggregator & Token Packer (GĐ 5)
Giải nén dữ liệu thực tế (neon_lootrun_full.zip) và gộp với logs/*.json của simu run
thành 1 báo cáo JSON siêu gọn (~2,000-3,000 tokens) để đưa vào AI phân tích tối ưu weight.
"""
import argparse, glob, json, os, statistics, zipfile
from collections import Counter, defaultdict

def load_real_runs(zip_path):
    if not zip_path or not os.path.exists(zip_path):
        return []
    with zipfile.ZipFile(zip_path, "r") as zf:
        if "runs.jsonl" in zf.namelist():
            return [json.loads(l) for l in zf.open("runs.jsonl") if l.strip()]
    return []

def load_simu_runs(logs_dir):
    out = []
    for p in sorted(glob.glob(os.path.join(logs_dir, "*.json"))):
        with open(p, "r", encoding="utf-8") as f:
            obj = json.load(f)
        if "runs" in obj and isinstance(obj["runs"], list):
            out.extend(obj["runs"])
        elif "run_id" in obj:
            out.append(obj)
    return out

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--real-zip", default="neon_lootrun_full.zip")
    ap.add_argument("--logs-dir", default="logs")
    ap.add_argument("--out", default="ai_analysis_bundle.json")
    args = ap.parse_args()

    real_runs = [r for r in load_real_runs(args.real_zip) if r.get("used_counts")]
    simu_runs = load_simu_runs(args.logs_dir)

    real_elite = [r for r in real_runs if int(float(r.get("effective_pulls") or 0)) > 1000]
    overrides = Counter()
    for sr in simu_runs:
        for d in sr.get("decisions", []):
            if d.get("isOverride"):
                overrides[f"{d.get('stage')}: {d.get('advisorTop1')} -> {d.get('picked')}"] += 1

    bundle = {
        "real_runs_summary": {
            "total": len(real_runs),
            "elite_gt_1000": len(real_elite),
            "elite_med_eff_pulls": statistics.median([int(float(r["effective_pulls"])) for r in real_elite]) if real_elite else 0,
            "elite_med_challenges": statistics.median([r["challenges"] for r in real_elite]) if real_elite else 0,
        },
        "simu_runs_summary": {
            "total": len(simu_runs),
            "med_eff_pulls": statistics.median([r["summary"]["effective_pulls"] for r in simu_runs]) if simu_runs else 0,
            "top_overrides": overrides.most_common(15),
        },
    }
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(bundle, f, indent=2, ensure_ascii=False)
    print(f"Wrote token-packed bundle to {args.out} ({os.path.getsize(args.out)} bytes)")

if __name__ == "__main__":
    main()
