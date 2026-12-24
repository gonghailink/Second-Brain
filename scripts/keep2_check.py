#!/usr/bin/env python3
"""keep-2 校验（图纸行:备份，只本地只读，不连远端不删除）。

输入远端只读 list 的 JSON（[{name, bytes, sha256?}, ...] 或 {"packs":[...]}），
校验：包名形态 brain-YYYY-MM-DD.json.gpg、日期合法不重复、字节为正整数、
sha256 若给须 64 位十六进制；按日期排序，最新 2 包保留、其余列拟删。
可选 --approved 批复清单 JSON（{keep:[...], delete:[...]}）：实列与批复
任一不符即 DRIFT 停手（清单过期不得盲删，KEEP2-APPROVAL.md §3/§4）。
本件永不删除、永不联网；删除属保留域，批后主席亲跑逐包点名删。
退出码 0=校验过（拟删可为空） 1=校验错/DRIFT 2=读不了输入。
"""
import argparse, json, re, sys
from datetime import date

NAME_RE = re.compile(r"^brain-(\d{4})-(\d{2})-(\d{2})\.json\.gpg$")
SHA_RE = re.compile(r"^[0-9a-f]{64}$")
KEEP = 2

def check(packs, approved=None):
    errors, seen = [], {}
    if not isinstance(packs, list) or not packs:
        return {"ok": False, "errors": ["packs 须为非空列表"], "keep": [], "delete": []}
    for i, p in enumerate(packs):
        if not isinstance(p, dict):
            errors.append(f"packs[{i}] 非对象"); continue
        name, size, sha = p.get("name"), p.get("bytes"), p.get("sha256")
        m = NAME_RE.match(name or "")
        if not m:
            errors.append(f"packs[{i}] 包名形态不符: {name!r}"); continue
        try:
            d = date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
        except ValueError:
            errors.append(f"{name} 日期非法"); continue
        if name in seen:
            errors.append(f"{name} 重复列出")
        seen[name] = d
        if not isinstance(size, int) or isinstance(size, bool) or size <= 0:
            errors.append(f"{name} bytes 须为正整数: {size!r}")
        if sha is not None and not SHA_RE.match(str(sha)):
            errors.append(f"{name} sha256 须 64 位小写十六进制")
    if errors:
        return {"ok": False, "errors": errors, "keep": [], "delete": []}
    ordered = sorted(seen, key=lambda n: seen[n])
    keep, delete = ordered[-KEEP:], ordered[:-KEEP] if len(ordered) > KEEP else []
    by_name = {p["name"]: p for p in packs}
    result = {"ok": True, "errors": [], "keep": keep, "delete": delete,
              "delete_bytes": sum(by_name[n]["bytes"] for n in delete),
              "total": len(ordered), "drift": False}
    if approved is not None:
        ak, ad = sorted(approved.get("keep", [])), sorted(approved.get("delete", []))
        if ak != sorted(keep) or ad != sorted(delete):
            result.update(ok=False, drift=True,
                          errors=[f"DRIFT 批复 keep={ak} delete={ad} 与实列 keep={sorted(keep)} delete={sorted(delete)} 不符，停手重报不多删"])
    return result

def main(argv=None):
    ap = argparse.ArgumentParser(description="keep-2 只读校验，不删除")
    ap.add_argument("listing", help="远端 list JSON 路径，- 为 stdin")
    ap.add_argument("--approved", help="批复清单 JSON {keep,delete}")
    a = ap.parse_args(argv)
    try:
        raw = sys.stdin.read() if a.listing == "-" else open(a.listing, encoding="utf-8").read()
        data = json.loads(raw)
        packs = data.get("packs") if isinstance(data, dict) else data
        approved = json.load(open(a.approved, encoding="utf-8")) if a.approved else None
    except (OSError, ValueError) as e:
        print(f"READ_ERROR {e}"); return 2
    r = check(packs, approved)
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["ok"] else 1

if __name__ == "__main__":
    sys.exit(main())
