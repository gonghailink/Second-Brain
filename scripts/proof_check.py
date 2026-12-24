#!/usr/bin/env python3
"""备份单证呈报包校验（图纸行:备份，只本地只读，永不联网/删除/解密）。

分工：sync/decrypt/keep2/version 各管单证回执细节，verify_check 管
整包复验，ledger_check 管四证总账；本件专管「四证中某一证拿来
呈报翻证的那一包本身」——该证四项判据须恰全、按序、逐项带时刻
与互不相同的证据哈希，声明结论必须与逐项派生对平：全 pass 才
pass，有 fail 必 not_pass，无 fail 有 not_run 必 blocked，缺项/跳过
不冒充过证。checker != executor（自证不算）；保留域两证
（decrypt_verify/keep2_delete）pass 必须带 approval_ref；blocked
必须点名真实 blocker，pass 不得带 blocker。呈报包有效 != 已翻证
!= 已同步 != 已删除 != 已解密：flips_true_number 恒 false，真数
仍 0/4，price=null；synthetic 永不计真，空包明报无实物；呈报
超 30 天（可调）明报 stale_proof 不冒充现况。proof_hash 按规范
JSON 复算防呈报后换件；凭证形态字段递归拒绝只报字段名不回显。
可选 --ledger 与四证总账互证：总账须本身有效，该证最新条目状态
须与本包派生一致，pass 时总账 evidence 须等于本包 bundle 哈希，
呈报与总账漂移停手（复用 ledger_check 防口径漂移）。
退出码 0 呈报包有效且新鲜（未过亦明标 derived 不冒充翻证）/
1 无效·过期·合成·空 / 2 读不了。
入仓注意：落点须与 ledger_check/decision_check 同目录或同步改 import。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

import decision_check
import ledger_check

CST = timezone(timedelta(hours=8))
PROOF_VERSION = 1
PROOF_KIND = "backup-proof-submission"
PROOFS = ledger_check.PROOFS
RESERVED_PROOFS = ledger_check.RESERVED_PROOFS
CHECKERS = ledger_check.CHECKERS
EXECUTORS = ledger_check.EXECUTORS
CRITERIA = {
    "sync_handler_enable": ("handler_invoked", "remote_readback_match",
                            "idempotent_skip", "source_retained"),
    "decrypt_verify": ("ciphertext_hash_match", "decrypt_isolated",
                       "plaintext_hash_match", "plaintext_destroyed"),
    "keep2_delete": ("candidates_named", "exactly_latest_two_kept",
                     "deleted_named_only", "post_delete_readback"),
    "version_deploy": ("deployed_version_matches", "health_readback",
                       "config_readback", "rollback_available"),
}
CRITERION_STATUSES = ("pass", "fail", "not_run")
STATUSES = ledger_check.STATUSES
REQUIRED_KEYS = {"proof_version", "kind", "proof_id", "proof",
                 "declared_status", "declared_pass_count",
                 "declared_fail_count", "declared_not_run_count",
                 "criteria", "evidence_bundle_sha256", "checker",
                 "executor", "approval_ref", "blocker", "submitted_at",
                 "synthetic", "proof_hash"}
CRITERION_KEYS = {"name", "status", "checked_at", "evidence_sha256"}
_ID_RE = re.compile(r"^backup-proof-(\d{4}-\d{2}-\d{2})-([0-9a-z]{4,32})$")
_SHA_RE = re.compile(r"^[0-9a-f]{64}$")
_APPROVAL_RE = re.compile(r"^approval-[0-9a-z][0-9a-z-]{3,63}$")
_PLACEHOLDERS = ("", "tbd", "todo", "none", "n/a", "待定", "无")


def _parse_dt(text):
    return decision_check._parse_dt(text)


def _credential_fields(obj, path=""):
    return decision_check._credential_fields(obj, path)


def proof_hash(rec):
    body = {k: v for k, v in rec.items() if k != "proof_hash"} \
        if isinstance(rec, dict) else rec
    canon = json.dumps(body, ensure_ascii=False, sort_keys=True,
                       separators=(",", ":"))
    return hashlib.sha256(canon.encode("utf-8")).hexdigest()


def derive_status(criteria):
    statuses = [c.get("status") for c in criteria if isinstance(c, dict)]
    if statuses and all(s == "pass" for s in statuses) \
            and len(statuses) == 4:
        return "pass"
    if "fail" in statuses:
        return "not_pass"
    return "blocked"


def check(rec, as_of=None, max_age_days=30, ledger=None):
    """校验单证呈报包。ok=True 才算呈报有效且新鲜（仍不翻真数）。"""
    as_of = as_of or datetime.now(CST)
    base = {"ok": False, "verdict": "invalid", "issues": [],
            "proof": None, "derived_status": None,
            "pass_count": 0, "fail_count": 0, "not_run_count": 0,
            "true_number": "0/4", "flips_true_number": False,
            "price": None, "executed": False}
    if rec is None or rec == {}:
        base["verdict"] = "no_proof"
        base["issues"] = ["无单证呈报包实物，明报无实物不冒充已呈/已过"]
        return base
    if not isinstance(rec, dict):
        base["issues"] = ["呈报包须为 JSON 对象"]
        return base
    errors = []
    cred = _credential_fields(rec)
    if cred:
        errors.append(f"凭证形态字段拒绝（只报字段名）: {cred}")
    keys = set(rec)
    if keys != REQUIRED_KEYS:
        errors.append(f"字段集不对平 缺={sorted(REQUIRED_KEYS - keys)} "
                      f"多={sorted(keys - REQUIRED_KEYS)}")
    if rec.get("proof_version") != PROOF_VERSION:
        errors.append("proof_version 须为 1")
    if rec.get("kind") != PROOF_KIND:
        errors.append(f"kind 须为 {PROOF_KIND}")
    if rec.get("synthetic") is not False:
        if rec.get("synthetic") is True:
            base["verdict"] = "synthetic"
            errors.append("synthetic 呈报包永不计真")
        else:
            errors.append("synthetic 须为 false")
    proof = rec.get("proof")
    base["proof"] = proof if proof in PROOFS else None
    if proof not in PROOFS:
        errors.append(f"proof 须为 {PROOFS} 之一")
    if rec.get("checker") not in CHECKERS:
        errors.append(f"checker 须为 {CHECKERS} 之一")
    if rec.get("executor") not in EXECUTORS:
        errors.append(f"executor 须为 {EXECUTORS} 之一")
    if rec.get("checker") is not None \
            and rec.get("checker") == rec.get("executor"):
        errors.append("checker 不得等于 executor（自证不算）")
    submitted = _parse_dt(rec.get("submitted_at"))
    if submitted is None:
        errors.append("submitted_at 须带时区 ISO 时刻")
    elif submitted > as_of + timedelta(minutes=5):
        errors.append("submitted_at 在未来")
    pid = rec.get("proof_id")
    m = _ID_RE.match(pid) if isinstance(pid, str) else None
    if not m:
        errors.append("proof_id 须为 backup-proof-<日期>-<4~32位小写标识>")
    elif submitted is not None \
            and m.group(1) != submitted.astimezone(CST).date().isoformat():
        errors.append("proof_id 日期与 submitted_at 的 CST 日期不对平")
    bundle = rec.get("evidence_bundle_sha256")
    if not (isinstance(bundle, str) and _SHA_RE.match(bundle)):
        errors.append("evidence_bundle_sha256 须为 64 位小写哈希")
        bundle = None
    approval = rec.get("approval_ref")
    if approval is not None and not (
            isinstance(approval, str) and _APPROVAL_RE.match(approval)):
        errors.append("approval_ref 形态不对")
    if rec.get("proof_hash") != proof_hash(rec):
        errors.append("proof_hash 与呈报包规范 JSON 复算不对平（呈报后换件）")

    criteria = rec.get("criteria")
    if not isinstance(criteria, list):
        errors.append("criteria 须为数组，四项判据齐全才算呈报")
        criteria = []
    expected = CRITERIA.get(proof, ())
    names = [c.get("name") if isinstance(c, dict) else None
             for c in criteria]
    if proof in PROOFS and names != list(expected):
        errors.append(f"criteria 须恰按序为 {list(expected)}，"
                      "缺项/重排/多项/串证判据停手")
    counts = {"pass": 0, "fail": 0, "not_run": 0}
    seen_evidence = set()
    prev_at = None
    for i, c in enumerate(criteria):
        tag = f"criteria[{i}]"
        if not isinstance(c, dict):
            errors.append(f"{tag} 须为对象")
            continue
        if set(c) != CRITERION_KEYS:
            errors.append(f"{tag} 字段集不对平 "
                          f"缺={sorted(CRITERION_KEYS - set(c))} "
                          f"多={sorted(set(c) - CRITERION_KEYS)}")
        status = c.get("status")
        if status not in CRITERION_STATUSES:
            errors.append(f"{tag} status 须为 {CRITERION_STATUSES} 之一")
        else:
            counts[status] += 1
        at = _parse_dt(c.get("checked_at"))
        if status == "not_run":
            if c.get("checked_at") is not None:
                errors.append(f"{tag} not_run 不得带 checked_at 冒充已查")
            if c.get("evidence_sha256") is not None:
                errors.append(f"{tag} not_run 不得带证据哈希冒充已查")
        else:
            if at is None:
                errors.append(f"{tag} checked_at 须带时区 ISO 时刻")
            else:
                if prev_at is not None and at < prev_at:
                    errors.append(f"{tag} checked_at 倒流")
                if submitted is not None and at > submitted:
                    errors.append(f"{tag} checked_at 晚于 submitted_at")
                prev_at = at
            ev = c.get("evidence_sha256")
            if not (isinstance(ev, str) and _SHA_RE.match(ev)):
                errors.append(f"{tag} {status} 必须带 evidence_sha256")
            elif ev in seen_evidence:
                errors.append(f"{tag} evidence 与他项重复，"
                              "同一证据冒充多项判据停手")
            elif bundle is not None and ev == bundle:
                errors.append(f"{tag} evidence 不得等于 bundle 哈希本身")
            else:
                seen_evidence.add(ev)
    base["pass_count"] = counts["pass"]
    base["fail_count"] = counts["fail"]
    base["not_run_count"] = counts["not_run"]
    for field, key in (("declared_pass_count", "pass"),
                       ("declared_fail_count", "fail"),
                       ("declared_not_run_count", "not_run")):
        if rec.get(field) != counts[key]:
            errors.append(f"{field} 与逐项派生 {counts[key]} 不对平")
    derived = derive_status(criteria) if criteria else "blocked"
    base["derived_status"] = derived
    if rec.get("declared_status") not in STATUSES:
        errors.append(f"declared_status 须为 {STATUSES} 之一")
    elif rec.get("declared_status") != derived:
        errors.append(f"declared_status={rec.get('declared_status')} 与"
                      f"逐项派生 {derived} 不对平，缺项/失败不冒充过证")
    blocker = rec.get("blocker")
    if derived == "pass":
        if blocker is not None:
            errors.append("pass 不得带 blocker")
        if proof in RESERVED_PROOFS and approval is None:
            errors.append(f"保留域 {proof} pass 必须带 approval_ref")
    elif derived == "blocked":
        if not isinstance(blocker, str) \
                or blocker.strip().lower() in _PLACEHOLDERS \
                or len(blocker.strip()) < 4:
            errors.append("blocked 必须点名真实 blocker")
    elif blocker is not None and (
            not isinstance(blocker, str)
            or blocker.strip().lower() in _PLACEHOLDERS):
        errors.append("blocker 若给须为真实文本")

    if ledger is not None:
        lr = ledger_check.check(ledger, as_of=as_of)
        if not lr["ok"]:
            errors.append(f"互证总账本身无效 verdict={lr['verdict']}")
        elif proof in PROOFS:
            if lr["derived_current"].get(proof) != derived:
                errors.append("总账该证最新状态与本包派生不对平，漂移停手")
            if derived == "pass":
                latest = [e for e in ledger.get("entries", [])
                          if isinstance(e, dict) and e.get("proof") == proof]
                if not latest or latest[-1].get("evidence_sha256") != bundle:
                    errors.append("总账该证 evidence 与本包 bundle 哈希不对平")

    stale = submitted is not None \
        and as_of - submitted > timedelta(days=max_age_days)
    if errors:
        if base["verdict"] != "synthetic":
            base["verdict"] = "invalid"
        base["issues"] = errors
        return base
    if stale:
        base["verdict"] = "stale_proof"
        base["issues"] = [f"呈报超 {max_age_days} 天，明报过期不冒充现况"]
        return base
    base["ok"] = True
    base["verdict"] = "proof_valid"
    if derived != "pass":
        base["issues"] = [f"呈报包有效但该证未过 derived={derived}，"
                          "未过不冒充翻证"]
    return base


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份单证呈报包只读校验")
    ap.add_argument("path", nargs="?", help="呈报包 JSON 路径，缺省查无实物")
    ap.add_argument("--ledger", help="四证总账 JSON 路径，可选互证")
    ap.add_argument("--max-age-days", type=int, default=30)
    args = ap.parse_args(argv)
    rec = ledger = None
    try:
        if args.path:
            with open(args.path, encoding="utf-8") as fh:
                rec = json.load(fh)
        if args.ledger:
            with open(args.ledger, encoding="utf-8") as fh:
                ledger = json.load(fh)
    except (OSError, ValueError) as exc:
        print(json.dumps({"ok": False, "verdict": "unreadable",
                          "issues": [str(exc)], "true_number": "0/4",
                          "flips_true_number": False, "price": None},
                         ensure_ascii=False))
        return 2
    result = check(rec, max_age_days=args.max_age_days, ledger=ledger)
    print(json.dumps(result, ensure_ascii=False, sort_keys=True))
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
