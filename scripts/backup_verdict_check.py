#!/usr/bin/env python3
"""备份四证判定校验（图纸行:备份，只本地只读，永不联网/删除/解密）。

分工：ledger 管四证总账条目，backup_claim 管对外宣称句，proof 管
单证呈报判据，backup_result 管一次运行结论；本件专管「四证判定
本身」——判定必落过/不过/待补三选一，不许悬空：任一证 fail 判
fail（不过），无 fail 但有 pending 判 pending（待补），四证全 pass
才判 pass（过），声明判定与逐证派生不对平拒绝。判定过 != 已翻
真数 != 可恢复：flips_true_number/restorable 恒 false，真数仍
0/4，price=null，翻数须主席验收另行；synthetic 永不计真，空单
明报无实物。口径：四证恰各一条；pass 须带互不相同证据哈希、
无 reason、证据在判定前 30 天内（陈证据不得判过）；fail 须带
失败 reason_code；pending 须带待补 reason_code 且不得带证据哈希
冒充已有据；提交人与判定人异席（自判拒绝）；下一步与判定咬合
（过->accept_review，不过->fix_and_rerun/escalate，待补->
collect_evidence/wait_approval）；不过/待补须带 30 天内复议时刻，
过不得带；public_claim 只许判定过时为真（待补/不过对外宣称通过
拒绝）；判定超 30 天明报 stale_verdict；verdict_hash 规范 JSON
复算防判定后改口；凭证形态字段递归拒绝只报字段名不回显。可选
--ledger 与四证总账互证：总账 declared_current 逐证状态须与判定
逐证对平（pass<->pass、fail<->not_pass、pending<->blocked），
总账换代旧判定自动漂移判错。退出码 0 判定对平且新鲜 /
1 无效·过期·合成·空 / 2 读不了。入仓注意：落点须与
decision_check/ledger_check 同目录或同步改 import。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

import decision_check
import ledger_check

CST = timezone(timedelta(hours=8))
VERDICT_VERSION = 1
VERDICT_KIND = "backup-four-proofs-verdict"
PROOFS = ledger_check.PROOFS
VERDICTS = ("pass", "fail", "pending")
PROOF_STATUSES = ("pass", "fail", "pending")
FAIL_REASONS = ("evidence_invalid", "check_failed", "hash_mismatch",
                "restore_drill_failed", "policy_violation")
PENDING_REASONS = ("evidence_missing", "approval_pending",
                   "not_yet_run", "blocked_reserved")
NEXT_ACTIONS = ("accept_review", "fix_and_rerun", "escalate",
                "collect_evidence", "wait_approval")
NEXT_BY_VERDICT = {"pass": ("accept_review",),
                   "fail": ("fix_and_rerun", "escalate"),
                   "pending": ("collect_evidence", "wait_approval")}
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel")
LEDGER_STATUS_BY_PROOF = {"pass": "pass", "fail": "not_pass",
                          "pending": "blocked"}
MAX_EVIDENCE_AGE_DAYS = 30
MAX_REVISIT_DAYS = 30
REQUIRED_KEYS = {"verdict_version", "kind", "verdict_id",
                 "adjudicated_at", "submitted_by", "adjudicator",
                 "verdict", "proofs", "declared_pass_count",
                 "declared_fail_count", "declared_pending_count",
                 "next_action", "revisit_at", "public_claim",
                 "synthetic", "verdict_hash"}
ITEM_KEYS = {"proof", "status", "evidence_sha256", "reason_code",
             "checked_at"}
_ID_RE = re.compile(r"^backup-verdict-(\d{4}-\d{2}-\d{2})-([0-9a-z]{4,32})$")
_SHA_RE = re.compile(r"^[0-9a-f]{64}$")


def _parse_dt(text):
    return decision_check._parse_dt(text)


def verdict_hash(rec):
    body = {k: v for k, v in rec.items() if k != "verdict_hash"} \
        if isinstance(rec, dict) else rec
    canon = json.dumps(body, ensure_ascii=False, sort_keys=True,
                       separators=(",", ":"))
    return hashlib.sha256(canon.encode("utf-8")).hexdigest()


def _derive_verdict(counts):
    if counts["fail"]:
        return "fail"
    if counts["pending"]:
        return "pending"
    return "pass"


def check(rec, as_of=None, max_age_days=30, ledger=None):
    """校验四证判定。ok=True 只算判定对平，不翻真数、不背书可恢复。"""
    as_of = as_of or datetime.now(CST)
    base = {"ok": False, "verdict": "invalid", "issues": [],
            "derived_verdict": None, "derived_pass_count": 0,
            "derived_fail_count": 0, "derived_pending_count": 0,
            "failed_proofs": [], "pending_proofs": [],
            "true_number": "0/4", "flips_true_number": False,
            "price": None, "executed": False, "restorable": False}
    if rec is None or rec == {}:
        base["verdict"] = "no_verdict"
        base["issues"] = ["无四证判定实物，明报无实物不冒充已判定"]
        return base
    if not isinstance(rec, dict):
        base["issues"] = ["判定须为 JSON 对象"]
        return base
    errors = []
    cred = decision_check._credential_fields(rec)
    if cred:
        errors.append(f"凭证形态字段拒绝（只报字段名）: {cred}")
    keys = set(rec)
    if keys != REQUIRED_KEYS:
        errors.append(f"字段集不对平 缺={sorted(REQUIRED_KEYS - keys)} "
                      f"多={sorted(keys - REQUIRED_KEYS)}")
    if rec.get("verdict_version") != VERDICT_VERSION:
        errors.append("verdict_version 须为 1")
    if rec.get("kind") != VERDICT_KIND:
        errors.append(f"kind 须为 {VERDICT_KIND}")
    if rec.get("synthetic") is not False:
        if rec.get("synthetic") is True:
            base["verdict"] = "synthetic"
            errors.append("synthetic 判定永不计真")
        else:
            errors.append("synthetic 须为 false")
    submitted_by = rec.get("submitted_by")
    adjudicator = rec.get("adjudicator")
    if submitted_by not in SEATS:
        errors.append(f"submitted_by 须为 {SEATS} 之一")
    if adjudicator not in SEATS:
        errors.append(f"adjudicator 须为 {SEATS} 之一")
    if submitted_by in SEATS and submitted_by == adjudicator:
        errors.append("提交人与判定人须异席，自判拒绝")
    verdict = rec.get("verdict")
    if verdict not in VERDICTS:
        errors.append(f"verdict 须落 {VERDICTS} 三选一，不许悬空")
    next_action = rec.get("next_action")
    if next_action not in NEXT_ACTIONS:
        errors.append(f"next_action 须为 {NEXT_ACTIONS} 之一")
    if not isinstance(rec.get("public_claim"), bool):
        errors.append("public_claim 须为布尔")
    adjudicated_at = _parse_dt(rec.get("adjudicated_at"))
    if adjudicated_at is None:
        errors.append("adjudicated_at 须带时区 ISO 时刻")
    elif adjudicated_at > as_of + timedelta(minutes=5):
        errors.append("adjudicated_at 在未来")
    vid = rec.get("verdict_id")
    m = _ID_RE.match(vid) if isinstance(vid, str) else None
    if not m:
        errors.append("verdict_id 形如 backup-verdict-YYYY-MM-DD-<slug>")
    elif adjudicated_at is not None and \
            m.group(1) != adjudicated_at.astimezone(CST).strftime("%Y-%m-%d"):
        errors.append("verdict_id 日期须与 adjudicated_at 的 CST 日期对平")
    proofs = rec.get("proofs")
    if not isinstance(proofs, list) or not proofs:
        errors.append("proofs 须为非空数组")
        proofs = proofs if isinstance(proofs, list) else []
    seen_proofs, seen_sha = set(), set()
    counts = {"pass": 0, "fail": 0, "pending": 0}
    by_proof = {}
    for i, it in enumerate(proofs):
        tag = f"proofs[{i}]"
        if not isinstance(it, dict):
            errors.append(f"{tag} 须为对象")
            continue
        if set(it) != ITEM_KEYS:
            errors.append(f"{tag} 字段集不对平 缺={sorted(ITEM_KEYS - set(it))} "
                          f"多={sorted(set(it) - ITEM_KEYS)}")
        proof = it.get("proof")
        if proof not in PROOFS:
            errors.append(f"{tag} proof 须为 {PROOFS} 之一")
        elif proof in seen_proofs:
            errors.append(f"{tag} proof 重复登记，一证只许一条判定")
        else:
            seen_proofs.add(proof)
            by_proof[proof] = it
        status = it.get("status")
        if status not in PROOF_STATUSES:
            errors.append(f"{tag} status 须为 {PROOF_STATUSES} 之一")
            continue
        counts[status] += 1
        sha, reason = it.get("evidence_sha256"), it.get("reason_code")
        checked_at = _parse_dt(it.get("checked_at"))
        if checked_at is None:
            errors.append(f"{tag} checked_at 须带时区 ISO 时刻")
        elif adjudicated_at is not None and checked_at > adjudicated_at:
            errors.append(f"{tag} checked_at 不得晚于判定时刻"
                          "（未查先判拒绝）")
        if status == "pass":
            if not (isinstance(sha, str) and _SHA_RE.match(sha)):
                errors.append(f"{tag} pass 须带 64 位小写十六进制"
                              " evidence_sha256")
            elif sha in seen_sha:
                errors.append(f"{tag} 同一证据哈希复用冒充多证通过")
            else:
                seen_sha.add(sha)
            if reason is not None:
                errors.append(f"{tag} pass 不得带 reason_code")
            if checked_at is not None and adjudicated_at is not None and \
                    adjudicated_at - checked_at > \
                    timedelta(days=MAX_EVIDENCE_AGE_DAYS):
                errors.append(f"{tag} pass 证据已超 {MAX_EVIDENCE_AGE_DAYS} "
                              "天，陈证据不得判过")
        elif status == "fail":
            if reason not in FAIL_REASONS:
                errors.append(f"{tag} fail reason_code 须为 "
                              f"{FAIL_REASONS} 之一")
            if sha is not None:
                if not (isinstance(sha, str) and _SHA_RE.match(sha)):
                    errors.append(f"{tag} fail 证据哈希须为 64 位小写"
                                  "十六进制或 null")
                elif sha in seen_sha:
                    errors.append(f"{tag} 同一证据哈希复用冒充多证")
                else:
                    seen_sha.add(sha)
        else:
            if reason not in PENDING_REASONS:
                errors.append(f"{tag} pending reason_code 须为 "
                              f"{PENDING_REASONS} 之一")
            if sha is not None:
                errors.append(f"{tag} pending 不得带证据哈希冒充已有据")
    missing = [p for p in PROOFS if p not in seen_proofs]
    if missing:
        errors.append(f"判定未覆盖四证，缺 {missing}（缺证不得下判定）")
    derived = _derive_verdict(counts) if not missing else None
    base["derived_verdict"] = derived
    base["derived_pass_count"] = counts["pass"]
    base["derived_fail_count"] = counts["fail"]
    base["derived_pending_count"] = counts["pending"]
    base["failed_proofs"] = sorted(
        p for p, it in by_proof.items() if it.get("status") == "fail")
    base["pending_proofs"] = sorted(
        p for p, it in by_proof.items() if it.get("status") == "pending")
    if derived is not None and verdict in VERDICTS and verdict != derived:
        errors.append(f"verdict 宣称 {verdict} 与逐证派生 {derived} 不对平"
                      "（有 fail 不得判待补/过，有 pending 不得判过）")
    if derived in NEXT_BY_VERDICT and next_action in NEXT_ACTIONS and \
            next_action not in NEXT_BY_VERDICT[derived]:
        errors.append(f"判定 {derived} 的 next_action 须为 "
                      f"{NEXT_BY_VERDICT[derived]} 之一")
    revisit_at = rec.get("revisit_at")
    if derived == "pass":
        if revisit_at is not None:
            errors.append("判定过不得带 revisit_at")
    elif derived in ("fail", "pending"):
        revisit = _parse_dt(revisit_at)
        if revisit is None:
            errors.append("判定不过/待补须带 revisit_at 复议时刻，"
                          "不许无期悬空")
        elif adjudicated_at is not None and not (
                adjudicated_at < revisit <=
                adjudicated_at + timedelta(days=MAX_REVISIT_DAYS)):
            errors.append(f"revisit_at 须在判定后 {MAX_REVISIT_DAYS} 天内")
    if rec.get("public_claim") is True and derived != "pass":
        errors.append("public_claim 只许判定过时为真，待补/不过对外"
                      "宣称通过拒绝")
    if rec.get("declared_pass_count") != counts["pass"]:
        errors.append("declared_pass_count 与逐证派生不对平")
    if rec.get("declared_fail_count") != counts["fail"]:
        errors.append("declared_fail_count 与逐证派生不对平")
    if rec.get("declared_pending_count") != counts["pending"]:
        errors.append("declared_pending_count 与逐证派生不对平")
    if rec.get("verdict_hash") != verdict_hash(rec):
        errors.append("verdict_hash 复算不对平，判定后可能改口")
    if ledger is not None:
        errors.extend(_ledger_errors(by_proof, ledger))
    if errors:
        base["issues"] = errors
        return base
    if adjudicated_at and as_of - adjudicated_at > \
            timedelta(days=max_age_days):
        base["verdict"] = "stale_verdict"
        base["issues"] = [f"判定已超 {max_age_days} 天，明报过期"
                          "不冒充现行判定"]
        return base
    base["ok"] = True
    base["verdict"] = f"verdict_{derived}"
    return base


def _ledger_errors(by_proof, ledger):
    """与四证总账互证：declared_current 逐证状态须与判定对平。"""
    if not isinstance(ledger, dict):
        return ["ledger 互证总账须为对象"]
    current = ledger.get("declared_current")
    if not isinstance(current, dict):
        return ["ledger 缺 declared_current，不得互证"]
    errors = []
    for proof, it in by_proof.items():
        want = LEDGER_STATUS_BY_PROOF.get(it.get("status"))
        if current.get(proof) != want:
            errors.append(f"{proof} 判定 {it.get('status')} 与总账现况 "
                          f"{current.get(proof)} 漂移（须为 {want}）")
    return errors


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份四证判定校验（只读）")
    ap.add_argument("path", nargs="?", help="判定 JSON 路径，缺省明报无实物")
    ap.add_argument("--max-age-days", type=int, default=30)
    ap.add_argument("--ledger", help="四证总账 JSON，互证逐证现况")
    args = ap.parse_args(argv)
    if not args.path:
        print(json.dumps(check(None), ensure_ascii=False))
        return 1
    try:
        rec = json.loads(open(args.path, encoding="utf-8").read())
        ledger = None
        if args.ledger:
            ledger = json.loads(open(args.ledger, encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"ok": False, "verdict": "unreadable",
                          "issues": [f"读不了: {type(exc).__name__}"],
                          "true_number": "0/4", "flips_true_number": False,
                          "price": None}, ensure_ascii=False))
        return 2
    result = check(rec, max_age_days=args.max_age_days, ledger=ledger)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
