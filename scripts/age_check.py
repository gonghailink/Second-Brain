#!/usr/bin/env python3
"""备份包龄时效校验（图纸行:备份，只本地只读，永不删除不联网）。

与 retention_check（留存数/缺日/最新包天数）、package_check（单包
结构/包龄天数上限）分工：本件专管小时级时效——每日 05:30 CST
出包节律下，最新包距 as_of 多少小时、下一包何时到期、逾期多久、
期望的最新包（as_of 前最近一个 05:30 应出的包）是否缺席、包名
日期与 created_at/manifest_at/receipt_at 三个时刻是否互证（时区
必带、顺序不倒置、滞后不超限）。包龄新鲜 != 已同步 != 已解密
!= 翻证（真数仍 0/4，price=null）。synthetic 永不计真；凭证
形态字段整单拒绝只报字段名不回显。退出码 0 新鲜/临期
1 逾期/危急/无效/合成 2 读不了。
"""
import argparse, json, re, sys
from datetime import date, datetime, time, timedelta, timezone

NAME_RE = re.compile(r"^brain-(\d{4})-(\d{2})-(\d{2})\.json\.gpg$")
CST = timezone(timedelta(hours=8))
PRODUCTION_TIME = time(5, 30)  # 每日 05:30 CST 出包
ALLOWED_FIELDS = {"name", "created_at", "manifest_at", "receipt_at",
                  "synthetic"}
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


def _production_instant(day):
    return datetime.combine(day, PRODUCTION_TIME, tzinfo=CST)


def expected_latest_day(as_of, skew_minutes=5):
    """as_of 前最近一个应已出包的日期（05:30+容差已过才算应出）。"""
    horizon = as_of + timedelta(minutes=skew_minutes)
    today_prod = _production_instant(horizon.astimezone(CST).date())
    if horizon >= today_prod:
        return today_prod.date()
    return today_prod.date() - timedelta(days=1)


def check(items, as_of, fresh_hours=26, due_hours=30,
          critical_hours=48, skew_minutes=5,
          max_created_delta_hours=6, max_manifest_lag_hours=6,
          max_receipt_lag_hours=24):
    """items: [{name, created_at?, manifest_at?, receipt_at?,
    synthetic?}]；as_of 须带时区 datetime。阈值宿主可调不写死，
    须 fresh<=due<=critical。"""
    for label, v in (("fresh_hours", fresh_hours),
                     ("due_hours", due_hours),
                     ("critical_hours", critical_hours)):
        if not isinstance(v, (int, float)) or isinstance(v, bool) or v <= 0:
            raise ValueError(f"{label} 须为正数")
    if not fresh_hours <= due_hours <= critical_hours:
        raise ValueError("阈值须 fresh<=due<=critical")
    if as_of is None or as_of.tzinfo is None:
        raise ValueError("as_of 须带时区")
    base = {"ok": False, "verdict": "invalid", "issues": [],
            "as_of": as_of.isoformat(), "latest": None,
            "latest_age_hours": None, "next_due_at": None,
            "overdue_hours": None, "expected_latest": None,
            "missing_expected": [], "packs": [],
            "flips_true_number": False, "true": "0/4", "price": None}
    if not isinstance(items, list) or not items:
        base["issues"] = ["无包记录实物，包龄无从判定，不冒充新鲜"]
        return base
    errors, rows, seen = [], [], set()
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
        name = it.get("name")
        m = NAME_RE.match(name or "")
        if not m:
            errors.append(f"items[{i}] 包名形态不符: {name!r}"); continue
        try:
            day = date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
        except ValueError:
            errors.append(f"{name} 日期非法"); continue
        if name in seen:
            errors.append(f"{name} 重复列出")
        seen.add(name)
        prod = _production_instant(day)
        if prod > as_of + timedelta(minutes=skew_minutes):
            errors.append(f"{name} 出包时刻 {prod.isoformat()} 晚于 "
                          f"as_of+容差，未来包/时钟错位停手")
        row = {"name": name, "date": day.isoformat(),
               "production_at": prod.isoformat(),
               "age_hours": round(max(
                   (as_of - prod).total_seconds(), 0) / 3600, 3)}
        stamps = {}
        for field in ("created_at", "manifest_at", "receipt_at"):
            if it.get(field) is not None:
                dt = _parse_dt(it[field])
                if dt is None:
                    errors.append(f"{name} {field} 须带时区 ISO 时刻")
                else:
                    stamps[field] = dt
                    row[field] = dt.isoformat()
                    if dt > as_of + timedelta(minutes=skew_minutes):
                        errors.append(f"{name} {field} 晚于 as_of+容差，"
                                      "未来时刻停手")
        created = stamps.get("created_at")
        if created is not None:
            if created.astimezone(CST).date() != day:
                errors.append(f"{name} created_at 的 CST 日期与包名日期"
                              "不符，包名/时刻有一错停手")
            delta_h = abs((created - prod).total_seconds()) / 3600
            row["created_delta_hours"] = round(delta_h, 3)
            if delta_h > max_created_delta_hours:
                errors.append(f"{name} created_at 距 05:30 出包时刻 "
                              f"{delta_h:.1f}h > 上限 "
                              f"{max_created_delta_hours}h，节律漂移查因")
        anchor = created or prod
        for field, limit in (("manifest_at", max_manifest_lag_hours),
                             ("receipt_at", max_receipt_lag_hours)):
            dt = stamps.get(field)
            if dt is None:
                continue
            lag_h = (dt - anchor).total_seconds() / 3600
            row[field.replace("_at", "_lag_hours")] = round(lag_h, 3)
            if lag_h < 0:
                errors.append(f"{name} {field} 早于出包时刻，顺序倒置")
            elif lag_h > limit:
                errors.append(f"{name} {field} 滞后 {lag_h:.1f}h > "
                              f"上限 {limit}h，链路迟滞查因")
        rows.append((day, row))
    if synthetic:
        errors.append("synthetic 记录永不计真包龄")
    if errors:
        base["issues"] = errors
        base["verdict"] = "synthetic_not_counted" if synthetic else "invalid"
        return base
    rows.sort(key=lambda r: r[0])
    latest_day, latest = rows[-1]
    age_h = latest["age_hours"]
    expected = expected_latest_day(as_of, skew_minutes)
    base["expected_latest"] = f"brain-{expected.isoformat()}.json.gpg"
    missing = []
    d = latest_day + timedelta(days=1)
    while d <= expected:
        missing.append(f"brain-{d.isoformat()}.json.gpg")
        d += timedelta(days=1)
    base["missing_expected"] = missing
    next_due = _production_instant(latest_day) + timedelta(days=1)
    base.update({"latest": latest["name"], "latest_age_hours": age_h,
                 "next_due_at": next_due.isoformat(),
                 "overdue_hours": round(max(
                     (as_of - next_due).total_seconds(), 0) / 3600, 3),
                 "packs": [r for _, r in rows]})
    issues = []
    if missing:
        issues.append(f"期望最新包缺席 {len(missing)} 包: {missing}，"
                      "出包/同步可能停摆")
    if age_h <= fresh_hours and not missing:
        verdict = "fresh"
    elif age_h <= due_hours and len(missing) <= 1:
        verdict = "due"
        issues.append(f"最新包龄 {age_h}h 已过新鲜线 {fresh_hours}h，"
                      "临期盯下一包")
    elif age_h <= critical_hours:
        verdict = "overdue"
        issues.append(f"最新包龄 {age_h}h > 临期线 {due_hours}h，逾期")
    else:
        verdict = "critical"
        issues.append(f"最新包龄 {age_h}h > 危急线 {critical_hours}h，"
                      "备份链疑似停摆，立即查因")
    base["verdict"] = verdict
    base["issues"] = issues
    base["ok"] = verdict in ("fresh", "due")
    return base


def main(argv=None):
    ap = argparse.ArgumentParser(description="备份包龄时效只读校验")
    ap.add_argument("listing", nargs="?",
                    help="包记录 JSON 路径，- 为 stdin；缺省报无实物")
    ap.add_argument("--as-of", help="判定时刻 ISO 带时区，默认现在")
    ap.add_argument("--fresh-hours", type=float, default=26)
    ap.add_argument("--due-hours", type=float, default=30)
    ap.add_argument("--critical-hours", type=float, default=48)
    a = ap.parse_args(argv)
    try:
        as_of = _parse_dt(a.as_of) if a.as_of else datetime.now(CST)
        if as_of is None:
            raise ValueError("--as-of 须带时区 ISO 时刻")
        if not a.listing:
            r = check([], as_of)
            print(json.dumps(r, ensure_ascii=False)); return 1
        raw = sys.stdin.read() if a.listing == "-" else \
            open(a.listing, encoding="utf-8").read()
        data = json.loads(raw)
        items = data.get("packs") if isinstance(data, dict) else data
        r = check(items, as_of, fresh_hours=a.fresh_hours,
                  due_hours=a.due_hours, critical_hours=a.critical_hours)
    except (OSError, ValueError) as e:
        print(f"READ_ERROR {e}"); return 2
    print(json.dumps(r, ensure_ascii=False))
    return 0 if r["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
