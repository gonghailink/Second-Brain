"""夜巡对齐抽查样机 (night patrol alignment spot-check prototype).

口径 (AGENTS.md 对齐即工作纪律 + 夜巡第12项):
- 每日夜巡抽查前一日落地事项: 是否已回脑内正本原地登记 + D1 回读验收。
- 只查不补: 本模块只产偏差报告, 绝不自动改正本/补登记 (补登记归责任席)。
- 偏差才报: 全过时报告 verdict=过 且 deviations 为空, 上层可静默。
- 判定三选一: 过 / 不过 / 待补, 不许悬空。证据缺失=待补, 登记缺失/回读对不上=不过。
- 抽样确定性: 以巡查日期为种子, 同日重跑抽同一批 (可复核, 防抽样漂移冒充全过)。
- 数字带标签: 每条结论带 source 字段标明证据来源层 (登记声明/回读实数/文件实物)。

未部署: 真接入须接脑 REST 回读 + 落地台账数据源, 本样机以入参注入证据。
"""
from __future__ import annotations

import hashlib
import json
import random
from dataclasses import dataclass, field
from datetime import date, timedelta
from pathlib import Path


@dataclass
class LandedItem:
    """一件前一日落地事项及其对齐证据 (证据由调用方一手取回后注入)。"""
    item_id: str
    title: str
    landed_on: str                     # YYYY-MM-DD
    canonical: str = ""                # 应登记的脑内正本名/id, 空=未指定正本
    marker: str = ""                   # 登记标记 (应在正本原文中出现的唯一串)
    canonical_text: str | None = None  # 回读到的正本原文, None=未回读
    readback_chars: int | None = None  # 回读字数实数, None=未回读
    evidence_path: str = ""            # 实物路径 (文件/提交), 空=无实物证据
    owner: str = ""                    # 责任席


@dataclass
class Finding:
    item_id: str
    verdict: str          # 过 / 不过 / 待补
    reasons: list[str] = field(default_factory=list)
    source: str = ""      # 证据来源标签


def sample_items(items: list[LandedItem], patrol_date: date,
                 sample_size: int = 5) -> list[LandedItem]:
    """确定性抽样: 种子=巡查日期; 事项数<=抽样数则全查。"""
    if len(items) <= sample_size:
        return list(items)
    rng = random.Random(f"night-align-{patrol_date.isoformat()}")
    return rng.sample(items, sample_size)


def check_item(item: LandedItem, patrol_date: date) -> Finding:
    reasons: list[str] = []
    verdict = "过"
    yesterday = (patrol_date - timedelta(days=1)).isoformat()

    if item.landed_on != yesterday:
        reasons.append(f"落地日期 {item.landed_on} 非前一日 {yesterday}, 不在本轮抽查面")
        return Finding(item.item_id, "待补", reasons, source="落地台账日期")

    if not item.canonical:
        reasons.append("未指定登记正本, 对齐无落点")
        verdict = "不过"
    if not item.marker:
        reasons.append("无登记标记, 无法在正本原文核验")
        verdict = "不过"

    if item.canonical_text is None or item.readback_chars is None:
        reasons.append("未回读正本 (无原文/无回读字数), 登记未经实物验收")
        if verdict == "过":
            verdict = "待补"
    else:
        if item.marker and item.marker not in item.canonical_text:
            reasons.append(f"登记标记未出现在正本《{item.canonical}》回读原文中")
            verdict = "不过"
        if item.readback_chars != len(item.canonical_text):
            reasons.append(
                f"回读字数声明 {item.readback_chars} 与原文实长 "
                f"{len(item.canonical_text)} 对不上")
            verdict = "不过"

    if not item.evidence_path:
        reasons.append("无实物证据路径 (文件/提交), 落地本身未验")
        if verdict == "过":
            verdict = "待补"
    elif not Path(item.evidence_path).exists():
        reasons.append(f"实物证据路径不存在: {item.evidence_path}")
        verdict = "不过"

    return Finding(item.item_id, verdict, reasons,
                   source="正本回读原文+回读字数+实物路径")


def run_patrol(items: list[LandedItem], patrol_date: date,
               sample_size: int = 5) -> dict:
    """跑一轮抽查, 产偏差报告 (只查不补)。同输入同报告哈希 (幂等可复核)。"""
    sampled = sample_items(items, patrol_date, sample_size)
    findings = [check_item(it, patrol_date) for it in sampled]
    deviations = [
        {"item_id": f.item_id, "verdict": f.verdict, "reasons": f.reasons,
         "source": f.source,
         "owner": next((i.owner for i in sampled if i.item_id == f.item_id), "")}
        for f in findings if f.verdict != "过"
    ]
    if any(f.verdict == "不过" for f in findings):
        verdict = "不过"
    elif any(f.verdict == "待补" for f in findings):
        verdict = "待补"
    else:
        verdict = "过"
    report = {
        "patrol_date": patrol_date.isoformat(),
        "checked_date": (patrol_date - timedelta(days=1)).isoformat(),
        "total_landed": len(items),
        "sampled": len(sampled),
        "sample_ids": [i.item_id for i in sampled],
        "verdict": verdict,
        "deviations": deviations,   # 偏差才报: 全过时为空, 上层静默
        "auto_fix": False,          # 只查不补, 补登记归责任席
    }
    report["report_hash"] = hashlib.sha256(
        json.dumps(report, ensure_ascii=False, sort_keys=True).encode()
    ).hexdigest()[:16]
    return report
