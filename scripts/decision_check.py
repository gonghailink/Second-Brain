#!/usr/bin/env python3
"""备份治理裁定记录校验（图纸行:备份，只本地只读，永不联网/删除）。

分工：retry_check 管一试失败后的排重试/放弃/升级，audit_check 管
操作审计链，retention_check 管保留评估；本件专管「动保留域动作
之前那一次治理裁定本身」——批准/拒绝/延期三选一是否合法：删旧包
（keep2_delete）与解密验证（decrypt_verify）是保留域，只许掌舵人
user-helmsman 亲批，席位不得自批自己申请的裁定；批准须带证据
哈希、真实条件与有界范围（包数/包日窗），生效不早于裁定、有效
期至多 30 天，过期批准明报 expired 不冒充仍可用，未生效明报
pending；拒绝不带生效/过期/批准号，延期必须带复议时刻。裁定
有效 != 已执行 != 已同步 != 已解密 != 翻证（真数仍 0/4，
price=null）；synthetic 永不计真，空记录明报无实物，凭证形态
字段递归拒绝只报字段名不回显。可选 --prior 与被取代的旧裁定
互证：同 subject、旧裁定更早、id 对平。
退出码 0 裁定有效且当前可用（批准在有效期内/拒绝/延期）/
1 无效·过期·未生效·合成·空 / 2 读不了。
"""
import argparse, json, re, sys
from datetime import datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
DECISION_VERSION = 1
DECISION_KIND = "backup-governance-decision"
SUBJECTS = ("keep2_delete", "decrypt_verify", "sync_handler_enable",
            "version_deploy", "retention_policy")
RESERVED_SUBJECTS = ("keep2_delete", "decrypt_verify")
DECISIONS = ("approve", "reject", "defer")
REQUESTERS = ("deeprhys-chair", "liudi-seat", "sentinel")
DECIDERS = ("user-helmsman", "deeprhys-chair")
MAX_VALID_DAYS = 30
MAX_SCOPE_DAYS = 31
MAX_PACKAGES = 100
REQUIRED_KEYS = {"decision_version", "kind", "decision_id", "subject",
                 "decision", "requested_by", "decided_by",
                 "requested_at", "decided_at", "effective_at",
                 "expires_at", "revisit_at", "scope", "conditions",
                 "evidence_sha256", "reason", "supersedes_decision_id",
                 "synthetic", "idempotency_key", "approval_ref"}
SCOPE_KEYS = {"max_packages", "package_date_from", "package_date_to"}
CREDENTIAL_HINTS = ("passphrase", "password", "secret", "token",
                    "credential", "private_key", "api_key")
_ID_RE = re.compile(r"^backup-decision-(\d{4}-\d{2}-\d{2})-([0-9a-z]{4,32})$")
_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
_SHA_RE = re.compile(r"^[0-9a-f]{64}$")
_PLACEHOLDERS = ("", "todo", "tbd", "placeholder", "待定", "无", "n/a")


def _parse_dt(text):
    if not isinstance(text, str):
        return None
    try:
        dt = datetime.fromisoformat(text.replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo is not None else None


def _parse_date(text):
    if not isinstance(text, str) or not _DATE_RE.match(text):
        return None
    try:
        return datetime.strptime(text, "%Y-%m-%d").date()
    except ValueError:
        return None


def _credential_fields(obj, path=""):
    found = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            p = f"{path}.{k}" if path else str(k)
            if any(h in str(k).lower() for h in CREDENTIAL_HINTS):
                found.append(p)
            found += _credential_fields(v, p)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            found += _credential_fields(v, f"{path}[{i}]")
    return found


def _real_text(text, min_len=4):
    return (isinstance(text, str)
            and text.strip().lower() not in _PLACEHOLDERS
            and len(text.strip()) >= min_len)


def check(rec, prior=None, as_of=None):
    """校验一份治理裁定。返回 dict，ok=True 才算当前可用。"""
    as_of = as_of or datetime.now(CST)
    base = {"ok": False, "verdict": "invalid", "issues": [],
            "true_number": "0/4", "flips_true_number": False,
            "price": None, "executed": False}
    if rec is None or rec == {}:
        base["verdict"] = "no_decision_record"
        base["issues"] = ["无治理裁定实物，明报无实物不冒充已批准"]
        return base
    if not isinstance(rec, dict):
        base["issues"] = ["裁定记录须为 JSON 对象"]
        return base
    errors = []
    cred = _credential_fields(rec)
    if cred:
        errors.append(f"凭证形态字段拒绝（只报字段名）: {cred}")
    keys = set(rec)
    if keys != REQUIRED_KEYS:
        errors.append(f"字段集不对平 缺={sorted(REQUIRED_KEYS-keys)} "
                      f"多={sorted(keys-REQUIRED_KEYS)}")
    if rec.get("decision_version") != DECISION_VERSION:
        errors.append("decision_version 须为 1")
    if rec.get("kind") != DECISION_KIND:
        errors.append(f"kind 须为 {DECISION_KIND}")
    if "price" in rec and rec.get("price") is not None:
        errors.append("price 须为 null")
    synthetic = rec.get("synthetic")
    if not isinstance(synthetic, bool):
        errors.append("synthetic 须为布尔")
    subject = rec.get("subject")
    if subject not in SUBJECTS:
        errors.append(f"subject 须为 {SUBJECTS} 之一")
    decision = rec.get("decision")
    if decision not in DECISIONS:
        errors.append(f"decision 须为 {DECISIONS} 之一")
    requested_by = rec.get("requested_by")
    if requested_by not in REQUESTERS:
        errors.append(f"requested_by 须为 {REQUESTERS} 之一")
    decided_by = rec.get("decided_by")
    if decided_by not in DECIDERS:
        errors.append(f"decided_by 须为 {DECIDERS} 之一")
    if subject in RESERVED_SUBJECTS and decided_by != "user-helmsman":
        errors.append("保留域（删旧包/解密）只许掌舵人亲批，席位不得自批")
    if decided_by == requested_by:
        errors.append("申请者不得同时是裁定者（不自批）")
    if not _real_text(rec.get("reason")):
        errors.append("reason 须为真实理由，不得占位")
    requested_at = _parse_dt(rec.get("requested_at"))
    decided_at = _parse_dt(rec.get("decided_at"))
    for name, dt in (("requested_at", requested_at),
                     ("decided_at", decided_at)):
        if dt is None:
            errors.append(f"{name} 须为带时区 ISO 时刻")
    if requested_at and decided_at:
        if decided_at < requested_at:
            errors.append("decided_at 不得早于 requested_at")
        if decided_at - requested_at > timedelta(days=90):
            errors.append("申请到裁定超 90 天，旧申请另起新裁定")
    if decided_at and decided_at > as_of + timedelta(minutes=5):
        errors.append("decided_at 超未来容差 5min")
    decision_id = rec.get("decision_id")
    m = _ID_RE.match(decision_id) if isinstance(decision_id, str) else None
    if not m:
        errors.append("decision_id 须为 backup-decision-<日期>-<后缀>")
    elif decided_at and m.group(1) != decided_at.astimezone(CST).strftime("%Y-%m-%d"):
        errors.append("decision_id 日期须与裁定日（CST）对平")
    if m and subject in SUBJECTS:
        expect_key = f"backup-decision:{subject}:{m.group(2)}"
        if rec.get("idempotency_key") != expect_key:
            errors.append("idempotency_key 与派生不对平（同裁定只许一决）")
    scope = rec.get("scope")
    if not isinstance(scope, dict) or set(scope) != SCOPE_KEYS:
        errors.append(f"scope 须恰含 {sorted(SCOPE_KEYS)}")
        scope = {}
    max_packages = scope.get("max_packages")
    if (not isinstance(max_packages, int)
            or isinstance(max_packages, bool)
            or not 1 <= max_packages <= MAX_PACKAGES):
        errors.append(f"max_packages 须为 1..{MAX_PACKAGES} 整数")
        max_packages = None
    if subject == "decrypt_verify" and max_packages not in (1, None):
        errors.append("decrypt_verify 一次只许验一包，max_packages 须为 1")
    date_from = _parse_date(scope.get("package_date_from"))
    date_to = _parse_date(scope.get("package_date_to"))
    if date_from is None or date_to is None:
        errors.append("scope 包日窗须为真实 YYYY-MM-DD 日期")
    elif date_to < date_from:
        errors.append("scope 包日窗结束不得早于开始")
    elif (date_to - date_from).days + 1 > MAX_SCOPE_DAYS:
        errors.append(f"scope 包日窗至多 {MAX_SCOPE_DAYS} 天，不许一揽子批准")
    conditions = rec.get("conditions")
    if (not isinstance(conditions, list)
            or any(not _real_text(c) for c in conditions)
            or len(set(conditions)) != len(conditions)):
        errors.append("conditions 须为不重复的真实条件文本列表")
        conditions = []
    evidence = rec.get("evidence_sha256")
    if (not isinstance(evidence, list) or not evidence
            or any(not isinstance(e, str) or not _SHA_RE.match(e)
                   for e in evidence)
            or len(set(evidence)) != len(evidence)):
        errors.append("evidence_sha256 须为不重复的 64 位小写哈希列表且非空")
    effective_at = _parse_dt(rec.get("effective_at"))
    expires_at = _parse_dt(rec.get("expires_at"))
    revisit_at = _parse_dt(rec.get("revisit_at"))
    approval_ref = rec.get("approval_ref")
    if decision == "approve":
        if not conditions:
            errors.append("批准必须带至少一条真实条件，不许无条件放行")
        if effective_at is None or expires_at is None:
            errors.append("approve 须带带时区 effective_at/expires_at")
        else:
            if decided_at and effective_at < decided_at:
                errors.append("effective_at 不得早于裁定时刻（不倒签）")
            if expires_at <= effective_at:
                errors.append("expires_at 须晚于 effective_at")
            elif expires_at - effective_at > timedelta(days=MAX_VALID_DAYS):
                errors.append(f"批准有效期至多 {MAX_VALID_DAYS} 天")
        if rec.get("revisit_at") is not None:
            errors.append("approve 的 revisit_at 须为 null")
        if m and approval_ref != f"approval-{decision_id}":
            errors.append("approval_ref 须派生 approval-<decision_id>")
    elif decision in ("reject", "defer"):
        for name in ("effective_at", "expires_at", "approval_ref"):
            if rec.get(name) is not None:
                errors.append(f"{decision} 的 {name} 须为 null，不冒充已批准")
        if decision == "defer":
            if revisit_at is None:
                errors.append("defer 必须带带时区 revisit_at")
            elif decided_at:
                if revisit_at <= decided_at:
                    errors.append("revisit_at 须晚于裁定时刻")
                if revisit_at - decided_at > timedelta(days=MAX_VALID_DAYS):
                    errors.append(f"延期复议至多 {MAX_VALID_DAYS} 天内")
        elif rec.get("revisit_at") is not None and revisit_at is None:
            errors.append("revisit_at 若给须为带时区 ISO 时刻")
        elif revisit_at is not None and decided_at and revisit_at <= decided_at:
            errors.append("revisit_at 须晚于裁定时刻")
    supersedes = rec.get("supersedes_decision_id")
    if supersedes is not None:
        if not isinstance(supersedes, str) or not _ID_RE.match(supersedes):
            errors.append("supersedes_decision_id 须为裁定 id 或 null")
        elif supersedes == decision_id:
            errors.append("裁定不得取代自己")
    if prior is not None:
        if supersedes is None:
            errors.append("给了 prior 互证却未声明 supersedes_decision_id")
        elif not isinstance(prior, dict):
            errors.append("prior 须为 JSON 对象")
        else:
            if prior.get("decision_id") != supersedes:
                errors.append("prior decision_id 与 supersedes 不对平")
            if prior.get("subject") != subject:
                errors.append("prior subject 须与本裁定相同（不跨题取代）")
            prior_decided = _parse_dt(prior.get("decided_at"))
            if prior_decided is None or (decided_at
                                         and prior_decided >= decided_at):
                errors.append("prior 裁定时刻须严格早于本裁定")
    if errors:
        base["issues"] = errors
        if synthetic is True:
            base["verdict"] = "synthetic_not_counted"
        return base
    if synthetic:
        base["verdict"] = "synthetic_not_counted"
        base["issues"] = ["synthetic 裁定永不计真"]
        return base
    base["subject"] = subject
    base["decision"] = decision
    if decision == "approve":
        if as_of < effective_at:
            base["verdict"] = "approved_pending_effective"
            base["issues"] = ["批准尚未生效，不冒充当前可用"]
            return base
        if as_of >= expires_at:
            base["verdict"] = "approved_expired"
            base["issues"] = ["批准已过期，须重新裁定不冒充仍可用"]
            return base
        base["verdict"] = "approved_active"
    elif decision == "reject":
        base["verdict"] = "rejected"
    else:
        base["verdict"] = "deferred"
    base["ok"] = True
    return base


def main(argv=None):
    parser = argparse.ArgumentParser(description="备份治理裁定记录校验")
    parser.add_argument("record", nargs="?", help="裁定 JSON 文件，缺省查无实物")
    parser.add_argument("--prior", help="被取代的旧裁定 JSON 文件")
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
        prior = None
        if args.prior:
            with open(args.prior, encoding="utf-8") as fh:
                prior = json.load(fh)
    except (OSError, ValueError) as exc:
        print(json.dumps({"ok": False, "verdict": "unreadable",
                          "issues": [f"读不了: {type(exc).__name__}"]},
                         ensure_ascii=False))
        return 2
    result = check(rec, prior=prior, as_of=as_of)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
