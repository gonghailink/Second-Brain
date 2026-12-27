#!/usr/bin/env python3
"""目录卡代码（本地准备，未入本体/未部署）。
图纸行: 目录卡——数据源目录卡唯一真相，字段/咬合/许可/三锁齐才可售。
口径: 214卡=127源、bite_ok162 mismatch1、licence13、locks0/17、sellable=0。
fail-closed: 缺字段/未咬合/许可未签/三锁未齐/首抓未放行 -> 不可售不点火。
"""
import argparse, hashlib, json, sys

REQUIRED = ("id","title","source","official_url","method","updated_at","lang","api","auth","licence")
LICENCE_OK = {"public_domain","cc0","cc-by","us_gov"}
LOCKS = ("official","licence","bite")

def gaps(card):
    return [f for f in REQUIRED if not card.get(f)]

def evaluate(card, *, james_first_grab=False):
    g = gaps(card)
    bite_ok = bool(card.get("bite_ok")) and not card.get("mismatch")
    licence_signed = card.get("licence") in LICENCE_OK and bool(card.get("licence_signed"))
    locks = {k: bool(card.get("locks",{}).get(k)) for k in LOCKS}
    locks_ok = all(locks.values())
    sellable = (not g) and bite_ok and licence_signed and locks_ok and james_first_grab
    return {"id": card.get("id"), "gaps": g, "bite_ok": bite_ok,
            "licence_signed": licence_signed, "locks": locks,
            "locks_ok": locks_ok, "sellable": sellable,
            "ignition_allowed": sellable, "charging": False}

def dedup(cards):
    seen, dup = {}, []
    for c in cards:
        key = (c.get("source"), c.get("official_url"))
        if key in seen: dup.append(c.get("id"))
        else: seen[key] = c.get("id")
    return {"unique": len(seen), "duplicates": dup}

def card_hash(card):
    return hashlib.sha256(json.dumps(card, sort_keys=True, ensure_ascii=False).encode()).hexdigest()

def selftest():
    full = {f: "x" for f in REQUIRED}
    full.update(id="c1", licence="cc0", licence_signed=True, bite_ok=True,
                locks={k: True for k in LOCKS})
    checks = []
    checks.append(evaluate(full, james_first_grab=True)["sellable"] is True)
    checks.append(evaluate(full)["sellable"] is False)  # 首抓未放行
    c = dict(full); c.pop("method")
    checks.append("method" in evaluate(c, james_first_grab=True)["gaps"])
    c = dict(full, mismatch=True)
    checks.append(evaluate(c, james_first_grab=True)["bite_ok"] is False)
    c = dict(full, licence="cc-by-sa", licence_signed=True)
    checks.append(evaluate(c, james_first_grab=True)["sellable"] is False)  # share-alike 不直售
    c = dict(full, licence_signed=False)
    checks.append(evaluate(c, james_first_grab=True)["sellable"] is False)
    c = dict(full, locks={"official": True, "licence": True, "bite": False})
    checks.append(evaluate(c, james_first_grab=True)["locks_ok"] is False)
    checks.append(evaluate({}, james_first_grab=True)["sellable"] is False)
    d = dedup([full, dict(full, id="c2")])
    checks.append(d["unique"] == 1 and d["duplicates"] == ["c2"])
    checks.append(len(card_hash(full)) == 64)
    checks.append(evaluate(full, james_first_grab=True)["charging"] is False)
    checks.append(evaluate(full)["ignition_allowed"] is False)
    ok = sum(checks)
    print(f"selftest {ok}/{len(checks)} sellable_default=0 locks=0/17")
    return 0 if ok == len(checks) else 1

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("--selftest", action="store_true")
    a = ap.parse_args()
    sys.exit(selftest() if a.selftest else 0)
