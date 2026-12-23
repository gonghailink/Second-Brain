#!/usr/bin/env python3
"""采集备路二: aladdin-daily 备路判定与点火计划工具(本地样机,未部署)。

承 batch45 collect-fallback1 判定树: 正路 Actions / 备路 CF cron scheduled /
一次性手工保档。本工具只做四件可测的事, 不真点火、不碰凭证值:
1. 从 aladdin-daily.yml 原文解析 SRCS 点火清单(不编造源名);
2. 期望清单 x D1 启用清单对账(缺失/多余逐项报, 无启用清单判待补);
3. 20:00 档判定树(未知输入诚实回待补, 不猜 Actions/trigger 现状);
4. 手工保档点火计划(档键幂等防双点、fallback 分账标记、令牌只留
   环境变量名占位, 值永不入计划/日志)。
D1 预算闸沿用引擎现行写闸 70k 预警 / 90k 熔断, 读处置一档 3.5M。
"""
import hashlib
import json
import re
from datetime import datetime, timedelta, timezone

CST = timezone(timedelta(hours=8))
WRITE_WARN = 70_000
WRITE_FUSE = 90_000
READ_DISPOSE1 = 3_500_000
SLOT_HOURS = (8, 20)
SECRET_RE = re.compile(r"(sk-[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{16,}|Bearer\s+[A-Za-z0-9._-]{16,})")


def parse_srcs(yml_text):
    """解析 yml 里 SRCS="..." 全量清单; 心跳单源行不算全量。"""
    m = re.search(r'^\s*SRCS="([a-z0-9_ ]+)"', yml_text, re.M)
    if not m:
        raise ValueError("yml 未找到 SRCS 全量清单, 拒绝编造源名")
    srcs = m.group(1).split()
    if len(srcs) != len(set(srcs)):
        raise ValueError("SRCS 清单有重复源, 先修 yml 再谈备路")
    return srcs


def reconcile(expected, enabled):
    """期望(yml) x 启用(D1 enabled=1)对账。enabled=None 表示未取到, 判待补。"""
    if enabled is None:
        return {"verdict": "待补", "reason": "D1 启用清单未一手取到, 不许盲挂 trigger",
                "expected": list(expected), "missing": None, "extra": None}
    exp, ena = set(expected), set(enabled)
    missing, extra = sorted(exp - ena), sorted(ena - exp)
    verdict = "过" if not missing and not extra else "不过"
    return {"verdict": verdict, "expected": list(expected),
            "missing": missing, "extra": extra,
            "reason": "对平" if verdict == "过" else "逐源定性后再挂 trigger, 多余源不许默默多跑"}


def slot_key(now):
    """北京档键: 当前时刻所属最近已到档位(08/20), 档前归上一档。"""
    now = now.astimezone(CST)
    if now.hour >= 20:
        return now.strftime("%Y-%m-%d") + "-20"
    if now.hour >= 8:
        return now.strftime("%Y-%m-%d") + "-08"
    return (now - timedelta(days=1)).strftime("%Y-%m-%d") + "-20"


def next_slot(now):
    now = now.astimezone(CST)
    for h in SLOT_HOURS:
        cand = now.replace(hour=h, minute=0, second=0, microsecond=0)
        if cand > now:
            return cand
    return (now + timedelta(days=1)).replace(hour=8, minute=0, second=0, microsecond=0)


def decide(actions_ok, trigger_mounted, reconciled):
    """判定树: 任一关键输入未知(None)回待补并点名缺什么, 不猜。"""
    if actions_ok is None:
        return {"path": "待补", "reason": "Actions 是否恢复未一手探活(19:30 前查)"}
    if actions_ok:
        return {"path": "正路", "reason": "Actions 已恢复, 正路跑, 备路不动, 只记一包"}
    if trigger_mounted is None:
        return {"path": "待补", "reason": "CF cron trigger 现状未一手回读(六弟施工单①)"}
    if trigger_mounted and reconciled:
        return {"path": "备路-scheduled", "reason": "trigger 已挂且源面对平, 自点火即备路生效"}
    if trigger_mounted and not reconciled:
        return {"path": "手工保档", "reason": "trigger 已挂但源面未对平, 不许靠它多跑未知源, 手工逐源保档"}
    return {"path": "手工保档", "reason": "trigger 未挂, 不临时盲挂; 手工保今晚一档, 挂载排正式施工单"}


def budget_gate(reads_today, writes_today):
    if reads_today is None or writes_today is None:
        return {"verdict": "待补", "reason": "档前 D1 用量未实测(analytics 口径), 不编造"}
    if writes_today >= WRITE_FUSE:
        return {"verdict": "不过", "reason": "写量已达熔断 90k, 衍生写停, 点位照落口径承引擎"}
    if writes_today >= WRITE_WARN or reads_today >= READ_DISPOSE1:
        return {"verdict": "待补", "reason": "已过预警/处置一档, 备路只保档不加跑, 档后对账"}
    return {"verdict": "过", "reason": "预算在处置一档内"}


def ignition_plan(srcs, slot, already_fired):
    """手工保档计划: 同档键已点源跳过(防双点), 每源带 fallback 分账标记。
    命令只含 $ALADDIN_TOKEN 变量名占位, 凭证值永不入计划。"""
    plan, skipped = [], []
    for src in srcs:
        key = slot + ":" + src
        if key in already_fired:
            skipped.append(src)
            continue
        plan.append({
            "source": src, "slot": slot, "marker": "fallback-manual",
            "timeout_s": 150, "sleep_after_s": 3,
            "cmd": 'curl -sS -m 150 -H "Authorization: Bearer $ALADDIN_TOKEN" '
                   '"https://aladdin.333200.xyz/ingest?source=' + src + '"',
        })
    blob = json.dumps({"slot": slot, "plan": plan, "skipped": skipped},
                      ensure_ascii=False, sort_keys=True)
    if SECRET_RE.search(blob):
        raise ValueError("计划里出现凭证值形态, 整包作废")
    return {"slot": slot, "plan": plan, "skipped": skipped,
            "plan_hash": hashlib.sha256(blob.encode()).hexdigest()}


if __name__ == "__main__":
    import pathlib, sys
    yml = pathlib.Path(sys.argv[1]).read_text() if len(sys.argv) > 1 else ""
    srcs = parse_srcs(yml)
    now = datetime.now(CST)
    print(json.dumps({"srcs": srcs, "count": len(srcs),
                      "slot_now": slot_key(now),
                      "next_slot": next_slot(now).isoformat()},
                     ensure_ascii=False, indent=1))
