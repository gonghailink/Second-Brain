#!/usr/bin/env python3
"""留存策略校验（图纸行:备份，只本地只读，永不删除不联网）。

与 keep2_check 分工：keep2 管「拟删哪几包与批复对版」，本件管留存策略
本身是否守住——远端只留最新 N 包（默认 keep=2，KEEP2-APPROVAL 口径）、
最新包够不够新（每日 05:30 出包，默认最新包距 as_of 不超过 2 天）、
包日期之间有没有缺日、包名日期是否跑到未来、manifest sidecar 若列出
须与包同日对版。输入远端只读 list JSON（[{name,bytes,sha256?,manifest?}]
或 {"packs":[...]}）；超留只列拟删候选，删除属保留域，批后主席亲跑。
判定 compliant / over_retained / stale / invalid，issues 逐条点名；
ok 只认 compliant，超留或陈旧不冒充守住。退出码 0 合规 / 1 不合规 / 2 读不了。
"""
import argparse, json, re, sys
from datetime import date, timedelta

NAME_RE = re.compile(r"^brain-(\d{4})-(\d{2})-(\d{2})\.json\.gpg$")
SHA_RE = re.compile(r"^[0-9a-f]{64}$")
ALLOWED_FIELDS = {"name", "bytes", "sha256", "manifest"}


def _parse_day(text):
    y, m, d = (int(x) for x in text.split("-"))
    return date(y, m, d)


def check(packs, as_of, keep=2, max_latest_age_days=2, max_gap_days=None):
    """as_of: date。keep/max_latest_age_days 为非负整数策略，宿主可调不写死。"""
    if not isinstance(keep, int) or isinstance(keep, bool) or keep < 1:
        raise ValueError("keep 须为正整数")
    if not isinstance(max_latest_age_days, int) or isinstance(max_latest_age_days, bool) or max_latest_age_days < 0:
        raise ValueError("max_latest_age_days 须为非负整数")
    if max_gap_days is not None and (not isinstance(max_gap_days, int) or isinstance(max_gap_days, bool) or max_gap_days < 1):
        raise ValueError("max_gap_days 须为正整数或 None")
    errors, seen = [], {}
    if not isinstance(packs, list) or not packs:
        return {"ok": False, "verdict": "invalid", "issues": ["packs 须为非空列表"],
                "keep": [], "delete_candidates": [], "gaps": []}
    for i, p in enumerate(packs):
        if not isinstance(p, dict):
            errors.append(f"packs[{i}] 非对象"); continue
        extra = sorted(set(p) - ALLOWED_FIELDS)
        if extra:  # 只报字段名不回显值，防凭证/条目混入清单
            errors.append(f"packs[{i}] 多出字段: {extra}")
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
        manifest = p.get("manifest")
        if manifest is not None and manifest != f"brain-{d.isoformat()}.manifest.json":
            errors.append(f"{name} manifest 须同日对版 brain-{d.isoformat()}.manifest.json: {manifest!r}")
        if d > as_of:
            errors.append(f"{name} 日期在未来（as_of={as_of.isoformat()}），时钟或包名有误停手查")
    if errors:
        return {"ok": False, "verdict": "invalid", "issues": errors,
                "keep": [], "delete_candidates": [], "gaps": []}
    ordered = sorted(seen, key=lambda n: seen[n])
    days = [seen[n] for n in ordered]
    keep_names = ordered[-keep:]
    delete = ordered[:-keep] if len(ordered) > keep else []
    by_name = {p["name"]: p for p in packs}
    latest_age = (as_of - days[-1]).days
    gaps = []
    for prev, cur in zip(days, days[1:]):
        span = (cur - prev).days
        if span > 1:
            gaps.append({"after": prev.isoformat(), "before": cur.isoformat(),
                         "missing_days": span - 1,
                         "missing_dates": [(prev + timedelta(days=k)).isoformat()
                                           for k in range(1, span)]})
    issues = []
    if delete:
        issues.append(f"超留 {len(delete)} 包（留存上限 {keep}），拟删候选只列不删，删除须批")
    if latest_age > max_latest_age_days:
        issues.append(f"最新包 {ordered[-1]} 距 as_of {latest_age} 天 > 上限 {max_latest_age_days} 天，出包/同步可能停摆")
    if max_gap_days is not None:
        for g in gaps:
            if g["missing_days"] + 1 > max_gap_days:
                issues.append(f"缺日 {g['after']}→{g['before']} 缺 {g['missing_days']} 天，超间隔上限 {max_gap_days} 天")
    if latest_age > max_latest_age_days:
        verdict = "stale"
    elif issues:
        verdict = "over_retained"
    else:
        verdict = "compliant"
    return {"ok": verdict == "compliant", "verdict": verdict, "issues": issues,
            "as_of": as_of.isoformat(), "keep_limit": keep, "total": len(ordered),
            "keep": keep_names, "delete_candidates": delete,
            "delete_bytes": sum(by_name[n]["bytes"] for n in delete),
            "total_bytes": sum(by_name[n]["bytes"] for n in ordered),
            "latest": ordered[-1], "latest_age_days": latest_age,
            "oldest": ordered[0], "oldest_age_days": (as_of - days[0]).days,
            "span_days": (days[-1] - days[0]).days, "gaps": gaps,
            "price": None, "true_number": "0/4"}


def main(argv=None):
    ap = argparse.ArgumentParser(description="留存策略只读校验，不删除")
    ap.add_argument("listing", help="远端 list JSON 路径，- 为 stdin")
    ap.add_argument("--as-of", help="判定日 YYYY-MM-DD，默认今天")
    ap.add_argument("--keep", type=int, default=2)
    ap.add_argument("--max-latest-age-days", type=int, default=2)
    ap.add_argument("--max-gap-days", type=int)
    a = ap.parse_args(argv)
    try:
        raw = sys.stdin.read() if a.listing == "-" else open(a.listing, encoding="utf-8").read()
        data = json.loads(raw)
        packs = data.get("packs") if isinstance(data, dict) else data
        as_of = _parse_day(a.as_of) if a.as_of else date.today()
        r = check(packs, as_of, keep=a.keep,
                  max_latest_age_days=a.max_latest_age_days, max_gap_days=a.max_gap_days)
    except (OSError, ValueError) as e:
        print(f"READ_ERROR {e}"); return 2
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
