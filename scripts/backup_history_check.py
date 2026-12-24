#!/usr/bin/env python3
"""备份四证历史时间线校验（图纸行:备份，只本地只读，永不联网/删除/解密）。

分工：ledger 管四证现况总账，backup_verdict 管单次判定，
backup_review 管定期复核，audit 管审计事件；本件专管「四证
历史时间线本身」——历次判定快照按时序串成的链，防事后改口、
防挑好时段冒充全程、防缺口藏匿。历史对平 != 已翻真数 !=
可恢复：flips_true_number/restorable 恒 false，真数仍 0/4，
price=null；synthetic 永不计真，空单明报 no_history。口径：
每条 entry 恰含四证状态（pass/not_pass/blocked，复用 ledger
口径）；seq 从 1 连续、recorded_at 严格递增不许倒填；
prev_entry_hash 哈希链串联（首条 null，其后等于前条
entry_hash），删条/换序/改旧条全断链；同一 verdict_id 或
verdict_sha256 不得重复入史（一判两记拒绝）；相邻间隔超
30 天记一处缺口（gap），缺口明报 history_gaps 不冒充连续
历史；某证 pass 后退回 not_pass/blocked 记一次倒退
（regression），倒退如实登记不许抹掉，声明数须与派生对平；
最新一条超 30 天明报 stale_history；public_claim 只许最新
四证全 pass 且无缺口时为真；history_hash 规范 JSON 复算防
改口；凭证形态字段递归拒绝只报字段名不回显。可选 --ledger
与总账互证：最新快照逐证须与总账现况对平（总账换代旧历史
自动漂移判错）。退出码 0 历史连续对平且新鲜 / 1 无效·缺口·
过期·合成·空 / 2 读不了。入仓注意：落点须与 decision_check/
ledger_check 同目录或同步改 import。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

import decision_check
import ledger_check

CST = timezone(timedelta(hours=8))
HISTORY_VERSION = 1
HISTORY_KIND = "backup-four-proofs-history"
PROOFS = ledger_check.PROOFS
STATUSES = ledger_check.STATUSES
SEATS = ("deeprhys-chair", "liudi-seat", "sentinel")
MAX_GAP_DAYS = 30
MAX_LATEST_AGE_DAYS = 30
REQUIRED_KEYS = {"history_version", "kind", "history_id",
                 "compiled_at", "compiler", "entries",
                 "declared_entry_count", "declared_first_at",
                 "declared_last_at", "declared_gap_count",
                 "declared_regression_count", "public_claim",
                 "synthetic", "history_hash"}
ENTRY_KEYS = {"seq", "recorded_at", "verdict_id", "verdict_sha256",
              "statuses", "prev_entry_hash", "entry_hash"}
_ID_RE = re.compile(r"^backup-history-(\d{4}-\d{2}-\d{2})-([0-9a-z]{4,32})$")
_VERDICT_ID_RE = re.compile(
    r"^backup-verdict-(\d{4}-\d{2}-\d{2})-([0-9a-z]{4,32})$")
_SHA_RE = re.compile(r"^[0-9a-f]{64}$")


def _parse_dt(text):
    return decision_check._parse_dt(text)


def _canon_hash(obj):
    canon = json.dumps(obj, ensure_ascii=False, sort_keys=True,
                       separators=(",", ":"))
    return hashlib.sha256(canon.encode("utf-8")).hexdigest()


def entry_hash(entry):
    body = {k: v for k, v in entry.items() if k != "entry_hash"} \
        if isinstance(entry, dict) else entry
    return _canon_hash(body)


def history_hash(rec):
    body = {k: v for k, v in rec.items() if k != "history_hash"} \
        if isinstance(rec, dict) else rec
    return _canon_hash(body)


def _is_sha(v):
    return isinstance(v, str) and bool(_SHA_RE.match(v))


def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def check(rec, as_of=None, max_gap_days=MAX_GAP_DAYS,
          max_latest_age_days=MAX_LATEST_AGE_DAYS, ledger=None):
    """校验四证历史。ok=True 只算历史连续对平，不翻真数、不背书可恢复。"""
    as_of = as_of or datetime.now(CST)
    base = {"ok": False, "verdict": "invalid", "issues": [],
            "derived_entry_count": 0, "derived_gap_count": 0,
            "derived_regression_count": 0, "gaps": [],
            "regressions": [], "latest_statuses": None,
            "true_number": "0/4", "flips_true_number": False,
            "price": None, "executed": False, "restorable": False}
    if rec is None or rec == {}:
        base["verdict"] = "no_history"
        base["issues"] = ["无四证历史实物，明报无实物不冒充有历史"]
        return base
    if not isinstance(rec, dict):
        base["issues"] = ["历史须为 JSON 对象"]
        return base
    errors = []
    cred = decision_check._credential_fields(rec)
    if cred:
        errors.append(f"凭证形态字段拒绝（只报字段名）: {cred}")
    keys = set(rec)
    if keys != REQUIRED_KEYS:
        errors.append(f"字段集不对平 缺={sorted(REQUIRED_KEYS - keys)} "
                      f"多={sorted(keys - REQUIRED_KEYS)}")
    if rec.get("history_version") != HISTORY_VERSION:
        errors.append("history_version 须为 1")
    if rec.get("kind") != HISTORY_KIND:
        errors.append(f"kind 须为 {HISTORY_KIND}")
    if rec.get("synthetic") is not False:
        if rec.get("synthetic") is True:
            base["verdict"] = "synthetic"
            errors.append("synthetic 历史永不计真")
        else:
            errors.append("synthetic 须为 false")
    if rec.get("compiler") not in SEATS:
        errors.append(f"compiler 须为 {SEATS} 之一")
    compiled_at = _parse_dt(rec.get("compiled_at"))
    if compiled_at is None:
        errors.append("compiled_at 须为带时区 ISO 时刻")
    elif compiled_at > as_of:
        errors.append("compiled_at 在未来，未来编制拒绝")
    history_id = rec.get("history_id")
    m = _ID_RE.match(history_id) if isinstance(history_id, str) else None
    if m is None:
        errors.append("history_id 须为 backup-history-YYYY-MM-DD-后缀")
    elif compiled_at is not None and \
            m.group(1) != compiled_at.astimezone(CST).strftime("%Y-%m-%d"):
        errors.append("history_id 日期与 compiled_at 日期不对平")
    entries = rec.get("entries")
    if not isinstance(entries, list) or not entries:
        errors.append("entries 须为非空清单，空历史不冒充有历史")
        entries = []
    gaps, regressions = [], []
    seen_verdict_ids, seen_verdict_shas = set(), set()
    prev_dt, prev_hash, prev_statuses = None, None, None
    first_at = last_at = None
    latest_statuses = None
    for idx, entry in enumerate(entries):
        tag = f"entry[{idx}]"
        if not isinstance(entry, dict):
            errors.append(f"{tag} 须为 JSON 对象")
            continue
        if set(entry) != ENTRY_KEYS:
            errors.append(f"{tag} 字段集不对平 "
                          f"缺={sorted(ENTRY_KEYS - set(entry))} "
                          f"多={sorted(set(entry) - ENTRY_KEYS)}")
        seq = entry.get("seq")
        if not _is_int(seq) or seq != idx + 1:
            errors.append(f"{tag} seq 须从 1 连续，期望 {idx + 1} 实得 {seq!r}"
                          "（删条/换序拒绝）")
        recorded_at = _parse_dt(entry.get("recorded_at"))
        if recorded_at is None:
            errors.append(f"{tag} recorded_at 须为带时区 ISO 时刻")
        else:
            if first_at is None:
                first_at = entry.get("recorded_at")
            last_at = entry.get("recorded_at")
            if prev_dt is not None and recorded_at <= prev_dt:
                errors.append(f"{tag} recorded_at 未严格递增，倒填拒绝")
            if prev_dt is not None and \
                    recorded_at - prev_dt > timedelta(days=max_gap_days):
                gaps.append({"after_seq": idx,
                             "from": entries[idx - 1].get("recorded_at"),
                             "to": entry.get("recorded_at"),
                             "days": (recorded_at - prev_dt).days})
            if compiled_at is not None and recorded_at > compiled_at:
                errors.append(f"{tag} recorded_at 晚于 compiled_at，"
                              "未编先记拒绝")
            if recorded_at > as_of:
                errors.append(f"{tag} recorded_at 在未来拒绝")
            prev_dt = recorded_at
        verdict_id = entry.get("verdict_id")
        vm = _VERDICT_ID_RE.match(verdict_id) \
            if isinstance(verdict_id, str) else None
        if vm is None:
            errors.append(f"{tag} verdict_id 须为 "
                          "backup-verdict-YYYY-MM-DD-后缀")
        else:
            if verdict_id in seen_verdict_ids:
                errors.append(f"{tag} verdict_id 重复入史，一判两记拒绝")
            seen_verdict_ids.add(verdict_id)
            if recorded_at is not None and vm.group(1) > \
                    recorded_at.astimezone(CST).strftime("%Y-%m-%d"):
                errors.append(f"{tag} verdict_id 日期晚于 recorded_at，"
                              "未判先记拒绝")
        verdict_sha = entry.get("verdict_sha256")
        if not _is_sha(verdict_sha):
            errors.append(f"{tag} verdict_sha256 须为 64 位小写十六进制")
        elif verdict_sha in seen_verdict_shas:
            errors.append(f"{tag} verdict_sha256 重复，一判两记拒绝")
        else:
            seen_verdict_shas.add(verdict_sha)
        statuses = entry.get("statuses")
        if not isinstance(statuses, dict) or set(statuses) != set(PROOFS):
            errors.append(f"{tag} statuses 须恰含四证 {PROOFS}")
            statuses = statuses if isinstance(statuses, dict) else {}
        for proof in PROOFS:
            if proof in statuses and statuses[proof] not in STATUSES:
                errors.append(f"{tag} {proof} status 须为 {STATUSES} 之一")
        if prev_statuses is not None:
            for proof in PROOFS:
                if prev_statuses.get(proof) == "pass" and \
                        statuses.get(proof) in ("not_pass", "blocked"):
                    regressions.append(
                        {"seq": idx + 1, "proof": proof,
                         "from": "pass", "to": statuses.get(proof)})
        if set(statuses) == set(PROOFS):
            prev_statuses = statuses
            latest_statuses = statuses
        if entry.get("prev_entry_hash") != prev_hash:
            errors.append(f"{tag} prev_entry_hash 与前条 entry_hash "
                          "不对平，哈希链断裂（删条/换序/改旧条拒绝）")
        if entry.get("entry_hash") != entry_hash(entry):
            errors.append(f"{tag} entry_hash 复算不对平，入史后可能改口")
        prev_hash = entry.get("entry_hash")
    base["derived_entry_count"] = len(entries)
    base["derived_gap_count"] = len(gaps)
    base["derived_regression_count"] = len(regressions)
    base["gaps"] = gaps
    base["regressions"] = regressions
    base["latest_statuses"] = latest_statuses
    if rec.get("declared_entry_count") != len(entries):
        errors.append("declared_entry_count 与条数不对平")
    if entries and rec.get("declared_first_at") != first_at:
        errors.append("declared_first_at 与首条 recorded_at 不对平")
    if entries and rec.get("declared_last_at") != last_at:
        errors.append("declared_last_at 与末条 recorded_at 不对平")
    if rec.get("declared_gap_count") != len(gaps):
        errors.append("declared_gap_count 与派生缺口数不对平，"
                      "缺口不许藏")
    if rec.get("declared_regression_count") != len(regressions):
        errors.append("declared_regression_count 与派生倒退数不对平，"
                      "倒退不许抹")
    latest_all_pass = latest_statuses is not None and all(
        latest_statuses.get(p) == "pass" for p in PROOFS)
    if rec.get("public_claim") is True and not (latest_all_pass and not gaps):
        errors.append("public_claim 只许最新四证全 pass 且无缺口时为真")
    if rec.get("public_claim") not in (True, False):
        errors.append("public_claim 须为布尔")
    if rec.get("history_hash") != history_hash(rec):
        errors.append("history_hash 复算不对平，编制后可能改口")
    if ledger is not None:
        if not isinstance(ledger, dict):
            errors.append("互证总账须为 JSON 对象")
        else:
            current = ledger.get("declared_current")
            if not isinstance(current, dict):
                current = ledger_check.derive_current(
                    ledger.get("entries") or [])
            if latest_statuses is not None and current != latest_statuses:
                errors.append("最新快照与总账现况漂移（总账换代旧历史"
                              "自动失效）")
    if errors:
        base["issues"] = errors
        return base
    last_dt = _parse_dt(last_at)
    if last_dt is not None and \
            as_of - last_dt > timedelta(days=max_latest_age_days):
        base["verdict"] = "stale_history"
        base["issues"] = [f"最新快照已超 {max_latest_age_days} 天，"
                          "明报过期不冒充现行历史"]
        return base
    if gaps:
        base["verdict"] = "history_gaps"
        base["issues"] = [f"历史有 {len(gaps)} 处超 {max_gap_days} 天"
                          "缺口，明报不冒充连续历史"]
        return base
    base["ok"] = True
    base["verdict"] = "continuous"
    return base


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="备份四证历史时间线校验（只读，永不翻真数）")
    ap.add_argument("path", nargs="?", help="历史 JSON 路径，缺省干跑")
    ap.add_argument("--ledger", help="总账 JSON 路径，互证用")
    ap.add_argument("--as-of", help="判定时刻 ISO，缺省现在")
    args = ap.parse_args(argv)
    as_of = _parse_dt(args.as_of) if args.as_of else None
    if args.as_of and as_of is None:
        print(json.dumps({"ok": False, "verdict": "unreadable",
                          "issues": ["--as-of 须为带时区 ISO 时刻"]},
                         ensure_ascii=False))
        return 2
    if not args.path:
        print(json.dumps(check(None, as_of=as_of), ensure_ascii=False))
        return 1
    try:
        with open(args.path, encoding="utf-8") as fh:
            rec = json.load(fh)
        ledger = None
        if args.ledger:
            with open(args.ledger, encoding="utf-8") as fh:
                ledger = json.load(fh)
    except (OSError, ValueError) as exc:
        print(json.dumps({"ok": False, "verdict": "unreadable",
                          "issues": [f"读不了: {exc.__class__.__name__}"]},
                         ensure_ascii=False))
        return 2
    result = check(rec, as_of=as_of, ledger=ledger)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
