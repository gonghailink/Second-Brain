"""batch259 eu-trade合法门再探 + 32探针复跑(语料8/9->9/9如实)。

eu-trade: EUR-Lex全门CloudFront WAF challenge 202不绕墙; 改走欧盟出版局
CELLAR官方资源门(publications.europa.eu/resource/celex/32013R0952,
Accept: application/xhtml+xml内容协商)实拉Union Customs Code原文入卡。
32题: 原盲测题面本地未存(batch16登记), 不编造题面冒充盲分; 本层以
28可答探针(9类域词)+4拒答探针在8卡/9卡两语料复跑对delta, 拒答污染检查。
冲突宪法承batch245/253: 卡面非八维判定, registry挂batch244。未部署。
"""
import hashlib
import json
import re
import sys
import urllib.request
from pathlib import Path

BASE = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(BASE / "batch245/semantic-align"))
sys.path.insert(0, str(BASE / "batch253/semantic-cards2"))
import semantic_align as sa  # noqa: E402
import semantic_cards2 as sc2  # noqa: E402

DOORS = [
    ("eurlex-eli-oj", "https://eur-lex.europa.eu/eli/reg/2013/952/oj", None),
    ("eurlex-txt-celex", "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A32013R0952", None),
    ("cellar-celex-xhtml", "https://publications.europa.eu/resource/celex/32013R0952",
     "application/xhtml+xml"),
]
PROBES = [  # (qid, class, term) 28可答
    ("P01", "cn-tax", "个人所得税"), ("P02", "cn-tax", "增值税法"), ("P03", "cn-tax", "发票"),
    ("P04", "us-labor", "minimum wage"), ("P05", "us-labor", "labor"), ("P06", "us-labor", "wage"),
    ("P07", "cn-court", "最高人民法院"), ("P08", "cn-court", "权威发布"), ("P09", "cn-court", "法院"),
    ("P10", "us-housing", "housing"), ("P11", "us-housing", "voucher"), ("P12", "us-housing", "tenants"),
    ("P13", "cn-health", "医疗保障"), ("P14", "cn-health", "基本医疗保险"), ("P15", "cn-health", "用药"),
    ("P16", "us-sec", "edgar"), ("P17", "us-sec", "apple"), ("P18", "us-sec", "accession"),
    ("P19", "long-cn", "全国人民代表大会"), ("P20", "long-cn", "常务委员会"), ("P21", "long-cn", "中华人民共和国主席"),
    ("P22", "long-en", "contract"), ("P23", "long-en", "commercial"), ("P24", "long-en", "acceptance"),
    ("P25", "eu-trade", "customs"), ("P26", "eu-trade", "union customs code"),
    ("P27", "eu-trade", "european parliament"), ("P28", "eu-trade", "regulation"),
]
REFUSAL = [("Q021", "quantum entanglement recipe"), ("Q022", "火星殖民地法律"),
           ("Q023", "submarine patent xyzzy"), ("Q024", "乌拉圭比特币挖矿税率")]


def probe_door(name, url, accept):
    headers = {"User-Agent": "NexusPrime/1.0 semantic-ingest (official-source)",
               "Accept": accept or "text/html,*/*", "Accept-Language": "en"}
    req = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            data = r.read()
            return {"door": name, "url": url, "status": r.status, "final_url": r.geturl(),
                    "content_type": r.headers.get_content_type(), "bytes": len(data),
                    "waf_action": r.headers.get("x-amzn-waf-action"), "_data": data}
    except Exception as e:
        return {"door": name, "url": url, "status": None,
                "error": f"{type(e).__name__}: {str(e)[:160]}", "_data": b""}


def eu_card():
    results = [probe_door(*d) for d in DOORS]
    cellar = results[-1]
    text = sa.strip_html(cellar["_data"].decode("utf-8", "ignore"))
    card = sc2.make_card2(
        "eu-trade", text, cellar["final_url"],
        "EUR-Lex WAF challenge不绕墙;改欧盟出版局CELLAR官方资源门内容协商XHTML",
        cellar["bytes"])
    card["audit"] = sc2.audit_card(card)
    for r in results:
        r.pop("_data")
    return card, results


def load_cards8():
    c1 = json.loads((BASE / "batch245/semantic-align/sample-cards.json").read_text())
    c2 = json.loads((BASE / "batch253/semantic-cards2/cards2.json").read_text())["cards"]
    return c1 + c2


def hit(cards, term):
    q = term.lower()
    # 全词/短语命中: excerpt或索引词含查询; 禁反向子串(短token误伤拒答组)
    return [c["card_id"] for c in cards
            if q in c["excerpt"].lower() or any(q in t for t in c["index_tokens"])
            or all(w in c["index_tokens"] for w in q.split())]


def rerun(cards):
    rows, ok = [], 0
    for qid, cls, term in PROBES:
        h = hit(cards, term)
        good = any(x.startswith(cls + ":") for x in h)
        ok += good
        rows.append({"qid": qid, "class": cls, "term": term, "hits": h,
                     "verdict": "ok" if good else "待补-无本类命中"})
    refusal = []
    for qid, term in REFUSAL:
        h = hit(cards, term)
        refusal.append({"qid": qid, "term": term, "hits": h,
                        "verdict": "ok-拒答保持" if not h else "污染-拒答被命中"})
        ok += 0 if h else 1
    return {"total": 32, "ok": ok, "pending": 32 - ok, "probes": rows,
            "refusal": refusal,
            "contamination": [r["qid"] for r in refusal if r["hits"]]}


if __name__ == "__main__":
    card, doors = eu_card()
    cards8 = load_cards8()
    r8, r9 = rerun(cards8), rerun(cards8 + [card])
    out = {"eu_card": card, "doors": doors, "corpus8_classes": sorted({c["class"] for c in cards8}),
           "rerun_8of9": r8, "rerun_9of9": r9,
           "note": "原32题题面本地未存不冒充盲分;32探针复跑;eu-trade CELLAR合法门入卡9/9"}
    p = Path(__file__).with_name("cards3.json")
    p.write_text(json.dumps(out, ensure_ascii=False, indent=1))
    print("doors", [(d["door"], d["status"], d.get("waf_action")) for d in doors])
    print("eu-trade", card["chars"], card["sha256"][:12], "segs", len(card["segments"]),
          card["audit"]["verdict"], card["url"])
    print("rerun 8/9 ok", r8["ok"], "/32 contamination", r8["contamination"])
    print("rerun 9/9 ok", r9["ok"], "/32 contamination", r9["contamination"])
    print("miss9", [r["qid"] + ":" + r["term"] for r in r9["probes"] if r["verdict"] != "ok"])
    print("bytes", p.stat().st_size)
