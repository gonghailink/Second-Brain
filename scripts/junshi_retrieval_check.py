#!/usr/bin/env python3
"""Junshi retrieval check: validate the pipeline evidence-retrieval manifest.

军师盲测 v2 检索一道闸: archive_check 管收官冷归档, backup_check 管
在用副本登记, overlap_check 管题面与答卷重叠; 本件专管 RETRIEVAL.json
本身——军师管线答题前检索了哪些证据来源: 来源类别/哈希/仓位登记在案,
密封类(questions/seal/scores)检索即判错防泄题, 检索与验证异席,
声明数与根哈希可复算. 只校验, 永不检索/答题/解封/点灯/翻真数:
VALID_RETRIEVAL != 已答对, 真数恒 0/31, price 恒 null.
入仓注意改名 scripts/junshi_retrieval_check.py 防撞名; import 同目录
backup_check/ledger_check.
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import backup_check as bk
import ledger_check as lc
HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
HASH_RE = lc.HASH_RE
SEATS = bk.SEATS
KINDS = bk.KINDS
STORES = bk.STORES
SEALED_KINDS = {"questions", "seal", "scores"}
RETRIEVERS = {"junshi-pipeline", "liudi-seat"}
ID_RE = re.compile(r"^junshi-blind-v2-retrieval-[1-9][0-9]*$")
TOP_KEYS = {"set_id", "retrieval_id", "declared_at", "declared_by", "entries",
            "declared_entries", "declared_sources", "root_hash",
            "manifest_hash", "sealed_accessed",
            "true_number", "price", "synthetic", "flips_true_number"}
ENTRY_KEYS = {"kind", "source_hash", "source_bytes", "store", "holder",
              "retrieved_by", "retrieved_at", "verified_by", "verified_at"}
parse_ts = bk.parse_ts
canon_hash = bk.canon_hash
scan_cred = bk.scan_cred


def root_hash(entries):
    lines = []
    for e in entries if isinstance(entries, list) else []:
        if isinstance(e, dict):
            lines.append("{}:{}:{}:{}".format(
                e.get("kind"), e.get("source_hash"),
                e.get("source_bytes"), e.get("store")))
    return hashlib.sha256("\n".join(sorted(lines)).encode()).hexdigest()


def check_retrieval(data, backups=None, as_of=None, max_age_days=30):
    errs, pending = [], []
    if not isinstance(data, dict):
        return {"status": "invalid", "errors": ["not_object"], "pending": [],
                "true_number": "0/31", "price": None, "flips_true_number": False}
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
    if not ID_RE.match(str(data.get("retrieval_id", ""))):
        errs.append("retrieval_id_bad")
    if data.get("declared_by") != "deeprhys-chair":
        errs.append("declared_by_not_chair")
    # 密封面零接触: 声称碰过密封件一律判错, 不接受自报无害
    if data.get("sealed_accessed") not in (None, False):
        errs.append("sealed_access_claimed")
    declared = parse_ts(data.get("declared_at"))
    if declared is None:
        errs.append("declared_at_bad")
    now = as_of or datetime.now(timezone.utc)
    if declared:
        if declared > now + timedelta(minutes=5):
            errs.append("declared_in_future")
        elif now - declared > timedelta(days=max_age_days):
            pending.append("stale_retrieval_manifest")
    entries = data.get("entries")
    if not isinstance(entries, list):
        entries = []
        errs.append("entries_not_list")
    if not entries and not errs:
        pending.append("no_retrieval_recorded")
    bindex = None
    if backups is not None:
        br = bk.check_backup(backups, as_of=now)
        if br["status"] == "invalid":
            errs.append("backups_registry_invalid")
        bindex = {}
        for b in backups.get("backups", []) if isinstance(backups, dict) else []:
            if isinstance(b, dict):
                bindex[b.get("kind")] = (
                    b.get("artifact_hash"),
                    {(c.get("store"), c.get("holder"))
                     for c in b.get("copies", []) if isinstance(c, dict)})
    seen, sources = set(), set()
    for e in entries:
        if not isinstance(e, dict):
            errs.append("entry_not_object")
            continue
        ex = set(e) - ENTRY_KEYS
        if ex:
            errs.append("entry_unknown:" + ",".join(sorted(ex)))
        kind = e.get("kind")
        if kind not in KINDS:
            errs.append(f"kind_unknown:{kind}")
            continue
        if kind in SEALED_KINDS:
            errs.append(f"sealed_kind_retrieved:{kind}")
        sh = str(e.get("source_hash", ""))
        if not HASH_RE.match(sh):
            errs.append(f"source_hash_bad:{kind}")
        if (kind, sh) in seen:
            errs.append(f"source_duplicate:{kind}")
        seen.add((kind, sh))
        sources.add(sh)
        sb = e.get("source_bytes")
        if not isinstance(sb, int) or isinstance(sb, bool) or sb <= 0:
            errs.append(f"source_bytes_bad:{kind}")
        if e.get("store") not in STORES:
            errs.append(f"store_unknown:{kind}")
        if e.get("holder") not in SEATS:
            errs.append(f"holder_unknown:{kind}")
        if e.get("retrieved_by") not in RETRIEVERS:
            errs.append(f"retriever_unknown:{kind}")
        if e.get("retrieved_by") == data.get("declared_by"):
            errs.append(f"self_declared_retrieval:{kind}")
        if e.get("verified_by") not in SEATS:
            errs.append(f"verifier_unknown:{kind}")
        if e.get("verified_by") == e.get("retrieved_by"):
            errs.append(f"self_verified_retrieval:{kind}")
        retrieved = parse_ts(e.get("retrieved_at"))
        verified = parse_ts(e.get("verified_at"))
        if retrieved is None:
            errs.append(f"retrieved_at_bad:{kind}")
        if verified is None:
            errs.append(f"verified_at_bad:{kind}")
        if retrieved and verified and verified < retrieved:
            errs.append(f"verified_before_retrieved:{kind}")
        if verified and declared and verified > declared:
            errs.append(f"verified_after_declared:{kind}")
        if retrieved and retrieved > now + timedelta(minutes=5):
            errs.append(f"retrieved_in_future:{kind}")
        if bindex is not None and kind not in SEALED_KINDS:
            if kind not in bindex:
                errs.append(f"no_backup_registered:{kind}")
            else:
                bah, copies = bindex[kind]
                if bah != sh:
                    errs.append(f"backup_hash_drift:{kind}")
                if (e.get("store"), e.get("holder")) not in copies:
                    errs.append(f"retrieval_not_registered_copy:{kind}")
    if data.get("declared_entries") != len(entries):
        errs.append("declared_entries_mismatch")
    if data.get("declared_sources") != len(sources):
        errs.append("declared_sources_mismatch")
    if data.get("root_hash") != root_hash(entries):
        errs.append("root_hash_mismatch")
    if data.get("manifest_hash") != canon_hash(data, "manifest_hash"):
        errs.append("manifest_hash_mismatch")
    status = "invalid" if errs else ("pending" if pending else "valid_retrieval")
    return {"status": status, "errors": errs, "pending": pending,
            "entries": len(entries), "sources": len(sources),
            "true_number": "0/31", "price": None, "flips_true_number": False}


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("path", nargs="?", default=str(ROOT / "RETRIEVAL.json"))
    p.add_argument("--backups", default=None)
    p.add_argument("--max-age-days", type=int, default=30)
    a = p.parse_args(argv)
    try:
        data = json.loads(Path(a.path).read_text(encoding="utf-8"))
        backups = (json.loads(Path(a.backups).read_text(encoding="utf-8"))
                   if a.backups else None)
    except FileNotFoundError:
        print("HOLD_NOT_RECORDED entries=0 true=0/31")
        return 1
    except Exception as e:
        print(f"unreadable {type(e).__name__}")
        return 2
    r = check_retrieval(data, backups=backups, max_age_days=a.max_age_days)
    print(json.dumps(r, ensure_ascii=False, sort_keys=True))
    return 0 if r["status"] == "valid_retrieval" else 1


if __name__ == "__main__":
    raise SystemExit(main())
