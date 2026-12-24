#!/usr/bin/env python3
"""备份操作审计链校验（图纸行:备份，只本地只读，永不联网/删除）。

分工：verify_check 管单包复验回执，snapshot/export/migrate 各管
快照/导出/迁移对平，fresh/age 管时效；本件专管「一段时期内备份
操作审计日志本身」——事件 seq 连续、时刻不倒退、prev_event_hash
逐条链到前件、event_hash 按规范 JSON 复算，改史/删条/插条必断链；
声明件数/失败数/链头哈希须与逐条派生对平，status 须与派生一致
（无失败且里程碑齐才 clean，有失败或缺里程碑必 findings，不冒充
干净）。删旧包/解密是保留域动作：审计中出现 delete_executed /
decrypt_executed 必须带 approval_ref 且执行者为 deeprhys-chair，
否则判未授权；审计者不得同时是事件执行者（自审判错）。审计链
完整 != 已同步 != 已解密 != 翻证（真数仍 0/4，price=null）；
synthetic 永不计真，空审计明报无实物，明文在场/源未保留判错，
凭证形态字段递归拒绝只报字段名不回显。
退出码 0 审计干净 / 1 无效·有发现·合成·空 / 2 读不了。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
AUDIT_VERSION = 1
AUDIT_KIND = "backup-audit-trail"
ACTORS = ("backup-handler", "gateway", "deeprhys-chair",
          "system-scheduler")
ACTIONS = ("schedule_fired", "package_created", "manifest_written",
           "sync_started", "sync_readback", "verify_completed",
           "retention_evaluated", "delete_executed", "decrypt_executed",
           "restore_tested")
MILESTONES = ("schedule_fired", "package_created", "manifest_written",
              "sync_readback")
RESERVED_ACTIONS = ("delete_executed", "decrypt_executed")
OUTCOMES = ("ok", "failed", "skipped")
REQUIRED_KEYS = {"audit_version", "kind", "audit_id", "status",
                 "period_start", "period_end", "auditor", "synthetic",
                 "events", "declared_event_count",
                 "declared_failure_count", "declared_head_hash",
                 "plaintext_present", "source_retained"}
EVENT_KEYS = {"seq", "at", "actor", "action", "outcome", "subject",
              "evidence_sha256", "approval_ref", "prev_event_hash",
              "event_hash"}
GENESIS = "0" * 64
MAX_EVENTS = 10000
MAX_LABEL_CHARS = 200
CREDENTIAL_HINTS = ("passphrase", "password", "secret", "token",
                    "credential", "private_key", "api_key")
_SHA_RE = re.compile(r"^[0-9a-f]{64}$")
_ID_RE = re.compile(r"^backup-audit-\d{4}-\d{2}-\d{2}-[0-9a-z]{4,32}$")
_APPROVAL_RE = re.compile(r"^approval-[0-9a-z][0-9a-z-]{3,63}$")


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


def event_digest(event):
    """事件哈希：规范 JSON（去 event_hash 本身）sha256。"""
    body = {k: v for k, v in event.items() if k != "event_hash"}
    raw = json.dumps(body, ensure_ascii=False, sort_keys=True,
                     separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def check(receipt, as_of=None, future_tolerance_minutes=5,
          require_milestones=True):
    """receipt 为审计日志 dict；require_milestones 时 clean 须含
    schedule/package/manifest/sync_readback 四里程碑且首现顺序不乱。"""
    if not isinstance(future_tolerance_minutes, (int, float)) \
            or isinstance(future_tolerance_minutes, bool) \
            or future_tolerance_minutes < 0:
        raise ValueError("future_tolerance_minutes 须为非负数")
    if as_of is not None and as_of.tzinfo is None:
        raise ValueError("as_of 须带时区")
    base = {"ok": False, "verdict": "invalid", "issues": [],
            "audit_id": None, "status": None, "event_count": 0,
            "failure_count": 0, "head_hash": None,
            "missing_milestones": list(MILESTONES),
            "flips_true_number": False, "true": "0/4", "price": None}
    if not isinstance(receipt, dict) or not receipt:
        base["issues"] = ["无审计日志实物，操作史无从判定，不冒充干净"]
        base["verdict"] = "incomplete"
        return base
    errors = []
    for field in _credential_fields(receipt):
        errors.append(f"含凭证形态字段: {field}（不回显值）")
    extra = sorted(set(receipt) - REQUIRED_KEYS)
    missing_keys = sorted(REQUIRED_KEYS - set(receipt))
    if extra:
        errors.append(f"多出字段: {extra}")
    if missing_keys:
        errors.append(f"缺字段: {missing_keys}")
    if receipt.get("audit_version") != AUDIT_VERSION:
        errors.append(f"audit_version 须为 {AUDIT_VERSION}")
    if receipt.get("kind") != AUDIT_KIND:
        errors.append(f"kind 须为 {AUDIT_KIND}")
    audit_id = receipt.get("audit_id")
    if not isinstance(audit_id, str) or not _ID_RE.match(audit_id):
        errors.append("audit_id 须为 backup-audit-<日期>-<4~32位小写标识>")
    else:
        base["audit_id"] = audit_id
    period_start = _parse_dt(receipt.get("period_start"))
    period_end = _parse_dt(receipt.get("period_end"))
    if period_start is None:
        errors.append("period_start 须带时区 ISO 时刻")
    if period_end is None:
        errors.append("period_end 须带时区 ISO 时刻")
    if period_start and period_end and period_end <= period_start:
        errors.append("period_end 须晚于 period_start，空周期不冒充审计")
    if as_of is not None and period_end and period_end > as_of + timedelta(
            minutes=future_tolerance_minutes):
        errors.append("period_end 晚于 as_of+容差，未来审计/时钟错位停手")
    if isinstance(audit_id, str) and _ID_RE.match(audit_id) and period_end:
        id_date = audit_id[len("backup-audit-"):][:10]
        end_date = period_end.astimezone(CST).date().isoformat()
        if id_date != end_date:
            errors.append(f"audit_id 日期 {id_date} 与 period_end 的 "
                          f"CST 日期 {end_date} 不对平，疑拼凑日志")
    auditor = receipt.get("auditor")
    if not isinstance(auditor, str) or not auditor.strip() \
            or len(auditor) > MAX_LABEL_CHARS:
        errors.append(f"auditor 须为 1~{MAX_LABEL_CHARS} 字非空标签")
        auditor = None
    else:
        auditor = auditor.strip()
    synthetic = receipt.get("synthetic")
    if synthetic is not False:
        errors.append("synthetic 须逐字声明 false，合成日志永不计真")
    if receipt.get("plaintext_present") is not False:
        errors.append("plaintext_present 须逐字 false，明文在场判错")
    if receipt.get("source_retained") is not True:
        errors.append("source_retained 须逐字 true，源未保留判错")
    events = receipt.get("events")
    if not isinstance(events, list) or not events:
        errors.append("events 须为非空数组，无事件不冒充审计")
        events = []
    if len(events) > MAX_EVENTS:
        errors.append(f"events 超上限 {MAX_EVENTS} 条，停手查日志")
    base["event_count"] = len(events)
    failures = 0
    prev_hash = GENESIS
    prev_at = None
    actors_seen = set()
    first_seen = {}
    for i, ev in enumerate(events):
        where = f"events[{i}]"
        if not isinstance(ev, dict):
            errors.append(f"{where} 非对象")
            continue
        eextra = sorted(set(ev) - EVENT_KEYS)
        emissing = sorted(EVENT_KEYS - set(ev))
        if eextra:
            errors.append(f"{where} 多出字段: {eextra}")
        if emissing:
            errors.append(f"{where} 缺字段: {emissing}")
        if ev.get("seq") != i + 1:
            errors.append(f"{where} seq={ev.get('seq')!r} 须为 {i + 1}，"
                          "缺号/重号疑删条改史")
        at = _parse_dt(ev.get("at"))
        if at is None:
            errors.append(f"{where} at 须带时区 ISO 时刻")
        else:
            if prev_at is not None and at < prev_at:
                errors.append(f"{where} at 早于前件，审计时序倒置停手")
            if period_start and at < period_start:
                errors.append(f"{where} at 早于 period_start，周期外事件混入")
            if period_end and at > period_end:
                errors.append(f"{where} at 晚于 period_end，周期外事件混入")
            prev_at = at
        actor = ev.get("actor")
        if actor not in ACTORS:
            errors.append(f"{where} 未知 actor: {actor!r}")
        else:
            actors_seen.add(actor)
        action = ev.get("action")
        if action not in ACTIONS:
            errors.append(f"{where} 未知 action: {action!r}")
        elif action not in first_seen:
            first_seen[action] = i
        outcome = ev.get("outcome")
        if outcome not in OUTCOMES:
            errors.append(f"{where} 未知 outcome: {outcome!r}")
        elif outcome == "failed":
            failures += 1
        subject = ev.get("subject")
        if not isinstance(subject, str) or not subject.strip() \
                or len(subject) > MAX_LABEL_CHARS \
                or subject.startswith("/") or ".." in subject.split("/"):
            errors.append(f"{where} subject 须为相对标识且不含 ..")
        evidence = ev.get("evidence_sha256")
        if not isinstance(evidence, str) or not _SHA_RE.match(evidence):
            errors.append(f"{where} evidence_sha256 须为 64 位小写十六进制")
        approval = ev.get("approval_ref")
        if action in RESERVED_ACTIONS:
            if actor != "deeprhys-chair":
                errors.append(f"{where} {action} 执行者须为 deeprhys-chair，"
                              "保留域动作他人执行判未授权")
            if not isinstance(approval, str) \
                    or not _APPROVAL_RE.match(approval):
                errors.append(f"{where} {action} 须带 approval_ref，"
                              "无批准删/解密判未授权")
        elif approval is not None and (
                not isinstance(approval, str)
                or not _APPROVAL_RE.match(approval)):
            errors.append(f"{where} approval_ref 形态须为 approval-<标识> 或 null")
        if ev.get("prev_event_hash") != prev_hash:
            errors.append(f"{where} prev_event_hash 未链到前件，"
                          "删条/插条/改史断链停手")
        ev_hash = ev.get("event_hash")
        if not isinstance(ev_hash, str) or not _SHA_RE.match(ev_hash):
            errors.append(f"{where} event_hash 须为 64 位小写十六进制")
        elif set(ev) == EVENT_KEYS and event_digest(ev) != ev_hash:
            errors.append(f"{where} event_hash 复算不一致，事件被改停手")
        prev_hash = ev_hash if isinstance(ev_hash, str) else prev_hash
    base["failure_count"] = failures
    base["head_hash"] = prev_hash if events else None
    if auditor is not None and auditor in actors_seen:
        errors.append(f"auditor={auditor} 同时是事件执行者，自审判错")
    missing_milestones = [m for m in MILESTONES if m not in first_seen]
    base["missing_milestones"] = missing_milestones
    seen_order = [first_seen[m] for m in MILESTONES if m in first_seen]
    if seen_order != sorted(seen_order):
        errors.append("里程碑首现顺序错乱（schedule→package→manifest→"
                      "sync_readback），疑拼凑日志")
    if receipt.get("declared_event_count") != len(events):
        errors.append(f"declared_event_count="
                      f"{receipt.get('declared_event_count')!r} 与事件数 "
                      f"{len(events)} 不对平")
    if receipt.get("declared_failure_count") != failures:
        errors.append(f"declared_failure_count="
                      f"{receipt.get('declared_failure_count')!r} 与派生失败数 "
                      f"{failures} 不对平")
    if events and receipt.get("declared_head_hash") != prev_hash:
        errors.append("declared_head_hash 与链头 event_hash 不对平，"
                      "日志尾被截/被续停手")
    derived_status = "clean" if failures == 0 and (
        not require_milestones or not missing_milestones) else "findings"
    status = receipt.get("status")
    base["status"] = status if isinstance(status, str) else None
    if status != derived_status:
        errors.append(f"status={status!r} 与派生 {derived_status} 不一致，"
                      "有失败/缺里程碑不冒充干净")
    if errors:
        base["issues"] = errors
        base["verdict"] = "synthetic_not_counted" if synthetic is True \
            else "invalid"
        return base
    if derived_status == "findings":
        base["verdict"] = "audit_findings"
        base["issues"] = [f"审计有发现: 失败 {failures} 条，"
                           f"缺里程碑 {missing_milestones}"]
        return base
    base["ok"] = True
    base["verdict"] = "audit_clean"
    return base


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份操作审计链只读校验")
    ap.add_argument("receipt", nargs="?",
                    help="审计日志 JSON 路径，- 为 stdin；缺省报无实物")
    ap.add_argument("--as-of", help="判定时刻 ISO 带时区，默认现在")
    ap.add_argument("--no-require-milestones", action="store_true",
                    help="不要求四里程碑齐（短周期审计）")
    a = ap.parse_args(argv)
    try:
        as_of = _parse_dt(a.as_of) if a.as_of else datetime.now(CST)
        if as_of is None:
            raise ValueError("--as-of 须带时区 ISO 时刻")
        if not a.receipt:
            r = check(None, as_of=as_of)
            print(json.dumps(r, ensure_ascii=False))
            return 1
        raw = sys.stdin.read() if a.receipt == "-" else \
            open(a.receipt, encoding="utf-8").read()
        r = check(json.loads(raw), as_of=as_of,
                  require_milestones=not a.no_require_milestones)
    except (OSError, ValueError) as e:
        print(f"READ_ERROR {e}")
        return 2
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
