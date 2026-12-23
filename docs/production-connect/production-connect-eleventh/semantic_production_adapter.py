"""生产接通十一：semantic 骨架接注册表 89 源真语料，只读。
骨架不动骨；适配器把注册表正本逐源映射为语义文档（标题/正文/入口/门/新鲜度），
合法门分类明标：api/rss/archive 显式命中，含官方域名入口记 open_data，
无具体入口（现有通道/各官方站原文）不硬凑、门=None 由骨架拒绝并留痕。
embedding DEGRADED 时骨架 degraded_flag 如实带出，关键词回退不冒充向量检索。"""
import hashlib, json, re, sys
from pathlib import Path

ROOT = Path.home() / "workspace/brain-maintenance"
REGISTRY = ROOT / "batch485/registry-v5-switch/source-registry-v5.json"
sys.path.insert(0, str(ROOT / "realwork-20261222/semantic-column-skeleton"))
from semantic_skeleton import search  # noqa: E402

def classify_door(entry):
    e = (entry or "").lower()
    if "rss" in e or "feed" in e:
        return "rss"
    if "sitemap" in e:
        return "sitemap"
    if "mcp" in e:
        return "mcp"
    if "archive.org" in e:
        return "archive"
    if "api" in e:
        return "official_api"
    if re.search(r"[a-z0-9-]+\.(org|gov|com|cn|int|eu|no|in)\b", e):
        return "open_data"
    return None

def to_doc(s):
    body = " ".join(str(s.get(k) or "") for k in
                    ("domain", "institution", "dataset", "value_use", "coverage", "entry", "licence"))
    fresh = s.get("freshness") or {}
    return {"id": s.get("id"), "title": f"{s.get('institution','')} {s.get('dataset','')}".strip(),
            "body": body, "url": s.get("entry"), "door": classify_door(s.get("entry")),
            "original_lang": None, "freshness": fresh.get("frequency") or s.get("frequency"),
            "scope": "team"}

def run():
    raw = REGISTRY.read_bytes()
    reg = json.loads(raw)
    sources = reg["sources"]
    docs = [to_doc(s) for s in sources]
    doors = {}
    for d in docs:
        doors[str(d["door"])] = doors.get(str(d["door"]), 0) + 1
    queries = {}
    for q in ("债务", "能源", "粮食", "世界银行"):
        r = search(q, "team", docs)
        queries[q] = {"results": len(r["results"]),
                      "top": [x["title"] for x in r["results"][:3]],
                      "degraded_flag": r["degraded_flag"], "model_hops": r["model_hops"],
                      "door_rejected": len(r["door_trace"])}
    public = search("债务", "public", docs)
    empty = search("  ", "team", docs)
    result = {
        "registry_bytes": len(raw), "registry_sha256": hashlib.sha256(raw).hexdigest(),
        "declared_counts": reg.get("counts"),
        "sources": len(sources), "edges": len(reg.get("edges") or []),
        "alchemy": len(reg.get("alchemy_indicators") or []),
        "docs": len(docs), "doors": doors,
        "door_none_ids": [d["id"] for d in docs if d["door"] is None],
        "queries": queries,
        "public_denied": public.get("error"), "empty_query": empty.get("error"),
    }
    out = Path(__file__).with_name("live-result.json")
    out.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    return result

if __name__ == "__main__":
    print(json.dumps(run(), ensure_ascii=False, indent=2))
