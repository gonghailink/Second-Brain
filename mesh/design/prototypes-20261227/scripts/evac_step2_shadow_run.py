#!/usr/bin/env python3
"""撤离第2步影子对账跑批（本地，生产零触碰）。

现面: sb434 src/lib/entitlement.js canUse 纯逻辑（node 真调用）。
影子面: 会员判定接口样机——独立复刻判定序（未知行 -> OFF_RESERVED ->
管理员超集 -> basic_free -> advanced grant -> switch_off），
功能表由解析 entitlement.js FEATURES 行得到，不手抄防漂移。
合成矩阵: 档位4 x 管理员2 x grant态4(无/有效/过期/撤销) x 开关态2
x 功能29 = 1856 格全对比，逐格喂 evac_shadow_attr.evaluate 归因闸。
另跑已知分歧变体: 后端 canUseVerdict 管理员直通无 reserved 检查
（batch10:323，A案补丁待裁）——差异须逐件归因 RESERVED_OFF_FACE，
未归因 > 0 挡切判（闸面验证）。
影子只算不判，生产判官仍现面；sellable=0、charging=false。
"""
import json
import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from evac_shadow_attr import evaluate, Reject  # noqa: E402

REPO = Path.home() / "workspace/sb434"
ENT = REPO / "src/lib/entitlement.js"
TIERS = ["free", "entry", "medium", "advanced"]
NOW = "2026-12-27T08:20:00+08:00"


def parse_features():
    src = ENT.read_text(encoding="utf-8")
    feats = []
    for m in re.finditer(
        r"\{ id: '([^']+)', level: '([^']+)', minTier: '([^']+)', "
        r"minTierStatus: '([^']+)'(?:, column: '[^']+')?(, reservedOff: true)? \}",
        src,
    ):
        feats.append({
            "id": m.group(1), "level": m.group(2), "minTier": m.group(3),
            "minTierStatus": m.group(4), "reservedOff": bool(m.group(5)),
        })
    return feats


def shadow_verdict(feat, tier, is_admin, grant_state, switch_state,
                   admin_bypasses_reserved=False):
    """会员判定接口样机（影子，只算不判）。"""
    if feat is None:
        return False, "unknown_feature"
    if feat["reservedOff"] and switch_state != "on":
        if not (admin_bypasses_reserved and is_admin):
            return False, "off_reserved"
    if is_admin:
        return True, "admin_superset"
    if feat["level"] == "basic":
        return True, "basic_free"
    if grant_state == "active":
        return True, "advanced_entitlement"
    if grant_state == "expired":
        return False, "entitlement_expired"
    if grant_state == "revoked":
        return False, "entitlement_revoked"
    if TIERS.index(tier) < TIERS.index(feat["minTier"]):
        return False, "tier_below_min_tier"
    return False, "needs_entitlement"


def current_verdicts(cells):
    """node 真调用 entitlement.canUse，批量入出 JSON。"""
    js = """
const { canUse } = require(process.argv[1]);
let buf=''; process.stdin.on('data',d=>buf+=d).on('end',()=>{
  const cells=JSON.parse(buf); const out=cells.map(c=>{
    const grants = c.grant==='none' ? [] :
      [{feature:c.feature,
        ...(c.grant==='expired'?{expiresAt:'2026-01-01'}:{}),
        ...(c.grant==='revoked'?{revoked:true}:{})}];
    const r=canUse(c.feature,{tierId:c.tier,isAdmin:c.admin,grants,
      now:process.argv[2],switchState:c.switch});
    return {canUse:r.canUse,reason:r.reason};
  });
  process.stdout.write(JSON.stringify(out));
});"""
    p = subprocess.run(
        ["node", "-e", js, str(ENT), NOW],
        input=json.dumps(cells), capture_output=True, text=True, timeout=120,
    )
    if p.returncode != 0:
        raise RuntimeError(f"node entitlement 调用失败: {p.stderr[:500]}")
    return json.loads(p.stdout)


def build_cells(feats):
    cells = []
    for tier in TIERS:
        for admin in (False, True):
            for grant in ("none", "active", "expired", "revoked"):
                for switch in ("off_reserved", "on"):
                    for f in feats:
                        cells.append({
                            "user": f"{tier}{'-admin' if admin else ''}-{grant}-{switch}",
                            "tier": tier, "admin": admin, "grant": grant,
                            "switch": switch, "feature": f["id"],
                        })
    return cells


def run(feats, admin_bypasses_reserved=False):
    cells = build_cells(feats)
    cur = current_verdicts(cells)
    by_id = {f["id"]: f for f in feats}
    rows, reason_mismatch = [], 0
    for c, cv in zip(cells, cur):
        sv, sreason = shadow_verdict(
            by_id[c["feature"]], c["tier"], c["admin"], c["grant"],
            c["switch"], admin_bypasses_reserved)
        if sv == cv["canUse"] and sreason != cv["reason"]:
            reason_mismatch += 1
        row = {
            "user": c["user"], "tool": c["feature"],
            "current_verdict": cv["canUse"], "shadow_verdict": sv,
            "reason": f"current={cv['reason']} shadow={sreason}",
        }
        if sv != cv["canUse"] and admin_bypasses_reserved:
            row["attribution_code"] = "RESERVED_OFF_FACE"
        rows.append(row)
    return evaluate(rows), reason_mismatch


def selftest():
    checks = []

    def ok(name, cond):
        checks.append((name, bool(cond)))

    feats = parse_features()
    ok("features29", len(feats) == 29)
    ok("basic6_advanced23",
       sum(f["level"] == "basic" for f in feats) == 6
       and sum(f["level"] == "advanced" for f in feats) == 23)
    ok("reserved_only_matrix",
       [f["id"] for f in feats if f["reservedOff"]] == ["matrix_social"])

    main, rm = run(feats)
    ok("matrix1856", main["total"] == 1856)
    ok("main_all_consistent", main["consistent"] == 1856 and main["diff_total"] == 0)
    ok("main_reason_match", rm == 0)
    ok("main_cutover_gate_open", main["cutover_allowed"] is True
       and main["unattributed_total"] == 0)

    # 已知分歧变体: 管理员直通绕过 reserved（batch10 现状，A案待裁）
    var, _ = run(feats, admin_bypasses_reserved=True)
    # matrix_social x admin x 档4 x grant4 x switch=off_reserved 1 = 16 格
    ok("variant_diff16", var["diff_total"] == 16)
    ok("variant_all_attributed",
       var["attributed_by_code"] == {"RESERVED_OFF_FACE": 16}
       and var["unattributed_total"] == 0)
    ok("variant_diffs_only_matrix_admin",
       all(d["tool"] == "matrix_social" and "-admin-" in d["user"]
           for d in var["diffs"]))

    # 未归因挡切判: 同变体抽掉归因码
    cells = build_cells(feats)[:8]
    rows = [{"user": c["user"], "tool": c["feature"], "current_verdict": False,
             "shadow_verdict": True, "reason": "injected"} for c in cells[:1]]
    ok("unattributed_blocks", evaluate(rows)["cutover_allowed"] is False)

    # 未知功能两面一致拒
    sv, sr = shadow_verdict(None, "free", False, "none", "off_reserved")
    cv = current_verdicts([{"feature": "no_such", "tier": "free",
                            "admin": False, "grant": "none",
                            "switch": "off_reserved"}])[0]
    ok("unknown_feature_both_deny",
       sv is False and cv["canUse"] is False and sr == cv["reason"])

    passed = sum(1 for _, c in checks if c)
    for name, c in checks:
        print(f"{'PASS' if c else 'FAIL'} {name}")
    print(f"selftest {passed}/{len(checks)} matrix={main['total']} "
          f"consistent={main['consistent']} diff={main['diff_total']} "
          f"variant_diff={var['diff_total']} unattributed={main['unattributed_total']} "
          "shadow_judges=false production_judge=current_only sellable=0 charging=false")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    try:
        sys.exit(selftest())
    except (Reject, RuntimeError) as e:
        print(f"REJECT fail-closed: {e}", file=sys.stderr)
        sys.exit(2)
