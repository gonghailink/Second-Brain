#!/usr/bin/env python3
"""多引擎链接验收：链接模式结构验收（不直抓，2026-12-13路线定版）。
验收项：9引擎模板齐全/查询编码正确/无国内引擎/链接为https/参数占位唯一。"""
import json, sys
from urllib.parse import quote_plus, urlparse

ENGINES = [
    ("google", "https://www.google.com/search?q={q}"),
    ("bing", "https://www.bing.com/search?q={q}"),
    ("duckduckgo", "https://duckduckgo.com/?q={q}"),
    ("brave", "https://search.brave.com/search?q={q}"),
    ("yahoo", "https://search.yahoo.com/search?p={q}"),
    ("ecosia", "https://www.ecosia.org/search?q={q}"),
    ("startpage", "https://www.startpage.com/sp/search?query={q}"),
    ("mojeek", "https://www.mojeek.com/search?q={q}"),
    ("qwant", "https://www.qwant.com/?q={q}"),
]
BANNED = ["baidu", "sogou", "so.com", "yandex.cn", "sm.cn"]

def build_links(query):
    if not query.strip(): raise ValueError("empty query")
    q = quote_plus(query)
    return [{"engine": n, "url": t.format(q=q)} for n, t in ENGINES]

def verify(query="test query 中文"):
    checks = []
    links = build_links(query)
    checks.append(("引擎数=9", len(links) == 9))
    checks.append(("引擎名唯一", len({l['engine'] for l in links}) == 9))
    checks.append(("全https", all(urlparse(l['url']).scheme == "https" for l in links)))
    checks.append(("编码正确", all(quote_plus(query) in l['url'] for l in links)))
    checks.append(("无国内引擎", not any(b in l['url'] for l in links for b in BANNED)))
    checks.append(("无占位残留", not any("{q}" in l['url'] for l in links)))
    try:
        build_links("  "); checks.append(("空查询拒绝", False))
    except ValueError:
        checks.append(("空查询拒绝", True))
    return checks, links

if __name__ == "__main__":
    if "--self-test" in sys.argv:
        checks, links = verify()
        for name, ok in checks:
            print(f"{'PASS' if ok else 'FAIL'} {name}")
        passed = sum(ok for _, ok in checks)
        print(f"SELF_TEST {passed}/{len(checks)}")
        sys.exit(0 if passed == len(checks) else 1)
    query = " ".join(a for a in sys.argv[1:] if not a.startswith("--")) or "nexus"
    print(json.dumps(build_links(query), ensure_ascii=False, indent=2))
