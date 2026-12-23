"""wave3-govern 测试: 治理主权人审 10 件逐件验."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wave3_govern import Wave3Govern

passed = failed = 0


def check(name, cond):
    global passed, failed
    if cond:
        passed += 1
        print(f"ok {name}")
    else:
        failed += 1
        print(f"FAIL {name}")


def raises(fn, exc=(ValueError, PermissionError)):
    try:
        fn()
        return False
    except exc:
        return True


g = Wave3Govern()

# F-064 资产盘点节律
g.register_asset("a1", "worker", "commander", 7, 100)
g.register_asset("a2", "repo", "liudi", 30, 100)
check("F-064 overdue only past cadence", g.overdue_assets(108) == ["a1"])
g.check_asset("a1", 108)
check("F-064 check clears overdue", g.overdue_assets(108) == [])
check("F-064 bad cadence rejected", raises(lambda: g.register_asset("a3", "x", "y", 0, 0)))

# F-065 控制映射覆盖率, 空表不编数
check("F-065 empty coverage is None", Wave3Govern().control_coverage() is None)
g.map_control("c1", "framework-ref-1", "sentinel", "verified")
g.map_control("c2", "framework-ref-2", "switch", "gap")
check("F-065 coverage half", g.control_coverage() == 0.5)
check("F-065 draft label kept", g.controls["c1"]["status_label"] == "draft-mapping")
check("F-065 bad state rejected", raises(lambda: g.map_control("c3", "r", "o", "compliant")))

# F-066 风险治理: 高分升级
r = g.register_risk("r1", "d1-quota", 4, 5, "commander", 7)
check("F-066 high risk escalates", r["score"] == 20 and g.escalated_risks() == ["r1"])
g.register_risk("r2", "minor", 1, 2, "liudi", 30)
check("F-066 low risk no escalate", g.escalated_risks() == ["r1"])
check("F-066 out-of-range rejected", raises(lambda: g.register_risk("r3", "x", 6, 1, "o", 7)))

# F-068 三权分置: 所有权不归平台, 原始仅所有权人
check("F-068 platform ownership rejected",
      raises(lambda: g.set_data_rights("ds1", "platform", "platform", "platform")))
g.set_data_rights("ds1", "user-u1", "platform-aggregate", "platform")
check("F-068 owner sees raw", g.can_view_raw("ds1", "user-u1"))
check("F-068 admin/platform cannot view raw",
      not g.can_view_raw("ds1", "admin") and not g.can_view_raw("ds1", "platform"))

# F-073 隐私聚合三闸: 同意默认关 / 最小群 / 全过
check("F-073 consent default off blocks",
      g.aggregate_gate("ds1", "platform-aggregate", "user-u1", group_size=80)[0] is False)
g.set_consent("user-u1", "aggregate", True)
check("F-073 below min group suppressed",
      g.aggregate_gate("ds1", "platform-aggregate", "user-u1", group_size=49)[0] is False)
check("F-073 all gates pass at 50",
      g.aggregate_gate("ds1", "platform-aggregate", "user-u1", group_size=50)[0] is True)
g.set_consent("user-u1", "aggregate", False)
check("F-073 consent revocable",
      g.aggregate_gate("ds1", "platform-aggregate", "user-u1", group_size=80)[0] is False)
check("F-073 no use right blocks",
      g.aggregate_gate("ds1", "stranger", "user-u1", group_size=80)[0] is False)

# F-004+F-012 后量子: 脆弱标记 / HNDL / 优先序 / 阶段不倒退 / 钥匙值拒绝
g.register_crypto("k1", "rsa", 20)
g.register_crypto("k2", "ecdsa", 3)
g.register_crypto("k3", "ml-kem", 20, stage="hybrid")
check("F-004 vulnerable+HNDL flagged",
      g.crypto["k1"]["vulnerable"] and g.crypto["k1"]["hndl_risk"]
      and not g.crypto["k2"]["hndl_risk"] and not g.crypto["k3"]["vulnerable"])
check("F-012 priority by data lifetime", g.migration_priority() == ["k1", "k2"])
g.advance_migration("k1", "migrated")
check("F-012 migrated drops from priority", g.migration_priority() == ["k2"])
check("F-012 stage cannot go backwards", raises(lambda: g.advance_migration("k1", "planned")))
check("F-004 key value rejected",
      raises(lambda: g.register_crypto("k4", "rsa", 5, key_fingerprint="sk-live")))

# F-078 自进化人审闸
check("F-078 snapshot/rollback required",
      raises(lambda: g.propose_evolution("p1", "t", "ai-1", "", "rb")))
g.propose_evolution("p1", "tune sentinel", "ai-1", "snap-1", "rb-1")
check("F-078 apply before approval blocked", raises(lambda: g.apply_evolution("p1")))
check("F-078 AI approver rejected",
      raises(lambda: g.review_evolution("p1", "ai-2", False, True)))
check("F-078 self-approve rejected",
      raises(lambda: g.review_evolution("p1", "ai-1", True, True)))
g.review_evolution("p1", "commander-human", True, True)
g.apply_evolution("p1")
check("F-078 human-approved applies", g.proposals["p1"]["state"] == "applied")

# F-104 呈裁包: 证据必填 / 保留域真人裁
check("F-104 no evidence no pack",
      raises(lambda: g.submit_pack("pk1", "t", ["a", "b"], "a", [])))
check("F-104 single option rejected",
      raises(lambda: g.submit_pack("pk1", "t", ["a"], "a", ["ev"])))
g.submit_pack("pk1", "charging timing", ["now", "later"], "later", ["ev-1"], reserved=True)
check("F-104 reserved pack AI cannot decide",
      raises(lambda: g.decide_pack("pk1", "ai-1", False, "later")))
g.decide_pack("pk1", "helmsman", True, "later")
check("F-104 human decision recorded", g.packs["pk1"]["decision"]["choice"] == "later")

# F-114 监督度量: 空不编数 / 橡皮图章告警
check("F-114 empty metrics None", Wave3Govern().oversight_metrics() is None)
for _ in range(3):
    g.record_review("h1", "approve", 2, "approve")
g.record_review("h1", "override", 120, "approve")
m = g.oversight_metrics()
check("F-114 metrics computed",
      m["reviews"] == 4 and m["approve_rate"] == 0.75 and m["override_rate"] == 0.25)
check("F-114 rubber-stamp alarm", m["rubber_stamp_alarm"] is True)

# 审计链完整 + 篡改可检
check("audit chain verifies", g.verify_audit() is True)
g.audit[0]["event"] = "tampered"
check("audit tamper detected", g.verify_audit() is False)

print(f"\n{passed} passed, {failed} failed")
sys.exit(1 if failed else 0)
