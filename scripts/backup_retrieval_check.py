#!/usr/bin/env python3
"""备份冷存取回回执校验（图纸行:备份，只本地只读，永不联网/解密）。

分工：backup_archive_check 管冷存归档索引哈希链，export_check 管
单包导出迁移清单，decrypt_check 管解密证明，verify_check 管包
完整性复核；本件专管「把密文包从冷存取回本地暂存」这一步的
回执——取回的须正是归档的那一包：包名/seq/归档链头/源位置/
sha256/bytes 与归档索引逐项对平（给了 --archive 时真交叉核，
不给则明说未交叉核、不冒充已对平），取回后复算 sha256 与
归档 sha256 相等、bytes 相等，时刻链 包日期<=requested<=
retrieved<=hash_verified<=基准+容差，取回人角色与用途在白名单，
暂存路径须在 staging/ 下且文件名与包名一致、不碰生产路径，
取回时仍是密文（encrypted=true 且 decrypted=false，取回 !=
解密 != 恢复 != 翻证，真数仍 0/4，price=null）。synthetic
明标永不计真；凭证字段（含嵌套）整单拒绝不回显——取回回执
永不该带口令。永不联网、永不写文件、永不解密、永不删除。
退出码 0=过 1=校验错/合成/未交叉核 2=读不了。
"""
import argparse, json, re, sys
from datetime import date, datetime, timedelta, timezone

from backup_archive_check import check_archive

NAME_RE = re.compile(r"^brain-(\d{4})-(\d{2})-(\d{2})\.json\.gpg$")
SHA_RE = re.compile(r"^[0-9a-f]{64}$")
ID_RE = re.compile(r"^RET-\d{8}-\d{3}$")
DEFAULT_LOCATION = "NexusPrime/brain-cold/"
ROLES = {"owner-helmsman", "deeprhys-chair"}
PURPOSES = {"decrypt_proof", "restore_drill", "audit"}
RECEIPT_KEYS = {"retrieval_id", "package_name", "archive_seq",
                "archive_head_sha256", "source_location",
                "archived_sha256", "retrieved_sha256",
                "archived_bytes", "retrieved_bytes", "requested_at",
                "retrieved_at", "hash_verified_at", "requester_role",
                "purpose", "staging_path", "encrypted", "decrypted"}
CRED_HINTS = ("password", "passphrase", "secret", "token", "api_key",
              "apikey", "credential", "private_key")


def _has_cred(obj):
    if isinstance(obj, dict):
        return any(any(h in str(k).lower() for h in CRED_HINTS)
                   or _has_cred(v) for k, v in obj.items())
    if isinstance(obj, list):
        return any(_has_cred(v) for v in obj)
    return False


def _parse_ts(v):
    if not isinstance(v, str):
        return None
    try:
        t = datetime.fromisoformat(v.replace("Z", "+00:00"))
    except ValueError:
        return None
    return t if t.tzinfo is not None else None


def check_retrieval(doc, archive=None, as_of=None,
                    expected_location=DEFAULT_LOCATION,
                    future_tolerance_minutes=5):
    errors = []
    base = {"ok": False, "errors": errors, "package_name": None,
            "hash_match": False, "archive_cross_checked": False,
            "synthetic_not_counted": False,
            "flips_true_number": False, "true": "0/4", "price": None}
    if _has_cred(doc) or _has_cred(archive):
        errors.append("含凭证字段，整单拒绝不回显")
        return base
    if not isinstance(doc, dict):
        errors.append("无取回回执（须对象），不冒充已取回")
        return base
    if doc.get("price") is not None:
        errors.append("price 须 null，未定价不冒充可售")
    if doc.get("synthetic"):
        base["synthetic_not_counted"] = True
        errors.append("synthetic 取回回执永不计真")
    extra = set(doc) - RECEIPT_KEYS - {"synthetic", "price"}
    missing = RECEIPT_KEYS - set(doc)
    if extra:
        errors.append(f"多余字段 {sorted(extra)}")
    if missing:
        errors.append(f"缺字段 {sorted(missing)}")
        return base
    base["package_name"] = doc["package_name"]
    if not isinstance(doc["retrieval_id"], str) \
            or not ID_RE.match(doc["retrieval_id"]):
        errors.append("retrieval_id 须 RET-YYYYMMDD-NNN")
    m = NAME_RE.match(doc["package_name"]) \
        if isinstance(doc["package_name"], str) else None
    pkg_date = None
    if not m:
        errors.append("包名须恰 brain-YYYY-MM-DD.json.gpg")
    else:
        try:
            pkg_date = date(int(m.group(1)), int(m.group(2)),
                            int(m.group(3)))
        except ValueError:
            errors.append("包名日期非法")
    if not isinstance(doc["archive_seq"], int) \
            or isinstance(doc["archive_seq"], bool) \
            or doc["archive_seq"] < 1:
        errors.append("archive_seq 须正整数")
    for k in ("archive_head_sha256", "archived_sha256",
              "retrieved_sha256"):
        if not isinstance(doc[k], str) or not SHA_RE.match(doc[k]):
            errors.append(f"{k} 须 64 位小写十六进制")
    for k in ("archived_bytes", "retrieved_bytes"):
        if not isinstance(doc[k], int) or isinstance(doc[k], bool) \
                or doc[k] <= 0:
            errors.append(f"{k} 须正整数")
    if doc["archived_sha256"] != doc["retrieved_sha256"]:
        errors.append("取回 sha256 与归档 sha256 不等，取错包或已损坏")
    if doc["archived_bytes"] != doc["retrieved_bytes"]:
        errors.append("取回 bytes 与归档 bytes 不等，截断或取错包")
    base["hash_match"] = (
        doc["archived_sha256"] == doc["retrieved_sha256"]
        and doc["archived_bytes"] == doc["retrieved_bytes"])
    loc = doc["source_location"]
    if not isinstance(loc, str) \
            or not loc.startswith(expected_location) \
            or ".." in loc \
            or not loc.endswith("/" + str(doc["package_name"])):
        errors.append(f"源位置须在 {expected_location} 下且以包名结尾")
    stage = doc["staging_path"]
    if not isinstance(stage, str) or not stage.startswith("staging/") \
            or ".." in stage \
            or not stage.endswith("/" + str(doc["package_name"])):
        errors.append("暂存路径须在 staging/ 下且以包名结尾")
    elif any(s in stage for s in ("production", "prod/", "second-brain-db")):
        errors.append("暂存路径不得指向生产")
    if doc["requester_role"] not in ROLES:
        errors.append(f"取回人角色须在 {sorted(ROLES)} 内")
    if doc["purpose"] not in PURPOSES:
        errors.append(f"用途须在 {sorted(PURPOSES)} 内")
    if doc["encrypted"] is not True or doc["decrypted"] is not False:
        errors.append("取回须仍为密文 encrypted=true 且 decrypted=false，"
                      "取回不冒充解密")
    now = as_of or datetime.now(timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=timezone.utc)
    stamps = {}
    for k in ("requested_at", "retrieved_at", "hash_verified_at"):
        stamps[k] = _parse_ts(doc[k])
        if stamps[k] is None:
            errors.append(f"{k} 须带时区 ISO 时刻")
        elif stamps[k] > now + timedelta(
                minutes=future_tolerance_minutes):
            errors.append(f"{k} 超未来容差")
    if all(stamps.values()):
        if pkg_date and stamps["requested_at"].date() < pkg_date:
            errors.append("requested_at 早于包日期")
        if not (stamps["requested_at"] <= stamps["retrieved_at"]
                <= stamps["hash_verified_at"]):
            errors.append("时刻链须 requested<=retrieved<=hash_verified")
    if archive is None:
        errors.append("未给归档索引交叉核，不冒充已对平归档")
    else:
        ar = check_archive(archive, as_of=as_of,
                           expected_location=expected_location,
                           future_tolerance_minutes=
                           future_tolerance_minutes)
        if not ar["ok"]:
            errors.append(f"归档索引本身未过校验：{ar['errors'][:2]}")
        entries = archive.get("archives") \
            if isinstance(archive, dict) else archive
        hit = None
        if isinstance(entries, list):
            for e in entries:
                if isinstance(e, dict) and e.get("seq") == \
                        doc["archive_seq"]:
                    hit = e
        if hit is None:
            errors.append("归档索引无此 archive_seq 条目")
        else:
            base["archive_cross_checked"] = True
            pairs = (("package_name", hit.get("package_name")),
                     ("archived_sha256", hit.get("sha256")),
                     ("archived_bytes", hit.get("bytes")),
                     ("source_location", hit.get("archive_location")))
            for k, want in pairs:
                if doc[k] != want:
                    errors.append(f"{k} 与归档条目不对平")
            if doc["archive_head_sha256"] != \
                    ar["head_entry_sha256"]:
                errors.append("archive_head_sha256 与归档链头不对平，"
                              "索引已换代停手重报")
    base["ok"] = not errors
    return base


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="冷存取回回执只读校验，不联网不解密")
    ap.add_argument("receipt", nargs="?",
                    help="取回回执 JSON 路径；缺省报无实物")
    ap.add_argument("--archive", help="归档索引 JSON 路径，交叉核")
    ap.add_argument("--as-of", help="基准时刻 ISO")
    ap.add_argument("--expected-location", default=DEFAULT_LOCATION)
    a = ap.parse_args(argv)
    as_of = _parse_ts(a.as_of) if a.as_of else None
    if a.as_of and as_of is None:
        print("READ_ERROR --as-of 须带时区 ISO 时刻")
        return 2
    if not a.receipt:
        print(json.dumps(check_retrieval(None), ensure_ascii=False))
        return 1
    try:
        with open(a.receipt, encoding="utf-8") as f:
            doc = json.load(f)
        archive = None
        if a.archive:
            with open(a.archive, encoding="utf-8") as f:
                archive = json.load(f)
    except (OSError, ValueError) as e:
        print(f"READ_ERROR {e}")
        return 2
    r = check_retrieval(doc, archive=archive, as_of=as_of,
                        expected_location=a.expected_location)
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
