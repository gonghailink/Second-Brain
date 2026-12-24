#!/usr/bin/env python3
"""备份四证总账校验（图纸行:备份，只本地只读，永不联网/删除/解密）。

分工：sync/decrypt/keep2/version 各管单证回执，audit_check 管
操作审计链，use_check 管批准使用总账；本件专管「四证合起来那本
总账」——每证最新一条状态派生当前结论，声明 pass 数/真数必须与
逐条派生对平，不许单证各自说 pass、总账却把真数写高（或反之
藏起已 pass 的证）。条目 append-only：seq 从 1 连续、时刻不倒流、
ledger_hash 按规范 JSON 复算，改史/删条必对不上。pass 必须带
evidence_sha256 且 checker != executor（自证不算）；保留域两证
（decrypt_verify/keep2_delete）pass 必须带 approval_ref；blocked
必须点名真实 blocker，pass 不得带 blocker。总账有效 != 已翻证：
flips_true_number 恒 false，真数只派生不宣告（现况 0/4，
price=null）；synthetic 永不计真，空账明报无实物；最新一条超
30 天（可调）明报 stale_ledger 不冒充现况。凭证形态字段递归
拒绝只报字段名不回显。
退出码 0 总账有效且新鲜 / 1 无效·过期·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

import decision_check

CST = timezone(timedelta(hours=8))
LEDGER_VERSION = 1
LEDGER_KIND = "backup-four-proofs-ledger"
PROOFS = ("sync_handler_enable", "decrypt_verify", "keep2_delete",
          "version_deploy")
RESERVED_PROOFS = decision_check.RESERVED_SUBJECTS
STATUSES = ("not_pass", "pass", "blocked")
CHECKERS = ("deeprhys-chair", "liudi-seat", "sentinel")
EXECUTORS = ("deeprhys-chair", "liudi-seat", "backup-handler", "gateway")
REQUIRED_KEYS = {"ledger_version", "kind", "declared_entry_count",
                 "declared_pass_count", "declared_true_number",
                 "declared_current", "entries", "synthetic",
                 "ledger_hash"}
ENTRY_KEYS = {"seq", "proof", "status", "evidence_sha256", "checked_at",
              "checker", "executor", "approval_ref", "blocker"}
_SHA_RE = re.compile(r"^[0-9a-f]{64}$")
_APPROVAL_RE = re.compile(r"^approval-[0-9a-z][0-9a-z-]{3,63}$")
_PLACEHOLDERS = ("", "tbd", "todo", "none", "n/a", "待定", "无")


def _parse_dt(text):
    return decision_check._parse_dt(text)


def _credential_fields(obj, path=""):
    return decision_check._credential_fields(obj, path)


def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def ledger_hash(entries):
    canon = json.dumps(entries, ensure_ascii=False, sort_keys=True,
                       separators=(",", ":"))
    return hashlib.sha256(canon.encode("utf-8")).hexdigest()


def derive_current(entries):
    current = {}
    for e in entries:
        if isinstance(e, dict) and e.get("proof") in PROOFS:
            current[e["proof"]] = e.get("status")
    return current


def check(rec, as_of=None, max_age_days=30):
    """校验四证总账。ok=True 才算总账有效且新鲜。"""
    as_of = as_of or datetime.now(CST)
    base = {"ok": False, "verdict": "invalid", "issues": [],
            "true_number": "0/4", "derived_pass_count": 0,
            "derived_current": {}, "flips_true_number": False,
            "price": None, "executed": False}
    if rec is None or rec == {}:
        base["verdict"] = "no_ledger"
        base["issues"] = ["无四证总账实物，明报无实物不冒充已翻/未翻"]
        return base
    if not isinstance(rec, dict):
        base["issues"] = ["总账须为 JSON 对象"]
        return base
    errors = []
    cred = _credential_fields(rec)
    if cred:
        errors.append(f"凭证形态字段拒绝（只报字段名）: {cred}")
    keys = set(rec)
    if keys != REQUIRED_KEYS:
        errors.append(f"字段集不对平 缺={sorted(REQUIRED_KEYS - keys)} "
                      f"多={sorted(keys - REQUIRED_KEYS)}")
    if rec.get("ledger_version") != LEDGER_VERSION:
        errors.append("ledger_version 须为 1")
    if rec.get("kind") != LEDGER_KIND:
        errors.append(f"kind 须为 {LEDGER_KIND}")
    if rec.get("synthetic") is not False:
        if rec.get("synthetic") is True:
            base["verdict"] = "synthetic"
            errors.append("synthetic 总账永不计真")
        else:
            errors.append("synthetic 须为 false")
    entries = rec.get("entries")
    if not isinstance(entries, list) or not entries:
        errors.append("entries 须为非空数组（空账不冒充四证结论）")
        entries = entries if isinstance(entries, list) else []
    if rec.get("ledger_hash") != ledger_hash(entries):
        errors.append("ledger_hash 与 entries 规范 JSON 复算不对平（改史/删条）")
    prev_at = None
    latest_at = None
    for i, e in enumerate(entries, start=1):
        tag = f"entries[{i - 1}]"
        if not isinstance(e, dict):
            errors.append(f"{tag} 须为对象")
            continue
        if set(e) != ENTRY_KEYS:
            errors.append(f"{tag} 字段集不对平 "
                          f"缺={sorted(ENTRY_KEYS - set(e))} "
                          f"多={sorted(set(e) - ENTRY_KEYS)}")
        if e.get("seq") != i:
            errors.append(f"{tag} seq 须从 1 连续，期望 {i} 实得 {e.get('seq')}")
        proof = e.get("proof")
        status = e.get("status")
        if proof not in PROOFS:
            errors.append(f"{tag} proof 须为 {PROOFS} 之一")
        if status not in STATUSES:
            errors.append(f"{tag} status 须为 {STATUSES} 之一")
        if e.get("checker") not in CHECKERS:
            errors.append(f"{tag} checker 须为 {CHECKERS} 之一")
        if e.get("executor") not in EXECUTORS:
            errors.append(f"{tag} executor 须为 {EXECUTORS} 之一")
        if e.get("checker") == e.get("executor"):
            errors.append(f"{tag} checker 不得等于 executor（自证不算）")
        at = _parse_dt(e.get("checked_at"))
        if at is None:
            errors.append(f"{tag} checked_at 须带时区 ISO 时刻")
        else:
            if prev_at is not None and at < prev_at:
                errors.append(f"{tag} checked_at 倒流（append-only 不许改史）")
            if at > as_of + timedelta(minutes=5):
                errors.append(f"{tag} checked_at 在未来")
            prev_at = at
            latest_at = at
        ev = e.get("evidence_sha256")
        blocker = e.get("blocker")
        approval = e.get("approval_ref")
        if approval is not None and not (
                isinstance(approval, str) and _APPROVAL_RE.match(approval)):
            errors.append(f"{tag} approval_ref 形态不对")
        if status == "pass":
            if not (isinstance(ev, str) and _SHA_RE.match(ev)):
                errors.append(f"{tag} pass 必须带 evidence_sha256（无证据不算过）")
            if blocker is not None:
                errors.append(f"{tag} pass 不得带 blocker")
            if proof in RESERVED_PROOFS and approval is None:
                errors.append(f"{tag} 保留域 {proof} pass 必须带 approval_ref")
        elif status == "blocked":
            if not isinstance(blocker, str) or \
                    blocker.strip().lower() in _PLACEHOLDERS or \
                    len(blocker.strip()) < 4:
                errors.append(f"{tag} blocked 必须点名真实 blocker")
        elif status == "not_pass":
            if blocker is not None and (
                    not isinstance(blocker, str) or
                    blocker.strip().lower() in _PLACEHOLDERS):
                errors.append(f"{tag} blocker 若给须为真实文本")
        if ev is not None and not (isinstance(ev, str) and _SHA_RE.match(ev)):
            errors.append(f"{tag} evidence_sha256 须为 64 位小写哈希或 null")
    current = derive_current(entries)
    pass_count = sum(1 for s in current.values() if s == "pass")
    base["derived_current"] = current
    base["derived_pass_count"] = pass_count
    base["true_number"] = f"{pass_count}/4"
    if rec.get("declared_entry_count") != len(entries):
        errors.append("declared_entry_count 与 entries 件数不对平")
    if rec.get("declared_pass_count") != pass_count:
        errors.append(f"declared_pass_count 与派生 {pass_count} 不对平"
                      "（不许把真数写高/藏证）")
    if rec.get("declared_true_number") != f"{pass_count}/4":
        errors.append(f"declared_true_number 须为派生 {pass_count}/4")
    declared_current = rec.get("declared_current")
    if not isinstance(declared_current, dict) or declared_current != current:
        errors.append("declared_current 与每证最新条目派生不对平")
    missing = [p for p in PROOFS if p not in current]
    if missing:
        errors.append(f"四证缺登记 {missing}（缺证不冒充整账）")
    stale = False
    if latest_at is not None and \
            as_of - latest_at > timedelta(days=max_age_days):
        stale = True
    if errors:
        if base["verdict"] != "synthetic":
            base["verdict"] = "invalid"
        base["issues"] = errors
        return base
    if stale:
        base["verdict"] = "stale_ledger"
        base["issues"] = [f"最新条目超 {max_age_days} 天，明报过期不冒充现况"]
        return base
    base["ok"] = True
    base["verdict"] = "ledger_valid"
    return base


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份四证总账只读校验")
    ap.add_argument("path", nargs="?", help="总账 JSON 路径，缺省查无实物")
    ap.add_argument("--max-age-days", type=int, default=30)
    args = ap.parse_args(argv)
    rec = None
    if args.path:
        try:
            with open(args.path, encoding="utf-8") as fh:
                rec = json.load(fh)
        except (OSError, ValueError) as exc:
            print(json.dumps({"ok": False, "verdict": "unreadable",
                              "issues": [str(exc)], "true_number": "0/4",
                              "flips_true_number": False, "price": None},
                             ensure_ascii=False))
            return 2
    result = check(rec, max_age_days=args.max_age_days)
    print(json.dumps(result, ensure_ascii=False, sort_keys=True))
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
