#!/usr/bin/env python3
"""CI concurrency 疗效六项判定（图纸行:CI，只本地交付）。

承 CONCURRENCY-EFFICACY.md：基线 queued 约 47（2026-12-24 07:55 夜巡约数），
六项全过才说疗效成立；第 1/2 项任一不过判未达预期；样本不足标待补，
不拿待补凑过。疗效成立 != CI 全绿。

输入为只读取数回执 JSON（--fixture），本件零联网、不 cancel/rerun/dispatch、
不改 workflow。取数本身须主席经 gw 总线 GitHub 器官或 gh 只读执行。

payload 形（字段可缺，缺则对应项待补，不猜）:
{
  "queued_total": 12,                         # 全仓 queued total_count
  "main_runs": [ {id, head_branch, status, conclusion, created_at}, ... ],  # 新->旧
  "all_runs":  [ ... ],                       # 全分支近轮，筛 v* 样本
  "macos_retry_runs": [ ... ],                # ci-macos-retry 近轮
  "macos_retry_misfire": false,               # 整轮 cancelled 误触发补跑证据
  "queued_runs": [ {head_branch, ...}, ... ], # queued 构成样本
  "queued_runs_truncated": false,
  "workflow_text": "..."                      # 可选：origin ci.yml 回读文本
}
"""
from __future__ import annotations
import argparse, json, re, sys
from collections import Counter
from pathlib import Path

BASELINE_QUEUED = 47  # 约数，只许明显下降/未下降，不算精确降幅
ACTIVE = {"queued", "in_progress", "waiting", "pending", "requested"}
PASS, FAIL, PENDING = "过", "不过", "待补"

EXPECTED_GROUP = "ci-${{ github.ref }}"
EXPECTED_CANCEL = "${{ !startsWith(github.ref, 'refs/heads/v') }}"


def _runs(payload, key):
    v = payload.get(key)
    return [r for r in v if isinstance(r, dict)] if isinstance(v, list) else None


_CRED = re.compile(r"(token|secret|password|passwd|api[_-]?key|authorization|cookie|credential|private[_-]?key)", re.I)


def _guard(payload):
    """凭证字段整单拒绝不回显；合成/价格/绿灯宣称不许冒充疗效证据。"""
    def walk(x):
        if isinstance(x, dict):
            for k, v in x.items():
                if _CRED.search(str(k)):
                    raise ValueError(f"credential field rejected: {k}")
                walk(v)
        elif isinstance(x, list):
            for v in x:
                walk(v)
    walk(payload)
    if payload.get("synthetic") is True:
        raise ValueError("synthetic fixture never counts")
    if payload.get("price") is not None:
        raise ValueError("price must be null")
    for k in ("ci_green", "cancel_authorized"):
        if payload.get(k) is True:
            raise ValueError(f"{k} claim rejected: efficacy != green/authorized")
    for key in ("main_runs", "all_runs", "macos_retry_runs", "queued_runs"):
        runs = _runs(payload, key)
        if runs is None:
            continue
        ids = [r.get("id") for r in runs if r.get("id") is not None]
        if len(ids) != len(set(ids)):
            raise ValueError(f"duplicate run id in {key}")
        for r in runs:
            st, cc = r.get("status"), r.get("conclusion")
            if st == "completed" and not cc:
                raise ValueError(f"completed run without conclusion in {key}")
            if st in ACTIVE and cc:
                raise ValueError(f"active run with conclusion in {key}")
    main = _runs(payload, "main_runs")
    if main and any(r.get("head_branch") not in (None, "main") for r in main):
        raise ValueError("main_runs contains non-main branch")


def check_workflow_text(text):
    """origin ci.yml 回读：concurrency 段在位且口径为已推版（main 也取消、v* 保护）。"""
    if not isinstance(text, str) or not text.strip():
        return {"verdict": PENDING, "reason": "未回读 origin ci.yml 文本"}
    heads = re.findall(r"(?m)^concurrency:\s*$", text)
    if len(heads) != 1:
        return {"verdict": FAIL, "reason": f"顶层 concurrency 段 {len(heads)} 处，须恰一"}
    if text.index("concurrency:") > text.index("\njobs:") if "\njobs:" in text else False:
        return {"verdict": FAIL, "reason": "concurrency 段不在 jobs: 前"}
    # 只在顶层 concurrency 段内取值，job 级同名字段不许冒充
    _lines = text[text.index("concurrency:"):].splitlines()[1:]
    seg = "\n".join(l for l in _lines[:next((i for i, l in enumerate(_lines)
                    if l and not l[0].isspace()), len(_lines))])
    def _val(name):
        m = re.search(rf"(?m)^\s+{name}:\s*(.+?)\s*$", seg)
        if not m:
            return None
        v = m.group(1).split(" #", 1)[0].strip()
        return v[1:-1] if len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'" else v
    if _val("group") != EXPECTED_GROUP:
        return {"verdict": FAIL, "reason": "group 不是 ci-${{ github.ref }}（同 ref 取代不成立）"}
    if _val("cancel-in-progress") != EXPECTED_CANCEL:
        return {"verdict": FAIL,
                "reason": "cancel-in-progress 不是已推口径（main 也取消、v* 保护）"}
    return {"verdict": PASS, "reason": "concurrency 段在位，group/cancel 口径对版"}


def _item1(payload):
    q = payload.get("queued_total")
    if not isinstance(q, int) or isinstance(q, bool) or q < 0:
        return PENDING, "未取 queued total_count"
    if q <= 20:
        return PASS, f"queued={q}，较基线约 {BASELINE_QUEUED} 明显下降"
    if q >= 40:
        return FAIL, f"queued={q}，较基线约 {BASELINE_QUEUED} 未下降或不降反升"
    return PENDING, f"queued={q} 在 20-40 之间，隔 2 小时复取再判"


def _item2(main):
    if not main or len(main) < 2:
        return PENDING, "main 近轮样本不足，无连续推送样本"
    active = [r for r in main if r.get("status") in ACTIVE]
    if len(active) > 1:
        return FAIL, f"main 同 ref {len(active)} 轮同时 queued/in_progress 未取消"
    cancelled_older = [r for r in main[1:] if r.get("conclusion") == "cancelled"]
    if cancelled_older:
        return PASS, "被取代旧轮 cancelled，只剩最新轮在跑/排队"
    return PENDING, "无被取代旧轮 cancelled 样本，待连续推送样本"


def _item3(all_runs):
    if all_runs is None:
        return PENDING, "未取全分支近轮"
    v = [r for r in all_runs if str(r.get("head_branch") or "").startswith("v")]
    if not v:
        return PENDING, "无 v* 推送样本"
    if any(r.get("conclusion") == "cancelled" for r in v):
        return FAIL, "v* 发布分支轮被取消，立即报主席"
    return PASS, f"v* 样本 {len(v)} 轮无 cancelled"


def _item4(payload, main):
    whole_cancelled = bool(main) and any(r.get("conclusion") == "cancelled" for r in main)
    if not whole_cancelled:
        return PENDING, "无整轮 cancelled 样本"
    misfire = payload.get("macos_retry_misfire")
    if misfire is True:
        return FAIL, "整轮 cancelled 误触发 ci-macos-retry 补跑"
    if misfire is False:
        return PASS, "整轮 cancelled 未误触发补跑"
    return PENDING, "有整轮 cancelled，但未核 ci-macos-retry 是否误触发"


def _item5(main):
    if not main:
        return PENDING, "未取 main 近轮"
    latest = main[0]
    if latest.get("conclusion") == "cancelled":
        return FAIL, "main 最新轮被取消且无后续轮"
    if latest.get("status") in ACTIVE:
        return PENDING, "main 最新轮刚创建未定态，复取再判"
    if latest.get("status") == "completed":
        return PASS, "main 最新提交有对应 run 且非 cancelled"
    return PENDING, "main 最新轮状态不明，待补"


def _item6(payload):
    queued = _runs(payload, "queued_runs")
    total = payload.get("queued_total")
    if queued is None:
        if total == 0:
            return PASS, "queued=0，无积压构成问题"
        return PENDING, "未取 queued 构成"
    if payload.get("queued_runs_truncated"):
        return PENDING, "queued 构成样本截断，不判大头"
    if not queued:
        if isinstance(total, int) and not isinstance(total, bool) and total > 0:
            return PENDING, f"queued_total={total} 但构成样本为空，不判大头"
        return PASS, "queued 样本为空"
    if isinstance(total, int) and not isinstance(total, bool) and len(queued) > total:
        return FAIL, f"queued 样本 {len(queued)} 多于 total {total}，取数不一致"
    branches = Counter(str(r.get("head_branch") or "?") for r in queued)
    old_same_ref = sum(n - 1 for n in branches.values())
    if old_same_ref * 2 > len(queued):
        return FAIL, f"queued 大头仍同 ref 旧轮（{old_same_ref}/{len(queued)}）"
    return PASS, f"queued 大头不再是同 ref 旧轮（旧轮 {old_same_ref}/{len(queued)}）"


def analyze(payload):
    if not isinstance(payload, dict):
        raise ValueError("payload must be dict")
    _guard(payload)
    main = _runs(payload, "main_runs")
    items = [
        ("queued总量", *_item1(payload)),
        ("同ref取代", *_item2(main)),
        ("v*保护", *_item3(_runs(payload, "all_runs"))),
        ("看门狗不误触发", *_item4(payload, main)),
        ("最新main有CI", *_item5(main)),
        ("积压构成", *_item6(payload)),
    ]
    rows = [{"n": i + 1, "name": name, "verdict": v, "reason": r}
            for i, (name, v, r) in enumerate(items)]
    counts = Counter(r["verdict"] for r in rows)
    config = check_workflow_text(payload.get("workflow_text"))
    if config["verdict"] == FAIL:
        overall = "未达预期"  # 生效层不对，先修层不改口径
    elif counts[PASS] == 6 and config["verdict"] == PASS:
        overall = "疗效成立"  # 六项过但未回读生效层，仍待补不凑过
    elif rows[0]["verdict"] == FAIL or rows[1]["verdict"] == FAIL:
        overall = "未达预期"
    elif counts[FAIL]:
        overall = "不过"
    else:
        overall = "待补"
    return {
        "baseline_queued_approx": BASELINE_QUEUED,
        "items": rows,
        "pass": counts[PASS], "fail": counts[FAIL], "pending": counts[PENDING],
        "config": config,
        "ci_green": False, "cancel_authorized": False, "price": None,
        "verdict": overall,
        "note": "疗效成立 != CI 全绿；待补不凑过；本件零联网不处置",
    }


def main(argv=None):
    p = argparse.ArgumentParser(description="CI concurrency efficacy check (read-only, local)")
    p.add_argument("--fixture", help="取数回执 JSON 文件；缺省只打印干跑计划")
    a = p.parse_args(argv)
    if not a.fixture:
        print(json.dumps({"mode": "dry-run-no-network",
                          "plan": "主席只读取六数后 --fixture 回执判定六项",
                          "baseline_queued_approx": BASELINE_QUEUED,
                          "ci_green": False, "cancel_authorized": False, "price": None},
                         ensure_ascii=False))
        return 0
    try:
        payload = json.loads(Path(a.fixture).read_text())
        result = analyze(payload)
    except (OSError, ValueError) as e:
        print(f"bad fixture: {e}", file=sys.stderr)
        return 2
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "疗效成立" else 1


if __name__ == "__main__":
    raise SystemExit(main())
