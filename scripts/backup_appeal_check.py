#!/usr/bin/env python3
"""备份四证申诉校验（图纸行:备份，只本地只读，永不联网/删除/解密）。

分工：backup_verdict 管四证判定本身（过/不过/待补三选一），
ledger 管总账，backup_claim 管对外宣称句；本件专管「对判定
不过/待补的申诉记录本身」——判定过无不利后果不得申诉，申诉
不等于翻案：申诉成立（overturned）也只许进入重新判定
（next_action=re_adjudicate），申诉本身永不判过、永不翻真数、
永不背书可恢复（flips_true_number/restorable 恒 false，真数
仍 0/4，price=null）。口径：申诉须在判定后 14 天窗内提出，
逾期拒绝（防陈判定无限翻旧账）；被申诉的证须为判定中
fail/pending 的证（pass 的证无可申诉）；申诉人、原判定人、
复核人三席互异（自诉自审、原判自护皆拒绝）；理由码限定，
以新证据/保留域批准/证据刷新为由必须带新证据哈希且证据
时刻须晚于判定时刻（拿判定前的旧证据冒充新证据拒绝），
证据哈希互不相同、只挂被申诉的证；状态四选一
pending/upheld/overturned/withdrawn 与 decided_at/
decision_reason_code/next_action 咬合，pending 超 14 天明报
stale_appeal 不冒充在审；public_claim 恒 false（申诉中/
申诉成立皆不得对外宣称已通过）；appeal_hash 规范 JSON 复算
防申诉后改口；凭证形态字段递归拒绝只报字段名不回显；
synthetic 永不计真，空单明报无实物。可选 --verdict 与原判定
互证：verdict_id/verdict_hash/判定值/判定时刻/原判定人须对平，
被申诉证在原判定中不得为 pass（判定换代旧申诉自动漂移判错）。
退出码 0 申诉记录对平且新鲜 / 1 无效·过期·合成·空 / 2 读不了。
入仓注意：落点须与 decision_check/ledger_check 同目录或同步改 import。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

import decision_check
import ledger_check

CST = timezone(timedelta(hours=8))
APPEAL_VERSION = 1
APPEAL_KIND = "backup-four-proofs-appeal"
PROOFS = ledger_check.PROOFS
APPEALED_VERDICTS = ("fail", "pending")
GROUNDS = ("new_evidence", "evidence_misread", "procedure_error",
           "reserved_approval_obtained", "stale_evidence_refreshed")
EVIDENCE_GROUNDS = ("new_evidence", "reserved_approval_obtained",
                    "stale_evidence_refreshed")
STATUSES = ("pending", "upheld", "overturned", "withdrawn")
REASONS_BY_STATUS = {
    "pending": (None,),
    "upheld": ("grounds_rejected", "insufficient_evidence",
               "procedure_sound"),
    "overturned": ("grounds_accepted", "new_evidence_accepted",
                   "procedure_corrected"),
    "withdrawn": ("appellant_withdrew", "superseded_by_new_verdict"),
}
NEXT_BY_STATUS = {
    "pending": ("wait_review",),
    "upheld": ("fix_and_rerun", "collect_evidence", "escalate",
               "wait_approval"),
    "overturned": ("re_adjudicate",),
    "withdrawn": ("follow_original_verdict",),
}
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel")
APPEAL_WINDOW_DAYS = 14
DECIDE_WINDOW_DAYS = 14
REQUIRED_KEYS = {"appeal_version", "kind", "appeal_id", "verdict_id",
                 "verdict_hash", "appealed_verdict", "verdict_at",
                 "appealed_proofs", "grounds", "appellant",
                 "original_adjudicator", "reviewer", "filed_at",
                 "new_evidence", "status", "decided_at",
                 "decision_reason_code", "next_action", "public_claim",
                 "declared_appealed_count", "declared_evidence_count",
                 "synthetic", "appeal_hash"}
EVIDENCE_KEYS = {"proof", "evidence_sha256", "checked_at"}
_ID_RE = re.compile(r"^backup-appeal-(\d{4}-\d{2}-\d{2})-([0-9a-z]{4,32})$")
_VERDICT_ID_RE = re.compile(
    r"^backup-verdict-(\d{4}-\d{2}-\d{2})-([0-9a-z]{4,32})$")
_SHA_RE = re.compile(r"^[0-9a-f]{64}$")


def _parse_dt(text):
    return decision_check._parse_dt(text)


def appeal_hash(rec):
    body = {k: v for k, v in rec.items() if k != "appeal_hash"} \
        if isinstance(rec, dict) else rec
    canon = json.dumps(body, ensure_ascii=False, sort_keys=True,
                       separators=(",", ":"))
    return hashlib.sha256(canon.encode("utf-8")).hexdigest()


def check(rec, as_of=None, verdict=None):
    """校验四证申诉。ok=True 只算申诉记录对平，不翻案不翻真数。"""
    as_of = as_of or datetime.now(CST)
    base = {"ok": False, "verdict": "invalid", "issues": [],
            "status": None, "appealed_proofs": [],
            "true_number": "0/4", "flips_true_number": False,
            "price": None, "executed": False, "restorable": False,
            "overturns_verdict": False}
    if rec is None or rec == {}:
        base["verdict"] = "no_appeal"
        base["issues"] = ["无四证申诉实物，明报无实物不冒充已申诉"]
        return base
    if not isinstance(rec, dict):
        base["issues"] = ["申诉须为 JSON 对象"]
        return base
    errors = []
    cred = decision_check._credential_fields(rec)
    if cred:
        errors.append(f"凭证形态字段拒绝（只报字段名）: {cred}")
    keys = set(rec)
    if keys != REQUIRED_KEYS:
        errors.append(f"字段集不对平 缺={sorted(REQUIRED_KEYS - keys)} "
                      f"多={sorted(keys - REQUIRED_KEYS)}")
    if rec.get("appeal_version") != APPEAL_VERSION:
        errors.append("appeal_version 须为 1")
    if rec.get("kind") != APPEAL_KIND:
        errors.append(f"kind 须为 {APPEAL_KIND}")
    if rec.get("synthetic") is not False:
        if rec.get("synthetic") is True:
            base["verdict"] = "synthetic"
            errors.append("synthetic 申诉永不计真")
        else:
            errors.append("synthetic 须为 false")
    if rec.get("public_claim") is not False:
        errors.append("public_claim 恒 false，申诉中/成立皆不得"
                      "对外宣称已通过")
    appealed_verdict = rec.get("appealed_verdict")
    if appealed_verdict not in APPEALED_VERDICTS:
        errors.append(f"appealed_verdict 须为 {APPEALED_VERDICTS} 之一，"
                      "判定过无不利后果不得申诉")
    vid = rec.get("verdict_id")
    if not (isinstance(vid, str) and _VERDICT_ID_RE.match(vid)):
        errors.append("verdict_id 形如 backup-verdict-YYYY-MM-DD-<slug>")
    vhash = rec.get("verdict_hash")
    if not (isinstance(vhash, str) and _SHA_RE.match(vhash)):
        errors.append("verdict_hash 须为 64 位小写十六进制，"
                      "申诉须钉死所诉判定版本")
    seats = {}
    for field in ("appellant", "original_adjudicator", "reviewer"):
        seats[field] = rec.get(field)
        if seats[field] not in SEATS:
            errors.append(f"{field} 须为 {SEATS} 之一")
    if len({v for v in seats.values() if v in SEATS}) != \
            sum(1 for v in seats.values() if v in SEATS):
        errors.append("申诉人/原判定人/复核人须三席互异，"
                      "自诉自审与原判自护皆拒绝")
    verdict_at = _parse_dt(rec.get("verdict_at"))
    filed_at = _parse_dt(rec.get("filed_at"))
    if verdict_at is None:
        errors.append("verdict_at 须带时区 ISO 时刻")
    if filed_at is None:
        errors.append("filed_at 须带时区 ISO 时刻")
    elif filed_at > as_of + timedelta(minutes=5):
        errors.append("filed_at 在未来")
    if verdict_at is not None and filed_at is not None:
        if filed_at <= verdict_at:
            errors.append("申诉不得早于或等于判定时刻（未判先诉拒绝）")
        elif filed_at - verdict_at > timedelta(days=APPEAL_WINDOW_DAYS):
            errors.append(f"申诉须在判定后 {APPEAL_WINDOW_DAYS} 天窗内，"
                          "逾期翻旧账拒绝")
    aid = rec.get("appeal_id")
    m = _ID_RE.match(aid) if isinstance(aid, str) else None
    if not m:
        errors.append("appeal_id 形如 backup-appeal-YYYY-MM-DD-<slug>")
    elif filed_at is not None and \
            m.group(1) != filed_at.astimezone(CST).strftime("%Y-%m-%d"):
        errors.append("appeal_id 日期须与 filed_at 的 CST 日期对平")
    appealed = rec.get("appealed_proofs")
    if not isinstance(appealed, list) or not appealed:
        errors.append("appealed_proofs 须为非空数组")
        appealed = appealed if isinstance(appealed, list) else []
    if len(appealed) != len(set(appealed)):
        errors.append("appealed_proofs 不得重复")
    for p in appealed:
        if p not in PROOFS:
            errors.append(f"appealed_proofs 含未知证 {p}")
    base["appealed_proofs"] = [p for p in appealed if p in PROOFS]
    grounds = rec.get("grounds")
    if not isinstance(grounds, list) or not grounds:
        errors.append("grounds 须为非空数组")
        grounds = grounds if isinstance(grounds, list) else []
    if len(grounds) != len(set(grounds)):
        errors.append("grounds 不得重复")
    for g in grounds:
        if g not in GROUNDS:
            errors.append(f"grounds 含未知理由 {g}，须为 {GROUNDS} 之一")
    evidence = rec.get("new_evidence")
    if not isinstance(evidence, list):
        errors.append("new_evidence 须为数组")
        evidence = evidence if isinstance(evidence, list) else []
    needs_evidence = bool(set(grounds) & set(EVIDENCE_GROUNDS))
    if needs_evidence and not evidence:
        errors.append("以新证据/保留域批准/证据刷新为由申诉必须"
                      "带新证据哈希，空口申诉拒绝")
    seen_ev_proofs, seen_sha = set(), set()
    for i, it in enumerate(evidence):
        tag = f"new_evidence[{i}]"
        if not isinstance(it, dict):
            errors.append(f"{tag} 须为对象")
            continue
        if set(it) != EVIDENCE_KEYS:
            errors.append(f"{tag} 字段集不对平 "
                          f"缺={sorted(EVIDENCE_KEYS - set(it))} "
                          f"多={sorted(set(it) - EVIDENCE_KEYS)}")
        proof = it.get("proof")
        if proof not in PROOFS:
            errors.append(f"{tag} proof 须为 {PROOFS} 之一")
        elif proof not in appealed:
            errors.append(f"{tag} 新证据只许挂被申诉的证")
        elif proof in seen_ev_proofs:
            errors.append(f"{tag} 同一证新证据只许一条")
        else:
            seen_ev_proofs.add(proof)
        sha = it.get("evidence_sha256")
        if not (isinstance(sha, str) and _SHA_RE.match(sha)):
            errors.append(f"{tag} evidence_sha256 须为 64 位小写十六进制")
        elif sha in seen_sha:
            errors.append(f"{tag} 同一证据哈希复用冒充多证新证据")
        elif sha == vhash:
            errors.append(f"{tag} 新证据哈希不得等于所诉判定哈希")
        else:
            seen_sha.add(sha)
        checked_at = _parse_dt(it.get("checked_at"))
        if checked_at is None:
            errors.append(f"{tag} checked_at 须带时区 ISO 时刻")
        else:
            if needs_evidence and verdict_at is not None and \
                    checked_at <= verdict_at:
                errors.append(f"{tag} 新证据时刻须晚于判定时刻，"
                              "旧证据冒充新证据拒绝")
            if filed_at is not None and checked_at > filed_at:
                errors.append(f"{tag} checked_at 不得晚于申诉时刻")
    status = rec.get("status")
    base["status"] = status if status in STATUSES else None
    if status not in STATUSES:
        errors.append(f"status 须落 {STATUSES} 四选一，不许悬空")
    else:
        if rec.get("decision_reason_code") not in REASONS_BY_STATUS[status]:
            errors.append(f"status={status} 的 decision_reason_code 须为 "
                          f"{REASONS_BY_STATUS[status]} 之一")
        if rec.get("next_action") not in NEXT_BY_STATUS[status]:
            errors.append(f"status={status} 的 next_action 须为 "
                          f"{NEXT_BY_STATUS[status]} 之一"
                          + ("（申诉成立只许重新判定，不许直接判过）"
                             if status == "overturned" else ""))
    decided_at = _parse_dt(rec.get("decided_at"))
    if status == "pending":
        if rec.get("decided_at") is not None:
            errors.append("pending 不得带 decided_at")
    elif status in STATUSES:
        if decided_at is None:
            errors.append(f"status={status} 须带 decided_at")
        elif filed_at is not None and not (
                filed_at <= decided_at <=
                filed_at + timedelta(days=DECIDE_WINDOW_DAYS)):
            errors.append(f"decided_at 须在申诉后 {DECIDE_WINDOW_DAYS} "
                          "天窗内")
        if decided_at is not None and \
                decided_at > as_of + timedelta(minutes=5):
            errors.append("decided_at 在未来")
    if rec.get("declared_appealed_count") != len(appealed):
        errors.append("declared_appealed_count 与被申诉证数不对平")
    if rec.get("declared_evidence_count") != len(evidence):
        errors.append("declared_evidence_count 与新证据数不对平")
    if rec.get("appeal_hash") != appeal_hash(rec):
        errors.append("appeal_hash 复算不对平，申诉后可能改口")
    if verdict is not None:
        errors.extend(_verdict_errors(rec, appealed, verdict))
    if errors:
        base["issues"] = errors
        return base
    if status == "pending" and filed_at is not None and \
            as_of - filed_at > timedelta(days=DECIDE_WINDOW_DAYS):
        base["verdict"] = "stale_appeal"
        base["issues"] = [f"申诉 pending 已超 {DECIDE_WINDOW_DAYS} 天，"
                          "明报过期不冒充在审"]
        return base
    base["ok"] = True
    base["verdict"] = f"appeal_{status}"
    return base


def _verdict_errors(rec, appealed, verdict):
    """与原判定互证：版本钉死，被申诉证在原判定中不得为 pass。"""
    if not isinstance(verdict, dict):
        return ["verdict 互证判定须为对象"]
    errors = []
    if verdict.get("verdict_id") != rec.get("verdict_id"):
        errors.append("所诉 verdict_id 与互证判定漂移")
    if verdict.get("verdict_hash") != rec.get("verdict_hash"):
        errors.append("所诉 verdict_hash 与互证判定漂移"
                      "（判定换代旧申诉失效）")
    if verdict.get("verdict") != rec.get("appealed_verdict"):
        errors.append("appealed_verdict 与原判定值漂移")
    if verdict.get("adjudicated_at") != rec.get("verdict_at"):
        errors.append("verdict_at 与原判定 adjudicated_at 漂移")
    if verdict.get("adjudicator") != rec.get("original_adjudicator"):
        errors.append("original_adjudicator 与原判定 adjudicator 漂移")
    by_proof = {}
    proofs = verdict.get("proofs")
    if isinstance(proofs, list):
        for it in proofs:
            if isinstance(it, dict) and it.get("proof") in PROOFS:
                by_proof[it["proof"]] = it.get("status")
    for p in appealed:
        if by_proof.get(p) == "pass":
            errors.append(f"{p} 在原判定中为 pass，无不利后果不得申诉")
        elif p not in by_proof:
            errors.append(f"{p} 不在原判定逐证中，不得申诉")
    return errors


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份四证申诉校验（只读）")
    ap.add_argument("path", nargs="?", help="申诉 JSON 路径，缺省明报无实物")
    ap.add_argument("--verdict", help="原判定 JSON，互证所诉版本与逐证")
    args = ap.parse_args(argv)
    if not args.path:
        print(json.dumps(check(None), ensure_ascii=False))
        return 1
    try:
        rec = json.loads(open(args.path, encoding="utf-8").read())
        verdict = None
        if args.verdict:
            verdict = json.loads(open(args.verdict, encoding="utf-8").read())
    except Exception as exc:
        print(json.dumps({"ok": False, "verdict": "unreadable",
                          "issues": [f"读不了: {type(exc).__name__}"],
                          "true_number": "0/4", "flips_true_number": False,
                          "price": None}, ensure_ascii=False))
        return 2
    result = check(rec, verdict=verdict)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
