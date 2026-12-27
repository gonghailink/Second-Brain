#!/usr/bin/env python3
"""星图五门牌注入+提前闭合修复：只改本地副本，输出 diff 摘要与计数。"""
import hashlib, json, re, shutil
from pathlib import Path

SRC = Path.home() / "workspace/goals/mothership-cockpit-development/files/mothership-cockpit-slice.html"
GUARD = SRC.parent / "chair-pre-append-guard.mjs"
WORK = Path.home() / "workspace/custom-skills/obsidian-wiki-brain/wiki/star-patch-work"

DOORS = [
    ('<section class="stage" aria-label="星图指线">', '<section id="star-map-zhixian" class="stage" aria-label="星图指线">'),
    ('<section class="side" aria-label="语义搜索">', '<section id="semantic-search" class="side" aria-label="语义搜索">'),
]
# 行1019三件裸 <section> 按标题锚逐件替换
TITLE_DOORS = [
    ("最新架构图纸整合（CMD067）", "latest-architecture-blueprint-cmd067"),
    ("用户全程旅程", "user-full-journey"),
    ("开关族扩容六件", "switch-family-expansion-six"),
]

def counts(html):
    secs = re.findall(r"<section\b[^>]*>", html)
    ids = [re.search(r'\bid="([^"]+)"', s).group(1) for s in secs if re.search(r'\bid="', s)]
    return {
        "bytes": len(html.encode()),
        "sha256": hashlib.sha256(html.encode()).hexdigest(),
        "section_open": len(secs),
        "section_close": len(re.findall(r"</section\s*>", html)),
        "with_id": len(ids), "unique_id": len(set(ids)),
        "dup_id": len(ids) - len(set(ids)), "no_id": len(secs) - len(ids),
        "html_open": len(re.findall(r"<html\b", html)), "html_close": len(re.findall(r"</html\s*>", html)),
        "body_open": len(re.findall(r"<body\b", html)), "body_close": len(re.findall(r"</body\s*>", html)),
        "tail_closed": bool(re.search(r"</body\s*>\s*</html\s*>\s*$", html)),
    }

def main():
    WORK.mkdir(parents=True, exist_ok=True)
    orig = SRC.read_text(encoding="utf-8")
    before = counts(orig)
    html = orig
    diff = []
    lines = orig.split("\n")
    for old, new in DOORS:
        assert html.count(old) == 1, old
        ln = next(i + 1 for i, l in enumerate(lines) if old in l)
        html = html.replace(old, new, 1)
        diff.append({"line": ln, "old": old, "new": new})
    for title, cid in TITLE_DOORS:
        # 裸 <section> 后（同行内）出现标题锚，逐件替换最近一处
        pat = re.compile(r"<section>(?=[^<]*(?:<[^>]+>)*[^<]*" + re.escape(title) + r")")
        m = pat.search(html)
        assert m, title
        ln = html[:m.start()].count("\n") + 1
        html = html[:m.start()] + f'<section id="{cid}">' + html[m.end():]
        diff.append({"line": ln, "old": "<section>", "new": f'<section id="{cid}">', "anchor": title})
    # 提前闭合：删两组 </body>\n</html>\n（其后仍有 section 内容），尾补一组
    premature = [(m.start(), m.end()) for m in re.finditer(r"</body>\n</html>\n?", html)]
    removed = []
    for pos, end in premature:
        ln = html[:pos].count("\n") + 1
        after = html[end:]
        if "<section" in after:
            removed.append(ln)
    html2 = html
    # 从后往前删，避免偏移
    for pos, end in reversed(premature):
        after = html2[end:]
        if "<section" in after:
            html2 = html2[:pos] + html2[end:]
    html = html2
    tail_added = False
    if not re.search(r"</body\s*>\s*</html\s*>\s*$", html):
        if not html.endswith("\n"):
            html += "\n"
        html += "</body>\n</html>\n"
        tail_added = True
    after = counts(html)
    (WORK / "mothership-cockpit-slice.html").write_text(html, encoding="utf-8")
    shutil.copy(GUARD, WORK / "chair-pre-append-guard.mjs")
    summary = {"before": before, "after": after, "diff": diff,
               "premature_close_removed_lines": removed, "tail_added": tail_added,
               "net_bytes": after["bytes"] - before["bytes"]}
    (WORK / "patch-summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False, indent=2))

if __name__ == "__main__":
    main()
