#!/usr/bin/env python3
"""5-line baseline same-window rates for the 7+1 thread trial (2026-12-20).

Calibre: files under brain-maintenance/batch*/ by mtime (CST), excluding
.pyc/__pycache__. A delivery unit = batchN/subdir, or a single rolling file
(cockpit-face/govern-exec/night-handover). Token/quota is NOT a main ledger:
burn has no fixed standard and screenshots burn especially much
(user correction 2026-12-20 17:42), so no linear quota extrapolation here.
Fallback if 7 lines cannot be handled is 6 lines, not 5 (user 17:53).
"""
import collections
import datetime
import json
import os

ROOT = os.path.expanduser("~/workspace/brain-maintenance")
CST = datetime.timezone(datetime.timedelta(hours=8))


def ts(hhmm):
    return datetime.datetime.strptime(
        "2026-12-20 " + hhmm, "%Y-%m-%d %H:%M"
    ).replace(tzinfo=CST).timestamp()


def collect():
    files = []
    for dp, dn, fn in os.walk(ROOT):
        rel = os.path.relpath(dp, ROOT)
        parts = rel.split(os.sep)
        if not parts[0].startswith("batch"):
            if rel != ".":
                dn[:] = []
            continue
        if "__pycache__" in parts:
            continue
        for f in fn:
            if f.endswith(".pyc"):
                continue
            p = os.path.join(dp, f)
            st = os.stat(p)
            files.append((st.st_mtime, st.st_size, p))
    return sorted(files)


def unit_of(p):
    parts = os.path.relpath(p, ROOT).split(os.sep)
    return "/".join(parts[:2]) if len(parts) >= 3 else parts[0] + "/" + parts[1]


def category(u):
    for key in ("eco-service", "security", "pricing", "wire-close",
                "cockpit-face", "govern-exec", "night-handover", "evidence"):
        if key in u:
            return key
    return "other"


def window(files, name, start, end, lines):
    sel = [x for x in files if start <= x[0] < end]
    units = {}
    for t, s, p in sel:
        units.setdefault(unit_of(p), []).append((t, s))
    mins = (end - start) / 60.0
    cats = collections.Counter(category(u) for u in units)
    nbytes = sum(s for _, s, _ in sel)
    return {
        "name": name,
        "minutes": round(mins, 1),
        "lines": lines,
        "files": len(sel),
        "bytes": nbytes,
        "units": len(units),
        "units_per_hour": round(len(units) / mins * 60, 1),
        "files_per_hour": round(len(sel) / mins * 60, 1),
        "mb_per_hour": round(nbytes / mins * 60 / 1e6, 2),
        "units_per_line_hour": round(len(units) / mins * 60 / lines, 1),
        "unit_categories": dict(sorted(cats.items())),
    }


def main():
    files = collect()
    out = {
        "date": "2026-12-20",
        "trial": "7 work lines + 1 dialogue line, 17:51-18:44 CST, mid-ledger 18:00",
        "fallback": "6 lines if 7 cannot be handled, NOT back to 5 (user 17:53)",
        "quota_note": "quota % is a rough signal only; no fixed burn standard, "
                      "screenshots burn especially much; no linear extrapolation",
        "windows": [
            window(files, "primary_same53m_16:58-17:51_5line",
                   ts("16:58"), ts("17:51"), 5),
            window(files, "dual111m_16:00-17:51_5line",
                   ts("16:00"), ts("17:51"), 5),
            window(files, "prior53m_15:51-16:44_5line",
                   ts("15:51"), ts("16:44"), 5),
            window(files, "mid_same9m_17:42-17:51_5line_noisy",
                   ts("17:42"), ts("17:51"), 5),
        ],
    }
    here = os.path.dirname(os.path.abspath(__file__))
    with open(os.path.join(here, "baseline.json"), "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
    for w in out["windows"]:
        print(w["name"], "units", w["units"], "units/h", w["units_per_hour"],
              "files/h", w["files_per_hour"], "MB/h", w["mb_per_hour"],
              "units/line/h", w["units_per_line_hour"])
    return out


if __name__ == "__main__":
    main()
