#!/usr/bin/env python3
"""桶列举快照校验（图纸行:备份，只本地只读，不连远端不删不传）。

输入只读列举导出的快照 JSON：
{bucket, listed_at, pagination_complete, truncated?, next_token?,
 synthetic?, objects:[{key, bytes, sha256?}, ...]}。
校验：桶名对版（默认 nexuscloud）、listed_at 带时区 ISO、分页必须
跟完（pagination_complete=true 且无 next_token、未 truncated，
截断列举不得冒充全量）、对象键不重复不逃逸、bytes 正整数、
sha256 若给须 64 位小写。按键前缀分类计数：冷存包
NexusPrime/brain-cold/brain-YYYY-MM-DD.json.gpg、清单 sidecar
*.manifest.json、真回执 backup-sync-run-receipt/、演练回执
backup-sync-dryrun-receipt/（只计数、永不作证）；未知前缀默认判错
（列举范围泄漏先停步核，--allow-other 才放行并点名）。
synthetic 快照永不计真（verdict=synthetic_not_counted）。
汇总最新包与 keep-2 候选（只报不删，删走保留域）。
可选 --expected-latest YYYY-MM-DD / --min-packs N 对版，drift 判错。
凭证形态字段整单拒绝且只报字段名不回显值。
本件永不联网、永不读凭证、永不删除/上传；真列举经 gw 只读器官
（入口未核实前不编造），翻证仍认四证判定，真数 0/4 不变。
退出码 0=校验过 1=校验错/合成 2=读不了输入。
"""
import argparse, json, re, sys
from datetime import datetime

COLD = "NexusPrime/brain-cold/"
RECEIPT = "backup-sync-run-receipt/"
DRYRUN = "backup-sync-dryrun-receipt/"
PACK_RE = re.compile(r"^brain-(\d{4}-\d{2}-\d{2})\.json\.gpg$")
MANIFEST_RE = re.compile(r"^brain-(\d{4}-\d{2}-\d{2})\.manifest\.json$")
SHA_RE = re.compile(r"^[0-9a-f]{64}$")
SECRET_FIELDS = {"api_key", "apikey", "token", "secret", "password",
                 "passphrase", "credential", "credentials", "access_key",
                 "secret_key", "private_key", "authorization"}


def _valid_date(s):
    try:
        datetime.strptime(s, "%Y-%m-%d"); return True
    except ValueError:
        return False


def check(snap, expected_bucket="nexuscloud", expected_latest=None,
          min_packs=None, allow_other=False):
    errors = []
    if not isinstance(snap, dict):
        return {"ok": False, "verdict": "invalid", "errors": ["快照须为对象"]}
    secret = sorted(set(snap) & SECRET_FIELDS)
    if secret:
        errors.append("凭证字段拒绝:" + ",".join(secret))
    if snap.get("bucket") != expected_bucket:
        errors.append(f"bucket 不对版: {snap.get('bucket')!r} != {expected_bucket!r}")
    listed = snap.get("listed_at")
    try:
        dt = datetime.fromisoformat(str(listed).replace("Z", "+00:00"))
        if dt.tzinfo is None:
            raise ValueError
    except (ValueError, TypeError):
        errors.append("listed_at 须带时区 ISO")
    if snap.get("pagination_complete") is not True:
        errors.append("pagination_complete 须为 true（分页未跟完不判全量）")
    if snap.get("truncated"):
        errors.append("列举 truncated，截断快照不判全量")
    if snap.get("next_token") or snap.get("continuation_token"):
        errors.append("仍有 next_token，分页未跟完")
    objects = snap.get("objects")
    if not isinstance(objects, list):
        errors.append("objects 须为列表"); objects = []
    packs, manifests, receipts, dryrun, other = [], [], [], [], []
    seen, total_bytes = set(), 0
    for i, o in enumerate(objects):
        if not isinstance(o, dict):
            errors.append(f"objects[{i}] 非对象"); continue
        bad = sorted(set(o) & SECRET_FIELDS)
        if bad:
            errors.append(f"objects[{i}] 凭证字段拒绝:" + ",".join(bad)); continue
        key, size, sha = o.get("key"), o.get("bytes"), o.get("sha256")
        if not isinstance(key, str) or not key or key.startswith("/") \
                or ".." in key.split("/"):
            errors.append(f"objects[{i}] key 形态不符"); continue
        if key in seen:
            errors.append(f"{key} 重复列出"); continue
        seen.add(key)
        if not isinstance(size, int) or isinstance(size, bool) or size <= 0:
            errors.append(f"{key} bytes 须为正整数"); continue
        if sha is not None and not SHA_RE.match(str(sha)):
            errors.append(f"{key} sha256 须 64 位小写十六进制"); continue
        total_bytes += size
        if key.startswith(COLD):
            name = key[len(COLD):]
            mp, mm = PACK_RE.match(name), MANIFEST_RE.match(name)
            if mp and _valid_date(mp.group(1)):
                packs.append((mp.group(1), key))
            elif mm and _valid_date(mm.group(1)):
                manifests.append((mm.group(1), key))
            else:
                errors.append(f"{key} 冷存前缀下形态不符（包/清单外文件先核）")
        elif key.startswith(RECEIPT):
            receipts.append(key)
        elif key.startswith(DRYRUN):
            dryrun.append(key)
        else:
            other.append(key)
    if other and not allow_other:
        errors.append("未知前缀对象（列举范围泄漏先核）:" + ",".join(sorted(other)))
    packs.sort(); manifests.sort()
    latest = packs[-1][0] if packs else None
    if expected_latest is not None and latest != expected_latest:
        errors.append(f"DRIFT 最新包 {latest} != 期望 {expected_latest}")
    if min_packs is not None and len(packs) < min_packs:
        errors.append(f"冷存包 {len(packs)} < 期望至少 {min_packs}")
    pack_dates = {d for d, _ in packs}
    summary = {
        "bucket": snap.get("bucket"), "listed_at": listed,
        "objects": len(objects), "total_bytes": total_bytes,
        "packs": len(packs), "manifests": len(manifests),
        "receipts": len(receipts), "dryrun_receipts": len(dryrun),
        "other": sorted(other), "latest_pack_date": latest,
        "keep2_candidates": [k for _, k in packs[-2:]],
        "manifest_without_pack": [k for d, k in manifests if d not in pack_dates],
        "pack_without_manifest": [k for d, k in packs
                                  if d not in {x for x, _ in manifests}],
    }
    if snap.get("synthetic") is True:
        return {"ok": False, "verdict": "synthetic_not_counted",
                "errors": errors + ["synthetic 快照永不计真"], **summary}
    return {"ok": not errors,
            "verdict": "bucket_listing_valid" if not errors else "invalid",
            "errors": errors, **summary}


def main(argv=None):
    ap = argparse.ArgumentParser(description="桶列举快照只读校验，不连远端")
    ap.add_argument("snapshot", help="列举快照 JSON 路径，- 为 stdin")
    ap.add_argument("--expected-bucket", default="nexuscloud")
    ap.add_argument("--expected-latest", help="期望最新包日期 YYYY-MM-DD")
    ap.add_argument("--min-packs", type=int)
    ap.add_argument("--allow-other", action="store_true")
    a = ap.parse_args(argv)
    try:
        raw = sys.stdin.read() if a.snapshot == "-" else \
            open(a.snapshot, encoding="utf-8").read()
        snap = json.loads(raw)
    except (OSError, ValueError) as e:
        print(f"READ_ERROR {type(e).__name__}"); return 2
    r = check(snap, a.expected_bucket, a.expected_latest,
              a.min_packs, a.allow_other)
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
