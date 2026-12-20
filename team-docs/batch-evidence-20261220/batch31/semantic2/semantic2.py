"""数据语义二 (batch31 第2线, 2026-12-20) — 语义数据层第二片样机。

承 batch30 semantic1 目录卡: 本片做查询分解 -> 词法检索 -> 融合重排 ->
只 grounding 回答。口径:
- 只 grounding: 回答每句必带目录卡引用 [card_id]; 无证据不编造,
  回待补拒答 (吸收判定 071 语义分解查询与只 grounding)。
- 查询分解: 复合问题拆子查询分别检索, RRF 融合, 不靠单查询一锅烩。
- 判定色参与重排: 不过默认排除, 待补降权并标注, 过正常; 新鲜度
  四档加权, unknown 不加分不编造。
- 三坐标不推断: 回答语言只登记 answer_lang, 本片不做假翻译,
  证据原文照引。
- 嵌入/重排真模型走 gw 总线另批接线; 本片词法 BM25 形打分是
  可替换打分槽, 接口 score(query, card) 不变。
未部署未接生产总线。
"""
import math
import re
import time
from collections import Counter

VERDICT_W = {"过": 1.0, "待补": 0.5, "不过": 0.0}
FRESH_W = {"fresh": 1.2, "recent": 1.1, "stale": 0.9, "expired": 0.7, "unknown": 1.0}
_SPLIT = re.compile(r"[;；。？?]|\b(?:and|also)\b|以及|还有|同时", re.I)
_LATIN = re.compile(r"[a-z0-9]+")
_CJK = re.compile(r"[\u4e00-\u9fff]+")


class Semantic2Error(ValueError):
    pass


def tokenize(text):
    text = (text or "").lower()
    toks = _LATIN.findall(text)
    for run in _CJK.findall(text):
        toks += [run[i:i+2] for i in range(len(run) - 1)] or [run]
    return toks


def decompose(question):
    parts = [p.strip() for p in _SPLIT.split(question or "") if p and p.strip()]
    return parts or ([question.strip()] if question and question.strip() else [])


class SemanticIndex:
    def __init__(self, cards=()):
        self.cards = {}
        self.audit = []
        for c in cards:
            self.add(c)

    def add(self, card):
        cid = card.get("card_id")
        if not cid or not card.get("excerpt"):
            raise Semantic2Error("card needs card_id and excerpt")
        if card.get("verdict") not in VERDICT_W:
            raise Semantic2Error("card verdict must be 过/不过/待补")
        self.cards[cid] = card
        return cid

    def _score(self, qtoks, card):
        dtoks = tokenize(card["excerpt"] + " " + " ".join(
            str(v) for v in (card.get("dims") or {}).values()))
        if not dtoks or not qtoks:
            return 0.0
        tf, dl, avgdl = Counter(dtoks), len(dtoks), 40.0
        n = max(len(self.cards), 1)
        s = 0.0
        for t in set(qtoks):
            if t not in tf:
                continue
            df = sum(1 for c in self.cards.values() if t in tokenize(c["excerpt"]))
            idf = math.log(1 + (n - df + 0.5) / (df + 0.5))
            s += idf * tf[t] * 2.2 / (tf[t] + 1.2 * (0.25 + 0.75 * dl / avgdl))
        return s

    def search(self, question, top_k=5, include_rejected=False):
        subs = decompose(question)
        if not subs:
            raise Semantic2Error("empty question")
        fused = {}
        for sub in subs:
            qtoks = tokenize(sub)
            ranked = []
            for cid, card in self.cards.items():
                vw = VERDICT_W[card["verdict"]]
                if vw == 0.0 and not include_rejected:
                    continue
                sc = self._score(qtoks, card) * max(vw, 0.1) * FRESH_W.get(
                    card.get("freshness", "unknown"), 1.0)
                if sc > 0:
                    ranked.append((sc, cid))
            for rank, (sc, cid) in enumerate(sorted(ranked, reverse=True), 1):
                e = fused.setdefault(cid, {"card_id": cid, "rrf": 0.0, "score": 0.0, "subs": []})
                e["rrf"] += 1.0 / (60 + rank)
                e["score"] = max(e["score"], sc)
                e["subs"].append(sub)
        hits = sorted(fused.values(), key=lambda e: (-e["rrf"], -e["score"]))[:top_k]
        for h in hits:
            c = self.cards[h["card_id"]]
            h.update(verdict=c["verdict"], freshness=c.get("freshness", "unknown"),
                     source=c.get("source"), excerpt=c["excerpt"],
                     orig_lang=c.get("orig_lang"))
        self.audit.append({"op": "search", "subs": subs, "hits": [h["card_id"] for h in hits],
                           "at": time.time()})
        return hits

    def answer(self, question, answer_lang="zh-CN", top_k=3):
        hits = self.search(question, top_k=top_k)
        if not hits:
            return {"verdict": "待补", "answer_lang": answer_lang, "claims": [],
                    "text": "待补: 语义层无证据, 不编造回答。", "citations": []}
        claims = [{"text": h["excerpt"], "citation": h["card_id"],
                   "verdict": h["verdict"], "freshness": h["freshness"]} for h in hits]
        text = " ".join(f"{c['text']} [{c['citation']}]" for c in claims)
        verdict = "过" if all(c["verdict"] == "过" for c in claims) else "待补"
        return {"verdict": verdict, "answer_lang": answer_lang, "claims": claims,
                "text": text, "citations": [c["citation"] for c in claims]}
