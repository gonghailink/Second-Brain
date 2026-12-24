#!/usr/bin/env python3
"""备份引用校验（图纸行:备份，只本地只读，永不联网/解密/删除）。

分工：backup_archive_check 管冷存归档索引哈希链，
backup_retrieval_check 管取回回执，proof_check 管四证判据，
ledger_check 管真数台账；本件专管「在报告/对齐/交接里引用
某个备份包」这一步——引用须可复核且不夸大：包名/seq/归档
链头/包 sha256/bytes/归档位置与归档索引逐项对平（给了
--archive 时真交叉核，不给则明说未交叉核、不冒充已对平），
引文 citation_text 须含包名、包 sha256 前 12 位短哈希、
seq 标记与「未翻证」限定（数字带标签、无标签按幻觉），
claimed_status 只许 archived_only/retrieval_pending/
decrypt_proof_pending 三档，引文与声明中出现已解密/已恢复/
已翻证/四证全过等夸大词整单判错（真数仍 0/4，引用 !=
解密 != 恢复 != 翻证，price=null）。引用人角色与场景在
白名单，cited_at 带时区不早于包日期不超未来容差。
synthetic 明标永不计真；凭证字段（含嵌套）整单拒绝不回显。
永不联网、永不写文件、永不解密、永不删除。
退出码 0=过 1=校验错/合成/未交叉核 2=读不了。
"""
import argparse, json, re, sys
from datetime import date, datetime, timedelta, timezone

from backup_archive_check import check_archive

NAME_RE = re.compile(r"^brain-(\d{4})-(\d{2})-(\d{2})\.json\.gpg$")
SHA_RE = re.compile(r"^[0-9a-f]{64}$")
ID_RE = re.compile(r"^CIT-\d{8}-\d{3}$")
DEFAULT_LOCATION = "NexusPrime/brain-cold/"
ROLES = {"owner-helmsman", "deeprhys-chair", "liudi-vice", "sentinel"}
CONTEXTS = {"daily_report", "alignment", "handover", "audit"}
CLAIMS = {"archived_only", "retrieval_pending", "decrypt_proof_pending"}
OVERCLAIMS = ("已解密", "已恢复", "已翻证", "四证全过", "备份已完成",
              "可恢复已验证", "decrypted_ok", "restore_verified")
CITATION_KEYS = {"citation_id", "package_name", "archive_seq",
                 "archive_head_sha256", "package_sha256",
                 "package_bytes", "archive_location", "cited_at",
                 "citer_role", "citation_context", "claimed_status",
                 "citation_text"}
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


def check_citation(doc, archive=None, as_of=None,
                   expected_location=DEFAULT_LOCATION,
                   future_tolerance_minutes=5):
    errors = []
    base = {"ok": False, "errors": errors, "package_name": None,
            "short_sha256": None, "archive_cross_checked": False,
            "synthetic_not_counted": False,
            "flips_true_number": False, "true": "0/4", "price": None}
    if _has_cred(doc) or _has_cred(archive):
        errors.append("含凭证字段，整单拒绝不回显")
        return base
    if not isinstance(doc, dict):
        errors.append("无备份引用（须对象），不冒充已引用实物")
        return base
    if doc.get("price") is not None:
        errors.append("price 须 null，未定价不冒充可售")
    if doc.get("synthetic"):
        base["synthetic_not_counted"] = True
        errors.append("synthetic 备份引用永不计真")
    extra = set(doc) - CITATION_KEYS - {"synthetic", "price"}
    missing = CITATION_KEYS - set(doc)
    if extra:
        errors.append(f"多余字段 {sorted(extra)}")
    if missing:
        errors.append(f"缺字段 {sorted(missing)}")
        return base
    base["package_name"] = doc["package_name"]
    if not isinstance(doc["citation_id"], str) \
            or not ID_RE.match(doc["citation_id"]):
        errors.append("citation_id 须 CIT-YYYYMMDD-NNN")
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
    for k in ("archive_head_sha256", "package_sha256"):
        if not isinstance(doc[k], str) or not SHA_RE.match(doc[k]):
            errors.append(f"{k} 须 64 位小写十六进制")
    if isinstance(doc["package_sha256"], str):
        base["short_sha256"] = doc["package_sha256"][:12]
    if not isinstance(doc["package_bytes"], int) \
            or isinstance(doc["package_bytes"], bool) \
            or doc["package_bytes"] <= 0:
        errors.append("package_bytes 须正整数")
    loc = doc["archive_location"]
    if not isinstance(loc, str) \
            or not loc.startswith(expected_location) \
            or ".." in loc \
            or not loc.endswith("/" + str(doc["package_name"])):
        errors.append(f"归档位置须在 {expected_location} 下且以包名结尾")
    if doc["citer_role"] not in ROLES:
        errors.append(f"引用人角色须在 {sorted(ROLES)} 内")
    if doc["citation_context"] not in CONTEXTS:
        errors.append(f"引用场景须在 {sorted(CONTEXTS)} 内")
    if doc["claimed_status"] not in CLAIMS:
        errors.append(f"claimed_status 只许 {sorted(CLAIMS)}，"
                      "引用不冒充解密/恢复/翻证")
    text = doc["citation_text"]
    if not isinstance(text, str) or not text.strip():
        errors.append("citation_text 须非空引文")
    else:
        if str(doc["package_name"]) not in text:
            errors.append("引文须含包名，无标签引用按幻觉")
        if base["short_sha256"] and base["short_sha256"] not in text:
            errors.append("引文须含包 sha256 前 12 位短哈希")
        if isinstance(doc["archive_seq"], int) \
                and f"seq={doc['archive_seq']}" not in text:
            errors.append("引文须含 seq=<archive_seq> 标记")
        if "未翻证" not in text:
            errors.append("引文须带「未翻证」限定，真数 0/4 不夸大")
        hit = [w for w in OVERCLAIMS if w in text]
        if hit:
            errors.append(f"引文含夸大词 {hit}，引用不冒充已证")
    now = as_of or datetime.now(timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=timezone.utc)
    cited = _parse_ts(doc["cited_at"])
    if cited is None:
        errors.append("cited_at 须带时区 ISO 时刻")
    else:
        if cited > now + timedelta(minutes=future_tolerance_minutes):
            errors.append("cited_at 超未来容差")
        if pkg_date and cited.date() < pkg_date:
            errors.append("cited_at 早于包日期，引未来包")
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
            errors.append("归档索引无此 archive_seq 条目，引不存在的包")
        else:
            base["archive_cross_checked"] = True
            pairs = (("package_name", hit.get("package_name")),
                     ("package_sha256", hit.get("sha256")),
                     ("package_bytes", hit.get("bytes")),
                     ("archive_location", hit.get("archive_location")))
            for k, want in pairs:
                if doc[k] != want:
                    errors.append(f"{k} 与归档条目不对平，引用漂移")
            if doc["archive_head_sha256"] != ar["head_entry_sha256"]:
                errors.append("archive_head_sha256 与归档链头不对平，"
                              "索引已换代停手重报")
    base["ok"] = not errors
    return base


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="备份引用只读校验，不联网不解密")
    ap.add_argument("citation", nargs="?",
                    help="备份引用 JSON 路径；缺省报无实物")
    ap.add_argument("--archive", help="归档索引 JSON 路径，交叉核")
    ap.add_argument("--as-of", help="基准时刻 ISO")
    ap.add_argument("--expected-location", default=DEFAULT_LOCATION)
    a = ap.parse_args(argv)
    as_of = _parse_ts(a.as_of) if a.as_of else None
    if a.as_of and as_of is None:
        print("READ_ERROR --as-of 须带时区 ISO 时刻")
        return 2
    if not a.citation:
        print(json.dumps(check_citation(None), ensure_ascii=False))
        return 1
    try:
        with open(a.citation, encoding="utf-8") as f:
            doc = json.load(f)
        archive = None
        if a.archive:
            with open(a.archive, encoding="utf-8") as f:
                archive = json.load(f)
    except (OSError, ValueError) as e:
        print(f"READ_ERROR {e}")
        return 2
    r = check_citation(doc, archive=archive, as_of=as_of,
                       expected_location=a.expected_location)
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
