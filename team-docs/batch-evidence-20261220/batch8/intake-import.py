#!/usr/bin/env python3
"""Frontier 蓄池 -> 吸收台账导入（幂等）。
解析 frontier-pool.md 的 F-条目（分类/编号/日期/标题/官方链接），
合并进 absorption-ledger.csv：新条目以 待吸收 入账，
已存在条目保留人工字段（吸收状态/落地器官/判定/备注）只刷新事实字段。
重复运行不增行。--self-test 跑合成夹具。
"""
import argparse, csv, re, sys, tempfile
from pathlib import Path

POOL = Path.home()/"workspace/goals/external-knowledge-intake-method-design/hidden_files/frontier-pool.md"
LEDGER = Path(__file__).parent/"absorption-ledger.csv"
FIELDS = ["id","category","date","title","url","吸收状态","落地器官","判定","备注"]
ENTRY = re.compile(r"^- \*\*(F-\d{8}-\d+)\*\*｜([^｜]+)｜(.+)$")

def parse(text):
    cat, out, seen = "未分类", [], set()
    # 池内有两条粘连同行（F-20261212-057 与 F-20261208-012），先按条目头切分
    text = re.sub(r"(?<!^)(?<!\n)- \*\*(F-\d{8}-\d+)\*\*", r"\n- **\1**", text)
    for line in text.splitlines():
        if line.startswith("### "):
            cat = line[4:].strip()
        m = ENTRY.match(line.strip())
        if not m or m.group(1) in seen:
            continue
        seen.add(m.group(1))
        rest = m.group(3)
        url = ""
        um = re.search(r"https?://\S+", rest)
        if um:
            url = um.group(0).rstrip("）)。，,")
            rest = rest[:um.start()].rstrip("｜:： 官方")
        out.append({"id":m.group(1),"category":cat,"date":m.group(2).strip(),
                    "title":rest.strip()[:200],"url":url,
                    "吸收状态":"待吸收","落地器官":"","判定":"待补","备注":""})
    return out

def merge(entries, ledger_path):
    old = {}
    if ledger_path.exists():
        with ledger_path.open(encoding="utf-8") as f:
            old = {r["id"]: r for r in csv.DictReader(f)}
    added = kept = 0
    rows = []
    for e in entries:
        if e["id"] in old:
            o = old[e["id"]]
            for k in ("吸收状态","落地器官","判定","备注"):
                e[k] = o.get(k,"") or e[k]
            kept += 1
        else:
            added += 1
        rows.append(e)
    # 台账中池外旧行保留不删（吸收记录不随清理消失）
    for oid, o in old.items():
        if oid not in {e["id"] for e in entries}:
            rows.append({k:o.get(k,"") for k in FIELDS})
    rows.sort(key=lambda r: r["id"])
    with ledger_path.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS); w.writeheader(); w.writerows(rows)
    return added, kept, len(rows)

def self_test():
    sample = """### 测试类
- **F-20261220-001**｜2026-12-20｜甲项目发布｜官方：https://example.com/a
- **F-20261220-001**｜2026-12-20｜重复行应去重｜官方：https://example.com/dup
- **F-20261220-002**｜2026-12-19｜乙项目无链接
"""
    entries = parse(sample)
    assert len(entries) == 2, entries
    assert entries[0]["url"] == "https://example.com/a" and entries[0]["category"] == "测试类"
    with tempfile.TemporaryDirectory() as d:
        p = Path(d)/"ledger.csv"
        assert merge(entries, p) == (2, 0, 2)
        # 人工改状态后重导入：保留人工字段、不增行
        rows = list(csv.DictReader(p.open(encoding="utf-8")))
        rows[0]["吸收状态"] = "已吸收"; rows[0]["落地器官"] = "语义引擎"
        with p.open("w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=FIELDS); w.writeheader(); w.writerows(rows)
        assert merge(entries, p) == (0, 2, 2)
        rows = list(csv.DictReader(p.open(encoding="utf-8")))
        assert rows[0]["吸收状态"] == "已吸收" and rows[0]["落地器官"] == "语义引擎"
    print("SELF_TEST PASS parse/dedupe/idempotent/preserve-human-fields")

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pool", default=str(POOL))
    ap.add_argument("--ledger", default=str(LEDGER))
    ap.add_argument("--self-test", action="store_true")
    a = ap.parse_args()
    if a.self_test:
        self_test(); return
    entries = parse(Path(a.pool).read_text(encoding="utf-8"))
    added, kept, total = merge(entries, Path(a.ledger))
    cats = {}
    for e in entries: cats[e["category"]] = cats.get(e["category"],0)+1
    print(f"pool_entries={len(entries)} added={added} kept={kept} ledger_total={total}")
    print("categories=" + " ".join(f"{k}:{v}" for k,v in sorted(cats.items(), key=lambda x:-x[1])))

if __name__ == "__main__":
    main()
