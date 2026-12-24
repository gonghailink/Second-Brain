#!/usr/bin/env python3
"""Junshi method check: validate the METHODS.json method registry itself.

军师盲测 v2 方法一道闸: source_check 管来源登记, claim_check 管断言登记,
citation_check 管断言绑来源, score_check 管打分; 本件专管 METHODS.json
本身——军师可用分析方法的登记: 种类/阶段/四层 scope/配方哈希/最少独立
路数/证伪条件/局限/版本/异席核验登记在案. 下结论的方法必须多路三角+
一手来源+带证伪条件, 单源下结论与绝对确信一律拒绝; 每层 scope 的
活跃方法须覆盖采集/核验/仲裁/结论/证伪五阶段, 缺阶段判 pending 不
冒充齐全. 只校验登记, 永不执行方法/答题/判定/点灯/翻真数:
VALID_METHODS != 方法有效 != 已答对, 真数恒 0/31, price 恒 null.
入仓注意改名 scripts/junshi_method_check.py 防撞名; import 同目录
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
STAGES = ("collect", "verify", "arbitrate", "conclude", "falsify")
# 方法种类与可承担阶段: 采集法不能直接下结论, 结论须经仲裁/证伪类方法
KIND_STAGES = {
    "triangulation": {"collect", "verify", "arbitrate"},
    "baseline_compare": {"verify", "arbitrate"},
    "hard_quantity": {"collect", "verify"},
    "contradiction_scan": {"verify", "arbitrate", "falsify"},
    "scenario_tree": {"arbitrate", "conclude"},
    "sensitivity": {"verify", "arbitrate", "falsify"},
    "bayesian_update": {"arbitrate", "conclude"},
    "falsification_test": {"falsify", "conclude"},
}
# 每种方法必需输入: 缺件的方法登记不成立, 不许空转
KIND_INPUTS = {
    "triangulation": {"sources"},
    "baseline_compare": {"baseline"},
    "hard_quantity": {"hard_quantities"},
    "contradiction_scan": {"claims", "sources"},
    "scenario_tree": {"scenarios"},
    "sensitivity": {"scenarios"},
    "bayesian_update": {"prior", "claims"},
    "falsification_test": {"claims"},
}
INPUTS = {"sources", "claims", "baseline", "hard_quantities", "prior",
          "scenarios", "citations"}
SCOPES = {"personal", "company", "listed", "national"}
ID_RE = re.compile(r"^junshi-blind-v2-methods-[1-9][0-9]*$")
M_ID_RE = re.compile(r"^M[1-9][0-9]*$")
VERSION_RE = re.compile(r"^v[1-9][0-9]*(\.[0-9]+)?$")
TOP_KEYS = {"set_id", "methods_id", "declared_at", "declared_by", "entries",
            "declared_entries", "declared_active", "declared_retired",
            "root_hash", "manifest_hash", "true_number", "price",
            "synthetic", "flips_true_number"}
ENTRY_KEYS = {"method_id", "kind", "stage", "scopes", "version",
              "recipe_hash", "recipe_bytes", "inputs",
              "min_independent_groups", "requires_primary",
              "confidence_cap", "falsifier_hash", "limitations_hash",
              "authored_by", "verified_by", "authored_at", "verified_at",
              "status", "supersedes", "retirement_reason_hash"}
parse_ts = bk.parse_ts
canon_hash = bk.canon_hash
scan_cred = bk.scan_cred


def root_hash(entries):
    lines = []
    for e in entries if isinstance(entries, list) else []:
        if isinstance(e, dict):
            lines.append("{}:{}:{}:{}".format(
                e.get("method_id"), e.get("kind"), e.get("stage"),
                e.get("recipe_hash")))
    return hashlib.sha256("\n".join(sorted(lines)).encode()).hexdigest()


def check_methods(data, as_of=None, max_age_days=90):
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
    if not ID_RE.match(str(data.get("methods_id", ""))):
        errs.append("methods_id_bad")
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
            pending.append("stale_method_registry")
    entries = data.get("entries")
    if not isinstance(entries, list):
        entries = []
        errs.append("entries_not_list")
    if not entries and not errs:
        pending.append("no_methods_recorded")
    by_id = {}
    seen_recipe = set()
    active = retired = 0
    scope_stages = {s: set() for s in SCOPES}
    for e in entries:
        if not isinstance(e, dict):
            errs.append("entry_not_object")
            continue
        ex = set(e) - ENTRY_KEYS
        if ex:
            errs.append("entry_unknown:" + ",".join(sorted(ex)))
        mid = str(e.get("method_id", ""))
        if not M_ID_RE.match(mid):
            errs.append(f"method_id_bad:{mid or '?'}")
        if mid in by_id:
            errs.append(f"method_id_duplicate:{mid}")
        by_id[mid] = e
        kind, stage = e.get("kind"), e.get("stage")
        if kind not in KIND_STAGES:
            errs.append(f"kind_unknown:{mid}")
            continue
        if stage not in STAGES:
            errs.append(f"stage_unknown:{mid}")
        elif stage not in KIND_STAGES[kind]:
            errs.append(f"kind_stage_mismatch:{mid}")
        scopes = e.get("scopes")
        if not isinstance(scopes, list) or not scopes \
                or len(set(scopes)) != len(scopes) \
                or not set(scopes) <= SCOPES:
            errs.append(f"scopes_bad:{mid}")
            scopes = []
        if not VERSION_RE.match(str(e.get("version", ""))):
            errs.append(f"version_bad:{mid}")
        rh = str(e.get("recipe_hash", ""))
        if not HASH_RE.match(rh):
            errs.append(f"recipe_hash_bad:{mid}")
        if rh in seen_recipe:
            errs.append(f"recipe_hash_duplicate:{mid}")
        seen_recipe.add(rh)
        rb = e.get("recipe_bytes")
        if not isinstance(rb, int) or isinstance(rb, bool) \
                or not 0 < rb <= 1024 * 1024:
            errs.append(f"recipe_bytes_bad:{mid}")
        inputs = e.get("inputs")
        if not isinstance(inputs, list) or not inputs \
                or len(set(inputs)) != len(inputs) \
                or not set(inputs) <= INPUTS:
            errs.append(f"inputs_bad:{mid}")
            inputs = []
        elif not KIND_INPUTS[kind] <= set(inputs):
            errs.append(f"kind_inputs_missing:{mid}")
        groups = e.get("min_independent_groups")
        if not isinstance(groups, int) or isinstance(groups, bool) \
                or not 1 <= groups <= 10:
            errs.append(f"min_groups_bad:{mid}")
            groups = 0
        if kind == "triangulation" and groups < 3:
            errs.append(f"triangulation_groups_lt3:{mid}")
        if stage in ("verify", "arbitrate") and groups < 2:
            errs.append(f"stage_groups_lt2:{mid}")
        # 下结论闸: 多路三角 + 一手来源 + 证伪条件, 单源结论拒绝
        if stage == "conclude":
            if groups < 3:
                errs.append(f"conclude_single_route:{mid}")
            if e.get("requires_primary") is not True:
                errs.append(f"conclude_no_primary:{mid}")
            if not HASH_RE.match(str(e.get("falsifier_hash") or "")):
                errs.append(f"conclude_no_falsifier:{mid}")
        if stage == "falsify" and not HASH_RE.match(
                str(e.get("falsifier_hash") or "")):
            errs.append(f"falsify_no_falsifier:{mid}")
        if kind == "hard_quantity" and e.get("requires_primary") is not True:
            errs.append(f"hard_quantity_no_primary:{mid}")
        if not isinstance(e.get("requires_primary"), bool):
            errs.append(f"requires_primary_bad:{mid}")
        cap = e.get("confidence_cap")
        if not isinstance(cap, (int, float)) or isinstance(cap, bool) \
                or not 0 < cap < 1:
            errs.append(f"confidence_cap_bad:{mid}")
        elif stage == "conclude" and cap > 0.95:
            errs.append(f"conclude_confidence_overstated:{mid}")
        if not HASH_RE.match(str(e.get("limitations_hash") or "")):
            errs.append(f"limitations_missing:{mid}")
        fh = e.get("falsifier_hash")
        if fh is not None and not HASH_RE.match(str(fh)):
            errs.append(f"falsifier_hash_bad:{mid}")
        authored = parse_ts(e.get("authored_at"))
        verified = parse_ts(e.get("verified_at"))
        if authored is None:
            errs.append(f"authored_at_bad:{mid}")
        if verified is None:
            errs.append(f"verified_at_bad:{mid}")
        if authored and verified and verified < authored:
            errs.append(f"verified_before_authored:{mid}")
        if verified and declared and verified > declared:
            errs.append(f"verified_after_declared:{mid}")
        if authored and authored > now + timedelta(minutes=5):
            errs.append(f"authored_in_future:{mid}")
        if e.get("authored_by") not in SEATS:
            errs.append(f"author_unknown:{mid}")
        if e.get("verified_by") not in SEATS:
            errs.append(f"verifier_unknown:{mid}")
        if e.get("verified_by") == e.get("authored_by"):
            errs.append(f"self_verified_method:{mid}")
        status = e.get("status")
        if status == "active":
            active += 1
            if e.get("retirement_reason_hash") is not None:
                errs.append(f"active_with_retirement_reason:{mid}")
            for s in scopes:
                if stage in STAGES:
                    scope_stages[s].add(stage)
        elif status == "retired":
            retired += 1
            if not HASH_RE.match(str(e.get("retirement_reason_hash") or "")):
                errs.append(f"retired_no_reason:{mid}")
        else:
            errs.append(f"status_unknown:{mid}")
    # 替代链: supersedes 须在册, 被替代者须已退役, 链不得成环
    for e in entries:
        if not isinstance(e, dict):
            continue
        mid, sup = str(e.get("method_id", "")), e.get("supersedes")
        if sup is None:
            continue
        if sup == mid:
            errs.append(f"supersedes_self:{mid}")
        elif sup not in by_id:
            errs.append(f"supersedes_unknown:{mid}")
        elif by_id[sup].get("status") != "retired":
            errs.append(f"superseded_still_active:{mid}")
        seen, cur = set(), sup
        while cur in by_id and cur not in seen:
            seen.add(cur)
            cur = by_id[cur].get("supersedes")
        if cur is not None and cur in seen:
            errs.append(f"supersedes_cycle:{mid}")
    # 五阶段覆盖闸: 已用 scope 缺任一阶段只 pending, 不冒充方法齐全
    used_scopes = sorted(s for s in SCOPES if scope_stages[s])
    for s in used_scopes:
        for stage in STAGES:
            if stage not in scope_stages[s]:
                pending.append(f"method_stage_missing:{s}:{stage}")
    if data.get("declared_entries") != len(entries):
        errs.append("declared_entries_mismatch")
    if data.get("declared_active") != active:
        errs.append("declared_active_mismatch")
    if data.get("declared_retired") != retired:
        errs.append("declared_retired_mismatch")
    if data.get("root_hash") != root_hash(entries):
        errs.append("root_hash_mismatch")
    if data.get("manifest_hash") != canon_hash(data, "manifest_hash"):
        errs.append("manifest_hash_mismatch")
    status = "invalid" if errs else ("pending" if pending else "valid_methods")
    return {"status": status, "errors": errs, "pending": pending,
            "entries": len(entries), "active": active, "retired": retired,
            "scope_stages": {s: sorted(scope_stages[s]) for s in used_scopes},
            "true_number": "0/31", "price": None,
            "flips_true_number": False}


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("path", nargs="?", default=str(ROOT / "METHODS.json"))
    p.add_argument("--max-age-days", type=int, default=90)
    a = p.parse_args(argv)
    try:
        data = json.loads(Path(a.path).read_text(encoding="utf-8"))
    except FileNotFoundError:
        print("HOLD_NOT_RECORDED methods=0 true=0/31")
        return 1
    except Exception as e:
        print(f"unreadable {type(e).__name__}")
        return 2
    r = check_methods(data, max_age_days=a.max_age_days)
    print(json.dumps(r, ensure_ascii=False, sort_keys=True))
    return 0 if r["status"] == "valid_methods" else 1


if __name__ == "__main__":
    raise SystemExit(main())
