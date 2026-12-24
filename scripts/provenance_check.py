#!/usr/bin/env python3
"""CI 构建溯源（provenance）声明校验（图纸行:CI，只本地）。

与 hermetic_check（密封构建面）、sbom_check（物料清单面）、
attestation_check（证明面）、signing_check（签名面）分工：
本件专管 provenance 面——每个制品 subject 有没有摘要、
构建材料有没有全部钉住、溯源声明必填字段齐不齐。溯源
缺摘要或材料未钉，制品从哪来、用什么建的就无从追溯，
供应链审计断链；正路是 subject 全带摘要、材料全钉、
必填字段齐。provenance 声明对版 != 溯源真可信 != CI
真绿 != 已授权 cancel，永不联网。合成永不计，凭证字段
整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"artifact": "app.tar.gz",
               "subjects_total": 3,
               "subjects_with_digest": 3,
               "subjects_without_digest": 0,
               "declared_digest_rate_pct": 100.0,
               "declared_without_digest_rate_pct": 0.0,
               "max_subjects_without_digest": 0,
               "min_digest_rate_pct": 100,
               "baseline_min_digest_rate_pct": 100,
               "materials_total": 12,
               "materials_pinned": 12,
               "materials_unpinned": 0,
               "declared_material_pinned_rate_pct": 100.0,
               "max_unpinned_materials": 0,
               "fields_present": ["subject", "predicate_type",
                                  "builder", "materials"],
               "observed_at": ISO带时区,
               "declared_age_hours": 2.0, "max_age_hours": 72}],
  "declared_entry_count": int, "declared_over_count": int,
  "synthetic": false, "price": null}
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "secret_value", "credential", "token", "jwt",
                     "provenance_token", "authorization", "access_key",
                     "session_token", "private_key", "github_token"}

# 溯源声明字段白名单：只许报这些，报白名单外判错
# （编造覆盖），重复报也判错。
PROVENANCE_FIELDS = {"subject", "predicate_type", "builder",
                     "build_type", "invocation", "materials",
                     "metadata", "byproducts", "started_on",
                     "finished_on"}
# 必填字段：缺一即溯源断链，计 over 并点名。
REQUIRED_FIELDS = {"subject", "predicate_type", "builder",
                   "materials"}


def _time(value):
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        dt = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo is not None else None


def _int(value):
    return isinstance(value, int) and not isinstance(value, bool)


def _num(value):
    return (isinstance(value, (int, float))
            and not isinstance(value, bool))


def _has_credential(obj):
    if isinstance(obj, dict):
        return bool(CREDENTIAL_FIELDS & set(obj)) or any(
            _has_credential(v) for v in obj.values())
    if isinstance(obj, list):
        return any(_has_credential(v) for v in obj)
    return False


def check(receipt):
    base = {"ci_green": False, "cancel_authorized": False, "price": None,
            "entry_count": None, "over_count": None}
    if not isinstance(receipt, dict):
        return dict(base, verdict="invalid",
                    errors=["receipt_not_object"], pending=[])
    if _has_credential(receipt):
        return dict(base, verdict="invalid",
                    errors=["credential_field_present"], pending=[])
    errors, pending = [], []
    if receipt.get("synthetic") is not False:
        errors.append("synthetic_not_false")
    if receipt.get("price") is not None:
        errors.append("price_not_null")
    if receipt.get("ci_green"):
        errors.append("ci_green_claimed")
    if receipt.get("cancel_authorized"):
        errors.append("cancel_authorized_claimed")
    checked = _time(receipt.get("checked_at"))
    if checked is None:
        errors.append("checked_at_invalid")
    wf = receipt.get("workflow")
    if not isinstance(wf, str) or not wf.endswith((".yml", ".yaml")):
        errors.append("workflow_invalid")
    entries = receipt.get("entries")
    if not isinstance(entries, list):
        return dict(base, verdict="invalid",
                    errors=errors + ["entries_not_list"], pending=pending)
    if not entries:
        pending.append("entries_empty_no_evidence")
    seen, over = set(), 0
    for i, e in enumerate(entries):
        p = "entry%d" % i
        if not isinstance(e, dict):
            errors.append(p + "_not_object")
            continue
        artifact = e.get("artifact")
        if not isinstance(artifact, str) or not artifact.strip():
            errors.append(p + "_artifact_invalid")
        elif artifact in seen:
            errors.append(p + "_artifact_duplicate")
        else:
            seen.add(artifact)
        counts = {}
        counts_ok = True
        for name in ("subjects_total", "subjects_with_digest",
                     "subjects_without_digest",
                     "materials_total", "materials_pinned",
                     "materials_unpinned"):
            val = e.get(name)
            counts[name] = val
            if not _int(val) or val < 0:
                errors.append(p + "_" + name + "_invalid")
                counts_ok = False
        entry_over = False
        if counts_ok:
            total = counts["subjects_total"]
            with_d = counts["subjects_with_digest"]
            without_d = counts["subjects_without_digest"]
            m_total = counts["materials_total"]
            m_pinned = counts["materials_pinned"]
            m_unpinned = counts["materials_unpinned"]
            # 一致性闸：带摘要+无摘要必须等于 subject
            # 总数，藏一个无摘要制品判错；零 subject
            # 不许冒充测过（没声明制品不算溯源证据）。
            if with_d + without_d != total:
                errors.append(p + "_subject_accounting_mismatch")
            if total == 0:
                pending.append(p + "_zero_subjects_no_evidence")
            # 材料一致性闸：已钉+未钉等于材料总数；
            # 零材料 pending——没声明材料，溯源等于
            # 没说用什么建的，不算证据。
            if m_pinned + m_unpinned != m_total:
                errors.append(p + "_material_accounting_mismatch")
            if m_total == 0:
                pending.append(p + "_zero_materials_no_evidence")
            # 三派生复算：摘要率、无摘要率、材料钉住
            # 率不许自己说了算；零分母恒 100/0/100
            # 不编造分母。
            digest_rate = (with_d * 100.0 / total
                           if total else 100.0)
            without_rate = (without_d * 100.0 / total
                            if total else 0.0)
            pinned_rate = (m_pinned * 100.0 / m_total
                           if m_total else 100.0)
            for field, rate in (
                    ("declared_digest_rate_pct", digest_rate),
                    ("declared_without_digest_rate_pct",
                     without_rate),
                    ("declared_material_pinned_rate_pct",
                     pinned_rate)):
                declared = e.get(field)
                if not _num(declared) or abs(declared - rate) > 0.01:
                    errors.append(p + "_" + field + "_mismatch")
            # 无摘要零容忍闸（本面独有）：一个无摘要
            # subject 就是一个追溯不到的制品，上限
            # 只许为零，放宽 pending 太松；超计 over。
            cap = e.get("max_subjects_without_digest")
            if not _int(cap) or cap < 0:
                errors.append(p + "_max_without_digest_invalid")
            else:
                if cap > 0:
                    pending.append(p + "_max_without_digest_too_lax")
                if without_d > cap:
                    entry_over = True
                    pending.append(p + "_without_digest_over_cap")
            # 未钉材料零容忍闸（本面独有）：材料未钉
            # 版本/摘要，换个时间重建就不是同一批
            # 输入，溯源声明随之失效；上限只许零。
            m_cap = e.get("max_unpinned_materials")
            if not _int(m_cap) or m_cap < 0:
                errors.append(p + "_max_unpinned_materials_invalid")
            else:
                if m_cap > 0:
                    pending.append(
                        p + "_max_unpinned_materials_too_lax")
                if m_unpinned > m_cap:
                    entry_over = True
                    pending.append(p + "_unpinned_materials_over_cap")
            # 摘要率下限闸：低于下限计 over，恰等于
            # 下限算过；下限 <90 pending 太松；较
            # baseline 降低 pending 棘轮被破（只调高）。
            floor = e.get("min_digest_rate_pct")
            if not _num(floor) or floor < 0 or floor > 100:
                errors.append(p + "_min_digest_rate_invalid")
            else:
                if floor < 90:
                    pending.append(p + "_min_digest_too_lax")
                if total and digest_rate < floor:
                    entry_over = True
                    pending.append(p + "_digest_under_floor")
                baseline = e.get(
                    "baseline_min_digest_rate_pct")
                if not _num(baseline) or baseline < 0 or baseline > 100:
                    errors.append(p + "_baseline_min_digest_invalid")
                elif floor < baseline:
                    pending.append(p + "_digest_ratchet_loosened")
        # 字段覆盖闸（本面独有）：声明字段只许白
        # 名单内、不许重复；必填字段缺一计 over
        # 并点名——缺 builder/materials 的溯源
        # 声明等于没声明。
        fields = e.get("fields_present")
        if not isinstance(fields, list):
            errors.append(p + "_fields_present_invalid")
        elif not fields:
            pending.append(p + "_fields_present_empty")
            entry_over = True
        else:
            if len(set(fields)) != len(fields):
                errors.append(p + "_fields_present_duplicate")
            if any(f not in PROVENANCE_FIELDS for f in fields):
                errors.append(p + "_fields_present_unknown")
            missing = REQUIRED_FIELDS - set(fields)
            if missing:
                entry_over = True
                pending.append(p + "_required_fields_missing:"
                               + ",".join(sorted(missing)))
        if entry_over:
            over += 1
        observed = _time(e.get("observed_at"))
        max_age = e.get("max_age_hours")
        if observed is None:
            errors.append(p + "_observed_at_invalid")
        elif checked is not None:
            age = (checked - observed).total_seconds() / 3600.0
            if age < 0:
                errors.append(p + "_observed_in_future")
            declared_age = e.get("declared_age_hours")
            if not _num(declared_age) or abs(declared_age - age) > 0.01:
                errors.append(p + "_declared_age_mismatch")
            if not _num(max_age) or max_age < 1 or max_age > 720:
                errors.append(p + "_max_age_hours_invalid")
            elif age > max_age:
                pending.append(p + "_observation_stale")
    if receipt.get("declared_entry_count") != len(entries):
        errors.append("declared_entry_count_mismatch")
    if receipt.get("declared_over_count") != over:
        errors.append("declared_over_count_mismatch")
    if over:
        pending.append("over_threshold_entries_present")
    verdict = "invalid" if errors else ("pending" if pending else "valid")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries), over_count=over)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("receipt", nargs="?")
    args = ap.parse_args(argv)
    if not args.receipt:
        print(json.dumps({"verdict": "pending",
                          "note": "dry-run-no-network",
                          "ci_green": False,
                          "cancel_authorized": False,
                          "price": None}))
        return 1
    try:
        receipt = json.loads(Path(args.receipt).read_text())
    except (OSError, ValueError):
        print(json.dumps({"verdict": "invalid",
                          "errors": ["receipt_unreadable"],
                          "ci_green": False,
                          "cancel_authorized": False,
                          "price": None}))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "valid" else 1


if __name__ == "__main__":
    sys.exit(main())
