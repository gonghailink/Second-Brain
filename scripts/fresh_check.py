#!/usr/bin/env python3
"""备份证据快照新鲜度校验（图纸行:备份，只本地只读，永不联网）。

与 age_check（最新包的包龄/出包节律）、retention_check（留存数）、
gateway_check（单次探针回执）分工：本件专管「拿来判定的证据本身
够不够新」——bucket 列举 / manifest / receipt / gateway 探针 /
package 五路观测各自 observed_at 距 as_of 的年龄、五路之间观测窗
是否对齐（最旧与最新观测相差不超限）、必备路是否齐全。旧快照
拼出的「合规」不算数：任一路过期或观测窗错位，判定降级为
stale/skewed，须重新观测后才许进入翻证判定。快照新鲜 != 备份
已同步 != 已解密 != 翻证（真数仍 0/4，price=null）。synthetic
永不计真；凭证形态字段整单拒绝只报字段名不回显。
退出码 0 新鲜对齐 / 1 过期·错位·不齐·无效·合成 / 2 读不了。
"""
import argparse, json, sys
from datetime import datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
SOURCES = ("bucket", "manifest", "receipt", "gateway", "package")
DEFAULT_REQUIRED = ("bucket", "manifest", "receipt")
ALLOWED_FIELDS = {"source", "observed_at", "synthetic"}
CREDENTIAL_HINTS = ("passphrase", "password", "secret", "token",
                    "credential", "private_key", "api_key")


def _parse_dt(text):
    if not isinstance(text, str):
        return None
    try:
        dt = datetime.fromisoformat(text.replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo is not None else None


def check(items, as_of, required=DEFAULT_REQUIRED, max_age_minutes=120,
          max_skew_minutes=30, future_tolerance_minutes=5):
    """items: [{source, observed_at, synthetic?}]；as_of 须带时区。

    required 为必备观测路（子集于 SOURCES）；阈值宿主可调不写死，
    须为正数且 max_skew<=max_age（错位上限宽于年龄上限无意义）。
    """
    for label, v in (("max_age_minutes", max_age_minutes),
                     ("max_skew_minutes", max_skew_minutes),
                     ("future_tolerance_minutes",
                      future_tolerance_minutes)):
        if not isinstance(v, (int, float)) or isinstance(v, bool) or v < 0:
            raise ValueError(f"{label} 须为非负数")
    if max_age_minutes <= 0 or max_skew_minutes > max_age_minutes:
        raise ValueError("须 max_age_minutes>0 且 max_skew<=max_age")
    if as_of is None or as_of.tzinfo is None:
        raise ValueError("as_of 须带时区")
    required = tuple(required or ())
    unknown_req = [s for s in required if s not in SOURCES]
    if unknown_req:
        raise ValueError(f"required 含未知观测路: {unknown_req}")
    base = {"ok": False, "verdict": "invalid", "issues": [],
            "as_of": as_of.isoformat(), "required": list(required),
            "missing": [], "stale": [], "observations": [],
            "window_skew_minutes": None, "oldest": None, "newest": None,
            "flips_true_number": False, "true": "0/4", "price": None}
    if not isinstance(items, list) or not items:
        base["issues"] = ["无观测快照实物，新鲜度无从判定，不冒充新鲜"]
        base["missing"] = list(required)
        return base
    errors, rows, seen = [], {}, set()
    synthetic = False
    for i, it in enumerate(items):
        if not isinstance(it, dict):
            errors.append(f"items[{i}] 非对象"); continue
        for key in it:
            if any(h in str(key).lower() for h in CREDENTIAL_HINTS):
                errors.append(f"items[{i}] 含凭证形态字段: {key}（不回显值）")
        extra = sorted(set(it) - ALLOWED_FIELDS)
        if extra:
            errors.append(f"items[{i}] 多出字段: {extra}")
        if it.get("synthetic") is True:
            synthetic = True
        source = it.get("source")
        if source not in SOURCES:
            errors.append(f"items[{i}] 未知观测路: {source!r}"); continue
        if source in seen:
            errors.append(f"{source} 重复观测，同一路只认一张快照，"
                          "新旧混拼停手")
            continue
        seen.add(source)
        dt = _parse_dt(it.get("observed_at"))
        if dt is None:
            errors.append(f"{source} observed_at 须带时区 ISO 时刻")
            continue
        if dt > as_of + timedelta(minutes=future_tolerance_minutes):
            errors.append(f"{source} observed_at 晚于 as_of+容差，"
                          "未来快照/时钟错位停手")
            continue
        age_min = max((as_of - dt).total_seconds(), 0) / 60
        rows[source] = {"source": source, "observed_at": dt.isoformat(),
                        "age_minutes": round(age_min, 3),
                        "stale": age_min > max_age_minutes, "_dt": dt}
    if synthetic:
        errors.append("synthetic 快照永不计真新鲜度")
    missing = [s for s in required if s not in rows]
    base["missing"] = missing
    base["observations"] = [
        {k: v for k, v in rows[s].items() if k != "_dt"}
        for s in SOURCES if s in rows]
    if rows:
        ordered = sorted(rows.values(), key=lambda r: r["_dt"])
        base["oldest"] = ordered[0]["source"]
        base["newest"] = ordered[-1]["source"]
        base["window_skew_minutes"] = round(
            (ordered[-1]["_dt"] - ordered[0]["_dt"]).total_seconds() / 60, 3)
    base["stale"] = [s for s in SOURCES
                     if s in rows and rows[s]["stale"]]
    if errors:
        base["issues"] = errors
        base["verdict"] = "synthetic_not_counted" if synthetic else "invalid"
        return base
    issues = []
    if missing:
        issues.append(f"必备观测路缺席 {missing}，证据不齐不判定，"
                      "补观测后再判")
    if base["stale"]:
        detail = ", ".join(
            f"{s} 龄 {rows[s]['age_minutes']}min" for s in base["stale"])
        issues.append(f"快照过期（上限 {max_age_minutes}min）: {detail}，"
                      "旧快照不作证，重新观测")
    skew = base["window_skew_minutes"]
    if skew is not None and skew > max_skew_minutes:
        issues.append(f"观测窗错位 {skew}min > 上限 {max_skew_minutes}min"
                      f"（最旧 {base['oldest']} / 最新 {base['newest']}），"
                      "不同时刻的证据拼判定停手，同一窗口重观测")
    if missing:
        verdict = "incomplete"
    elif base["stale"]:
        verdict = "stale"
    elif skew is not None and skew > max_skew_minutes:
        verdict = "skewed"
    else:
        verdict = "fresh"
    base["verdict"] = verdict
    base["issues"] = issues
    base["ok"] = verdict == "fresh"
    return base


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份证据快照新鲜度只读校验")
    ap.add_argument("listing", nargs="?",
                    help="观测快照 JSON 路径，- 为 stdin；缺省报无实物")
    ap.add_argument("--as-of", help="判定时刻 ISO 带时区，默认现在")
    ap.add_argument("--required", default=",".join(DEFAULT_REQUIRED),
                    help="必备观测路逗号分隔，空串表示不设必备")
    ap.add_argument("--max-age-minutes", type=float, default=120)
    ap.add_argument("--max-skew-minutes", type=float, default=30)
    a = ap.parse_args(argv)
    try:
        as_of = _parse_dt(a.as_of) if a.as_of else datetime.now(CST)
        if as_of is None:
            raise ValueError("--as-of 须带时区 ISO 时刻")
        required = tuple(s for s in a.required.split(",") if s)
        if not a.listing:
            r = check([], as_of, required=required)
            print(json.dumps(r, ensure_ascii=False)); return 1
        raw = sys.stdin.read() if a.listing == "-" else \
            open(a.listing, encoding="utf-8").read()
        data = json.loads(raw)
        items = data.get("observations") if isinstance(data, dict) else data
        r = check(items, as_of, required=required,
                  max_age_minutes=a.max_age_minutes,
                  max_skew_minutes=a.max_skew_minutes)
    except (OSError, ValueError) as e:
        print(f"READ_ERROR {e}"); return 2
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
