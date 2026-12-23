"""batch253 意义引擎剩余6类真卡入层 + long-en指挥官裁定纳入。

承 batch245: 真卡2(cn-tax/us-labor), 余6类 cn-court/us-housing/cn-health/
us-sec/eu-trade/long-cn 待入; long-en 原待裁。
指挥官裁定(2026-12-20, 掌舵人令按最完美做主): long-en 纳入 semantic-legal,
标 FAR等价待核(equivalence_pending=True), 不冒充已裁定等价。
冲突宪法: 八维仲裁层在引擎之上, 卡面非八维判定; registry_id 挂 batch244;
同机构分工(SEC XBRL阿拉丁/原文语义, EUR-Lex原文/名单阿拉丁, gov.cn事件/原文)。
合法门 only: 官方公开页/PDF直拉, WAF challenge 不绕墙, 如实待补。未部署。
"""
import hashlib
import json
import re
import subprocess
import sys
import tempfile
import urllib.request
from pathlib import Path

BASE = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(BASE / "batch245/semantic-align"))
import semantic_align as sa  # noqa: E402

# 入层清单: url 为实拉门; cn-court 原公报门 WAF 重定向环, 改同机构最高法权威发布司法解释门
TARGETS = {
    "cn-court": {
        "url": "https://www.court.gov.cn/fabu/xiangqing/518571.html",
        "door_note": "原 gongbao.court.gov.cn 门 302 重定向环(WAF), 改同机构 court.gov.cn 权威发布司法解释门",
    },
    "us-housing": {"url": None, "door_note": "HUD 官方页(page/538 重定向至 housing-choice-vouchers-tenants)"},
    "cn-health": {"url": None, "door_note": "NHSA 官方 PDF, pdftotext 解析切段"},
    "us-sec": {"url": None, "door_note": "SEC EDGAR filing index 原文面; XBRL 结构化归阿拉丁(batch248), 不双采"},
    "eu-trade": {"url": None, "door_note": "EUR-Lex WAF challenge 202, 合法门不绕墙, 待补"},
    "long-cn": {"url": None, "door_note": "NPC 公报 PDF 切段(不整塞)"},
    "long-en": {
        "url": None,
        "door_note": "acquisition.gov FAR PDF; 指挥官裁定纳入 semantic-legal, FAR等价待核不冒充已裁",
    },
}
SEG = 2000


def fetch_text(url, timeout=40):
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "Mozilla/5.0 NexusPrime/1.0 semantic-ingest", "Accept": "*/*"},
    )
    with urllib.request.urlopen(req, timeout=timeout) as r:
        data = r.read()
        ctype = r.headers.get_content_type()
        final = r.geturl()
    if ctype == "application/pdf" or url.lower().endswith(".pdf"):
        with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as f:
            f.write(data)
            path = f.name
        out = subprocess.run(
            ["pdftotext", "-layout", path, "-"], capture_output=True, timeout=60
        )
        text = out.stdout.decode("utf-8", "ignore")
        return re.sub(r"\s+", " ", text).strip(), final, len(data)
    raw = data.decode("utf-8", "ignore")
    return sa.strip_html(raw), final, len(data)


def segments(text):
    return [
        {"i": i // SEG, "chars": len(text[i:i + SEG]),
         "sha256": hashlib.sha256(text[i:i + SEG].encode()).hexdigest()}
        for i in range(0, len(text), SEG)
    ]


def make_card2(cls, text, url, door_note, raw_bytes):
    s = next(x for x in sa.SEMANTIC_SOURCES if x["class"] == cls)
    if len(text) < 200:
        raise ValueError(f"{cls} 原文过短/mention-only 拒绝: {len(text)}")
    sha = hashlib.sha256(text.encode()).hexdigest()
    toks = sorted(set(re.findall(r"[A-Za-z]{3,}|[一-鿿]{2,4}", text.lower())))[:500]
    card = {
        "card_id": f"{cls}:{sha[:12]}",
        "class": cls,
        "registry_id": s["registry_id"],
        "proposed_id": s["proposed_id"],
        "url": url,
        "source_url_registered": s["url"],
        "door_note": door_note,
        "country": s["country"],
        "original_lang": s["lang"],
        "kind": s["kind"],
        "sha256": sha,
        "chars": len(text),
        "raw_bytes": raw_bytes,
        "excerpt": text[:300],
        "index_tokens": toks,
        "segments": segments(text),
        "shelf_pointer": "全文留货架,卡只指针+摘录+哈希+切段哈希",
        "verdict_label": "原文卡(非八维判定)",
        "claims_bawei_verdict": False,
    }
    if cls == "long-en":
        card["equivalence_pending"] = True
        card["ruling"] = "指挥官裁定纳入semantic-legal;FAR语义等价待核,不冒充已裁定等价"
    return card


def audit_card(card):
    """冲突宪法闸: registry在册/非八维判定/分工边存在。"""
    issues = []
    if card["registry_id"] not in sa.REG_IDS:
        issues.append("registry_id不在batch244注册表")
    if card.get("claims_bawei_verdict"):
        issues.append("引擎结论冒充八维判定:禁止")
    if "非八维判定" not in card.get("verdict_label", ""):
        issues.append("卡面未标非八维判定")
    if card["class"] == "long-en" and not card.get("equivalence_pending"):
        issues.append("long-en未标FAR等价待核")
    return {"admit": not issues, "issues": issues,
            "verdict": "过" if not issues else "不过"}


def collect():
    cards, pending = [], []
    for cls, t in TARGETS.items():
        s = next(x for x in sa.SEMANTIC_SOURCES if x["class"] == cls)
        url = t["url"] or s["url"]
        try:
            text, final, raw = fetch_text(url)
            card = make_card2(cls, text, final, t["door_note"], raw)
            card["audit"] = audit_card(card)
            if not card["audit"]["admit"]:
                pending.append({"class": cls, "reason": card["audit"]["issues"]})
            else:
                cards.append(card)
        except Exception as e:  # 门墙/短文如实待补, 不捏造
            pending.append({"class": cls, "url": url,
                            "reason": f"{type(e).__name__}: {str(e)[:180]}",
                            "door_note": t["door_note"]})
    return cards, pending


if __name__ == "__main__":
    cards, pending = collect()
    out = {"cards": cards, "pending": pending,
           "note": "batch253真卡入层;long-en指挥官裁定纳入标FAR等价待核;eu-trade WAF待补不绕墙"}
    p = Path(__file__).with_name("cards2.json")
    p.write_text(json.dumps(out, ensure_ascii=False, indent=1))
    for c in cards:
        print(c["class"], c["registry_id"], c["chars"], c["sha256"][:12],
              "segs", len(c["segments"]), c["audit"]["verdict"])
    for x in pending:
        print("PENDING", x["class"], x["reason"][:120])
    print("cards", len(cards), "pending", len(pending), "bytes", p.stat().st_size)
