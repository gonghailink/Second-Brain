#!/usr/bin/env python3
"""S5 备份主检代码 liudi-backupcheck-code-s5-1227。

12:00 主检只核包面: 包数/最新日/缺日/重复/空包/哈希形/大小异常,
并把四证(解密复验/异地同步/不可变/恢复演练)单独判定。
包面过 != 四证过; 合成证据不抬证; 缺证据 pending 明标, 不冒充闭合。
本地准备: 只判定不解密真包、不碰 R2、不删包、不部署。
sellable=0, charging=false, true_number_flipped=false。
阈值走 config 注入不写死; 锚点(32包/最新2026-12-27/四证0/4)仅作
主检期望入参, 改期望即改判定, 自测覆盖。
"""
import hashlib
import re
import sys
from datetime import date, timedelta

CERTS = ("decrypt_verify", "offsite_sync", "immutable", "restore_drill")
SHA_RE = re.compile(r"^[0-9a-f]{64}$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def _parse_day(s):
    if not isinstance(s, str) or not DATE_RE.match(s):
        return None
    try:
        return date.fromisoformat(s)
    except ValueError:
        return None


def check(packs, evidence=None, config=None, expect=None):
    """主检判定。packs=[{date,bytes,sha256}], evidence={cert:{ok,ref,synthetic}}。

    expect={packs:int, latest:str} 主检期望; config={min_bytes,max_gap_days,
    stale_days,today}。任一坏输入 fail-closed, findings 逐条列明。
    """
    cfg = dict(config or {})
    exp = dict(expect or {})
    today = _parse_day(cfg.get("today", "2026-12-27"))
    min_bytes = cfg.get("min_bytes", 1)
    max_gap = cfg.get("max_gap_days", 7)
    stale_days = cfg.get("stale_days", 1)
    findings = []

    if today is None or not isinstance(min_bytes, int) or min_bytes < 1 \
            or not isinstance(max_gap, int) or max_gap < 0 \
            or not isinstance(stale_days, int) or stale_days < 0:
        return {"ok": False, "findings": ["bad_config"], "certs_passed": 0,
                "certs_total": 4, "closed": False, "sellable": 0,
                "charging": False, "true_number_flipped": False,
                "local_preparation": True}
    if not isinstance(packs, list) or not packs:
        findings.append("no_packs")
        packs = packs if isinstance(packs, list) else []

    days, seen = [], {}
    for p in packs:
        if not isinstance(p, dict):
            findings.append("bad_pack_row")
            continue
        d = _parse_day(p.get("date"))
        if d is None:
            findings.append("bad_pack_date")
            continue
        if d > today:
            findings.append("future_pack:" + d.isoformat())
        if d in seen:
            findings.append("duplicate_pack:" + d.isoformat())
        seen[d] = p
        days.append(d)
        b = p.get("bytes")
        if not isinstance(b, int) or isinstance(b, bool) or b < min_bytes:
            findings.append("empty_or_tiny_pack:" + d.isoformat())
        sha = p.get("sha256")
        if not isinstance(sha, str) or not SHA_RE.match(sha):
            findings.append("bad_sha256:" + d.isoformat())

    days_sorted = sorted(set(days))
    latest = days_sorted[-1] if days_sorted else None
    missing, gaps = [], []
    if days_sorted:
        cur = days_sorted[0]
        while cur <= days_sorted[-1]:
            if cur not in seen:
                missing.append(cur.isoformat())
            cur += timedelta(days=1)
        for a, b in zip(days_sorted, days_sorted[1:]):
            gap = (b - a).days - 1
            if gap > max_gap:
                gaps.append({"from": a.isoformat(), "to": b.isoformat(),
                             "missing_days": gap})
                findings.append("gap_too_large:%s..%s" % (a, b))
        if (today - latest).days > stale_days:
            findings.append("stale_latest:" + latest.isoformat())

    if "packs" in exp and len(packs) != exp["packs"]:
        findings.append("pack_count_mismatch:%d!=%s" % (len(packs), exp["packs"]))
    if "latest" in exp and (latest is None or latest.isoformat() != exp["latest"]):
        findings.append("latest_mismatch:%s!=%s" % (latest, exp["latest"]))

    # 四证: 与包面完全分离, 合成不抬, 无 ref 不算过。
    ev = evidence or {}
    cert_rows = {}
    for c in CERTS:
        e = ev.get(c) if isinstance(ev, dict) else None
        if not isinstance(e, dict) or not e:
            cert_rows[c] = "pending"
        elif e.get("synthetic"):
            cert_rows[c] = "synthetic_only"
        elif e.get("ok") is True and isinstance(e.get("ref"), str) and e["ref"]:
            cert_rows[c] = "passed"
        else:
            cert_rows[c] = "failed"
    passed = sum(1 for v in cert_rows.values() if v == "passed")

    face_ok = not findings
    return {
        "ok": face_ok,
        "face_ok": face_ok,
        "packs": len(packs),
        "latest": latest.isoformat() if latest else None,
        "missing_days": missing,
        "gaps": gaps,
        "findings": findings,
        "certs": cert_rows,
        "certs_passed": passed,
        "certs_total": 4,
        "closed": face_ok and passed == 4,
        "certs_raised_by_face": 0,
        "sellable": 0,
        "charging": False,
        "true_number_flipped": False,
        "local_preparation": True,
    }


def _pack(day, blob=None):
    blob = blob if blob is not None else ("pack-" + day).encode()
    return {"date": day, "bytes": len(blob),
            "sha256": hashlib.sha256(blob).hexdigest()}


def anchor_packs():
    """锚点包面: 32 包, 最新 2026-12-27(合成行, 只验判定逻辑)。"""
    start = date(2026, 11, 26)
    return [_pack((start + timedelta(days=i)).isoformat()) for i in range(32)]


def evolve():
    """变异攻击: 假包面/假四证不得骗过主检。"""
    base = anchor_packs()
    exp = {"packs": 32, "latest": "2026-12-27"}
    attacks = {
        "drop_latest": base[:-1],
        "duplicate_day": base[:-2] + [dict(base[-1]), dict(base[-1])],
        "future_pack": base[:-1] + [_pack("2026-12-28")],
        "empty_pack": base[:-1] + [dict(base[-1], bytes=0)],
        "bad_sha": base[:-1] + [dict(base[-1], sha256="zz")],
        "bad_date": base[:-1] + [dict(base[-1], date="2026-13-40")],
        "stale": [_pack((date(2026, 11, 20) + timedelta(days=i)).isoformat())
                  for i in range(32)],
    }
    leaked = [name for name, packs in attacks.items()
              if check(packs, expect=exp)["face_ok"]]
    syn = {c: {"ok": True, "synthetic": True, "ref": "syn"} for c in CERTS}
    if check(base, evidence=syn, expect=exp)["certs_passed"] != 0:
        leaked.append("synthetic_certs")
    noref = {c: {"ok": True} for c in CERTS}
    if check(base, evidence=noref, expect=exp)["closed"]:
        leaked.append("noref_certs")
    return {"sealed": not leaked, "leaked": leaked,
            "attacks": len(attacks) + 2}


def selftest():
    checks = []
    base = anchor_packs()
    exp = {"packs": 32, "latest": "2026-12-27"}

    r = check(base, expect=exp)
    checks.append(r["face_ok"] and r["packs"] == 32
                  and r["latest"] == "2026-12-27")          # 锚点包面过
    checks.append(r["certs_passed"] == 0 and not r["closed"]
                  and r["certs_raised_by_face"] == 0)        # 四证仍 0/4
    checks.append(all(v == "pending" for v in r["certs"].values()))
    checks.append(r["missing_days"] == [] and r["gaps"] == [])

    real = {c: {"ok": True, "ref": "ev-" + c} for c in CERTS}
    checks.append(check(base, evidence=real, expect=exp)["closed"])  # 真四证才闭
    part = dict(real); part["immutable"] = {"ok": False, "ref": "x"}
    checks.append(check(base, evidence=part, expect=exp)["certs_passed"] == 3)

    checks.append(not check(base[:-1], expect=exp)["face_ok"])        # 少一包
    checks.append(not check([], expect=exp)["face_ok"])               # 空
    checks.append(not check("junk", expect=exp)["face_ok"])           # 坏类型
    dup = base[:-2] + [dict(base[-1]), dict(base[-1])]
    checks.append(any(f.startswith("duplicate_pack")
                      for f in check(dup, expect=exp)["findings"]))
    hole = [p for p in base if p["date"] != "2026-12-20"]
    rh = check(hole)
    checks.append(rh["missing_days"] == ["2026-12-20"])               # 缺日列明
    checks.append(check(hole, config={"max_gap_days": 0})["gaps"] != [])
    checks.append(check(base, config={"min_bytes": 10 ** 9})["face_ok"] is False)  # 阈值 config
    checks.append(check(base, expect={"packs": 31})["face_ok"] is False)  # 期望可改
    checks.append(check(base, config={"today": "junk"})["ok"] is False)   # 坏 config 关闸
    checks.append(r["sellable"] == 0 and r["charging"] is False
                  and r["true_number_flipped"] is False
                  and r["local_preparation"] is True)
    ev = evolve()
    checks.append(ev["sealed"] and ev["leaked"] == [])

    n = sum(checks)
    print("selftest %d/%d packs=32 latest=2026-12-27 certs=0/4 closed=False "
          "evolve_sealed=%s" % (n, len(checks), ev["sealed"]))
    return 0 if n == len(checks) else 1


if __name__ == "__main__":
    sys.exit(selftest())
