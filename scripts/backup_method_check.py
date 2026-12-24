#!/usr/bin/env python3
"""备份方法登记校验（图纸行:备份，只本地只读，永不联网/删除/解密）。

分工：source 管备份覆盖哪些来源，sync/handler 管同步执行，decrypt
管解密证明，keep2/retention 管保留份数与期限，snapshot/archive 管
快照与归档件；本件专管「用什么方法备」——方法登记表本身：每类
来源的方法适配、频率与 RPO/RTO 是否自洽、加密/异地/不可变/离线
副本是否配齐、写后校验与恢复演练是否在节律内。活库不许热文件
拷贝冒充一致备份（file_snapshot 备 db 须停写 quiesced）；关键类
须自动化、频率<=24h、副本>=2 且至少一份异地、传输与静态双加密、
不可变或离线至少其一、写后校验、恢复演练<=30 天且未过期；手工
登记只许 optional 且须写明理由。方法齐全 != 已备份 != 可恢复：
flips_true_number 恒 false，真数仍 0/4，price=null；synthetic 永
不计真，空表明报无实物。registry_hash 规范 JSON 复算防登记后改
口；凭证形态字段递归拒绝只报字段名不回显（只登记钥匙托管方式，
永不登记钥匙值）。退出码 0 方法完整且演练新鲜 / 1 无效·不完整·
演练过期·合成·空 / 2 读不了。
入仓注意：落点须与 decision_check 同目录或同步改 import。
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone

import decision_check

CST = timezone(timedelta(hours=8))
METHOD_VERSION = 1
METHOD_KIND = "backup-method-registry"
CATEGORIES = ("brain_db", "gateway_db", "code_repo", "skill_repo",
              "config_registry", "ledger")
METHODS = ("db_consistent_export", "git_mirror", "api_export",
           "file_snapshot", "object_versioning", "manual_register")
ALLOWED = {
    "brain_db": ("db_consistent_export", "object_versioning",
                 "file_snapshot"),
    "gateway_db": ("db_consistent_export", "object_versioning",
                   "file_snapshot"),
    "code_repo": ("git_mirror", "file_snapshot", "object_versioning"),
    "skill_repo": ("git_mirror", "file_snapshot", "object_versioning"),
    "config_registry": ("api_export", "file_snapshot",
                        "object_versioning", "manual_register"),
    "ledger": ("git_mirror", "file_snapshot", "object_versioning"),
}
DB_CATEGORIES = ("brain_db", "gateway_db")
CRITICALITIES = ("critical", "important", "optional")
AUTOMATIONS = ("automated", "manual")
ENC_ALGORITHMS = ("aes256_gcm", "age", "none")
KEY_CUSTODIES = ("vault", "offline_sealed", "kms", "none")
INTEGRITY = ("sha256", "sha512")
REGISTRARS = ("deeprhys-chair", "liudi-seat", "sentinel")
MAX_FREQ_HOURS = {"critical": 24, "important": 72, "optional": 168}
MAX_RTO_HOURS = {"critical": 24, "important": 72, "optional": 168}
MAX_DRILL_DAYS = {"critical": 30, "important": 90, "optional": 180}
REQUIRED_KEYS = {"method_version", "kind", "registry_id", "compiled_at",
                 "compiler", "methods", "declared_method_count",
                 "declared_critical_count",
                 "declared_categories_covered", "synthetic",
                 "registry_hash"}
ITEM_KEYS = {"method_id", "source_category", "method", "criticality",
             "automation", "frequency_hours", "rpo_hours", "rto_hours",
             "quiesced", "copies", "offsite", "immutable",
             "offline_copy", "encryption_at_rest",
             "encryption_in_transit", "encryption_algorithm",
             "key_custody", "integrity_algorithm", "verify_after_write",
             "restore_drill_days", "last_restore_drill_at",
             "manual_reason"}
_ID_RE = re.compile(r"^backup-method-([0-9a-z][0-9a-z-]{2,63})$")
_REG_RE = re.compile(r"^backup-methods-(\d{4}-\d{2}-\d{2})-([0-9a-z]{4,32})$")
_PLACEHOLDERS = ("", "tbd", "todo", "none", "n/a", "待定", "无")


def _parse_dt(text):
    return decision_check._parse_dt(text)


def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def _is_num(v):
    return (isinstance(v, (int, float)) and not isinstance(v, bool)
            and v == v and abs(v) != float("inf"))


def registry_hash(rec):
    body = {k: v for k, v in rec.items() if k != "registry_hash"} \
        if isinstance(rec, dict) else rec
    canon = json.dumps(body, ensure_ascii=False, sort_keys=True,
                       separators=(",", ":"))
    return hashlib.sha256(canon.encode("utf-8")).hexdigest()


def derive(methods):
    covered = sorted({m["source_category"] for m in methods
                      if isinstance(m, dict)
                      and m.get("source_category") in CATEGORIES})
    critical = sum(1 for m in methods if isinstance(m, dict)
                   and m.get("criticality") == "critical")
    return covered, critical


def check(rec, as_of=None):
    """校验备份方法登记。ok=True 只算方法完整对平，不翻真数。"""
    as_of = as_of or datetime.now(CST)
    base = {"ok": False, "verdict": "invalid", "issues": [],
            "derived_method_count": 0, "derived_critical_count": 0,
            "derived_categories_covered": [],
            "missing_categories": list(CATEGORIES),
            "true_number": "0/4", "flips_true_number": False,
            "price": None, "executed": False}
    if rec is None or rec == {}:
        base["verdict"] = "no_methods"
        base["issues"] = ["无备份方法登记实物，明报无实物不冒充方法已齐"]
        return base
    if not isinstance(rec, dict):
        base["issues"] = ["方法登记须为 JSON 对象"]
        return base
    errors = []
    cred = decision_check._credential_fields(rec)
    if cred:
        errors.append(f"凭证形态字段拒绝（只报字段名）: {cred}")
    keys = set(rec)
    if keys != REQUIRED_KEYS:
        errors.append(f"字段集不对平 缺={sorted(REQUIRED_KEYS - keys)} "
                      f"多={sorted(keys - REQUIRED_KEYS)}")
    if rec.get("method_version") != METHOD_VERSION:
        errors.append("method_version 须为 1")
    if rec.get("kind") != METHOD_KIND:
        errors.append(f"kind 须为 {METHOD_KIND}")
    if rec.get("synthetic") is not False:
        if rec.get("synthetic") is True:
            base["verdict"] = "synthetic"
            errors.append("synthetic 方法登记永不计真")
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
        errors.append("registry_id 须为 backup-methods-<日期>-<4~32位小写标识>")
    elif compiled_at is not None \
            and m.group(1) != compiled_at.astimezone(CST).date().isoformat():
        errors.append("registry_id 日期与 compiled_at 的 CST 日期不对平")
    if rec.get("registry_hash") != registry_hash(rec):
        errors.append("registry_hash 与登记规范 JSON 复算不对平（登记后改口）")
    methods = rec.get("methods")
    if not isinstance(methods, list) or not methods:
        errors.append("methods 须为非空列表")
        methods = methods if isinstance(methods, list) else []
    seen_ids, seen_pairs = set(), set()
    stale_drills = []
    for i, it in enumerate(methods):
        tag = f"methods[{i}]"
        if not isinstance(it, dict):
            errors.append(f"{tag} 须为对象")
            continue
        if set(it) != ITEM_KEYS:
            errors.append(f"{tag} 字段集不对平 缺={sorted(ITEM_KEYS - set(it))} "
                          f"多={sorted(set(it) - ITEM_KEYS)}")
        mid = it.get("method_id")
        if not isinstance(mid, str) or not _ID_RE.match(mid):
            errors.append(f"{tag}.method_id 须为 backup-method-<小写标识>")
            mid = None
        elif mid in seen_ids:
            errors.append(f"{tag}.method_id 重复登记: {mid}")
        else:
            seen_ids.add(mid)
        cat = it.get("source_category")
        if cat not in CATEGORIES:
            errors.append(f"{tag}.source_category 须为 {CATEGORIES} 之一")
        meth = it.get("method")
        if meth not in METHODS:
            errors.append(f"{tag}.method 须为 {METHODS} 之一")
        elif cat in CATEGORIES and meth not in ALLOWED[cat]:
            errors.append(f"{tag} 方法 {meth} 不适配类别 {cat}")
        if cat in CATEGORIES and meth in METHODS:
            pair = (cat, meth)
            if pair in seen_pairs:
                errors.append(f"{tag} 类别+方法重复登记: {pair}")
            else:
                seen_pairs.add(pair)
        crit = it.get("criticality")
        if crit not in CRITICALITIES:
            errors.append(f"{tag}.criticality 须为 {CRITICALITIES} 之一")
            crit = "optional"
        if cat in DB_CATEGORIES and meth == "file_snapshot" \
                and it.get("quiesced") is not True:
            errors.append(f"{tag} 活库文件拷贝须停写 quiesced，"
                          "热拷贝不算一致备份")
        if not isinstance(it.get("quiesced"), bool):
            errors.append(f"{tag}.quiesced 须为布尔")
        automation = it.get("automation")
        if automation not in AUTOMATIONS:
            errors.append(f"{tag}.automation 须为 {AUTOMATIONS} 之一")
        if crit in ("critical", "important") and automation != "automated":
            errors.append(f"{tag} {crit} 类方法须自动化，手工不算")
        if meth == "manual_register":
            if crit != "optional":
                errors.append(f"{tag} 手工登记只许 optional 类")
            reason = it.get("manual_reason")
            if not isinstance(reason, str) \
                    or reason.strip().lower() in _PLACEHOLDERS:
                errors.append(f"{tag} 手工登记须写明真实理由")
        elif it.get("manual_reason") is not None:
            errors.append(f"{tag} 非手工登记不得带 manual_reason")
        freq = it.get("frequency_hours")
        if not _is_num(freq) or not 0 < freq <= MAX_FREQ_HOURS[crit]:
            errors.append(f"{tag}.frequency_hours 须为 "
                          f"(0,{MAX_FREQ_HOURS[crit]}]（{crit} 上限）")
            freq = None
        rpo = it.get("rpo_hours")
        if not _is_num(rpo) or rpo <= 0:
            errors.append(f"{tag}.rpo_hours 须为正数")
        elif freq is not None and rpo < freq:
            errors.append(f"{tag} RPO 小于备份频率不可能达成"
                          "（最坏丢数据量至少一个周期）")
        rto = it.get("rto_hours")
        if not _is_num(rto) or not 0 < rto <= MAX_RTO_HOURS[crit]:
            errors.append(f"{tag}.rto_hours 须为 "
                          f"(0,{MAX_RTO_HOURS[crit]}]（{crit} 上限）")
        copies = it.get("copies")
        min_copies = 2 if crit in ("critical", "important") else 1
        if not _is_int(copies) or not min_copies <= copies <= 5:
            errors.append(f"{tag}.copies 须为 {min_copies}..5 整数"
                          f"（{crit} 至少 {min_copies} 份异地副本）")
        for flag in ("offsite", "immutable", "offline_copy",
                     "encryption_at_rest", "encryption_in_transit",
                     "verify_after_write"):
            if not isinstance(it.get(flag), bool):
                errors.append(f"{tag}.{flag} 须为布尔")
        if crit == "critical":
            if it.get("offsite") is not True:
                errors.append(f"{tag} critical 须至少一份异地副本")
            if it.get("immutable") is not True \
                    and it.get("offline_copy") is not True:
                errors.append(f"{tag} critical 须不可变或离线副本至少其一"
                              "（防勒索同删）")
        if crit in ("critical", "important"):
            if it.get("encryption_at_rest") is not True \
                    or it.get("encryption_in_transit") is not True:
                errors.append(f"{tag} {crit} 须静态+传输双加密")
            if it.get("verify_after_write") is not True:
                errors.append(f"{tag} {crit} 须写后校验，写完不验不算备好")
        if it.get("offsite") is True \
                and it.get("encryption_in_transit") is not True:
            errors.append(f"{tag} 异地传输不加密拒绝")
        algo = it.get("encryption_algorithm")
        if algo not in ENC_ALGORITHMS:
            errors.append(f"{tag}.encryption_algorithm 须为 "
                          f"{ENC_ALGORITHMS} 之一")
        elif it.get("encryption_at_rest") is True and algo == "none":
            errors.append(f"{tag} 声称静态加密却无算法")
        elif it.get("encryption_at_rest") is False and algo != "none":
            errors.append(f"{tag} 未加密却登记加密算法（口径打架）")
        custody = it.get("key_custody")
        if custody not in KEY_CUSTODIES:
            errors.append(f"{tag}.key_custody 须为 {KEY_CUSTODIES} 之一")
        elif algo not in (None, "none") and custody == "none":
            errors.append(f"{tag} 已加密却无钥匙托管（丢钥匙等于没备份）")
        elif algo == "none" and custody != "none":
            errors.append(f"{tag} 未加密却登记钥匙托管（口径打架）")
        if it.get("integrity_algorithm") not in INTEGRITY:
            errors.append(f"{tag}.integrity_algorithm 须为 {INTEGRITY} 之一")
        drill_days = it.get("restore_drill_days")
        if not _is_int(drill_days) \
                or not 1 <= drill_days <= MAX_DRILL_DAYS[crit]:
            errors.append(f"{tag}.restore_drill_days 须为 "
                          f"1..{MAX_DRILL_DAYS[crit]}（{crit} 上限）")
            drill_days = None
        last = it.get("last_restore_drill_at")
        if last is None:
            if crit in ("critical", "important"):
                stale_drills.append(mid or tag)
        else:
            last_dt = _parse_dt(last)
            if last_dt is None:
                errors.append(f"{tag}.last_restore_drill_at 须带时区"
                              " ISO 时刻或 null")
            elif last_dt > as_of + timedelta(minutes=5):
                errors.append(f"{tag}.last_restore_drill_at 在未来")
            elif drill_days is not None and crit in ("critical",
                                                    "important") \
                    and as_of - last_dt > timedelta(days=drill_days):
                stale_drills.append(mid or tag)
    covered, critical = derive(methods)
    base["derived_method_count"] = len(methods)
    base["derived_critical_count"] = critical
    base["derived_categories_covered"] = covered
    base["missing_categories"] = [c for c in CATEGORIES if c not in covered]
    if rec.get("declared_method_count") != len(methods):
        errors.append("declared_method_count 与逐件派生不对平")
    if rec.get("declared_critical_count") != critical:
        errors.append("declared_critical_count 与逐件派生不对平")
    if rec.get("declared_categories_covered") != covered:
        errors.append("declared_categories_covered 与逐件派生不对平")
    if base["missing_categories"]:
        if base["verdict"] == "invalid":
            base["verdict"] = "incomplete_coverage"
        errors.append(f"方法类别未全覆盖，缺: {base['missing_categories']}")
    if stale_drills and not errors:
        base["verdict"] = "stale_drill"
        errors.append(f"恢复演练过期或从未演练，明报不冒充可恢复: "
                      f"{stale_drills}")
    elif stale_drills:
        errors.append(f"恢复演练过期或从未演练: {stale_drills}")
    base["issues"] = errors
    if not errors:
        base["ok"] = True
        base["verdict"] = "valid"
    return base


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份方法登记校验（只读）")
    ap.add_argument("path", nargs="?", help="方法登记 JSON 路径，缺省=无实物")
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
    result = check(rec)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
