#!/usr/bin/env python3
"""CI 红步定位：jobs/steps 只读判定 T1-T8（图纸行:CI，只本地交付）。

承 NEXT-STEP.md / RED-STEP-LEDGER.md：没拿到红步名不改代码。
输入 GitHub jobs API JSON（--fixture）或主席双闸 --execute 只读 GET，
输出第一个 failure/timed_out 步、命中假设、销账结论。

铁律：只读 GET allowlist；无 cancel/rerun/dispatch；默认零联网；
jobs 截断（total>返回）结论只能待补；未知步名不硬套 T1-T8。
"""
from __future__ import annotations
import argparse, json, re, subprocess, sys
from pathlib import Path

DEFAULT_REPO = "gonghailink/Second-Brain"
RED = {"failure", "timed_out"}
# (关键词小写, 假设, 下一动作只读优先)
RULES = [
    ("npm ci", "T7", "日志搜 npm error code EUSAGE；对照 overrides 与 lock"),
    ("typecheck", "T2", "看 tsc 报错文件；查 worker-configuration.d.ts diff"),
    ("check:scope", "T3", "日志搜 check-scope，列未登记无作用域查询"),
    ("check-scope", "T3", "日志搜 check-scope，列未登记无作用域查询"),
    ("cpu budget", "T4", "日志 ms 超限数值；单轮不改预算，连红两轮才议"),
    ("test:coverage", "T1", "日志尾 coverage 阈值或 FAIL 用例名，先分闸红/用例红"),
    ("coverage", "T1", "日志尾 coverage 阈值或 FAIL 用例名，先分闸红/用例红"),
    ("wrangler dry-run", "T5", "日志 binding/config 错误对 wrangler.jsonc"),
    ("desktop worker bundle", "T6", "日志 esbuild 解析/入口错误对源码搬家记录"),
]
_ALLOW = re.compile(r"^repos/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+/actions/runs/\d+/jobs(\?[^#]*)?$")
_FORBIDDEN = {"cancel", "rerun", "rerun-failed-jobs", "dispatch", "attempts"}

def assert_allowlisted(path):
    parts = set(re.split(r"[/\?&=]", path))
    if parts & _FORBIDDEN or not _ALLOW.match(path):
        raise ValueError(f"not allowlisted (read-only jobs GET only): {path}")
    return path

def classify_step(name):
    low = (name or "").lower()
    for kw, hyp, action in RULES:
        if kw in low:
            return hyp, action
    return None, "步名对不上 T1-T8，先补销账表，不硬套"

def analyze(payload):
    """payload: jobs API dict {total_count,jobs:[...]} 或 jobs list。"""
    if isinstance(payload, list):
        jobs, total = payload, len(payload)
    elif isinstance(payload, dict):
        jobs = payload.get("jobs") or []
        total = payload.get("total_count", len(jobs))
    else:
        raise ValueError("payload must be jobs dict/list")
    truncated = isinstance(total, int) and total > len(jobs)
    reds, queued_empty, cancelled = [], [], []
    for job in jobs:
        if not isinstance(job, dict):
            continue
        steps = job.get("steps") or []
        if not steps and job.get("status") == "queued":
            queued_empty.append(job.get("name"))
        if job.get("conclusion") == "cancelled":
            cancelled.append(job.get("name"))
        for i, s in enumerate(steps):
            if isinstance(s, dict) and s.get("conclusion") in RED:
                hyp, action = classify_step(s.get("name"))
                reds.append({"job": job.get("name"), "step": s.get("name"),
                             "conclusion": s.get("conclusion"), "index": i,
                             "hypothesis": hyp, "next_action": action,
                             "before": [x.get("conclusion") for x in steps[:i]],
                             "after": [x.get("conclusion") for x in steps[i+1:]]})
    first = reds[0] if reds else None
    if truncated:
        verdict = "待补"  # 红步可能在截断外，不下定位结论
    elif first and first["hypothesis"]:
        verdict = "命中"
    elif first:
        verdict = "待补"  # 有红步但未知步名
    elif cancelled and not reds:
        verdict = "待补"  # 可能 T8 timeout，须耗时≈15min 证据才命中
    else:
        verdict = "待补"
    return {"jobs": len(jobs), "total_count": total, "jobs_truncated": truncated,
            "red_steps": reds, "first_red": first,
            "queued_empty_jobs": queued_empty, "cancelled_jobs": cancelled,
            "t8_candidate": bool(cancelled and not reds),
            "verdict": verdict,
            "hypothesis": first["hypothesis"] if first and not truncated else None}

def fetch_jobs(repo, run_id):
    path = assert_allowlisted(f"repos/{repo}/actions/runs/{run_id}/jobs?per_page=100")
    out = subprocess.run(["gh", "api", path], capture_output=True, text=True, timeout=60)
    if out.returncode:
        raise RuntimeError(out.stderr.strip()[-300:])
    return json.loads(out.stdout)

def main(argv=None):
    p = argparse.ArgumentParser(description="CI red-step locator (read-only)")
    p.add_argument("--fixture"); p.add_argument("--repo", default=DEFAULT_REPO)
    p.add_argument("--run-id", type=int); p.add_argument("--execute", action="store_true")
    p.add_argument("--i-am-chair", action="store_true")
    a = p.parse_args(argv)
    if a.fixture:
        payload = json.loads(Path(a.fixture).read_text())
    elif a.execute:
        if not a.i_am_chair or not a.run_id:
            print("HOLD: --execute 须 --i-am-chair 与 --run-id 双闸", file=sys.stderr); return 2
        payload = fetch_jobs(a.repo, a.run_id)
    else:
        print(json.dumps({"mode": "dry-run-no-network",
                          "plan": f"GET repos/{a.repo}/actions/runs/<RUN_ID>/jobs?per_page=100"},
                         ensure_ascii=False)); return 0
    print(json.dumps(analyze(payload), ensure_ascii=False, indent=2)); return 0

if __name__ == "__main__":
    raise SystemExit(main())
