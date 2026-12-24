#!/usr/bin/env python3
"""CI 数据库迁移门声明校验（图纸行:CI，只本地）。

与 deployment_check（部署登记）、rollback_check（回滚就绪）、
drift_check（配置漂移）分工：本件专管迁移面——迁移有没有可逆
（down）、可逆的有没有真测过回滚、破坏性操作（drop 表/列）
有没有藏、加锁时长超没超门槛、CI 里有没有直连生产库跑迁移。
迁移声明对版 != 迁移真安全 != CI 全绿 != 已授权 cancel，
永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "second-brain", "tool": "drizzle",
               "migrations_total": 20, "reversible_count": 18,
               "irreversible_count": 2,
               "declared_reversible_rate_pct": 90.0,
               "down_tested_count": 18,
               "declared_down_tested_rate_pct": 100.0,
               "min_down_tested_rate_pct": 80,
               "baseline_min_down_tested_rate_pct": 80,
               "destructive_ops": 0, "max_destructive_ops": 0,
               "observed_lock_seconds": 12,
               "max_lock_seconds": 60,
               "baseline_max_lock_seconds": 60,
               "applied_to_production_in_ci": false,
               "observed_at": ISO带时区,
               "declared_age_hours": 2.0, "max_age_hours": 72}],
  "declared_entry_count": int, "declared_over_count": int,
  "synthetic": false, "price": null}
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "secret_value", "credential", "token", "jwt",
                     "migration_token", "database_url", "db_password",
                     "authorization", "access_key", "session_token",
                     "private_key"}
TOOLS = {"alembic", "flyway", "liquibase", "prisma", "drizzle",
         "knex", "typeorm", "rails", "django", "sea-orm",
         "golang-migrate", "atlas"}


def _time(value):
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        dt = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo is not None else None


def _int(value):
    return isinstance(value, int) and not isinstance(value, bool)


def _num(value):
    return (isinstance(value, (int, float))
            and not isinstance(value, bool))


def _has_credential(obj):
    if isinstance(obj, dict):
        return bool(CREDENTIAL_FIELDS & set(obj)) or any(
            _has_credential(v) for v in obj.values())
    if isinstance(obj, list):
        return any(_has_credential(v) for v in obj)
    return False


def check(receipt):
    base = {"ci_green": False, "cancel_authorized": False, "price": None,
            "entry_count": None, "over_count": None}
    if not isinstance(receipt, dict):
        return dict(base, verdict="invalid",
                    errors=["receipt_not_object"], pending=[])
    if _has_credential(receipt):
        return dict(base, verdict="invalid",
                    errors=["credential_field_present"], pending=[])
    errors, pending = [], []
    if receipt.get("synthetic") is not False:
        errors.append("synthetic_not_false")
    if receipt.get("price") is not None:
        errors.append("price_not_null")
    if receipt.get("ci_green"):
        errors.append("ci_green_claimed")
    if receipt.get("cancel_authorized"):
        errors.append("cancel_authorized_claimed")
    checked = _time(receipt.get("checked_at"))
    if checked is None:
        errors.append("checked_at_invalid")
    wf = receipt.get("workflow")
    if not isinstance(wf, str) or not wf.endswith((".yml", ".yaml")):
        errors.append("workflow_invalid")
    entries = receipt.get("entries")
    if not isinstance(entries, list):
        return dict(base, verdict="invalid",
                    errors=errors + ["entries_not_list"], pending=pending)
    if not entries:
        pending.append("entries_empty_no_evidence")
    seen, over = set(), 0
    for i, e in enumerate(entries):
        p = "entry%d" % i
        if not isinstance(e, dict):
            errors.append(p + "_not_object")
            continue
        target = e.get("target")
        if not isinstance(target, str) or not target.strip():
            errors.append(p + "_target_invalid")
        elif target in seen:
            errors.append(p + "_target_duplicate")
        else:
            seen.add(target)
        if e.get("tool") not in TOOLS:
            errors.append(p + "_tool_not_whitelisted")
        counts = {}
        counts_ok = True
        for name in ("migrations_total", "reversible_count",
                     "irreversible_count", "down_tested_count",
                     "destructive_ops"):
            val = e.get(name)
            counts[name] = val
            if not _int(val) or val < 0:
                errors.append(p + "_" + name + "_invalid")
                counts_ok = False
        if _int(counts["migrations_total"]) and counts["migrations_total"] == 0:
            errors.append(p + "_migrations_total_zero")
            counts_ok = False
        entry_over = False
        if counts_ok:
            total = counts["migrations_total"]
            rev = counts["reversible_count"]
            irrev = counts["irreversible_count"]
            tested = counts["down_tested_count"]
            # 一致性闸：可逆+不可逆必须等于总数，不许藏迁移。
            if rev + irrev != total:
                errors.append(p + "_reversible_plus_irreversible_mismatch")
            if tested > rev:
                errors.append(p + "_down_tested_exceeds_reversible")
            rev_rate = rev * 100.0 / total
            declared_rev = e.get("declared_reversible_rate_pct")
            if not _num(declared_rev) or abs(declared_rev - rev_rate) > 0.01:
                errors.append(p + "_declared_reversible_rate_mismatch")
            # 回滚实测率派生：分母是可逆数；零可逆则率记 0 并 pending。
            tested_rate = tested * 100.0 / rev if rev else 0.0
            declared_tested = e.get("declared_down_tested_rate_pct")
            if (not _num(declared_tested)
                    or abs(declared_tested - tested_rate) > 0.01):
                errors.append(p + "_declared_down_tested_rate_mismatch")
            if rev == 0:
                pending.append(p + "_no_reversible_migrations")
                entry_over = True
            # 实测率下限闸：下限 <80 太松 pending；棘轮只许调高；
            # 实测率低于下限计 over（写了 down 没测不算可逆证据）。
            min_rate = e.get("min_down_tested_rate_pct")
            if not _num(min_rate) or min_rate < 0 or min_rate > 100:
                errors.append(p + "_min_down_tested_rate_pct_invalid")
            else:
                if min_rate < 80:
                    pending.append(p + "_min_down_tested_rate_too_lax")
                baseline = e.get("baseline_min_down_tested_rate_pct")
                if baseline is not None:
                    if not _num(baseline) or baseline < 0 or baseline > 100:
                        errors.append(
                            p + "_baseline_min_down_tested_rate_pct_invalid")
                    elif min_rate < baseline:
                        pending.append(
                            p + "_min_down_tested_rate_loosened_ratchet_broken")
                if rev and tested_rate < min_rate:
                    entry_over = True
                    pending.append(p + "_down_not_tested_enough")
            # 破坏性操作零容忍闸：上限只许为零，放宽 pending；
            # 有破坏性操作计 over 并点名（drop 须 expand-contract 分步）。
            max_dest = e.get("max_destructive_ops")
            if not _int(max_dest) or max_dest < 0:
                errors.append(p + "_max_destructive_ops_invalid")
            else:
                if max_dest > 0:
                    pending.append(p + "_max_destructive_ops_too_lax")
                if counts["destructive_ops"] > max_dest:
                    entry_over = True
                    pending.append(p + "_destructive_ops_present")
            # 加锁时长闸：观测超上限计 over；上限 >300 秒太松
            # pending；棘轮只许收紧（上限变小）。
            lock = e.get("observed_lock_seconds")
            max_lock = e.get("max_lock_seconds")
            if not _num(lock) or lock < 0:
                errors.append(p + "_observed_lock_seconds_invalid")
            if not _num(max_lock) or max_lock <= 0:
                errors.append(p + "_max_lock_seconds_invalid")
            else:
                if max_lock > 300:
                    pending.append(p + "_max_lock_seconds_too_lax")
                baseline = e.get("baseline_max_lock_seconds")
                if baseline is not None:
                    if not _num(baseline) or baseline <= 0:
                        errors.append(p + "_baseline_max_lock_seconds_invalid")
                    elif max_lock > baseline:
                        pending.append(
                            p + "_max_lock_seconds_loosened_ratchet_broken")
                if _num(lock) and lock > max_lock:
                    entry_over = True
                    pending.append(p + "_lock_seconds_over")
        # CI 只许在临时库验证迁移，永不直连生产库执行。
        prod = e.get("applied_to_production_in_ci")
        if not isinstance(prod, bool):
            errors.append(p + "_applied_to_production_in_ci_invalid")
        elif prod:
            pending.append(p + "_migration_applied_to_production_in_ci")
            entry_over = True
        if entry_over:
            over += 1
        observed = _time(e.get("observed_at"))
        max_age = e.get("max_age_hours")
        if observed is None:
            errors.append(p + "_observed_at_invalid")
        elif checked is not None:
            age = (checked - observed).total_seconds() / 3600.0
            if age < 0:
                errors.append(p + "_observed_in_future")
            declared_age = e.get("declared_age_hours")
            if not _num(declared_age) or abs(declared_age - age) > 0.01:
                errors.append(p + "_declared_age_mismatch")
            if not _num(max_age) or max_age < 1 or max_age > 720:
                errors.append(p + "_max_age_hours_invalid")
            elif age > max_age:
                pending.append(p + "_observation_stale")
    if receipt.get("declared_entry_count") != len(entries):
        errors.append("declared_entry_count_mismatch")
    if receipt.get("declared_over_count") != over:
        errors.append("declared_over_count_mismatch")
    if over:
        pending.append("over_threshold_entries_present")
    verdict = "invalid" if errors else ("pending" if pending else "valid")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries), over_count=over)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("receipt", nargs="?")
    args = ap.parse_args(argv)
    if not args.receipt:
        print(json.dumps({"verdict": "pending",
                          "note": "dry-run-no-network",
                          "ci_green": False,
                          "cancel_authorized": False,
                          "price": None}))
        return 1
    try:
        receipt = json.loads(Path(args.receipt).read_text())
    except (OSError, ValueError):
        print(json.dumps({"verdict": "invalid",
                          "errors": ["receipt_unreadable"],
                          "ci_green": False,
                          "cancel_authorized": False,
                          "price": None}))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "valid" else 1


if __name__ == "__main__":
    sys.exit(main())
