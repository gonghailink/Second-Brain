#!/usr/bin/env python3
"""指线星图代码：星=知识点，中心大脑永不换，指线定位到星。
图纸行：指线星图。本地准备，未入本体、未部署，sellable=0。"""
import re, sys

def build_index(html):
    secs = re.findall(r'<section[^>]*\bid="([^"]+)"', html)
    all_secs = len(re.findall(r'<section\b', html))
    return {"stars": secs, "total": all_secs, "no_id": all_secs - len(secs),
            "duplicate": len(secs) - len(set(secs)), "center": "brain"}

def point(index, query):
    q = query.lower()
    hits = [s for s in index["stars"] if q in s.lower()]
    return {"query": query, "hits": hits, "center_unchanged": True}

def doorplate_ok(index):
    return index["no_id"] == 0 and index["duplicate"] == 0

def selftest():
    html = '<section id="brain-core"></section><section id="member"></section><section></section>'
    idx = build_index(html); checks = []
    checks.append(idx["total"] == 3 and idx["no_id"] == 1)
    checks.append(point(idx, "member")["hits"] == ["member"])
    checks.append(point(idx, "zzz")["hits"] == [])
    checks.append(doorplate_ok(build_index('<section id="a"></section>')))
    checks.append(not doorplate_ok(idx))
    checks.append(idx["center"] == "brain")
    ok = all(checks)
    print(f"selftest {sum(checks)}/{len(checks)} sellable=0")
    return 0 if ok else 1

if __name__ == "__main__":
    sys.exit(selftest() if "--selftest" in sys.argv else 0)
