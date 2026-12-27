#!/usr/bin/env python3
"""观势槽位判定样机:康波+优质资产+质变十件入槽,不新建引擎。

判定口径(承 2026-12-14 定版 + 八维):
- 12 槽 = 康波 1 + 优质资产 1 + 质变十件,落观势槽位,不新建引擎。
- 13F 免费官方源先行、付费不开、只作慢信号交叉:13F 单独不能翻判定,
  只与优质资产槽互证;13F 缺失/过期则优质资产槽标待补,不垫数。
- 缺维标待补不垫数;每槽证据须带来源标签,无标签不采信。
- 判定三态:过 / 不过 / 待补。
  过:两核心槽(康波+优质资产)齐且同向、质变十件至少 7 件有据、
      无硬风险否决、13F 交叉不矛盾。
  不过:核心槽反向矛盾,或风险传导硬否决,或异常槽确认结构性异常。
  待补:核心槽缺一、质变有据 <7、13F 缺失/过期、证据无来源标签。
本地纯逻辑样机:未合流定版、未接总线、未点火采集、sellable=0。
"""
import json, sys
from datetime import date

SLOTS = [
    ("kangbo", "康波周期坐标", "core"),
    ("quality-assets", "优质资产分析", "core"),
    ("scenario", "情景推演", "leap"),
    ("causal", "因果链分析", "leap"),
    ("anomaly", "异常早发现", "leap"),
    ("cross-industry", "跨行业机会发现", "leap"),
    ("risk-spread", "风险传导分析", "leap"),
    ("review-learn", "决策复盘自学习", "leap"),
    ("counterfactual", "反事实对照", "leap"),
    ("signal-grade", "信号去噪分级", "leap"),
    ("cycle-locate", "周期坐标定位", "leap"),
    ("asset-merge-scan", "资产合并机会扫描", "leap"),
]
SLOT_IDS = [s[0] for s in SLOTS]
CORE = [s[0] for s in SLOTS if s[2] == "core"]
LEAP = [s[0] for s in SLOTS if s[2] == "leap"]
LEAP_MIN = 7            # 质变十件至少 7 件有据才许判过
F13_STALE_DAYS = 135    # 13F 季报+45天披露窗,超此视为过期慢信号


def _valid_evidence(ev):
    """证据须:direction in {-1,0,1}、source 非空标签。无标签不采信。"""
    return (isinstance(ev, dict)
            and ev.get("direction") in (-1, 0, 1)
            and isinstance(ev.get("source"), str) and ev["source"].strip() != "")


def judge(evidence, f13=None, today=None):
    """evidence: {slot_id: {direction, source, hard_veto?}}
    f13: {direction, source, asof: 'YYYY-MM-DD', paid: False} 慢信号交叉。
    返回判定 dict,verdict in {过,不过,待补}。"""
    today = today or date.today()
    reasons, pending = [], []

    unknown = [k for k in evidence if k not in SLOT_IDS]
    if unknown:
        return {"verdict": "待补", "reasons": [f"未知槽:{','.join(sorted(unknown))}"],
                "pending": sorted(unknown), "new_engine": False, "sellable": 0}

    present = {}
    for sid in SLOT_IDS:
        ev = evidence.get(sid)
        if ev is None:
            pending.append(sid)
        elif not _valid_evidence(ev):
            pending.append(sid)
            reasons.append(f"{sid} 证据无来源标签/方向非法,不采信标待补")
        else:
            present[sid] = ev

    # 硬否决:风险传导确认 / 异常结构性确认 -> 不过(与缺维无关,先判)
    for sid in ("risk-spread", "anomaly"):
        if present.get(sid, {}).get("hard_veto") is True:
            return {"verdict": "不过", "reasons": [f"{sid} 硬否决"],
                    "pending": pending, "present": sorted(present),
                    "new_engine": False, "sellable": 0}

    # 13F 慢信号交叉:只互证不翻盘;缺失/过期/付费源 -> 优质资产待补
    f13_state = "missing"
    if f13 is not None:
        if f13.get("paid") is True:
            f13_state = "paid_rejected"
            reasons.append("13F 付费源不开,拒采")
        elif not _valid_evidence(f13):
            f13_state = "unlabeled"
            reasons.append("13F 无来源标签,不采信")
        else:
            try:
                asof = date.fromisoformat(str(f13.get("asof", "")))
                age = (today - asof).days
            except ValueError:
                age = None
            if age is None or age < 0 or age > F13_STALE_DAYS:
                f13_state = "stale"
                reasons.append(f"13F 慢信号过期/日期非法(age={age}),优质资产标待补")
            else:
                f13_state = "fresh"
    if f13_state != "fresh" and "quality-assets" in present:
        # 优质资产槽无 13F 交叉互证 -> 降待补,不垫数
        del present["quality-assets"]
        if "quality-assets" not in pending:
            pending.append("quality-assets")
        reasons.append("优质资产缺 13F 慢信号交叉,标待补")

    core_missing = [c for c in CORE if c not in present]
    leap_present = [s for s in LEAP if s in present]
    if core_missing:
        return {"verdict": "待补", "reasons": reasons + [f"核心槽缺:{','.join(core_missing)}"],
                "pending": pending, "present": sorted(present), "f13": f13_state,
                "new_engine": False, "sellable": 0}

    # 核心同向性:康波与优质资产方向相反(均非0)-> 不过
    d_k = present["kangbo"]["direction"]
    d_q = present["quality-assets"]["direction"]
    if d_k != 0 and d_q != 0 and d_k != d_q:
        return {"verdict": "不过", "reasons": reasons + ["康波与优质资产方向矛盾"],
                "pending": pending, "present": sorted(present), "f13": f13_state,
                "new_engine": False, "sellable": 0}
    # 13F 与优质资产矛盾:慢信号只提示,不单独翻盘 -> 待补复核
    if f13_state == "fresh" and f13["direction"] != 0 and d_q != 0 \
            and f13["direction"] != d_q:
        return {"verdict": "待补",
                "reasons": reasons + ["13F 慢信号与优质资产槽矛盾,待复核(慢信号不单独翻盘)"],
                "pending": pending, "present": sorted(present), "f13": f13_state,
                "new_engine": False, "sellable": 0}

    if len(leap_present) < LEAP_MIN:
        return {"verdict": "待补",
                "reasons": reasons + [f"质变十件有据 {len(leap_present)}/10 < {LEAP_MIN},缺维标待补"],
                "pending": pending, "present": sorted(present), "f13": f13_state,
                "new_engine": False, "sellable": 0}

    return {"verdict": "过",
            "reasons": reasons + [f"核心同向、质变有据 {len(leap_present)}/10、13F 交叉不矛盾"],
            "pending": pending, "present": sorted(present), "f13": f13_state,
            "slots": 12, "leap": 10, "new_engine": False, "paid": False, "sellable": 0}


def _full(direction=1):
    return {sid: {"direction": direction, "source": f"src-{sid}"} for sid in SLOT_IDS}


def _f13(direction=1, asof="2026-11-14", paid=False):
    return {"direction": direction, "source": "SEC EDGAR 13F", "asof": asof, "paid": paid}


TODAY = date(2026, 12, 27)


def selftest():
    cases = []
    def check(name, got, want):
        cases.append((name, got == want, got, want))

    check("全齐同向过", judge(_full(1), _f13(1), TODAY)["verdict"], "过")
    check("全齐中性过", judge(_full(0), _f13(0), TODAY)["verdict"], "过")
    ev = _full(1); del ev["kangbo"]
    check("缺康波待补", judge(ev, _f13(1), TODAY)["verdict"], "待补")
    ev = _full(1); del ev["quality-assets"]
    check("缺优质资产待补", judge(ev, _f13(1), TODAY)["verdict"], "待补")
    check("无13F优质资产降待补", judge(_full(1), None, TODAY)["verdict"], "待补")
    check("13F过期待补", judge(_full(1), _f13(1, asof="2026-01-01"), TODAY)["verdict"], "待补")
    check("13F付费源拒", judge(_full(1), _f13(1, paid=True), TODAY)["verdict"], "待补")
    check("13F矛盾待复核不翻盘", judge(_full(1), _f13(-1), TODAY)["verdict"], "待补")
    ev = _full(1); ev["quality-assets"] = {"direction": -1, "source": "src-q"}
    check("核心矛盾不过", judge(ev, _f13(-1), TODAY)["verdict"], "不过")
    ev = _full(1); ev["risk-spread"] = {"direction": -1, "source": "src-r", "hard_veto": True}
    check("风险硬否决不过", judge(ev, _f13(1), TODAY)["verdict"], "不过")
    ev = _full(1); ev["anomaly"] = {"direction": -1, "source": "src-a", "hard_veto": True}
    check("异常硬否决不过", judge(ev, _f13(1), TODAY)["verdict"], "不过")
    ev = _full(1)
    for sid in LEAP[:4]:
        del ev[sid]
    check("质变6件待补", judge(ev, _f13(1), TODAY)["verdict"], "待补")
    ev = _full(1)
    for sid in LEAP[:3]:
        del ev[sid]
    check("质变7件过", judge(ev, _f13(1), TODAY)["verdict"], "过")
    ev = _full(1); ev["kangbo"] = {"direction": 1}  # 无来源标签
    check("无标签不采信待补", judge(ev, _f13(1), TODAY)["verdict"], "待补")
    ev = _full(1); ev["bogus-slot"] = {"direction": 1, "source": "x"}
    check("未知槽待补", judge(ev, _f13(1), TODAY)["verdict"], "待补")
    r = judge(_full(1), _f13(1), TODAY)
    check("不新建引擎sellable0", (r["new_engine"], r["sellable"], r["slots"], r["leap"]),
          (False, 0, 12, 10))

    failed = [c for c in cases if not c[1]]
    for name, ok, got, want in cases:
        print(("PASS" if ok else "FAIL"), name, "got=", got, "want=", want)
    print(f"selftest {'ok' if not failed else 'FAIL'} pass={len(cases)-len(failed)} "
          f"fail={len(failed)} slots=12 leap=10 new_engine=false sellable=0")
    return 0 if not failed else 1


if __name__ == "__main__":
    if "--selftest" in sys.argv:
        sys.exit(selftest())
    print(json.dumps(judge(_full(1), _f13(1), TODAY), ensure_ascii=False, indent=1))
