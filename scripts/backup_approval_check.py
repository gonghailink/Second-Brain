#!/usr/bin/env python3
"""备份批准使用记录校验（图纸行:备份，只本地只读，永不联网/删除/解密）。

分工：decision_check 管治理裁定本身（批/拒/延），audit_check 管
执行审计链，keep2/decrypt 管各自清单与回执；本件专管「一份批准
被拿去用那一次」——拟执行动作与批准题材对版、包清单逐包点名
（名/字节/sha256）、执行时刻落在批准窗口内、单次使用不重放、
条件逐条确认、撤销后不得再用。保留域（删旧包/解密）批准只许
用一次、执行只许 deeprhys-chair，解密一次恰一包；撤销保留域
批准只许掌舵人。批准可用 != 已执行 != 已删除 != 已解密 !=
翻证（真数仍 0/4，price=null）；synthetic 永不计真，空记录明报
无实物，凭证形态字段递归拒绝只报字段名不回显。可选 --decision
与原裁定互证：裁定须在拟执行时刻为 approved_active，id/ref/
题材/窗口/条件/包数上限/包日窗逐字对平，漂移停手。
退出码 0 批准可用（planned 在窗内）或已合规消耗（consumed）/
1 无效·撤销·过期·合成·空 / 2 读不了。
"""
import argparse, json, re, sys
from datetime import datetime, timedelta, timezone

import decision_check

CST = timezone(timedelta(hours=8))
APPROVAL_VERSION = 1
APPROVAL_KIND = "backup-approval-use"
SUBJECTS = decision_check.SUBJECTS
RESERVED_SUBJECTS = decision_check.RESERVED_SUBJECTS
ACTIONS = {"keep2_delete": "delete_packages",
           "decrypt_verify": "decrypt_package",
           "sync_handler_enable": "enable_sync_handler",
           "version_deploy": "deploy_version",
           "retention_policy": "apply_retention_policy"}
PACKAGE_SUBJECTS = ("keep2_delete", "decrypt_verify")
EXECUTORS = ("deeprhys-chair", "liudi-seat")
STATUSES = ("planned", "consumed", "revoked")
MAX_WINDOW_DAYS = 30
MAX_USES_NON_RESERVED = 5
REQUIRED_KEYS = {"approval_version", "kind", "approval_use_id",
                 "approval_ref", "decision_id", "subject", "action",
                 "executor", "status", "planned_at", "consumed_at",
                 "approval_effective_at", "approval_expires_at",
                 "max_uses", "use_number", "prior_use_ids", "packages",
                 "declared_package_count", "conditions_acknowledged",
                 "revoked_at", "revoked_by", "revocation_reason",
                 "result_ref", "synthetic", "idempotency_key"}
PACKAGE_KEYS = {"name", "bytes", "sha256"}
CREDENTIAL_HINTS = decision_check.CREDENTIAL_HINTS
_ID_RE = re.compile(r"^backup-approval-use-(\d{4}-\d{2}-\d{2})-([0-9a-z]{4,32})$")
_DECISION_ID_RE = decision_check._ID_RE
_NAME_RE = re.compile(r"^brain-(\d{4})-(\d{2})-(\d{2})\.json\.gpg$")
_SHA_RE = re.compile(r"^[0-9a-f]{64}$")
_RESULT_RE = re.compile(r"^backup-result-[0-9a-z][0-9a-z-]{3,63}$")
_PLACEHOLDERS = decision_check._PLACEHOLDERS


def _parse_dt(text):
    return decision_check._parse_dt(text)


def _real_text(text, min_len=4):
    return decision_check._real_text(text, min_len)


def _credential_fields(obj, path=""):
    return decision_check._credential_fields(obj, path)


def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def check(rec, decision=None, as_of=None):
    """校验一份批准使用记录。ok=True 才算可用或已合规消耗。"""
    as_of = as_of or datetime.now(CST)
    base = {"ok": False, "verdict": "invalid", "issues": [],
            "true_number": "0/4", "flips_true_number": False,
            "price": None, "executed": False}
    if rec is None or rec == {}:
        base["verdict"] = "no_approval_record"
        base["issues"] = ["无批准使用实物，明报无实物不冒充已批准可用"]
        return base
    if not isinstance(rec, dict):
        base["issues"] = ["批准使用记录须为 JSON 对象"]
        return base
    errors = []
    cred = _credential_fields(rec)
    if cred:
        errors.append(f"凭证形态字段拒绝（只报字段名）: {cred}")
    keys = set(rec)
    if keys != REQUIRED_KEYS:
        errors.append(f"字段集不对平 缺={sorted(REQUIRED_KEYS-keys)} "
                      f"多={sorted(keys-REQUIRED_KEYS)}")
    if rec.get("approval_version") != APPROVAL_VERSION:
        errors.append("approval_version 须为 1")
    if rec.get("kind") != APPROVAL_KIND:
        errors.append(f"kind 须为 {APPROVAL_KIND}")
    synthetic = rec.get("synthetic")
    if not isinstance(synthetic, bool):
        errors.append("synthetic 须为布尔")
    subject = rec.get("subject")
    if subject not in SUBJECTS:
        errors.append(f"subject 须为 {SUBJECTS} 之一")
    elif rec.get("action") != ACTIONS[subject]:
        errors.append(f"action 须与题材对版为 {ACTIONS[subject]}，不许拿批准干别的事")
    executor = rec.get("executor")
    if executor not in EXECUTORS:
        errors.append(f"executor 须为 {EXECUTORS} 之一（sentinel 只审计不执行）")
    if subject in RESERVED_SUBJECTS and executor != "deeprhys-chair":
        errors.append("保留域（删旧包/解密）只许 deeprhys-chair 亲手执行")
    status = rec.get("status")
    if status not in STATUSES:
        errors.append(f"status 须为 {STATUSES} 之一")
    decision_id = rec.get("decision_id")
    if not isinstance(decision_id, str) or not _DECISION_ID_RE.match(decision_id):
        errors.append("decision_id 须为 backup-decision-<日期>-<后缀>")
    elif rec.get("approval_ref") != f"approval-{decision_id}":
        errors.append("approval_ref 须派生 approval-<decision_id>，不许借用别份批准")
    planned_at = _parse_dt(rec.get("planned_at"))
    effective_at = _parse_dt(rec.get("approval_effective_at"))
    expires_at = _parse_dt(rec.get("approval_expires_at"))
    consumed_at = _parse_dt(rec.get("consumed_at"))
    revoked_at = _parse_dt(rec.get("revoked_at"))
    for name, dt in (("planned_at", planned_at),
                     ("approval_effective_at", effective_at),
                     ("approval_expires_at", expires_at)):
        if dt is None:
            errors.append(f"{name} 须为带时区 ISO 时刻")
    if effective_at and expires_at:
        if expires_at <= effective_at:
            errors.append("approval_expires_at 须晚于生效时刻")
        elif expires_at - effective_at > timedelta(days=MAX_WINDOW_DAYS):
            errors.append(f"批准窗口至多 {MAX_WINDOW_DAYS} 天，与裁定口径一致")
    if planned_at and effective_at and planned_at < effective_at:
        errors.append("planned_at 早于批准生效，不许提前用批准")
    if planned_at and expires_at and planned_at >= expires_at:
        errors.append("planned_at 不在批准窗口内（过期批准不得使用）")
    use_id = rec.get("approval_use_id")
    m = _ID_RE.match(use_id) if isinstance(use_id, str) else None
    if not m:
        errors.append("approval_use_id 须为 backup-approval-use-<日期>-<后缀>")
    else:
        if planned_at and m.group(1) != planned_at.astimezone(CST).strftime("%Y-%m-%d"):
            errors.append("approval_use_id 日期须与拟执行日（CST）对平")
        if subject in SUBJECTS:
            expect = f"backup-approval-use:{subject}:{m.group(2)}"
            if rec.get("idempotency_key") != expect:
                errors.append("idempotency_key 与派生不对平（同一次使用只许一记）")
    max_uses = rec.get("max_uses")
    use_number = rec.get("use_number")
    if not _is_int(max_uses) or max_uses < 1:
        errors.append("max_uses 须为正整数")
        max_uses = None
    if subject in RESERVED_SUBJECTS and max_uses not in (1, None):
        errors.append("保留域批准只许用一次，max_uses 须为 1（不许一票多删/多解）")
    if (subject not in RESERVED_SUBJECTS and max_uses is not None
            and max_uses > MAX_USES_NON_RESERVED):
        errors.append(f"非保留域批准至多用 {MAX_USES_NON_RESERVED} 次")
    if not _is_int(use_number) or use_number < 1:
        errors.append("use_number 须为正整数")
        use_number = None
    if max_uses is not None and use_number is not None and use_number > max_uses:
        errors.append("use_number 超 max_uses，批准已用尽不得重放")
    prior = rec.get("prior_use_ids")
    if (not isinstance(prior, list)
            or any(not isinstance(p, str) or not _ID_RE.match(p) for p in prior)
            or len(set(prior)) != len(prior)):
        errors.append("prior_use_ids 须为不重复的批准使用 id 列表")
        prior = []
    if use_number is not None and len(prior) != use_number - 1:
        errors.append("prior_use_ids 件数须恰为 use_number-1（漏记前次使用判错）")
    if use_id in prior:
        errors.append("prior_use_ids 不得含本次 id（自我重放）")
    packages = rec.get("packages")
    if not isinstance(packages, list):
        errors.append("packages 须为列表")
        packages = []
    seen_names = set()
    package_dates = []
    for i, pkg in enumerate(packages):
        where = f"packages[{i}]"
        if not isinstance(pkg, dict) or set(pkg) != PACKAGE_KEYS:
            errors.append(f"{where} 须恰含 {sorted(PACKAGE_KEYS)}")
            continue
        name = pkg.get("name")
        nm = _NAME_RE.match(name) if isinstance(name, str) else None
        if not nm:
            errors.append(f"{where} 包名形态须为 brain-YYYY-MM-DD.json.gpg")
        else:
            try:
                package_dates.append(
                    datetime(int(nm.group(1)), int(nm.group(2)),
                             int(nm.group(3))).date())
            except ValueError:
                errors.append(f"{where} 包名日期非法")
            if name in seen_names:
                errors.append(f"{where} 包名重复点名 {name}")
            seen_names.add(name)
        if not _is_int(pkg.get("bytes")) or pkg.get("bytes", 0) <= 0:
            errors.append(f"{where} bytes 须为正整数")
        sha = pkg.get("sha256")
        if not isinstance(sha, str) or not _SHA_RE.match(sha):
            errors.append(f"{where} sha256 须 64 位小写十六进制（批哪包用哪包）")
    declared = rec.get("declared_package_count")
    if not _is_int(declared) or declared != len(packages):
        errors.append("declared_package_count 须与 packages 件数逐字对平")
    if subject in PACKAGE_SUBJECTS and not packages:
        errors.append("保留域使用必须逐包点名，packages 不得为空")
    if subject == "decrypt_verify" and len(packages) != 1:
        errors.append("decrypt_verify 一次恰一包")
    if subject in SUBJECTS and subject not in PACKAGE_SUBJECTS and packages:
        errors.append("非包题材不得携带 packages（不许夹带删包/解包）")
    conditions = rec.get("conditions_acknowledged")
    if (not isinstance(conditions, list) or not conditions
            or any(not _real_text(c) for c in conditions)
            or len(set(conditions)) != len(conditions)):
        errors.append("conditions_acknowledged 须为不重复的真实条件文本且非空")
        conditions = []
    result_ref = rec.get("result_ref")
    if status == "planned":
        if rec.get("consumed_at") is not None or result_ref is not None:
            errors.append("planned 不得带 consumed_at/result_ref，不冒充已执行")
        if any(rec.get(k) is not None for k in
               ("revoked_at", "revoked_by", "revocation_reason")):
            errors.append("planned 不得带撤销字段")
    elif status == "consumed":
        if consumed_at is None:
            errors.append("consumed 须带带时区 consumed_at")
        else:
            if planned_at and consumed_at < planned_at:
                errors.append("consumed_at 不得早于 planned_at")
            if expires_at and consumed_at >= expires_at:
                errors.append("consumed_at 不在批准窗口内（过期后执行判错）")
            if consumed_at > as_of + timedelta(minutes=5):
                errors.append("consumed_at 超未来容差 5min")
        if not isinstance(result_ref, str) or not _RESULT_RE.match(result_ref):
            errors.append("consumed 须带 result_ref（backup-result-<标识>）")
        if any(rec.get(k) is not None for k in
               ("revoked_at", "revoked_by", "revocation_reason")):
            errors.append("consumed 不得带撤销字段")
    elif status == "revoked":
        if rec.get("consumed_at") is not None or result_ref is not None:
            errors.append("revoked 不得带 consumed_at/result_ref（撤销后执行判错）")
        if revoked_at is None:
            errors.append("revoked 须带带时区 revoked_at")
        else:
            if effective_at and revoked_at < effective_at:
                errors.append("revoked_at 不得早于批准生效")
            if revoked_at > as_of + timedelta(minutes=5):
                errors.append("revoked_at 超未来容差 5min")
        revoked_by = rec.get("revoked_by")
        if subject in RESERVED_SUBJECTS and revoked_by != "user-helmsman":
            errors.append("保留域批准只许掌舵人撤销")
        elif revoked_by not in ("user-helmsman", "deeprhys-chair"):
            errors.append("revoked_by 须为 user-helmsman 或 deeprhys-chair")
        if not _real_text(rec.get("revocation_reason")):
            errors.append("revocation_reason 须为真实理由，不得占位")
    if decision is not None:
        if not isinstance(decision, dict):
            errors.append("decision 须为 JSON 对象")
        else:
            if decision.get("decision_id") != decision_id:
                errors.append("decision decision_id 与本记录不对平")
            if decision.get("approval_ref") != rec.get("approval_ref"):
                errors.append("decision approval_ref 与本记录不对平")
            if decision.get("subject") != subject:
                errors.append("decision subject 与本记录不对平（不跨题用批准）")
            if _parse_dt(decision.get("effective_at")) != effective_at:
                errors.append("approval_effective_at 与裁定 effective_at 漂移")
            if _parse_dt(decision.get("expires_at")) != expires_at:
                errors.append("approval_expires_at 与裁定 expires_at 漂移")
            if list(decision.get("conditions") or []) != list(conditions):
                errors.append("conditions_acknowledged 须与裁定 conditions 逐字对平")
            scope = decision.get("scope") or {}
            max_packages = scope.get("max_packages")
            if _is_int(max_packages) and len(packages) > max_packages:
                errors.append("packages 件数超裁定 scope.max_packages")
            date_from = decision_check._parse_date(scope.get("package_date_from"))
            date_to = decision_check._parse_date(scope.get("package_date_to"))
            if date_from and date_to:
                for d in package_dates:
                    if d < date_from or d > date_to:
                        errors.append(f"包日 {d} 在裁定 scope 包日窗外")
                        break
            if planned_at:
                verdict = decision_check.check(decision, as_of=planned_at)
                if not verdict["ok"] or verdict["verdict"] != "approved_active":
                    errors.append("裁定在拟执行时刻不是 approved_active，批准不可用")
    if errors:
        base["issues"] = errors
        if synthetic is True:
            base["verdict"] = "synthetic_not_counted"
        return base
    if synthetic:
        base["verdict"] = "synthetic_not_counted"
        base["issues"] = ["synthetic 批准使用永不计真"]
        return base
    base["subject"] = subject
    base["status"] = status
    if status == "revoked":
        base["verdict"] = "approval_revoked"
        base["issues"] = ["批准已撤销，不得再用，须重新裁定"]
        return base
    if status == "planned" and as_of >= expires_at:
        base["verdict"] = "approval_expired"
        base["issues"] = ["批准已过期未使用，不得补用，须重新裁定"]
        return base
    base["ok"] = True
    base["executed"] = status == "consumed"
    base["verdict"] = ("approval_consumed" if status == "consumed"
                       else "approval_planned")
    return base


def main(argv=None):
    parser = argparse.ArgumentParser(description="备份批准使用记录校验")
    parser.add_argument("record", nargs="?", help="批准使用 JSON 文件，缺省查无实物")
    parser.add_argument("--decision", help="原治理裁定 JSON 文件")
    parser.add_argument("--as-of", help="判定时刻 ISO，缺省现在")
    args = parser.parse_args(argv)
    as_of = _parse_dt(args.as_of) if args.as_of else None
    if args.as_of and as_of is None:
        print(json.dumps({"ok": False, "verdict": "unreadable",
                          "issues": ["--as-of 须为带时区 ISO 时刻"]},
                         ensure_ascii=False))
        return 2
    try:
        rec = None
        if args.record:
            with open(args.record, encoding="utf-8") as fh:
                rec = json.load(fh)
        decision = None
        if args.decision:
            with open(args.decision, encoding="utf-8") as fh:
                decision = json.load(fh)
    except (OSError, ValueError) as exc:
        print(json.dumps({"ok": False, "verdict": "unreadable",
                          "issues": [f"读不了: {type(exc).__name__}"]},
                         ensure_ascii=False))
        return 2
    result = check(rec, decision=decision, as_of=as_of)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
