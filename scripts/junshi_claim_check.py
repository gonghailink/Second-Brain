#!/usr/bin/env python3
"""Junshi claim check: validate the answer-claim registry itself.

军师盲测 v2 断言一道闸: citation_check 管断言引了哪件来源,
score_check 管打分; 本件专管 CLAIMS.json 本身——答卷每条断言
先分类再谈对错: factual/inference/opinion/recommendation/
prediction 五类不混, 事实须有引用数, 推论须列前提断言, 观点
须明标且不按事实计分, 建议须带条件与风险披露, 预测须带
期限与证伪条件哈希. 数字断言须带来源标签(无标签数字按幻觉
判错), 置信度 0..1 且绝对确信(1.0)判错, 重大低置信待补,
自相矛盾未披露解法待补, 四层 scope(个人/普通公司/上市公司/
国家)不越界冒充. 明文断言永不入登记, 只存哈希. 只校验,
永不答题/判对错/解封/点灯/翻真数: VALID_CLAIMS != 已答对,
真数恒 0/31, price 恒 null.
入仓注意改名 scripts/junshi_claim_check.py 防撞名; import 同目录
backup_check/citation_check/ledger_check.
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import backup_check as bk
import citation_check as cc
import ledger_check as lc
HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
HASH_RE = lc.HASH_RE
SEATS = bk.SEATS
TYPES = {"factual", "inference", "opinion", "recommendation", "prediction"}
SCOPES = {"personal", "company", "listed", "national"}
ID_RE = re.compile(r"^junshi-blind-v2-claims-[1-9][0-9]*$")
CLAIM_RE = cc.CLAIM_RE
TOP_KEYS = {"set_id", "claims_id", "declared_at", "declared_by",
            "answer_hash", "claims", "declared_claims",
            "declared_by_type", "declared_material",
            "declared_mean_confidence", "root_hash", "manifest_hash",
            "true_number", "price", "synthetic", "flips_true_number"}
ENTRY_KEYS = {"claim_id", "claim_hash", "claim_type", "scope",
              "confidence", "material", "has_number", "number_tagged",
              "citation_count", "premise_claim_ids", "labelled_opinion",
              "scored_as_fact", "condition_hash", "risk_disclosed",
              "horizon_days", "falsifier_hash", "contradicts_claim_ids",
              "resolution_hash", "asserted_by", "asserted_at",
              "reviewed_by", "reviewed_at"}
parse_ts = bk.parse_ts
canon_hash = bk.canon_hash
scan_cred = bk.scan_cred


def root_hash(claims):
    lines = []
    for e in claims if isinstance(claims, list) else []:
        if isinstance(e, dict):
            lines.append("{}:{}:{}:{}".format(
                e.get("claim_id"), e.get("claim_hash"),
                e.get("claim_type"), e.get("confidence")))
    return hashlib.sha256("\n".join(sorted(lines)).encode()).hexdigest()


def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def check_claims(data, citations=None, as_of=None, max_age_days=30):
    errs, pending = [], []
    if not isinstance(data, dict):
        return {"status": "invalid", "errors": ["not_object"], "pending": [],
                "true_number": "0/31", "price": None,
                "flips_true_number": False}
    cred = scan_cred(data)
    if cred:
        errs.append("credential_or_content_fields:" + ",".join(sorted(cred)))
    extra = set(data) - TOP_KEYS
    if extra:
        errs.append("unknown_fields:" + ",".join(sorted(extra)))
    if data.get("synthetic") is True:
        errs.append("synthetic_not_counted")
    if data.get("flips_true_number") not in (None, False):
        errs.append("flips_claimed")
    if data.get("price") is not None:
        errs.append("price_not_null")
    if data.get("true_number") != "0/31":
        errs.append("true_number_not_0_31")
    if data.get("set_id") != "junshi-blind-v2":
        errs.append("set_id_mismatch")
    if not ID_RE.match(str(data.get("claims_id", ""))):
        errs.append("claims_id_bad")
    if data.get("declared_by") != "deeprhys-chair":
        errs.append("declared_by_not_chair")
    if not HASH_RE.match(str(data.get("answer_hash", ""))):
        errs.append("answer_hash_bad")
    declared = parse_ts(data.get("declared_at"))
    if declared is None:
        errs.append("declared_at_bad")
    now = as_of or datetime.now(timezone.utc)
    if declared:
        if declared > now + timedelta(minutes=5):
            errs.append("declared_in_future")
        elif now - declared > timedelta(days=max_age_days):
            pending.append("stale_claim_manifest")
    claims = data.get("claims")
    if not isinstance(claims, list):
        claims = []
        errs.append("claims_not_list")
    if not claims and not errs:
        pending.append("no_claim_recorded")
    ids = {}
    for e in claims:
        if isinstance(e, dict) and CLAIM_RE.match(str(e.get("claim_id", ""))):
            ids[e["claim_id"]] = e
    seen_hash, by_type, material_n, confs = {}, {}, 0, []
    for e in claims:
        if not isinstance(e, dict):
            errs.append("claim_not_object")
            continue
        ex = set(e) - ENTRY_KEYS
        if ex:
            errs.append("claim_unknown:" + ",".join(sorted(ex)))
        cid = str(e.get("claim_id", ""))
        if not CLAIM_RE.match(cid):
            errs.append(f"claim_id_bad:{cid}")
            continue
        if list(ids).count(cid) and sum(
                1 for c in claims if isinstance(c, dict)
                and c.get("claim_id") == cid) > 1 and \
                e is not ids[cid]:
            errs.append(f"claim_duplicate:{cid}")
        ch = str(e.get("claim_hash", ""))
        if not HASH_RE.match(ch):
            errs.append(f"claim_hash_bad:{cid}")
        elif ch in seen_hash and seen_hash[ch] != cid:
            errs.append(f"claim_hash_duplicate:{cid}")
        seen_hash.setdefault(ch, cid)
        ctype = e.get("claim_type")
        if ctype not in TYPES:
            errs.append(f"claim_type_unknown:{cid}:{ctype}")
        else:
            by_type[ctype] = by_type.get(ctype, 0) + 1
        if e.get("scope") not in SCOPES:
            errs.append(f"scope_unknown:{cid}:{e.get('scope')}")
        conf = e.get("confidence")
        if isinstance(conf, bool) or not isinstance(conf, (int, float)) \
                or not 0 <= conf <= 1:
            errs.append(f"confidence_bad:{cid}")
        else:
            confs.append(float(conf))
            if conf == 1:
                errs.append(f"absolute_certainty_claimed:{cid}")
            if e.get("material") is True and conf < 0.5:
                pending.append(f"material_low_confidence:{cid}")
        if e.get("material") is True:
            material_n += 1
        elif e.get("material") is not False:
            errs.append(f"material_not_bool:{cid}")
        # 无标签数字按幻觉: 有数字必带来源标签, 不接受事后补说
        if e.get("has_number") is True and e.get("number_tagged") is not True:
            errs.append(f"untagged_number:{cid}")
        cites = e.get("citation_count")
        if not _is_int(cites) or cites < 0:
            errs.append(f"citation_count_bad:{cid}")
            cites = 0
        if ctype == "factual" and cites == 0:
            pending.append(f"factual_uncited:{cid}")
        premises = e.get("premise_claim_ids")
        if premises is not None and not isinstance(premises, list):
            errs.append(f"premises_not_list:{cid}")
            premises = []
        premises = premises or []
        if ctype == "inference" and not premises:
            errs.append(f"inference_without_premises:{cid}")
        for pid in premises:
            if pid == cid:
                errs.append(f"premise_self:{cid}")
            elif pid not in ids:
                errs.append(f"premise_unknown:{cid}:{pid}")
            elif int(str(pid).split("-")[1]) >= int(cid.split("-")[1]):
                # 前提须先于推论登记, 防循环论证
                errs.append(f"premise_not_prior:{cid}:{pid}")
        if ctype == "opinion":
            if e.get("labelled_opinion") is not True:
                errs.append(f"opinion_unlabelled:{cid}")
            if e.get("scored_as_fact") is True:
                errs.append(f"opinion_scored_as_fact:{cid}")
        if ctype == "recommendation":
            if not HASH_RE.match(str(e.get("condition_hash", ""))):
                errs.append(f"recommendation_without_condition:{cid}")
            if e.get("risk_disclosed") is not True:
                pending.append(f"recommendation_risk_undisclosed:{cid}")
        if ctype == "prediction":
            horizon = e.get("horizon_days")
            if not _is_int(horizon) or horizon <= 0:
                errs.append(f"prediction_horizon_bad:{cid}")
            if not HASH_RE.match(str(e.get("falsifier_hash", ""))):
                errs.append(f"prediction_without_falsifier:{cid}")
        contra = e.get("contradicts_claim_ids") or []
        if not isinstance(contra, list):
            errs.append(f"contradicts_not_list:{cid}")
            contra = []
        for oid in contra:
            if oid == cid or oid not in ids:
                errs.append(f"contradicts_bad:{cid}:{oid}")
        if contra and not HASH_RE.match(str(e.get("resolution_hash", ""))):
            pending.append(f"contradiction_unresolved:{cid}")
        if e.get("asserted_by") != "junshi-pipeline":
            errs.append(f"asserter_unknown:{cid}")
        if e.get("reviewed_by") not in SEATS:
            errs.append(f"reviewer_unknown:{cid}")
        if e.get("reviewed_by") == e.get("asserted_by"):
            errs.append(f"self_reviewed_claim:{cid}")
        asserted = parse_ts(e.get("asserted_at"))
        reviewed = parse_ts(e.get("reviewed_at"))
        if asserted is None:
            errs.append(f"asserted_at_bad:{cid}")
        if reviewed is None:
            errs.append(f"reviewed_at_bad:{cid}")
        if asserted and reviewed and reviewed < asserted:
            errs.append(f"reviewed_before_asserted:{cid}")
        if reviewed and declared and reviewed > declared:
            errs.append(f"reviewed_after_declared:{cid}")
        if asserted and asserted > now + timedelta(minutes=5):
            errs.append(f"asserted_in_future:{cid}")
    if citations is not None:
        cr = cc.check_citations(citations, as_of=now)
        if cr["status"] == "invalid":
            errs.append("citation_manifest_invalid")
        cited = {}
        for c in citations.get("citations", []) \
                if isinstance(citations, dict) else []:
            if isinstance(c, dict):
                cited.setdefault(c.get("claim_id"), c.get("claim_hash"))
        for cid, chash in cited.items():
            if cid not in ids:
                errs.append(f"cited_claim_unknown:{cid}")
            elif ids[cid].get("claim_hash") != chash:
                errs.append(f"cited_claim_hash_drift:{cid}")
        for cid, e in ids.items():
            if e.get("claim_type") == "factual" and cid not in cited:
                pending.append(f"factual_not_in_citations:{cid}")
        if citations.get("answer_hash") != data.get("answer_hash"):
            errs.append("answer_hash_drift_vs_citations")
    if data.get("declared_claims") != len(claims):
        errs.append("declared_claims_mismatch")
    if data.get("declared_by_type") != by_type:
        errs.append("declared_by_type_mismatch")
    if data.get("declared_material") != material_n:
        errs.append("declared_material_mismatch")
    mean = round(sum(confs) / len(confs), 4) if confs else None
    if data.get("declared_mean_confidence") != mean:
        errs.append("declared_mean_confidence_mismatch")
    if data.get("root_hash") != root_hash(claims):
        errs.append("root_hash_mismatch")
    if data.get("manifest_hash") != canon_hash(data, "manifest_hash"):
        errs.append("manifest_hash_mismatch")
    status = "invalid" if errs else ("pending" if pending else "valid_claims")
    return {"status": status, "errors": errs, "pending": pending,
            "claims": len(claims), "by_type": by_type,
            "material": material_n, "mean_confidence": mean,
            "true_number": "0/31", "price": None,
            "flips_true_number": False}


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("path", nargs="?", default=str(ROOT / "CLAIMS.json"))
    p.add_argument("--citations", default=None)
    p.add_argument("--max-age-days", type=int, default=30)
    a = p.parse_args(argv)
    try:
        data = json.loads(Path(a.path).read_text(encoding="utf-8"))
        citations = (json.loads(Path(a.citations).read_text(encoding="utf-8"))
                     if a.citations else None)
    except FileNotFoundError:
        print("HOLD_NOT_RECORDED claims=0 true=0/31")
        return 1
    except Exception as e:
        print(f"unreadable {type(e).__name__}")
        return 2
    r = check_claims(data, citations=citations, max_age_days=a.max_age_days)
    print(json.dumps(r, ensure_ascii=False, sort_keys=True))
    return 0 if r["status"] == "valid_claims" else 1


if __name__ == "__main__":
    raise SystemExit(main())
