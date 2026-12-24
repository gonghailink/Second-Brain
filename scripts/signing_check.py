#!/usr/bin/env python3
"""CI 制品签名声明校验（图纸行:CI，只本地）。

与 attestation_check（构建证明）、sbom_check（物料清单）、
oidc_check（身份令牌）、artifact_check（制品登记）分工：本件
专管 signing 面——发布制品有没有真签名、签了有没有在 CI 里
真验签、未签名制品有没有藏、签名率/验签率派生复算有没有
自己说了算、长寿命私钥签名/跳过验签有没有开、签名钥匙
剩余有效期够不够、观察陈旧。signing 声明对版 != 制品真
已签名 != CI 全绿 != 已授权 cancel，永不联网。合成永不计，
凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "release.yml",
  "entries": [{"target": "second-brain", "kind": "release",
               "method": "cosign",
               "artifacts_total": 10, "artifacts_signed": 10,
               "artifacts_verified": 10,
               "declared_signed_rate_pct": 100.0,
               "declared_verified_rate_pct": 100.0,
               "max_unsigned": 0,
               "min_verified_rate_pct": 100,
               "baseline_min_verified_rate_pct": 100,
               "long_lived_key_used": false,
               "verify_skipped": false,
               "key_days_remaining": 90,
               "min_key_days_remaining": 30,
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
                     "signing_key", "signing_token", "authorization",
                     "access_key", "session_token", "private_key",
                     "keystore_password", "certificate_password"}
KINDS = {"artifact", "container_image", "release", "package",
         "commit", "tag"}
METHODS = {"cosign", "sigstore", "gpg", "minisign", "notary",
           "apple_codesign", "authenticode", "jarsigner",
           "ssh_signing", "slsa"}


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
        target = e.get("target")
        if not isinstance(target, str) or not target.strip():
            errors.append(p + "_target_invalid")
        elif target in seen:
            errors.append(p + "_target_duplicate")
        else:
            seen.add(target)
        if e.get("kind") not in KINDS:
            errors.append(p + "_kind_not_whitelisted")
        if e.get("method") not in METHODS:
            errors.append(p + "_method_not_whitelisted")
        counts = {}
        counts_ok = True
        for name in ("artifacts_total", "artifacts_signed",
                     "artifacts_verified"):
            val = e.get(name)
            counts[name] = val
            if not _int(val) or val < 0:
                errors.append(p + "_" + name + "_invalid")
                counts_ok = False
        if _int(counts["artifacts_total"]) and counts["artifacts_total"] == 0:
            errors.append(p + "_artifacts_total_zero")
            counts_ok = False
        entry_over = False
        if counts_ok:
            total = counts["artifacts_total"]
            signed = counts["artifacts_signed"]
            verified = counts["artifacts_verified"]
            # 一致性闸：已签不许超总数、已验不许超已签，
            # 没签的冒充验过判错。
            if signed > total:
                errors.append(p + "_signed_exceeds_total")
            if verified > signed:
                errors.append(p + "_verified_exceeds_signed")
            # 双派生复算：签名率与验签率不许自己说了算；
            # 零签名时验签率恒为 0。
            rate = signed * 100.0 / total
            declared = e.get("declared_signed_rate_pct")
            if not _num(declared) or abs(declared - rate) > 0.01:
                errors.append(p + "_declared_signed_rate_mismatch")
            vrate = verified * 100.0 / signed if signed else 0.0
            declared_v = e.get("declared_verified_rate_pct")
            if not _num(declared_v) or abs(declared_v - vrate) > 0.01:
                errors.append(p + "_declared_verified_rate_mismatch")
            # 未签名零容忍闸（本面独有）：发布制品未签名上限
            # 只许为零，放宽 pending 太松；未签超上限计 over。
            max_unsigned = e.get("max_unsigned")
            if not _int(max_unsigned) or max_unsigned < 0:
                errors.append(p + "_max_unsigned_invalid")
            else:
                if max_unsigned > 0:
                    pending.append(p + "_max_unsigned_too_lax")
                if total - signed > max_unsigned:
                    entry_over = True
                    pending.append(p + "_unsigned_artifacts_present")
            # 验签率下限闸：签了不验等于没签，验签率低于
            # 下限计 over，恰等于下限算过；下限 <90 pending
            # 太松，棘轮只许调高（较 baseline 降低 pending）。
            min_vrate = e.get("min_verified_rate_pct")
            if not _num(min_vrate) or min_vrate < 0 or min_vrate > 100:
                errors.append(p + "_min_verified_rate_pct_invalid")
            else:
                if min_vrate < 90:
                    pending.append(p + "_min_verified_rate_too_lax")
                baseline = e.get("baseline_min_verified_rate_pct")
                if baseline is not None:
                    if not _num(baseline) or baseline < 0 or baseline > 100:
                        errors.append(
                            p + "_baseline_min_verified_rate_invalid")
                    elif min_vrate < baseline:
                        pending.append(
                            p + "_min_verified_rate_loosened_ratchet_broken")
                if signed and vrate < min_vrate:
                    entry_over = True
                    pending.append(p + "_verified_rate_below_min")
        # 长寿命私钥闸（本面独有）：长寿命私钥泄漏即全线
        # 冒充，只许无钥匙短时证书/OIDC 签名，开着计 over。
        long_lived = e.get("long_lived_key_used")
        if not isinstance(long_lived, bool):
            errors.append(p + "_long_lived_key_used_invalid")
        elif long_lived:
            pending.append(p + "_long_lived_key_used")
            entry_over = True
        # 跳过验签闸（本面独有）：verify_skipped 开着等于
        # 签名只做样子，pending 点名且计 over。
        skipped = e.get("verify_skipped")
        if not isinstance(skipped, bool):
            errors.append(p + "_verify_skipped_invalid")
        elif skipped:
            pending.append(p + "_verify_skipped_enabled")
            entry_over = True
        # 钥匙有效期闸：剩余天数低于下限计 over（过期钥匙
        # 签的制品验不过），恰等于下限算过；下限 <7 天
        # pending 太松。
        days = e.get("key_days_remaining")
        min_days = e.get("min_key_days_remaining")
        if not _num(days) or days < 0:
            errors.append(p + "_key_days_remaining_invalid")
        elif not _num(min_days) or min_days < 0:
            errors.append(p + "_min_key_days_remaining_invalid")
        else:
            if min_days < 7:
                pending.append(p + "_min_key_days_too_lax")
            if days < min_days:
                entry_over = True
                pending.append(p + "_key_days_below_min")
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
