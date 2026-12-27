#!/usr/bin/env python3
"""周审清理代码:定时清理图纸行。
周日周审:审计重复/过期规则·记忆·缓存·账本;安全可恢复直接清,
删正本/不可逆先清单待验收,保留域等掌舵人放行。默认dry-run不删。
永不清:日记/开关账/身份正本/未到期bak。数值走config不写死。"""
PROTECTED = ("diary", "switch_ledger", "identity", "memory_original", "rule_original")

def classify(item, config):
    """item: {kind, age_days, recoverable, irreversible, retained_domain}
    -> action: clear / list_first / hold_retained / keep"""
    if item.get("retained_domain"):
        return {"action": "hold_retained", "reason": "retained_domain_james"}
    if item.get("kind") in PROTECTED:
        return {"action": "keep", "reason": "protected_original"}
    retention = config.get("retention_days", 30)
    if item.get("kind") == "bak" and item.get("age_days", 0) < retention:
        return {"action": "keep", "reason": "bak_unexpired"}
    if item.get("irreversible") or not item.get("recoverable", False):
        return {"action": "list_first", "reason": "irreversible_list_first"}
    if item.get("age_days", 0) >= retention and item.get("kind") in ("cache", "bak", "temp", "duplicate"):
        return {"action": "clear", "reason": "expired_recoverable"}
    return {"action": "keep", "reason": "not_expired"}

def plan(items, config, dry_run=True):
    out = {"clear": [], "list_first": [], "hold_retained": [], "keep": [], "dry_run": dry_run, "deleted": 0}
    for it in items:
        out[classify(it, config)["action"]].append(it.get("name"))
    if not dry_run:
        # 真删须合并一张批准卡;本代码只出计划,deleted恒0防误称已清
        out["needs_approval_card"] = len(out["clear"]) > 0
    return out

def selftest():
    c = {"retention_days": 30}
    items = [
        {"name": "old-cache", "kind": "cache", "age_days": 40, "recoverable": True},
        {"name": "new-cache", "kind": "cache", "age_days": 3, "recoverable": True},
        {"name": "old-bak", "kind": "bak", "age_days": 45, "recoverable": True},
        {"name": "new-bak", "kind": "bak", "age_days": 10, "recoverable": True},
        {"name": "diary", "kind": "diary", "age_days": 999, "recoverable": True},
        {"name": "ledger", "kind": "switch_ledger", "age_days": 999, "recoverable": True},
        {"name": "identity", "kind": "identity", "age_days": 999, "recoverable": True},
        {"name": "original", "kind": "memory_original", "age_days": 999, "recoverable": False},
        {"name": "irrev", "kind": "temp", "age_days": 99, "recoverable": False, "irreversible": True},
        {"name": "money", "kind": "cache", "age_days": 99, "recoverable": True, "retained_domain": True},
    ]
    p = plan(items, c)
    t = [p["clear"] == ["old-cache", "old-bak"],
         "new-cache" in p["keep"], "new-bak" in p["keep"],
         "diary" in p["keep"], "ledger" in p["keep"], "identity" in p["keep"],
         "original" in p["keep"], "irrev" in p["list_first"],
         "money" in p["hold_retained"], p["deleted"] == 0, p["dry_run"] is True,
         plan(items, {"retention_days": 7})["clear"].count("new-bak") == 1]
    print(f"selftest {sum(t)}/{len(t)} deleted=0 dry_run=True")
    return all(t)

if __name__ == "__main__":
    import sys; sys.exit(0 if selftest() else 1)
