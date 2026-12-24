#!/usr/bin/env python3
"""同步差集校验（图纸行:备份，只本地只读，不连远端不上传不删除）。

输入本地与远端只读 list JSON（[{name,bytes,sha256},...] 或 {"packs":[...]}），
校验包名 brain-YYYY-MM-DD.json.gpg、日期合法、bytes 正整数、sha256 必填
64 位小写十六进制（同步对平靠 sha，缺 sha 不许猜），同侧重名判错。
输出计划：upload=本地有远端无；skip=两侧同名同 sha 同字节（幂等不重传）；
conflict=同名但 sha/字节不符（停跑告警不覆盖，SYNC-APPROVAL 步1/风险表）；
remote_only=远端有本地无（只增不删，只登记不拟删，删走 keep-2 保留域）。
latest 标本地最新包及是否已在远端对平（dry-run 差集核对用）。
本件永不上传、永不删除、永不联网；真跑属保留域批后主席亲跑。
退出码 0=无 conflict 校验过 1=校验错/conflict 2=读不了输入。
"""
import argparse, json, re, sys
from datetime import date

NAME_RE = re.compile(r"^brain-(\d{4})-(\d{2})-(\d{2})\.json\.gpg$")
SHA_RE = re.compile(r"^[0-9a-f]{64}$")

def _parse(packs, side, errors):
    out = {}
    if not isinstance(packs, list):
        errors.append(f"{side} packs 须为列表"); return out
    for i, p in enumerate(packs):
        if not isinstance(p, dict):
            errors.append(f"{side}[{i}] 非对象"); continue
        name, size, sha = p.get("name"), p.get("bytes"), p.get("sha256")
        m = NAME_RE.match(name or "")
        if not m:
            errors.append(f"{side}[{i}] 包名形态不符: {name!r}"); continue
        try:
            d = date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
        except ValueError:
            errors.append(f"{side} {name} 日期非法"); continue
        if name in out:
            errors.append(f"{side} {name} 重复列出"); continue
        if not isinstance(size, int) or isinstance(size, bool) or size <= 0:
            errors.append(f"{side} {name} bytes 须为正整数: {size!r}"); continue
        if not sha or not SHA_RE.match(str(sha)):
            errors.append(f"{side} {name} sha256 必填 64 位小写十六进制"); continue
        out[name] = {"date": d, "bytes": size, "sha256": sha}
    return out

def check(local, remote):
    errors = []
    loc, rem = _parse(local, "local", errors), _parse(remote, "remote", errors)
    if not loc and not errors:
        errors.append("local 为空，无可同步包")
    if errors:
        return {"ok": False, "errors": errors, "upload": [], "skip": [],
                "conflict": [], "remote_only": []}
    upload, skip, conflict = [], [], []
    for name in sorted(loc, key=lambda n: loc[n]["date"]):
        if name not in rem:
            upload.append(name)
        elif rem[name]["sha256"] == loc[name]["sha256"] and rem[name]["bytes"] == loc[name]["bytes"]:
            skip.append(name)
        else:
            conflict.append({"name": name,
                             "local_bytes": loc[name]["bytes"], "remote_bytes": rem[name]["bytes"],
                             "local_sha256": loc[name]["sha256"], "remote_sha256": rem[name]["sha256"]})
    remote_only = sorted((n for n in rem if n not in loc), key=lambda n: rem[n]["date"])
    latest = max(loc, key=lambda n: loc[n]["date"])
    return {"ok": not conflict,
            "errors": [f"CONFLICT {c['name']} 同名 sha/字节不符，停跑不覆盖" for c in conflict],
            "upload": upload, "upload_bytes": sum(loc[n]["bytes"] for n in upload),
            "skip": skip, "conflict": conflict, "remote_only": remote_only,
            "latest": latest, "latest_synced": latest in skip,
            "local_total": len(loc), "remote_total": len(rem)}

def _load(path):
    raw = sys.stdin.read() if path == "-" else open(path, encoding="utf-8").read()
    data = json.loads(raw)
    return data.get("packs") if isinstance(data, dict) else data

def main(argv=None):
    ap = argparse.ArgumentParser(description="同步差集只读校验，不上传不删除")
    ap.add_argument("local", help="本地 list JSON 路径，- 为 stdin")
    ap.add_argument("remote", help="远端 list JSON 路径")
    a = ap.parse_args(argv)
    try:
        r = check(_load(a.local), _load(a.remote))
    except (OSError, ValueError) as e:
        print(f"READ_ERROR {e}"); return 2
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["ok"] else 1

if __name__ == "__main__":
    sys.exit(main())
