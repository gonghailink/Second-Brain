#!/usr/bin/env python3
"""影子对账差异归因闸（撤离第2步影子对账 -> 第3步切流前置）。

输入 JSON: 列表，或 {"rows": [...]}。每行必填:
  user, tool, current_verdict, shadow_verdict, reason
差异行归因须带 attribution_code（非空、[A-Z0-9_-]+），否则记未归因。
输出: 一致 / 已归因（按归因码计数）/ 未归因计数与差异表。
未归因 > 0 或总行数 = 0 时 cutover_allowed=false（fail-closed）。
缺字段 / 判定值非法 / 归因码格式非法: 整批拒绝（exit 2），不产出放行结论。

注意: 自测中的 728/704/24 为合成形态例，非指挥官真数（六弟未亲核其 728）。
不碰生产、不切流；本脚本只做离线归因判定。
"""
import json
import re
import sys
from collections import Counter

REQUIRED = ("user", "tool", "current_verdict", "shadow_verdict", "reason")
CODE_RE = re.compile(r"^[A-Z0-9][A-Z0-9_-]*$")
TRUE_WORDS = {"allow", "allowed", "true", "yes", "pass", "ok"}
FALSE_WORDS = {"deny", "denied", "false", "no", "fail", "blocked"}


class Reject(Exception):
    pass


def norm_verdict(v, where):
    if isinstance(v, bool):
        return v
    if isinstance(v, str):
        s = v.strip().lower()
        if s in TRUE_WORDS:
            return True
        if s in FALSE_WORDS:
            return False
    raise Reject(f"{where}: 非法判定值 {v!r}")


def evaluate(data):
    rows = data.get("rows") if isinstance(data, dict) else data
    if not isinstance(rows, list):
        raise Reject("输入须为列表或 {\"rows\": [...]}")
    if not rows:
        raise Reject("总行数=0，fail-closed 拒绝")
    consistent = 0
    attributed = Counter()
    unattributed = []
    diffs = []
    for i, row in enumerate(rows):
        where = f"row[{i}]"
        if not isinstance(row, dict):
            raise Reject(f"{where}: 非对象")
        for f in REQUIRED:
            if f not in row or row[f] is None or (isinstance(row[f], str) and not row[f].strip()):
                raise Reject(f"{where}: 缺字段 {f}")
        cur = norm_verdict(row["current_verdict"], where + ".current_verdict")
        shd = norm_verdict(row["shadow_verdict"], where + ".shadow_verdict")
        if cur == shd:
            consistent += 1
            continue
        code = row.get("attribution_code")
        entry = {
            "user": row["user"], "tool": row["tool"],
            "current_verdict": cur, "shadow_verdict": shd,
            "reason": row["reason"],
            "attribution_code": code if isinstance(code, str) and code.strip() else None,
        }
        diffs.append(entry)
        if entry["attribution_code"] is None:
            unattributed.append(entry)
        elif not CODE_RE.match(entry["attribution_code"]):
            raise Reject(f"{where}: 归因码格式非法 {code!r}")
        else:
            attributed[entry["attribution_code"]] += 1
    return {
        "total": len(rows),
        "consistent": consistent,
        "diff_total": len(diffs),
        "attributed_total": sum(attributed.values()),
        "attributed_by_code": dict(sorted(attributed.items())),
        "unattributed_total": len(unattributed),
        "unattributed": unattributed,
        "diffs": diffs,
        "cutover_allowed": len(unattributed) == 0,
    }


def render_md(r):
    lines = [
        f"total={r['total']} consistent={r['consistent']} diff={r['diff_total']} "
        f"attributed={r['attributed_total']} unattributed={r['unattributed_total']} "
        f"cutover_allowed={str(r['cutover_allowed']).lower()}",
        "",
        "| user | tool | current | shadow | attribution_code | reason |",
        "|---|---|---|---|---|---|",
    ]
    for d in r["diffs"]:
        lines.append(
            f"| {d['user']} | {d['tool']} | {d['current_verdict']} | {d['shadow_verdict']} "
            f"| {d['attribution_code'] or 'UNATTRIBUTED'} | {d['reason']} |"
        )
    if r["attributed_by_code"]:
        lines += ["", "attributed_by_code: " + json.dumps(r["attributed_by_code"], ensure_ascii=False)]
    return "\n".join(lines)


def _row(i, cur=True, shd=True, code=None):
    r = {"user": f"u{i}", "tool": f"t{i % 7}", "current_verdict": cur,
         "shadow_verdict": shd, "reason": "synthetic"}
    if code:
        r["attribution_code"] = code
    return r


def selftest():
    checks = []

    def ok(name, cond):
        checks.append((name, bool(cond)))

    # 1 合成 728/704/24 形态（非指挥官真数）：704 一致 + 24 已归因 -> 可切流（闸面）
    rows = [_row(i) for i in range(704)]
    codes = ["TIER_SOURCE_DIFF", "SWITCH_DEFAULT_OFF", "RESERVED_OFF_FACE"]
    rows += [_row(704 + i, cur=True, shd=False, code=codes[i % 3]) for i in range(24)]
    r = evaluate(rows)
    ok("synthetic728_total", r["total"] == 728)
    ok("synthetic728_consistent704", r["consistent"] == 704)
    ok("synthetic728_diff24", r["diff_total"] == 24)
    ok("synthetic728_attributed24", r["attributed_total"] == 24 and r["unattributed_total"] == 0)
    ok("synthetic728_by_code", r["attributed_by_code"] == {c: 8 for c in codes})
    ok("synthetic728_cutover_allowed", r["cutover_allowed"] is True)

    # 2 全一致
    r = evaluate([_row(i, cur=(i % 2 == 0), shd=(i % 2 == 0)) for i in range(10)])
    ok("all_consistent", r["consistent"] == 10 and r["diff_total"] == 0 and r["cutover_allowed"] is True)

    # 3 未归因阻断
    rows = [_row(i) for i in range(5)] + [_row(99, cur=True, shd=False)]
    r = evaluate(rows)
    ok("unattributed_blocks", r["unattributed_total"] == 1 and r["cutover_allowed"] is False)
    ok("unattributed_named", r["unattributed"][0]["user"] == "u99")

    # 4 部分归因仍阻断
    rows = [_row(1, cur=True, shd=False, code="KNOWN_GAP"), _row(2, cur=False, shd=True)]
    r = evaluate(rows)
    ok("partial_attributed_blocks", r["attributed_total"] == 1 and r["cutover_allowed"] is False)

    # 5 缺字段拒
    bad = _row(1); del bad["reason"]
    try:
        evaluate([bad]); ok("missing_field_reject", False)
    except Reject:
        ok("missing_field_reject", True)

    # 6 空输入拒 / 7 非法判定拒 / 8 归因码格式拒
    for name, data in [
        ("empty_reject", []),
        ("bad_verdict_reject", [_row(1, cur="maybe", shd=True)]),
        ("bad_code_reject", [_row(1, cur=True, shd=False, code="lower case!")]),
    ]:
        try:
            evaluate(data); ok(name, False)
        except Reject:
            ok(name, True)

    # 9 字符串判定归一 allow/deny
    r = evaluate([{"user": "a", "tool": "x", "current_verdict": "allow",
                   "shadow_verdict": "deny", "reason": "synthetic",
                   "attribution_code": "STRING_FACE"}])
    ok("string_verdict_norm", r["diff_total"] == 1 and r["attributed_total"] == 1)

    # 10 rows 包裹形态
    r = evaluate({"rows": [_row(1), _row(2)]})
    ok("rows_wrapper", r["total"] == 2 and r["cutover_allowed"] is True)

    passed = sum(1 for _, c in checks if c)
    for name, c in checks:
        print(f"{'PASS' if c else 'FAIL'} {name}")
    print(f"selftest {passed}/{len(checks)} synthetic728=704+24(not_commander_true_numbers)")
    return 0 if passed == len(checks) else 1


def main(argv):
    if "--selftest" in argv:
        return selftest()
    args = [a for a in argv if not a.startswith("--")]
    try:
        raw = open(args[0], encoding="utf-8").read() if args else sys.stdin.read()
        result = evaluate(json.loads(raw))
    except (Reject, json.JSONDecodeError, OSError) as e:
        print(f"REJECT fail-closed: {e}", file=sys.stderr)
        return 2
    if "--json" in argv:
        print(json.dumps(result, ensure_ascii=False, indent=2))
    else:
        print(render_md(result))
    return 0 if result["cutover_allowed"] else 3


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
