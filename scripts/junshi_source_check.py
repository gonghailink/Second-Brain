#!/usr/bin/env python3
"""Junshi source check: validate the SOURCES.json source registry itself.

军师盲测 v2 来源一道闸: retrieval_check 管答题前检索事件, citation_check
管断言绑哪件来源, evidence_check 管评分证据包; 本件专管 SOURCES.json
本身——军师可依据的来源登记: 类别/合法门/独立组/原语言/四层 scope/
时效/可信度登记在案, 同一独立组多件只算一路, 每层不足三路独立来源
判 pending 不凑数. 只校验, 永不抓取/答题/判定/点灯/翻真数:
VALID_SOURCES != 来源为真 != 已答对, 真数恒 0/31, price 恒 null.
入仓注意改名 scripts/junshi_source_check.py 防撞名; import 同目录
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
# 来源类别: 一手类单独标, 二手类不能冒充一手
PRIMARY_CLASSES = {"official_stat", "company_filing", "market_data",
                   "physical_measure", "internal_brain"}
SOURCE_CLASSES = PRIMARY_CLASSES | {"news", "academic", "industry_report",
                                    "social_post", "aggregator"}
# 合法门: 只认正门, 绕墙/伪装类一律不在表内即拒绝
DOORS = {"official_api", "mcp", "rss", "sitemap", "open_data",
         "archive", "authorized_browser", "internal"}
CLASS_DOORS = {
    "internal_brain": {"internal", "mcp"},
    "market_data": {"official_api", "mcp", "open_data"},
    "company_filing": {"official_api", "open_data", "archive",
                       "authorized_browser"},
    "official_stat": {"official_api", "open_data", "rss", "sitemap",
                      "archive", "authorized_browser"},
}
SCOPES = {"personal", "company", "listed", "national"}
LANG_RE = re.compile(r"^[a-z]{2,3}(-[A-Za-z]{2,4})?$")
ID_RE = re.compile(r"^junshi-blind-v2-sources-[1-9][0-9]*$")
SRC_ID_RE = re.compile(r"^S[1-9][0-9]*$")
GROUP_RE = re.compile(r"^[a-z0-9][a-z0-9_-]{1,63}$")
TOP_KEYS = {"set_id", "sources_id", "declared_at", "declared_by", "entries",
            "declared_entries", "declared_groups", "declared_primary",
            "root_hash", "manifest_hash", "true_number", "price",
            "synthetic", "flips_true_number"}
ENTRY_KEYS = {"source_id", "source_class", "door", "independence_group",
              "locator_hash", "snapshot_hash", "snapshot_bytes",
              "original_language", "scopes", "published_at", "captured_at",
              "expires_at", "captured_by", "verified_by", "verified_at",
              "trust"}
parse_ts = bk.parse_ts
canon_hash = bk.canon_hash
scan_cred = bk.scan_cred


def root_hash(entries):
    lines = []
    for e in entries if isinstance(entries, list) else []:
        if isinstance(e, dict):
            lines.append("{}:{}:{}:{}".format(
                e.get("source_id"), e.get("source_class"),
                e.get("independence_group"), e.get("snapshot_hash")))
    return hashlib.sha256("\n".join(sorted(lines)).encode()).hexdigest()


def check_sources(data, as_of=None, max_age_days=30, min_groups=3):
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
    if not ID_RE.match(str(data.get("sources_id", ""))):
        errs.append("sources_id_bad")
    if data.get("declared_by") != "deeprhys-chair":
        errs.append("declared_by_not_chair")
    declared = parse_ts(data.get("declared_at"))
    if declared is None:
        errs.append("declared_at_bad")
    now = as_of or datetime.now(timezone.utc)
    if declared:
        if declared > now + timedelta(minutes=5):
            errs.append("declared_in_future")
        elif now - declared > timedelta(days=max_age_days):
            pending.append("stale_source_registry")
    entries = data.get("entries")
    if not isinstance(entries, list):
        entries = []
        errs.append("entries_not_list")
    if not entries and not errs:
        pending.append("no_sources_recorded")
    seen_ids, seen_snap, seen_locator = set(), set(), set()
    groups, primary = set(), 0
    scope_groups = {s: set() for s in SCOPES}
    scope_primary = {s: set() for s in SCOPES}
    for e in entries:
        if not isinstance(e, dict):
            errs.append("entry_not_object")
            continue
        ex = set(e) - ENTRY_KEYS
        if ex:
            errs.append("entry_unknown:" + ",".join(sorted(ex)))
        sid = str(e.get("source_id", ""))
        if not SRC_ID_RE.match(sid):
            errs.append(f"source_id_bad:{sid or '?'}")
        if sid in seen_ids:
            errs.append(f"source_id_duplicate:{sid}")
        seen_ids.add(sid)
        cls = e.get("source_class")
        if cls not in SOURCE_CLASSES:
            errs.append(f"source_class_unknown:{sid}")
            continue
        door = e.get("door")
        if door not in DOORS:
            errs.append(f"door_not_legitimate:{sid}")
        elif cls in CLASS_DOORS and door not in CLASS_DOORS[cls]:
            errs.append(f"class_door_mismatch:{sid}")
        grp = str(e.get("independence_group", ""))
        if not GROUP_RE.match(grp):
            errs.append(f"independence_group_bad:{sid}")
        else:
            groups.add(grp)
        for field, seen in (("locator_hash", seen_locator),
                            ("snapshot_hash", seen_snap)):
            h = str(e.get(field, ""))
            if not HASH_RE.match(h):
                errs.append(f"{field}_bad:{sid}")
            if h in seen:
                errs.append(f"{field}_duplicate:{sid}")
            seen.add(h)
        sb = e.get("snapshot_bytes")
        if not isinstance(sb, int) or isinstance(sb, bool) \
                or not 0 < sb <= 50 * 1024 * 1024:
            errs.append(f"snapshot_bytes_bad:{sid}")
        if not LANG_RE.match(str(e.get("original_language", ""))):
            errs.append(f"original_language_bad:{sid}")
        scopes = e.get("scopes")
        if not isinstance(scopes, list) or not scopes \
                or len(set(scopes)) != len(scopes) \
                or not set(scopes) <= SCOPES:
            errs.append(f"scopes_bad:{sid}")
            scopes = []
        is_primary = cls in PRIMARY_CLASSES
        if is_primary:
            primary += 1
        for s in scopes:
            if GROUP_RE.match(grp):
                scope_groups[s].add(grp)
                if is_primary:
                    scope_primary[s].add(grp)
        pub = parse_ts(e.get("published_at"))
        cap = parse_ts(e.get("captured_at"))
        exp = parse_ts(e.get("expires_at")) if e.get("expires_at") else None
        ver = parse_ts(e.get("verified_at"))
        if pub is None:
            errs.append(f"published_at_bad:{sid}")
        if cap is None:
            errs.append(f"captured_at_bad:{sid}")
        if ver is None:
            errs.append(f"verified_at_bad:{sid}")
        if e.get("expires_at") and exp is None:
            errs.append(f"expires_at_bad:{sid}")
        if pub and cap and cap < pub:
            errs.append(f"captured_before_published:{sid}")
        if cap and ver and ver < cap:
            errs.append(f"verified_before_captured:{sid}")
        if ver and declared and ver > declared:
            errs.append(f"verified_after_declared:{sid}")
        if cap and cap > now + timedelta(minutes=5):
            errs.append(f"captured_in_future:{sid}")
        if exp and cap and exp <= cap:
            errs.append(f"expires_not_after_captured:{sid}")
        if exp and exp <= now:
            pending.append(f"source_expired:{sid}")
        if e.get("captured_by") not in SEATS:
            errs.append(f"capturer_unknown:{sid}")
        if e.get("verified_by") not in SEATS:
            errs.append(f"verifier_unknown:{sid}")
        if e.get("verified_by") == e.get("captured_by"):
            errs.append(f"self_verified_source:{sid}")
        trust = e.get("trust")
        if not isinstance(trust, (int, float)) or isinstance(trust, bool) \
                or not 0 < trust < 1:
            errs.append(f"trust_out_of_range:{sid}")
        elif cls in ("social_post", "aggregator") and trust > 0.6:
            errs.append(f"trust_overstated_secondary:{sid}")
    # 三角闸: 任一已声明 scope 独立组不足三路只 pending, 不冒充齐全;
    # 且每 scope 至少一路一手, 全二手判 pending 明列
    used_scopes = sorted(s for s in SCOPES if scope_groups[s])
    for s in used_scopes:
        if len(scope_groups[s]) < min_groups:
            pending.append(
                f"triangulation_short:{s}:{len(scope_groups[s])}/{min_groups}")
        if not scope_primary[s]:
            pending.append(f"no_primary_source:{s}")
    if data.get("declared_entries") != len(entries):
        errs.append("declared_entries_mismatch")
    if data.get("declared_groups") != len(groups):
        errs.append("declared_groups_mismatch")
    if data.get("declared_primary") != primary:
        errs.append("declared_primary_mismatch")
    if data.get("root_hash") != root_hash(entries):
        errs.append("root_hash_mismatch")
    if data.get("manifest_hash") != canon_hash(data, "manifest_hash"):
        errs.append("manifest_hash_mismatch")
    status = "invalid" if errs else ("pending" if pending else "valid_sources")
    return {"status": status, "errors": errs, "pending": pending,
            "entries": len(entries), "groups": len(groups),
            "primary": primary,
            "scope_groups": {s: len(scope_groups[s]) for s in used_scopes},
            "true_number": "0/31", "price": None,
            "flips_true_number": False}


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("path", nargs="?", default=str(ROOT / "SOURCES.json"))
    p.add_argument("--max-age-days", type=int, default=30)
    p.add_argument("--min-groups", type=int, default=3)
    a = p.parse_args(argv)
    try:
        data = json.loads(Path(a.path).read_text(encoding="utf-8"))
    except FileNotFoundError:
        print("HOLD_NOT_RECORDED sources=0 true=0/31")
        return 1
    except Exception as e:
        print(f"unreadable {type(e).__name__}")
        return 2
    r = check_sources(data, max_age_days=a.max_age_days,
                      min_groups=a.min_groups)
    print(json.dumps(r, ensure_ascii=False, sort_keys=True))
    return 0 if r["status"] == "valid_sources" else 1


if __name__ == "__main__":
    raise SystemExit(main())
