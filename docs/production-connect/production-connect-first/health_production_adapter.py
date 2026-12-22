"""生产接通首件：健康骨架接真实 D1 用量（只读）。

数据面：CF GraphQL d1AnalyticsAdaptiveGroups（经既有 d1_usage_check.py，
凭证进程内取用、值不输出不落盘）→ 解析写/读总量 → 百分比 →
health-skeleton Health.check(team, metrics) → 报警判定 + audit。
embedding 状态取 embedding-probe hourly-log 末行 verdict（带时戳标注，
不冒充实时探活）。
接通口径：真生产数据进骨架跑通 = 接通 1/20；部署仍 0、生产 UI 仍 0/20。
"""
import datetime
import json
import re
import subprocess
import sys
from pathlib import Path

BASE = Path.home() / "workspace/brain-maintenance"
sys.path.insert(0, str(BASE / "realwork-20261222/health-skeleton"))
from health import Health  # noqa: E402

WRITE_LIMIT = 100000
READ_LIMIT = 5000000


def parse_d1_output(text):
    m = re.search(r"写总量\s*([\d,]+)/100,000.*?读总量\s*([\d,]+)/5,000,000", text, re.S)
    if not m:
        raise ValueError("d1 output unparseable: " + text[:200])
    write = int(m.group(1).replace(",", ""))
    read = int(m.group(2).replace(",", ""))
    return write, read


def embedding_status():
    log = BASE / "realwork-20261222/embedding-probe/hourly-log.jsonl"
    if not log.exists():
        return "unknown", None
    lines = [ln for ln in log.read_text().splitlines() if ln.strip()]
    if not lines:
        return "unknown", None
    last = json.loads(lines[-1])
    verdict = last.get("verdict", "unknown")
    status = "ok" if verdict == "OK" else "degraded"
    return status, last.get("checked_at_cst")


def run_live():
    day = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d")
    out = subprocess.run(
        [sys.executable, str(BASE / "d1_usage_check.py"), day],
        capture_output=True, text=True, timeout=120,
    )
    if out.returncode != 0:
        raise RuntimeError("d1_usage_check failed: " + out.stderr[-300:])
    write, read = parse_d1_output(out.stdout)
    emb, emb_at = embedding_status()
    metrics = {
        "d1_write_pct": round(write / WRITE_LIMIT * 100, 2),
        "d1_read_pct": round(read / READ_LIMIT * 100, 2),
        "embedding": emb,
    }
    health = Health()
    result = health.check("team", metrics)
    return {
        "connected": "health-skeleton <- CF D1 analytics (read-only)",
        "production_connected": "1/20",
        "deployed": 0,
        "production_ui": "0/20",
        "utc_day": day,
        "d1_write": write,
        "d1_write_limit": WRITE_LIMIT,
        "d1_read": read,
        "d1_read_limit": READ_LIMIT,
        "metrics": metrics,
        "embedding_source_checked_at_cst": emb_at,
        "health_result": result,
        "audit": health.audit_log(),
        "ran_at_cst": datetime.datetime.now(
            datetime.timezone(datetime.timedelta(hours=8))).isoformat(),
    }


if __name__ == "__main__":
    print(json.dumps(run_live(), ensure_ascii=False, indent=2))
