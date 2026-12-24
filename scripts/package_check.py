#!/usr/bin/env python3
"""备份密文包本体只读校验（图纸行:备份，只本地只读）。

承出包链口径（每日 05:30 CST，/export 后 gpg --symmetric
--cipher-algo AES256，S2K SHA512、MDC）：包名恰
brain-YYYY-MM-DD.json.gpg 且日期合法，包体须为二进制 OpenPGP
两包结构——首包 SKESK（tag 3，version 4、cipher 9=AES256、
S2K type 3 iterated+salted、hash 10=SHA512、salt 8 字节、
count 1 字节，body 恰 13 字节），次包 SEIPD（tag 18，
version 1，MDC 所在包）；包头长度（new/old format、partial
body）逐包复算，声明长度越界=截断、两包外尾随=多包/垃圾，
一律判错。明文 JSON / ASCII armor 冒充密文包判错。
本件只验包本体，与 manifest_check（清单互证）、receipt_check
（真同步回执）、bucket_check（桶列举）、decrypt_check
（解密回执）分工不重复：结构完整 != 已解密 != 条目实数
!= 已同步 != 翻证（真数仍 0/4）。可选互证：--expected-*
对版包名/日期/bytes/sha256（批复单源传入不写死）、--as-of
查包日期不晚于基准、--max-age-days 查包龄、--min-bytes
下限（默认 1024 防空包/截断小包冒充，生产包约 0.5MB 量级
但不写死）。synthetic 明标永不计真。永不解密、永不读口令、
永不联网、永不写文件、永不删除；符号链接包拒绝（防指向
别处冒充当日包）。退出码 0=过 1=校验错/不齐/合成 2=读不了。
"""
import argparse, hashlib, json, mmap, re, sys
from datetime import date
from pathlib import Path

NAME_RE = re.compile(r"^brain-(\d{4})-(\d{2})-(\d{2})\.json\.gpg$")
SHA_RE = re.compile(r"^[0-9a-f]{64}$")
TAG_SKESK, TAG_SEIPD = 3, 18
SKESK_BODY = 13
DEFAULT_MIN_BYTES = 1024


def _packet_spans(data, errors):
    """逐包复算 (tag, body_start, body_end, partial)；错记 errors。"""
    spans, off, n = [], 0, len(data)
    while off < n:
        head = data[off]
        if not head & 0x80:
            errors.append(f"offset {off} 包头最高位未置，"
                          "非 OpenPGP 包（疑明文/尾随垃圾）")
            return spans
        off += 1
        if head & 0x40:  # new format
            tag, partial = head & 0x3F, False
            body_start, body_end = None, None
            while True:
                if off >= n:
                    errors.append(f"tag {tag} 长度字节缺失，包截断")
                    return spans
                first = data[off]
                off += 1
                if first < 192:
                    length = first
                elif first < 224:
                    if off >= n:
                        errors.append(f"tag {tag} 两字节长度截断")
                        return spans
                    length = ((first - 192) << 8) + data[off] + 192
                    off += 1
                elif first == 255:
                    if off + 4 > n:
                        errors.append(f"tag {tag} 五字节长度截断")
                        return spans
                    length = int.from_bytes(data[off:off + 4], "big")
                    off += 4
                else:  # partial body length
                    length = 1 << (first & 0x1F)
                    partial = True
                    if body_start is None:
                        body_start = off
                    if off + length > n:
                        errors.append(f"tag {tag} partial 块越界，包截断")
                        return spans
                    off += length
                    continue
                if body_start is None:
                    body_start = off
                if off + length > n:
                    errors.append(f"tag {tag} 声明长度 {length} 越界，"
                                  "包截断不算完整包")
                    return spans
                body_end = off + length
                off = body_end
                break
            spans.append((tag, body_start, body_end, partial))
        else:  # old format
            tag, length_type = (head >> 2) & 0x0F, head & 0x03
            width = (1, 2, 4, 0)[length_type]
            if off + width > n:
                errors.append(f"tag {tag} 长度字节截断")
                return spans
            if length_type == 3:  # indeterminate: to EOF
                spans.append((tag, off, n, False))
                off = n
            else:
                length = int.from_bytes(data[off:off + width], "big")
                off += width
                if off + length > n:
                    errors.append(f"tag {tag} 声明长度 {length} 越界，"
                                  "包截断不算完整包")
                    return spans
                spans.append((tag, off, off + length, False))
                off += length
    return spans


def check_package(data, name, expected_name=None, expected_date=None,
                  expected_bytes=None, expected_sha256=None,
                  as_of=None, max_age_days=None,
                  min_bytes=DEFAULT_MIN_BYTES, synthetic=False,
                  expected_cipher=9, expected_hash=10):
    """data 为 bytes/mmap；name 为包文件名（不含目录）。"""
    errors = []
    base = {"ok": False, "errors": errors, "package_name": name,
            "date": None, "bytes": len(data) if data is not None else 0,
            "sha256": None, "packets": [], "cipher": None,
            "s2k_type": None, "s2k_hash": None, "age_days": None,
            "synthetic_not_counted": bool(synthetic),
            "flips_true_number": False, "true": "0/4", "price": None}
    pkg_date = None
    m = NAME_RE.match(name) if isinstance(name, str) else None
    if not m:
        errors.append("包名须恰 brain-YYYY-MM-DD.json.gpg")
    else:
        try:
            pkg_date = date(int(m.group(1)), int(m.group(2)),
                            int(m.group(3)))
            base["date"] = pkg_date.isoformat()
        except ValueError:
            errors.append("包名日期非法")
    if expected_name is not None and name != expected_name:
        errors.append(f"包名与期望 {expected_name} 不符，"
                      "最新包已换代停手重报")
    if expected_date is not None and pkg_date is not None \
            and pkg_date.isoformat() != expected_date:
        errors.append(f"包日期 {pkg_date} 与期望 {expected_date} 不符")
    if as_of is not None and pkg_date is not None:
        age = (as_of - pkg_date).days
        base["age_days"] = age
        if age < 0:
            errors.append("包日期晚于 as_of，疑未来包/时钟错位停手")
        elif max_age_days is not None and age > max_age_days:
            errors.append(f"包龄 {age} 天 > 上限 {max_age_days}，"
                          "旧包不冒充当日包")
    if data is None or len(data) == 0:
        errors.append("无密文包实物（空包），不冒充已出包")
        return base
    if not isinstance(min_bytes, int) or isinstance(min_bytes, bool) \
            or min_bytes < 1:
        errors.append("min_bytes 须正整数")
        return base
    if len(data) < min_bytes:
        errors.append(f"包体 {len(data)}B < 下限 {min_bytes}B，"
                      "疑空包/截断小包")
    base["sha256"] = hashlib.sha256(data).hexdigest()
    if expected_bytes is not None and len(data) != expected_bytes:
        errors.append(f"包 bytes={len(data)} 与期望 {expected_bytes} "
                      "不对平，包已换代/错包停手")
    if expected_sha256 is not None:
        if not isinstance(expected_sha256, str) \
                or not SHA_RE.match(expected_sha256):
            errors.append("expected_sha256 须 64 位小写十六进制")
        elif base["sha256"] != expected_sha256:
            errors.append("包 sha256 与期望不对平，同名不符停手不覆盖")
    head = bytes(data[:32]).lstrip()
    if head.startswith(b"{") or head.startswith(b"["):
        errors.append("包体是明文 JSON，不是密文包，明文不得入冷存")
        return base
    if head.startswith(b"-----BEGIN"):
        errors.append("包体是 ASCII armor，生产口径为二进制 .gpg 包")
        return base
    spans = _packet_spans(data, errors)
    base["packets"] = [{"tag": t, "body_bytes": e - s, "partial": p}
                       for t, s, e, p in spans]
    tags = [t for t, _, _, _ in spans]
    if tags != [TAG_SKESK, TAG_SEIPD]:
        errors.append(f"包结构须恰 [SKESK tag3, SEIPD tag18]，"
                      f"实得 tags={tags}，对称加密包形态不符")
    else:
        _, s, e, partial = spans[0]
        body = bytes(data[s:e])
        if partial or len(body) != SKESK_BODY:
            errors.append(f"SKESK body 须恰 {SKESK_BODY} 字节非 partial，"
                          f"实得 {len(body)}")
        else:
            version, cipher, s2k_type, s2k_hash = body[:4]
            base.update({"cipher": cipher, "s2k_type": s2k_type,
                         "s2k_hash": s2k_hash})
            if version != 4:
                errors.append(f"SKESK version={version} 须 4")
            if cipher != expected_cipher:
                errors.append(f"cipher={cipher} 与期望 {expected_cipher}"
                              "（9=AES256）不符，加密口径漂移停手")
            if s2k_type != 3:
                errors.append(f"S2K type={s2k_type} 须 3"
                              "（iterated+salted）")
            if s2k_hash != expected_hash:
                errors.append(f"S2K hash={s2k_hash} 与期望 "
                              f"{expected_hash}（10=SHA512）不符")
        _, s2, e2, _ = spans[1]
        if e2 - s2 < 1 or data[s2] != 1:
            errors.append("SEIPD version 须 1（MDC 包）")
    if synthetic:
        errors.append("synthetic 包永不计真出包")
    base["ok"] = not errors
    return base


def check_package_file(path, **kw):
    p = Path(path)
    if p.is_symlink():
        r = check_package(b"", p.name, **kw)
        r["errors"] = ["包是符号链接，拒绝（防指向别处冒充当日包）"]
        r["ok"] = False
        return r
    with open(p, "rb") as f:
        try:
            data = mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ)
        except ValueError:  # empty file cannot mmap
            return check_package(b"", p.name, **kw)
        with data:
            return check_package(data, p.name, **kw)


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="密文包本体只读校验，不解密不联网")
    ap.add_argument("package", nargs="?",
                    help="brain-YYYY-MM-DD.json.gpg 路径；缺省报无实物")
    ap.add_argument("--expected-name", help="期望包名（批复单源）")
    ap.add_argument("--expected-date", help="期望包日期 YYYY-MM-DD")
    ap.add_argument("--expected-bytes", type=int, help="期望 bytes")
    ap.add_argument("--expected-sha256", help="期望 sha256")
    ap.add_argument("--as-of", help="基准日期 YYYY-MM-DD，包不得晚于它")
    ap.add_argument("--max-age-days", type=int, help="包龄上限天数")
    ap.add_argument("--min-bytes", type=int, default=DEFAULT_MIN_BYTES,
                    help="包体下限字节")
    ap.add_argument("--synthetic", action="store_true",
                    help="明标合成包，永不计真")
    a = ap.parse_args(argv)
    try:
        as_of = date.fromisoformat(a.as_of) if a.as_of else None
    except ValueError:
        print("READ_ERROR --as-of 须 YYYY-MM-DD")
        return 2
    kw = dict(expected_name=a.expected_name,
              expected_date=a.expected_date,
              expected_bytes=a.expected_bytes,
              expected_sha256=a.expected_sha256, as_of=as_of,
              max_age_days=a.max_age_days, min_bytes=a.min_bytes,
              synthetic=a.synthetic)
    if not a.package:
        r = check_package(None, None, **kw)
        print(json.dumps(r, ensure_ascii=False))
        return 1
    try:
        r = check_package_file(a.package, **kw)
    except OSError as e:
        print(f"READ_ERROR {e}")
        return 2
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
