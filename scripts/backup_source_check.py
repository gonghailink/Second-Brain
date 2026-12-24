#!/usr/bin/env python3
"""备份来源登记校验（图纸行:备份，只本地只读，永不联网/删除/解密）。

分工：manifest 管备份包清单，snapshot 管快照本身，archive 管归档件，
evidence 管支撑四证的证据索引，ledger 管四证总账；本件专管「备份
到底覆盖哪些来源」——来源登记表本身：每件来源的类别、位置引用、
纳入/排除、关键度、快照方式、最近捕获、内容哈希与恢复顺序。
完整覆盖须六类来源（大脑库/网关库/代码仓/技能仓/配置登记/协同账本）
每类至少一件已纳入；关键来源不许排除，排除须理由+批准人且不得带
内容哈希冒充已备；已纳入须哈希+字节+捕获时刻，捕获超 7 天（可调）
明报 stale_source 不冒充新鲜；恢复顺序唯一、依赖须在册且排在前面
（先恢复被依赖者），成环/依赖未登记者拒绝；同一 source_id 或同一
location_ref 重复登记拒绝（一源两登冒充两源）。来源齐全 != 已备份
!= 可恢复：flips_true_number 恒 false，真数仍 0/4，price=null；
synthetic 永不计真，空表明报无实物。registry_hash 规范 JSON 复算
防登记后改口；凭证形态字段递归拒绝只报字段名不回显（来源位置只
登记引用，永不登记凭证值）。退出码 0 覆盖完整且新鲜 / 1 无效·
不完整·过期·合成·空 / 2 读不了。
入仓注意：落点须与 ledger_check/decision_check 同目录或同步改 import。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

import decision_check

CST = timezone(timedelta(hours=8))
SOURCE_VERSION = 1
SOURCE_KIND = "backup-source-registry"
CATEGORIES = ("brain_db", "gateway_db", "code_repo", "skill_repo",
              "config_registry", "ledger")
INCLUSIONS = ("included", "excluded")
CRITICALITIES = ("critical", "important", "optional")
METHODS = ("db_export", "git_mirror", "file_snapshot", "api_export",
           "manual_register")
REGISTRARS = ("deeprhys-chair", "liudi-seat", "sentinel")
MAX_SOURCE_BYTES = 100 * 1024 ** 3
REQUIRED_KEYS = {"source_version", "kind", "registry_id", "compiled_at",
                 "compiler", "sources", "declared_source_count",
                 "declared_included_count", "declared_categories_covered",
                 "synthetic", "registry_hash"}
ITEM_KEYS = {"source_id", "category", "location_ref", "inclusion",
             "exclusion_reason", "exclusion_approver", "criticality",
             "snapshot_method", "last_captured_at", "content_sha256",
             "bytes", "restore_order", "depends_on"}
_ID_RE = re.compile(r"^backup-source-([0-9a-z][0-9a-z-]{2,63})$")
_REG_RE = re.compile(r"^backup-sources-(\d{4}-\d{2}-\d{2})-([0-9a-z]{4,32})$")
_SHA_RE = re.compile(r"^[0-9a-f]{64}$")
_LOC_RE = re.compile(r"^(https://[^\s]+|repo:[0-9A-Za-z_.-]+/[0-9A-Za-z_.-]+"
                     r"|db:[0-9a-z][0-9a-z-]{1,63})$")
_PLACEHOLDERS = ("", "tbd", "todo", "none", "n/a", "待定", "无")


def _parse_dt(text):
    return decision_check._parse_dt(text)


def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def registry_hash(rec):
    body = {k: v for k, v in rec.items() if k != "registry_hash"} \
        if isinstance(rec, dict) else rec
    canon = json.dumps(body, ensure_ascii=False, sort_keys=True,
                       separators=(",", ":"))
    return hashlib.sha256(canon.encode("utf-8")).hexdigest()


def derive(sources):
    included = [s for s in sources if isinstance(s, dict)
                and s.get("inclusion") == "included"]
    covered = sorted({s["category"] for s in included
                      if s.get("category") in CATEGORIES})
    return included, covered


def check(rec, as_of=None, max_age_days=7):
    """校验备份来源登记。ok=True 只算覆盖完整对平，不翻真数。"""
    as_of = as_of or datetime.now(CST)
    base = {"ok": False, "verdict": "invalid", "issues": [],
            "derived_source_count": 0, "derived_included_count": 0,
            "derived_categories_covered": [],
            "missing_categories": list(CATEGORIES),
            "true_number": "0/4", "flips_true_number": False,
            "price": None, "executed": False}
    if rec is None or rec == {}:
        base["verdict"] = "no_sources"
        base["issues"] = ["无备份来源登记实物，明报无实物不冒充已覆盖"]
        return base
    if not isinstance(rec, dict):
        base["issues"] = ["来源登记须为 JSON 对象"]
        return base
    errors = []
    cred = decision_check._credential_fields(rec)
    if cred:
        errors.append(f"凭证形态字段拒绝（只报字段名）: {cred}")
    keys = set(rec)
    if keys != REQUIRED_KEYS:
        errors.append(f"字段集不对平 缺={sorted(REQUIRED_KEYS - keys)} "
                      f"多={sorted(keys - REQUIRED_KEYS)}")
    if rec.get("source_version") != SOURCE_VERSION:
        errors.append("source_version 须为 1")
    if rec.get("kind") != SOURCE_KIND:
        errors.append(f"kind 须为 {SOURCE_KIND}")
    if rec.get("synthetic") is not False:
        if rec.get("synthetic") is True:
            base["verdict"] = "synthetic"
            errors.append("synthetic 来源登记永不计真")
        else:
            errors.append("synthetic 须为 false")
    if rec.get("compiler") not in REGISTRARS:
        errors.append(f"compiler 须为 {REGISTRARS} 之一")
    compiled_at = _parse_dt(rec.get("compiled_at"))
    if compiled_at is None:
        errors.append("compiled_at 须带时区 ISO 时刻")
    elif compiled_at > as_of + timedelta(minutes=5):
        errors.append("compiled_at 在未来")
    rid = rec.get("registry_id")
    m = _REG_RE.match(rid) if isinstance(rid, str) else None
    if not m:
        errors.append("registry_id 须为 backup-sources-<日期>-<4~32位小写标识>")
    elif compiled_at is not None \
            and m.group(1) != compiled_at.astimezone(CST).date().isoformat():
        errors.append("registry_id 日期与 compiled_at 的 CST 日期不对平")
    if rec.get("registry_hash") != registry_hash(rec):
        errors.append("registry_hash 与登记规范 JSON 复算不对平（登记后改口）")
    sources = rec.get("sources")
    if not isinstance(sources, list) or not sources:
        errors.append("sources 须为非空列表")
        sources = sources if isinstance(sources, list) else []
    seen_ids, seen_locs, orders = set(), set(), {}
    latest_capture = None
    for i, s in enumerate(sources):
        tag = f"sources[{i}]"
        if not isinstance(s, dict):
            errors.append(f"{tag} 须为对象")
            continue
        if set(s) != ITEM_KEYS:
            errors.append(f"{tag} 字段集不对平 缺={sorted(ITEM_KEYS - set(s))} "
                          f"多={sorted(set(s) - ITEM_KEYS)}")
        sid = s.get("source_id")
        if not isinstance(sid, str) or not _ID_RE.match(sid):
            errors.append(f"{tag}.source_id 须为 backup-source-<小写标识>")
            sid = None
        elif sid in seen_ids:
            errors.append(f"{tag}.source_id 重复登记: {sid}")
        else:
            seen_ids.add(sid)
        if s.get("category") not in CATEGORIES:
            errors.append(f"{tag}.category 须为 {CATEGORIES} 之一")
        loc = s.get("location_ref")
        if not isinstance(loc, str) or not _LOC_RE.match(loc) \
                or "@" in loc.split("://")[-1].split("/")[0]:
            errors.append(f"{tag}.location_ref 须为 https/repo:/db: 引用"
                          "且不得带凭证")
        elif loc in seen_locs:
            errors.append(f"{tag}.location_ref 重复登记（一源两登）: {loc}")
        else:
            seen_locs.add(loc)
        if s.get("criticality") not in CRITICALITIES:
            errors.append(f"{tag}.criticality 须为 {CRITICALITIES} 之一")
        if s.get("snapshot_method") not in METHODS:
            errors.append(f"{tag}.snapshot_method 须为 {METHODS} 之一")
        order = s.get("restore_order")
        if not _is_int(order) or order < 1:
            errors.append(f"{tag}.restore_order 须为正整数")
        elif order in orders:
            errors.append(f"{tag}.restore_order 与 {orders[order]} 重复")
        elif sid:
            orders[order] = sid
        deps = s.get("depends_on")
        if not isinstance(deps, list) \
                or any(not isinstance(d, str) for d in deps) \
                or len(set(deps)) != len(deps):
            errors.append(f"{tag}.depends_on 须为无重复字符串列表")
        elif sid and sid in deps:
            errors.append(f"{tag} 不得依赖自己")
        inclusion = s.get("inclusion")
        if inclusion not in INCLUSIONS:
            errors.append(f"{tag}.inclusion 须为 {INCLUSIONS} 之一")
        elif inclusion == "excluded":
            if s.get("criticality") == "critical":
                errors.append(f"{tag} 关键来源不许排除")
            reason = s.get("exclusion_reason")
            if not isinstance(reason, str) \
                    or reason.strip().lower() in _PLACEHOLDERS:
                errors.append(f"{tag} 排除须写明真实理由")
            if s.get("exclusion_approver") not in REGISTRARS:
                errors.append(f"{tag} 排除须批准人 {REGISTRARS} 之一")
            if s.get("content_sha256") is not None \
                    or s.get("bytes") is not None \
                    or s.get("last_captured_at") is not None:
                errors.append(f"{tag} 已排除来源不得带哈希/字节/捕获时刻"
                              "冒充已备")
        else:
            if s.get("exclusion_reason") is not None \
                    or s.get("exclusion_approver") is not None:
                errors.append(f"{tag} 已纳入来源不得带排除理由/批准人")
            sha = s.get("content_sha256")
            if not isinstance(sha, str) or not _SHA_RE.match(sha):
                errors.append(f"{tag}.content_sha256 须为 64 位小写十六进制")
            b = s.get("bytes")
            if not _is_int(b) or not 1 <= b <= MAX_SOURCE_BYTES:
                errors.append(f"{tag}.bytes 须为 1..100GiB 整数（字节非字符）")
            cap = _parse_dt(s.get("last_captured_at"))
            if cap is None:
                errors.append(f"{tag}.last_captured_at 须带时区 ISO 时刻")
            else:
                if cap > as_of + timedelta(minutes=5):
                    errors.append(f"{tag}.last_captured_at 在未来")
                if compiled_at is not None and cap > compiled_at:
                    errors.append(f"{tag} 捕获晚于登记编制（未捕获先登记）")
                if latest_capture is None or cap > latest_capture:
                    latest_capture = cap
    by_id = {s["source_id"]: s for s in sources if isinstance(s, dict)
             and isinstance(s.get("source_id"), str)}
    for s in sources:
        if not isinstance(s, dict):
            continue
        for d in s.get("depends_on") or []:
            if d not in by_id:
                errors.append(f"{s.get('source_id')} 依赖未登记来源: {d}")
            elif _is_int(s.get("restore_order")) \
                    and _is_int(by_id[d].get("restore_order")) \
                    and by_id[d]["restore_order"] >= s["restore_order"]:
                errors.append(f"恢复顺序错：{d} 须排在 "
                              f"{s.get('source_id')} 之前")
            if by_id.get(d, {}).get("inclusion") == "excluded" \
                    and s.get("inclusion") == "included":
                errors.append(f"{s.get('source_id')} 已纳入却依赖已排除的 {d}")
    included, covered = derive(sources)
    base["derived_source_count"] = len(sources)
    base["derived_included_count"] = len(included)
    base["derived_categories_covered"] = covered
    base["missing_categories"] = [c for c in CATEGORIES if c not in covered]
    if rec.get("declared_source_count") != len(sources):
        errors.append("declared_source_count 与逐件派生不对平")
    if rec.get("declared_included_count") != len(included):
        errors.append("declared_included_count 与逐件派生不对平")
    if rec.get("declared_categories_covered") != covered:
        errors.append("declared_categories_covered 与逐件派生不对平")
    if base["missing_categories"]:
        base["verdict"] = "incomplete_coverage" \
            if base["verdict"] == "invalid" else base["verdict"]
        errors.append(f"来源类别未全覆盖，缺: {base['missing_categories']}")
    if latest_capture is not None and not errors:
        if as_of - latest_capture > timedelta(days=max_age_days):
            base["verdict"] = "stale_source"
            errors.append(f"最新捕获超 {max_age_days} 天，明报过期不冒充新鲜")
    base["issues"] = errors
    if not errors:
        base["ok"] = True
        base["verdict"] = "valid"
    return base


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份来源登记校验（只读）")
    ap.add_argument("path", nargs="?", help="来源登记 JSON 路径，缺省=无实物")
    ap.add_argument("--max-age-days", type=int, default=7)
    args = ap.parse_args(argv)
    if not args.path:
        print(json.dumps(check(None), ensure_ascii=False))
        return 1
    try:
        with open(args.path, encoding="utf-8") as fh:
            rec = json.load(fh)
    except (OSError, ValueError) as exc:
        print(json.dumps({"ok": False, "verdict": "unreadable",
                          "issues": [str(exc)], "true_number": "0/4",
                          "flips_true_number": False, "price": None},
                         ensure_ascii=False))
        return 2
    result = check(rec, max_age_days=args.max_age_days)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
