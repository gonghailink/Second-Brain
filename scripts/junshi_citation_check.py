#!/usr/bin/env python3
"""Junshi citation check: validate answer-claim citations against sources.

军师盲测 v2 引用一道闸: retrieval_check 管答题前检索了哪些来源,
overlap_check 管题面与答卷重叠, score_check 管打分; 本件专管
CITATIONS.json 本身——答卷每条事实断言引了哪件已检索来源: 定位
(locator)+引文哈希在案, 支持度异席核过, 事实断言全覆盖无裸断言,
密封类(questions/seal/scores)引用即判错防泄题, 引在检索之前判错
(没取先引=编造时序), 声明数与根哈希可复算. 明文断言/引文永不入
登记, 只存哈希. 只校验, 永不答题/检索/解封/点灯/翻真数:
VALID_CITATIONS != 已答对, 真数恒 0/31, price 恒 null.
入仓注意改名 scripts/junshi_citation_check.py 防撞名; import 同目录
backup_check/ledger_check/retrieval_check.
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import backup_check as bk
import ledger_check as lc
import retrieval_check as rc
HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
HASH_RE = lc.HASH_RE
SEATS = bk.SEATS
KINDS = bk.KINDS
SEALED_KINDS = rc.SEALED_KINDS
CITERS = {"junshi-pipeline"}
SUPPORTS = {"supports", "partial", "contradicts"}
ID_RE = re.compile(r"^junshi-blind-v2-citation-[1-9][0-9]*$")
CLAIM_RE = re.compile(r"^claim-[1-9][0-9]*$")
LOCATOR_RE = re.compile(r"^(line|page|section|table|figure|para):[A-Za-z0-9][A-Za-z0-9._\-]{0,63}$")
PLACEHOLDER_RE = bk.PLACEHOLDER_RE
TOP_KEYS = {"set_id", "citation_id", "declared_at", "declared_by",
            "answer_hash", "citations", "declared_factual_claims",
            "declared_claims", "declared_citations", "declared_sources",
            "root_hash", "manifest_hash", "sealed_cited",
            "true_number", "price", "synthetic", "flips_true_number"}
ENTRY_KEYS = {"claim_id", "claim_hash", "source_kind", "source_hash",
              "locator", "quote_hash", "support", "cited_by", "cited_at",
              "verified_by", "verified_at"}
parse_ts = bk.parse_ts
canon_hash = bk.canon_hash
scan_cred = bk.scan_cred


def root_hash(citations):
    lines = []
    for e in citations if isinstance(citations, list) else []:
        if isinstance(e, dict):
            lines.append("{}:{}:{}:{}:{}".format(
                e.get("claim_id"), e.get("claim_hash"),
                e.get("source_hash"), e.get("locator"),
                e.get("quote_hash")))
    return hashlib.sha256("\n".join(sorted(lines)).encode()).hexdigest()


def check_citations(data, retrieval=None, as_of=None, max_age_days=30):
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
    if not ID_RE.match(str(data.get("citation_id", ""))):
        errs.append("citation_id_bad")
    if data.get("declared_by") != "deeprhys-chair":
        errs.append("declared_by_not_chair")
    # 密封面零引用: 声称引过密封件一律判错, 不接受自报无害
    if data.get("sealed_cited") not in (None, False):
        errs.append("sealed_citation_claimed")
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
            pending.append("stale_citation_manifest")
    citations = data.get("citations")
    if not isinstance(citations, list):
        citations = []
        errs.append("citations_not_list")
    if not citations and not errs:
        pending.append("no_citation_recorded")
    rindex = None
    if retrieval is not None:
        rr = rc.check_retrieval(retrieval, as_of=now)
        if rr["status"] == "invalid":
            errs.append("retrieval_manifest_invalid")
        rindex = {}
        for e in retrieval.get("entries", []) if isinstance(retrieval, dict) else []:
            if isinstance(e, dict):
                rindex[e.get("source_hash")] = (
                    e.get("kind"), parse_ts(e.get("retrieved_at")))
    seen, claims, sources = set(), {}, set()
    for e in citations:
        if not isinstance(e, dict):
            errs.append("citation_not_object")
            continue
        ex = set(e) - ENTRY_KEYS
        if ex:
            errs.append("citation_unknown:" + ",".join(sorted(ex)))
        cid = str(e.get("claim_id", ""))
        if not CLAIM_RE.match(cid):
            errs.append(f"claim_id_bad:{cid}")
            continue
        ch = str(e.get("claim_hash", ""))
        if not HASH_RE.match(ch):
            errs.append(f"claim_hash_bad:{cid}")
        if cid in claims and claims[cid] != ch:
            errs.append(f"claim_hash_drift:{cid}")
        claims.setdefault(cid, ch)
        kind = e.get("source_kind")
        if kind not in KINDS:
            errs.append(f"source_kind_unknown:{cid}:{kind}")
        elif kind in SEALED_KINDS:
            errs.append(f"sealed_kind_cited:{cid}:{kind}")
        sh = str(e.get("source_hash", ""))
        if not HASH_RE.match(sh):
            errs.append(f"source_hash_bad:{cid}")
        sources.add(sh)
        loc = str(e.get("locator", ""))
        if PLACEHOLDER_RE.match(loc) or not LOCATOR_RE.match(loc):
            errs.append(f"locator_bad:{cid}")
        if not HASH_RE.match(str(e.get("quote_hash", ""))):
            errs.append(f"quote_hash_bad:{cid}")
        key = (cid, sh, loc)
        if key in seen:
            errs.append(f"citation_duplicate:{cid}")
        seen.add(key)
        support = e.get("support")
        if support not in SUPPORTS:
            errs.append(f"support_unknown:{cid}:{support}")
        elif support == "contradicts":
            errs.append(f"citation_contradicts_claim:{cid}")
        elif support == "partial":
            pending.append(f"citation_partial_support:{cid}")
        if e.get("cited_by") not in CITERS:
            errs.append(f"citer_unknown:{cid}")
        if e.get("cited_by") == data.get("declared_by"):
            errs.append(f"self_declared_citation:{cid}")
        if e.get("verified_by") not in SEATS:
            errs.append(f"verifier_unknown:{cid}")
        if e.get("verified_by") == e.get("cited_by"):
            errs.append(f"self_verified_citation:{cid}")
        cited = parse_ts(e.get("cited_at"))
        verified = parse_ts(e.get("verified_at"))
        if cited is None:
            errs.append(f"cited_at_bad:{cid}")
        if verified is None:
            errs.append(f"verified_at_bad:{cid}")
        if cited and verified and verified < cited:
            errs.append(f"verified_before_cited:{cid}")
        if verified and declared and verified > declared:
            errs.append(f"verified_after_declared:{cid}")
        if cited and cited > now + timedelta(minutes=5):
            errs.append(f"cited_in_future:{cid}")
        if rindex is not None:
            if sh not in rindex:
                errs.append(f"source_not_retrieved:{cid}")
            else:
                rkind, retrieved = rindex[sh]
                if rkind != kind:
                    errs.append(f"source_kind_drift:{cid}")
                if cited and retrieved and cited < retrieved:
                    errs.append(f"cited_before_retrieved:{cid}")
    factual = data.get("declared_factual_claims")
    if not isinstance(factual, int) or isinstance(factual, bool) or factual < 0:
        errs.append("declared_factual_claims_bad")
    elif factual > len(claims):
        # 有事实断言没引用: 裸断言待补, 不冒充全覆盖
        pending.append(f"uncited_factual_claims:{factual - len(claims)}")
    elif factual < len(claims):
        errs.append("declared_factual_claims_undercount")
    if data.get("declared_claims") != len(claims):
        errs.append("declared_claims_mismatch")
    if data.get("declared_citations") != len(citations):
        errs.append("declared_citations_mismatch")
    if data.get("declared_sources") != len(sources):
        errs.append("declared_sources_mismatch")
    if data.get("root_hash") != root_hash(citations):
        errs.append("root_hash_mismatch")
    if data.get("manifest_hash") != canon_hash(data, "manifest_hash"):
        errs.append("manifest_hash_mismatch")
    status = "invalid" if errs else ("pending" if pending else "valid_citations")
    return {"status": status, "errors": errs, "pending": pending,
            "claims": len(claims), "citations": len(citations),
            "sources": len(sources),
            "true_number": "0/31", "price": None,
            "flips_true_number": False}


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("path", nargs="?", default=str(ROOT / "CITATIONS.json"))
    p.add_argument("--retrieval", default=None)
    p.add_argument("--max-age-days", type=int, default=30)
    a = p.parse_args(argv)
    try:
        data = json.loads(Path(a.path).read_text(encoding="utf-8"))
        retrieval = (json.loads(Path(a.retrieval).read_text(encoding="utf-8"))
                     if a.retrieval else None)
    except FileNotFoundError:
        print("HOLD_NOT_RECORDED citations=0 true=0/31")
        return 1
    except Exception as e:
        print(f"unreadable {type(e).__name__}")
        return 2
    r = check_citations(data, retrieval=retrieval,
                        max_age_days=a.max_age_days)
    print(json.dumps(r, ensure_ascii=False, sort_keys=True))
    return 0 if r["status"] == "valid_citations" else 1


if __name__ == "__main__":
    raise SystemExit(main())
