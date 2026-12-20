#!/usr/bin/env python3
"""观势问答合流样机: 大脑唯一问答接口(团队内部), 多路证据汇合后判定.

口径(2026-12-12定版): 观势=大脑唯一Q&A接口, 团队内部永不公开;
一切来源/功能汇合于此; 55B只筛不判, 席位判定, 方向终裁掌舵人.
八维纪律: 三角对账(>=3独立路)、数带来源标签(无标签按幻觉剔除)、
缺信号当证据、判定必落 过/不过/待补, 不悬空、不编造.
"""
import hashlib
import json

ROUTES = {"aladdin", "semantic", "brain", "scorecard", "external"}
INTERNAL_ROLES = {"owner", "commander", "liudi", "sentinel"}
STANCES = {"support", "oppose", "neutral"}


def screen(evidences):
    """55B筛选层: 只排序去噪, 永不下判定. 新鲜+带标签优先."""
    def key(e):
        tagged = 0 if e.get("source_tag") else 1
        return (tagged, e.get("freshness_days", 9999))
    return sorted(evidences, key=key)


def _validate(evidences):
    usable, rejected = [], []
    for e in evidences:
        if e.get("route") not in ROUTES:
            rejected.append({**e, "reject": "unknown_route"})
        elif e.get("stance", "neutral") not in STANCES:
            rejected.append({**e, "reject": "unknown_stance"})
        elif e.get("value") is not None and not e.get("source_tag"):
            rejected.append({**e, "reject": "untagged_number"})  # 无标签按幻觉
        elif not e.get("claim"):
            rejected.append({**e, "reject": "empty_claim"})
        else:
            usable.append(e)
    return usable, rejected


def ask(question, asker_role, evidences, direction=False,
        seats_judgment=None, scorecard_result=None):
    if asker_role not in INTERNAL_ROLES:
        raise PermissionError("观势团队内部接口, 不对公开面开放")
    if not question or not question.strip():
        raise ValueError("empty question")
    usable, rejected = _validate(list(evidences or []))
    ranked = screen(usable)
    routes = sorted({e["route"] for e in usable})
    stances = {e.get("stance", "neutral") for e in usable}
    conflict = "support" in stances and "oppose" in stances
    missing = []
    if len(routes) < 3:
        missing.append(f"三角对账缺路: 现{len(routes)}路{routes}, 须>=3独立路")
    if conflict and not seats_judgment:
        missing.append("多路冲突未决: 须席位判定(55B只筛不判)")
    if scorecard_result and scorecard_result.get("verdict") == "待补":
        missing.append(f"评分卡待补: 缺维{scorecard_result.get('missing', [])}")
    if rejected:
        missing.append(f"剔除不合格证据{len(rejected)}条: "
                       f"{[r['reject'] for r in rejected]}")
    citations = [f"[{e['route']}:{e.get('source_tag', '定性')}] {e['claim']}"
                 for e in ranked]
    if missing:
        verdict = "待补"
        answer = "证据不足, 不下结论. 缺口: " + "; ".join(missing)
    elif seats_judgment == "不过" or (
            scorecard_result and scorecard_result.get("verdict") == "不过"):
        verdict = "不过"
        answer = "席位判定不过. 依据: " + "; ".join(citations)
    else:
        verdict = "过"
        answer = "多路互证成立. 依据: " + "; ".join(citations)
        if seats_judgment:
            answer += f" 席位判定: {seats_judgment}"
    return {
        "question": question.strip(),
        "verdict": verdict,
        "answer": answer,
        "citations": citations,
        "routes": routes,
        "conflict": conflict,
        "missing": missing,
        "rejected": len(rejected),
        "screening": "55B只筛不判, 本答判定出自规则闸+席位判定",
        "final_ruling": "掌舵人" if direction else None,
    }


class QALedger:
    """问答审计账本: 哈希链追加, 可复核不可悄改."""
    def __init__(self):
        self.rows = []

    def append(self, result):
        prev = self.rows[-1]["hash"] if self.rows else "GENESIS"
        body = json.dumps(result, ensure_ascii=False, sort_keys=True)
        h = hashlib.sha256((prev + body).encode()).hexdigest()
        self.rows.append({"prev": prev, "hash": h, "result": result})
        return h

    def verify(self):
        prev = "GENESIS"
        for r in self.rows:
            body = json.dumps(r["result"], ensure_ascii=False, sort_keys=True)
            if r["prev"] != prev or r["hash"] != hashlib.sha256(
                    (prev + body).encode()).hexdigest():
                return False
            prev = r["hash"]
        return True
