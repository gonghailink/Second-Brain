#!/usr/bin/env python3
"""编译保留 keywords/aliases 二行 (2026-12-25 S3, James令: Skill施工完应用起来)

规矩 (防重编丢失):
- keywords/aliases 是编译层人工归属的路由行 (日常词专格唯一归属),
  不是正本内容; 重编 derived 页时编译器必须原样保留此二行, 不许丢、
  不许改词、不许重复加。
- 优先级: 正本/源文件显式 keywords/aliases > 旧 derived 页已归属二行 >
  无 (不发明、不垫词; 缺行如实报缺, 由人工归属后补)。
- 两种现行写法都认: 页头列表行 `- keywords: ...` / `- aliases: ...`,
  与 frontmatter 行 `keywords: ...` / `aliases: ...` (10h 薄格)。
  保留时连同写法与锚点 (前一行) 一起记, 注入回原位; 锚点不在时
  frontmatter 写法插回 frontmatter 末尾, 列表写法插到 links/claim 行后。
- 注入幂等: 先剔除新文本已有同名行再注入, 跑两次结果不变、不出双行。
- 本模块只管保留二行, 不改正本、不判词对错、不推仓。

用法 (自检):
  compile_preserve.py check <derived目录>   # 逐页报二行在/缺 (index.md 除外)
"""
import re
import sys
from pathlib import Path

LINE_RE = re.compile(r"^(-\s*)?(keywords|aliases):\s*(.*?)\s*$")


def extract_preserved(text):
    """从旧 derived 页抽 keywords/aliases 二行 (值/写法/锚点), 缺哪行就不记哪行。"""
    preserved = {}
    lines = text.splitlines()
    for i, ln in enumerate(lines):
        m = LINE_RE.match(ln)
        if m and m.group(3):
            anchor = next((lines[j] for j in range(i - 1, -1, -1)
                           if lines[j].strip() and not LINE_RE.match(lines[j])), None)
            preserved[m.group(2)] = {
                "value": m.group(3),
                "style": "list" if m.group(1) else "frontmatter",
                "anchor": anchor,
            }
    return preserved


def _render(name, item):
    prefix = "- " if item["style"] == "list" else ""
    return f"{prefix}{name}: {item['value']}"


def inject_preserved(new_text, preserved):
    """把保留二行注入重编新文本: 先剔同名旧行 (幂等), 再按锚点/写法落位。"""
    if not preserved:
        return new_text
    lines = [ln for ln in new_text.splitlines() if not LINE_RE.match(ln)]
    for name in ("keywords", "aliases"):
        item = preserved.get(name)
        if not item:
            continue
        rendered = _render(name, item)
        pos = None
        if item.get("anchor") and item["anchor"] in lines:
            pos = lines.index(item["anchor"]) + 1
            # 同锚点二行: aliases 落在已注入 keywords 之后, 保原序
            while pos < len(lines) and LINE_RE.match(lines[pos]):
                pos += 1
        elif item["style"] == "frontmatter" and lines[:1] == ["---"] and "---" in lines[1:]:
            pos = lines.index("---", 1)
        else:
            for pat in (r"^- links:", r"^- claim:", r"^- source_sha256:"):
                hit = next((i for i, ln in enumerate(lines) if re.match(pat, ln)), None)
                if hit is not None:
                    pos = hit + 1
                    while pos < len(lines) and LINE_RE.match(lines[pos]):
                        pos += 1
                    break
        if pos is None:
            pos = len(lines)
        lines.insert(pos, rendered)
    out = "\n".join(lines)
    return out + "\n" if new_text.endswith("\n") else out


def preserve_on_recompile(old_text, new_text, source_text=None):
    """重编保留入口: 源显式二行优先, 否则旧 derived 二行, 都无则原样返回新文本。"""
    preserved = extract_preserved(source_text) if source_text else {}
    for name, item in extract_preserved(old_text or "").items():
        preserved.setdefault(name, item)
    return inject_preserved(new_text, preserved)


def check_dir(directory):
    pages = sorted(p for p in Path(directory).glob("*.md") if p.name != "index.md")
    missing = []
    for p in pages:
        got = extract_preserved(p.read_text(encoding="utf-8"))
        lack = [n for n in ("keywords", "aliases") if n not in got]
        if lack:
            missing.append(f"{p.name}:缺{','.join(lack)}")
    print(f"pages={len(pages)} both_lines={len(pages) - len(missing)} missing={len(missing)}")
    for m in missing:
        print(m)
    return 1 if missing else 0


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "check":
        sys.exit(check_dir(sys.argv[2]))
    print(__doc__)
    sys.exit(2)
