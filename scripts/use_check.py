#!/usr/bin/env python3
"""备份批准使用总账校验（图纸行:备份，只本地只读，永不联网/删除/解密）。

分工：decision_check 管裁定本身，approval_check 管单次使用记录，
audit_check 管执行审计链；本件专管「所有批准使用合起来那本总账」
——同一保留域批准全账只许消耗一次、非保留域至多五次、use_number
逐批准连续不跳号、use_id 全账唯一不重放、消耗时刻不倒流、撤销
后不得再有新使用。单条合规 != 总账合规：两条各自看都 planned/
consumed 合法，合起来可能把同一份删包批准用两次，本件就是堵
这个。总账有效 != 已执行 != 已删除 != 已解密 != 翻证（真数仍
0/4，price=null）；synthetic 永不计真，空账明报无实物，凭证形态
字段递归拒绝只报字段名不回显。可选 --approval 互证：总账每条
须能在单次记录里找到且字段对平，漂移停手。
退出码 0 总账有效 / 1 无效·空·合成 / 2 读不了。
"""
import argparse, json, re, sys
from datetime import datetime, timedelta, timezone

import approval_check
import decision_check

CST = timezone(timedelta(hours=8))
USE_VERSION = 1
USE_KIND = "backup-approval-use-ledger"
SUBJECTS = decision_check.SUBJECTS
RESERVED_SUBJECTS = decision_check.RESERVED_SUBJECTS
ACTIONS = approval_check.ACTIONS
EXECUTORS = approval_check.EXECUTORS
STATUSES = approval_check.STATUSES
MAX_USES_NON_RESERVED = approval_check.MAX_USES_NON_RESERVED
REQUIRED_KEYS = {"use_version", "kind", "declared_total", "declared_consumed",
                 "declared_planned", "declared_revoked", "uses",
                 "synthetic", "ledger_hash"}
USE_KEYS = {"use_id", "approval_ref", "decision_id", "subject", "action",
            "executor", "status", "use_number", "planned_at", "consumed_at",
            "revoked_at", "package_count"}
_ID_RE = approval_check._ID_RE
_DECISION_ID_RE = decision_check._ID_RE
_SHA_RE = re.compile(r"^[0-9a-f]{64}$")


def _parse_dt(text):
    return decision_check._parse_dt(text)


def _credential_fields(obj, path=""):
    return decision_check._credential_fields(obj, path)


def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def ledger_hash(uses):
    import hashlib
    canon = json.dumps(uses, ensure_ascii=False, sort_keys=True,
                       separators=(",", ":"))
    return hashlib.sha256(canon.encode("utf-8")).hexdigest()


def check(rec, approvals=None, as_of=None):
    """校验批准使用总账。ok=True 才算总账有效。"""
    as_of = as_of or datetime.now(CST)
    base = {"ok": False, "verdict": "invalid", "issues": [],
            "true_number": "0/4", "flips_true_number": False,
            "price": None, "executed": False}
    if rec is None or rec == {}:
        base["verdict"] = "no_use_ledger"
        base["issues"] = ["无批准使用总账实物，明报无实物不冒充已用/未用"]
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
        errors.append(f"字段集不对平 缺={sorted(REQUIRED_KEYS-keys)} "
                      f"多={sorted(keys-REQUIRED_KEYS)}")
    if rec.get("use_version") != USE_VERSION:
        errors.append("use_version 须为 1")
    if rec.get("kind") != USE_KIND:
        errors.append(f"kind 须为 {USE_KIND}")
    synthetic = rec.get("synthetic")
    if not isinstance(synthetic, bool):
        errors.append("synthetic 须为布尔")
    uses = rec.get("uses")
    if not isinstance(uses, list):
        errors.append("uses 须为数组")
        uses = []
    seen_ids = set()
    by_approval = {}
    counts = {"consumed": 0, "planned": 0, "revoked": 0}
    prev_consumed = None
    for i, u in enumerate(uses):
        tag = f"uses[{i}]"
        if not isinstance(u, dict):
            errors.append(f"{tag} 须为对象")
            continue
        if set(u) != USE_KEYS:
            errors.append(f"{tag} 字段集不对平 缺={sorted(USE_KEYS-set(u))} "
                          f"多={sorted(set(u)-USE_KEYS)}")
        uid = u.get("use_id")
        if not isinstance(uid, str) or not _ID_RE.match(uid):
            errors.append(f"{tag}.use_id 须为 backup-approval-use-<日期>-<后缀>")
        elif uid in seen_ids:
            errors.append(f"{tag}.use_id 重放重复: {uid}")
        else:
            seen_ids.add(uid)
        did = u.get("decision_id")
        if not isinstance(did, str) or not _DECISION_ID_RE.match(did):
            errors.append(f"{tag}.decision_id 须为 backup-decision-<日期>-<后缀>")
        elif u.get("approval_ref") != f"approval-{did}":
            errors.append(f"{tag}.approval_ref 须派生 approval-<decision_id>")
        subject = u.get("subject")
        if subject not in SUBJECTS:
            errors.append(f"{tag}.subject 须为 {SUBJECTS} 之一")
        elif u.get("action") != ACTIONS[subject]:
            errors.append(f"{tag}.action 须与题材对版为 {ACTIONS[subject]}")
        if u.get("executor") not in EXECUTORS:
            errors.append(f"{tag}.executor 须为 {EXECUTORS} 之一")
        if subject in RESERVED_SUBJECTS and u.get("executor") != "deeprhys-chair":
            errors.append(f"{tag} 保留域只许 deeprhys-chair 执行")
        status = u.get("status")
        if status not in STATUSES:
            errors.append(f"{tag}.status 须为 {STATUSES} 之一")
        else:
            counts[status] += 1
        planned = _parse_dt(u.get("planned_at"))
        consumed = _parse_dt(u.get("consumed_at")) if u.get("consumed_at") else None
        revoked = _parse_dt(u.get("revoked_at")) if u.get("revoked_at") else None
        if planned is None:
            errors.append(f"{tag}.planned_at 须为带时区时刻")
        if status == "consumed":
            if consumed is None:
                errors.append(f"{tag} consumed 须带 consumed_at")
            elif planned and consumed < planned:
                errors.append(f"{tag} consumed_at 不得早于 planned_at")
            elif prev_consumed and consumed < prev_consumed:
                errors.append(f"{tag} 消耗时刻倒流，总账须按消耗序")
            if consumed:
                prev_consumed = consumed
            if u.get("revoked_at"):
                errors.append(f"{tag} consumed 不得带 revoked_at")
        elif status == "planned":
            if u.get("consumed_at") or u.get("revoked_at"):
                errors.append(f"{tag} planned 不得带 consumed/revoked 时刻冒充已执行")
        elif status == "revoked":
            if revoked is None:
                errors.append(f"{tag} revoked 须带 revoked_at")
            if u.get("consumed_at"):
                errors.append(f"{tag} revoked 不得带 consumed_at，撤销后不得执行")
        for label, dt in (("planned_at", planned), ("consumed_at", consumed),
                          ("revoked_at", revoked)):
            if dt and dt > as_of + timedelta(minutes=5):
                errors.append(f"{tag}.{label} 在未来")
        pc = u.get("package_count")
        if not _is_int(pc) or pc < 0:
            errors.append(f"{tag}.package_count 须为非负整数")
        elif subject == "decrypt_verify" and status == "consumed" and pc != 1:
            errors.append(f"{tag} 解密一次恰一包")
        elif subject in ("keep2_delete",) and status == "consumed" and pc < 1:
            errors.append(f"{tag} 删包消耗须至少一包")
        elif subject not in approval_check.PACKAGE_SUBJECTS and pc != 0:
            errors.append(f"{tag} 非包题材 package_count 须为 0")
        if not _is_int(u.get("use_number")) or u.get("use_number", 0) < 1:
            errors.append(f"{tag}.use_number 须为正整数")
        by_approval.setdefault(u.get("approval_ref"), []).append(u)
    # 全账口径：同一批准消耗上限 + use_number 连续 + 撤销后无新使用
    for ref, lst in by_approval.items():
        subjects = {x.get("subject") for x in lst}
        if len(subjects) > 1:
            errors.append(f"{ref} 同一批准题材不一致: {sorted(str(s) for s in subjects)}")
        subject = next(iter(subjects)) if subjects else None
        consumed = [x for x in lst if x.get("status") == "consumed"]
        limit = 1 if subject in RESERVED_SUBJECTS else MAX_USES_NON_RESERVED
        if len(consumed) > limit:
            errors.append(f"{ref} 全账消耗 {len(consumed)} 次超上限 {limit}，"
                          "同一批准不许重复使用")
        numbers = sorted(x.get("use_number") for x in lst
                         if _is_int(x.get("use_number")))
        if numbers != list(range(1, len(lst) + 1)):
            errors.append(f"{ref} use_number 须从 1 连续不跳号不重复: {numbers}")
        revoked_at = [_parse_dt(x.get("revoked_at")) for x in lst
                      if x.get("status") == "revoked" and _parse_dt(x.get("revoked_at"))]
        if revoked_at:
            first_revoked = min(revoked_at)
            for x in lst:
                p = _parse_dt(x.get("planned_at"))
                if x.get("status") != "revoked" and p and p > first_revoked:
                    errors.append(f"{ref} 撤销后不得再规划新使用")
                    break
    for field, derived in (("declared_total", len(uses)),
                           ("declared_consumed", counts["consumed"]),
                           ("declared_planned", counts["planned"]),
                           ("declared_revoked", counts["revoked"])):
        if rec.get(field) != derived:
            errors.append(f"{field}={rec.get(field)} 与派生 {derived} 不对平")
    lh = rec.get("ledger_hash")
    if not isinstance(lh, str) or not _SHA_RE.match(lh):
        errors.append("ledger_hash 须为 64 位小写 sha256")
    elif isinstance(uses, list) and lh != ledger_hash(uses):
        errors.append("ledger_hash 与 uses 复算不对平，总账被改过")
    if approvals is not None:
        known = {}
        for a in approvals if isinstance(approvals, list) else []:
            if isinstance(a, dict):
                known[a.get("approval_use_id")] = a
        for u in uses:
            if not isinstance(u, dict):
                continue
            a = known.get(u.get("use_id"))
            if a is None:
                errors.append(f"总账 {u.get('use_id')} 在单次记录里找不到，漂移停手")
                continue
            for f in ("approval_ref", "decision_id", "subject", "action",
                      "executor", "status", "use_number"):
                if a.get(f) != u.get(f):
                    errors.append(f"{u.get('use_id')}.{f} 与单次记录不对平")
            if len(a.get("packages") or []) != u.get("package_count"):
                errors.append(f"{u.get('use_id')}.package_count 与单次记录包数不对平")
    if synthetic is True:
        base["verdict"] = "synthetic_not_counted"
        base["issues"] = errors + ["synthetic 总账永不计真"]
        return base
    if errors:
        base["issues"] = errors
        return base
    base.update(ok=True, verdict="use_ledger_valid",
                total=len(uses), consumed=counts["consumed"],
                planned=counts["planned"], revoked=counts["revoked"],
                issues=[])
    return base


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份批准使用总账只读校验")
    ap.add_argument("path", nargs="?", help="总账 JSON，缺省报无实物")
    ap.add_argument("--approval", help="单次使用记录 JSON 数组，互证")
    args = ap.parse_args(argv)
    rec, approvals = None, None
    try:
        if args.path:
            with open(args.path, encoding="utf-8") as fh:
                rec = json.load(fh)
        if args.approval:
            with open(args.approval, encoding="utf-8") as fh:
                approvals = json.load(fh)
    except (OSError, json.JSONDecodeError) as exc:
        print(json.dumps({"ok": False, "verdict": "unreadable",
                          "issues": [str(exc)], "true_number": "0/4",
                          "flips_true_number": False, "price": None},
                         ensure_ascii=False))
        return 2
    result = check(rec, approvals=approvals)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
