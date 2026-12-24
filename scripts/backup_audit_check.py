#!/usr/bin/env python3
"""备份审计报告校验（图纸行:备份，只本地只读，永不联网/删除/解密）。

分工：audit_check 管审计链本身（seq/prev_hash/event_hash 链式完整），
backup_review_check 管周期复核，backup_verdict_check 管四证判定；本件
专管「审计报告结论与发现处置」——结论由逐条发现派生不听声明：无发现
才 clean，有未关发现必 findings_open，发现全关/认账才 findings_closed，
有发现冒充干净、未关 blocker/major 认账放行全拒绝；每条发现须证据
哈希+责任席+到期日，关闭/认账须处置哈希，未关不许带处置哈希冒充已办；
审计者不得自关自己负责的发现（自审自处置拒绝）；声明计数逐条对派生、
report_hash 规范 JSON 复算防改口；可选 --trail 与 audit_check 互证
（trail_id/链头/期间/审计者对平，链有发现报告不得 clean）。审计报告
对平 != 已备份 != 可恢复 != 翻证（真数仍 0/4，price=null）；
synthetic 永不计真，空报告明报 no_audit，凭证形态字段递归拒绝只报
字段名不回显。
退出码 0 报告对平且无未关发现 / 1 无效·未关·过期·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

import audit_check

CST = timezone(timedelta(hours=8))
REPORT_VERSION = 1
REPORT_KIND = "backup-audit-report"
AUDITORS = ("sentinel", "deeprhys-chair", "liudi-seat")
OWNERS = ("backup-handler", "gateway", "deeprhys-chair", "liudi-seat",
          "system-scheduler")
CATEGORIES = ("chain_break", "missing_milestone", "unauthorized_reserved",
              "failure_unhandled", "stale_backup", "plaintext_risk",
              "retention_risk")
SEVERITIES = ("blocker", "major", "minor", "note")
STATUSES = ("open", "closed", "accepted_risk")
CONCLUSIONS = ("clean", "findings_open", "findings_closed")
REQUIRED_KEYS = {"report_version", "kind", "report_id", "trail_id",
                 "trail_head_hash", "auditor", "audited_at",
                 "period_start", "period_end", "conclusion", "findings",
                 "declared_finding_count", "declared_open_count",
                 "declared_open_blocker_count", "claim_clean",
                 "synthetic", "price", "report_hash"}
FINDING_KEYS = {"finding_id", "category", "severity", "status",
                "evidence_sha256", "owner", "due_at", "resolution_sha256"}
CREDENTIAL_HINTS = ("passphrase", "password", "secret", "token",
                    "credential", "private_key", "api_key")
_SHA_RE = re.compile(r"^[0-9a-f]{64}$")
_REPORT_RE = re.compile(r"^backup-audit-report-\d{4}-\d{2}-\d{2}-[0-9a-z]{4,32}$")
_TRAIL_RE = re.compile(r"^backup-audit-\d{4}-\d{2}-\d{2}-[0-9a-z]{4,32}$")
_FINDING_RE = re.compile(r"^finding-[0-9a-z][0-9a-z-]{2,63}$")
MAX_FINDINGS = 1000
STALE_DAYS = 30


def _parse_dt(text):
    if not isinstance(text, str):
        return None
    try:
        dt = datetime.fromisoformat(text.replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo is not None else None


def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def _credential_fields(obj, path=""):
    found = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            p = f"{path}.{k}" if path else str(k)
            if any(h in str(k).lower() for h in CREDENTIAL_HINTS):
                found.append(p)
            found += _credential_fields(v, p)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            found += _credential_fields(v, f"{path}[{i}]")
    return found


def report_digest(report):
    body = {k: v for k, v in report.items() if k != "report_hash"}
    canon = json.dumps(body, ensure_ascii=False, sort_keys=True,
                       separators=(",", ":"))
    return hashlib.sha256(canon.encode()).hexdigest()


def _result(ok, verdict, issues, findings=0, open_count=0):
    return {"ok": ok, "verdict": verdict, "issues": issues,
            "findings": findings, "open_findings": open_count,
            "true": "0/4", "price": None, "flips_true_number": False,
            "restorable": False}


def check(report, trail=None, as_of=None, future_tolerance_minutes=5):
    as_of = as_of or datetime.now(CST)
    if report is None:
        return _result(False, "no_audit", ["无审计报告登记：no_audit"])
    if not isinstance(report, dict):
        return _result(False, "invalid", ["报告不是对象"])
    issues = []
    creds = _credential_fields(report)
    if creds:
        issues.append("凭证形态字段拒绝（只报字段名）：" + ",".join(creds))
    keys = set(report)
    if keys != REQUIRED_KEYS:
        issues.append(f"字段集不符：缺{sorted(REQUIRED_KEYS-keys)}"
                      f"多{sorted(keys-REQUIRED_KEYS)}")
    if report.get("report_version") != REPORT_VERSION:
        issues.append("report_version 须为 1")
    if report.get("kind") != REPORT_KIND:
        issues.append(f"kind 须为 {REPORT_KIND}")
    if not _REPORT_RE.match(str(report.get("report_id", ""))):
        issues.append("report_id 形态不符")
    if not _TRAIL_RE.match(str(report.get("trail_id", ""))):
        issues.append("trail_id 形态不符")
    if not _SHA_RE.match(str(report.get("trail_head_hash", ""))):
        issues.append("trail_head_hash 须为 sha256")
    auditor = report.get("auditor")
    if auditor not in AUDITORS:
        issues.append("auditor 不在允许席位")
    if report.get("synthetic") is not False:
        issues.append("synthetic 报告永不计真")
    if report.get("price") is not None:
        issues.append("price 须为 null，不冒充可售")
    start = _parse_dt(report.get("period_start"))
    end = _parse_dt(report.get("period_end"))
    audited = _parse_dt(report.get("audited_at"))
    if not start or not end or not audited:
        issues.append("period_start/period_end/audited_at 须带时区时刻")
    else:
        if end <= start:
            issues.append("审计期间须 end>start")
        if audited < end:
            issues.append("audited_at 不得早于期间结束（未审完先报）")
        if audited > as_of + timedelta(minutes=future_tolerance_minutes):
            issues.append("audited_at 在未来")
        if as_of - audited > timedelta(days=STALE_DAYS):
            issues.append("stale_audit：审计报告超 30 天不冒充现行")

    findings = report.get("findings")
    if not isinstance(findings, list):
        issues.append("findings 须为列表")
        findings = []
    if len(findings) > MAX_FINDINGS:
        issues.append("findings 超上限")
    seen_ids, seen_evidence = set(), set()
    open_count = open_blockers = 0
    for i, f in enumerate(findings):
        tag = f"findings[{i}]"
        if not isinstance(f, dict) or set(f) != FINDING_KEYS:
            issues.append(f"{tag} 字段集不符")
            continue
        fid = f.get("finding_id")
        if not _FINDING_RE.match(str(fid or "")):
            issues.append(f"{tag} finding_id 形态不符")
        elif fid in seen_ids:
            issues.append(f"{tag} finding_id 重复")
        seen_ids.add(fid)
        if f.get("category") not in CATEGORIES:
            issues.append(f"{tag} category 不在册")
        sev, status = f.get("severity"), f.get("status")
        if sev not in SEVERITIES:
            issues.append(f"{tag} severity 不在册")
        if status not in STATUSES:
            issues.append(f"{tag} status 不在册")
        ev = f.get("evidence_sha256")
        if not _SHA_RE.match(str(ev or "")):
            issues.append(f"{tag} evidence_sha256 须为 sha256")
        elif ev in seen_evidence:
            issues.append(f"{tag} 证据哈希复用冒充多条发现")
        seen_evidence.add(ev)
        if ev == report.get("trail_head_hash"):
            issues.append(f"{tag} 证据不得等于链头哈希冒充")
        owner = f.get("owner")
        if owner not in OWNERS:
            issues.append(f"{tag} owner 不在允许席位")
        due = _parse_dt(f.get("due_at"))
        if not due:
            issues.append(f"{tag} due_at 须带时区时刻")
        elif audited and status == "open" and due <= audited:
            issues.append(f"{tag} 未关发现到期日须在审计后（不许无期/已过期悬空）")
        res = f.get("resolution_sha256")
        if status == "open":
            open_count += 1
            if sev == "blocker":
                open_blockers += 1
            if res is not None:
                issues.append(f"{tag} 未关发现不许带处置哈希冒充已办")
        elif status in ("closed", "accepted_risk"):
            if not _SHA_RE.match(str(res or "")):
                issues.append(f"{tag} 关闭/认账须带处置哈希")
            elif res == ev:
                issues.append(f"{tag} 处置哈希不得等于证据哈希冒充")
            if status == "accepted_risk" and sev in ("blocker", "major"):
                issues.append(f"{tag} blocker/major 不许认账放行")
            if owner == auditor:
                issues.append(f"{tag} 审计者不得自关自己负责的发现")

    if not findings:
        derived = "clean"
    elif open_count:
        derived = "findings_open"
    else:
        derived = "findings_closed"
    if report.get("conclusion") not in CONCLUSIONS:
        issues.append("conclusion 不在册")
    elif report.get("conclusion") != derived:
        issues.append(f"conclusion 与逐条派生不符：声明"
                      f"{report.get('conclusion')} 派生{derived}")
    if report.get("claim_clean") is not (derived == "clean"):
        issues.append("claim_clean 须与派生 clean 咬合（有发现不许宣称干净）")
    for field, want in (("declared_finding_count", len(findings)),
                        ("declared_open_count", open_count),
                        ("declared_open_blocker_count", open_blockers)):
        if not _is_int(report.get(field)) or report.get(field) != want:
            issues.append(f"{field} 与派生不符：声明{report.get(field)} 派生{want}")
    if report.get("report_hash") != report_digest(report):
        issues.append("report_hash 复算不一致（报告后改口）")

    if trail is not None:
        t = audit_check.check(trail, as_of=as_of)
        if trail.get("audit_id") != report.get("trail_id"):
            issues.append("trail_id 与审计链 audit_id 漂移")
        if trail.get("declared_head_hash") != report.get("trail_head_hash"):
            issues.append("trail_head_hash 与审计链链头漂移")
        if trail.get("period_start") != report.get("period_start") or \
                trail.get("period_end") != report.get("period_end"):
            issues.append("审计期间与审计链漂移")
        if trail.get("auditor") != auditor:
            issues.append("auditor 与审计链漂移")
        if trail.get("status") == "findings" and derived == "clean":
            issues.append("审计链有发现，报告不得 clean")
        if trail.get("status") == "clean" and findings:
            issues.append("审计链干净却登记发现，须先对平链与报告")
        if not t["ok"] and trail.get("status") == "clean":
            issues.append("审计链自称 clean 但链校验不过：" + ";".join(t["issues"][:3]))

    if issues:
        stale = any(i.startswith("stale_audit") for i in issues)
        return _result(False, "stale_audit" if stale and len(issues) == 1
                       else "invalid", issues, len(findings), open_count)
    if derived == "findings_open":
        return _result(False, "audit_findings_open",
                       [f"审计发现未关 {open_count} 条（blocker {open_blockers}）"],
                       len(findings), open_count)
    return _result(True, "audit_" + derived, [], len(findings), open_count)


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份审计报告校验（只读）")
    ap.add_argument("report", nargs="?", help="审计报告 JSON 路径")
    ap.add_argument("--trail", help="审计链 JSON 路径（互证）")
    ap.add_argument("--as-of", help="判定时刻 ISO")
    args = ap.parse_args(argv)
    as_of = _parse_dt(args.as_of) if args.as_of else None
    if args.as_of and not as_of:
        print(json.dumps({"ok": False, "verdict": "unreadable",
                          "issues": ["--as-of 形态不符"]}, ensure_ascii=False))
        return 2
    if not args.report:
        out = check(None, as_of=as_of)
        print(json.dumps(out, ensure_ascii=False))
        return 1
    try:
        with open(args.report, encoding="utf-8") as fh:
            report = json.load(fh)
        trail = None
        if args.trail:
            with open(args.trail, encoding="utf-8") as fh:
                trail = json.load(fh)
    except (OSError, ValueError) as exc:
        print(json.dumps({"ok": False, "verdict": "unreadable",
                          "issues": [str(exc)]}, ensure_ascii=False))
        return 2
    out = check(report, trail=trail, as_of=as_of)
    print(json.dumps(out, ensure_ascii=False))
    return 0 if out["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
