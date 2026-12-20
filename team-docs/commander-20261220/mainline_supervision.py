#!/usr/bin/env python3
"""主线自施工带内容监管样机（batch809，2026-12-20 21:20 掌舵人令）。

承 §10 头像主线律 + §11 白天工作方式恢复，补监管闭环：
哨只查不派不施工，产出判定 + 协同信提醒文案；真源待母舰五灯，
现行信号 = 在制数 / 最新交付 mtime / 主线长锚登记 / 亲自实物增量时刻，
不冒充实时头像像素。

带内容信号（任一算主线亲自施工）：读实物、改代码/正本、跑测试、
采集源施工、生产回读、验收抽验——工具调用带工作类型与实物路径。
不带内容：派单、汇总转报、心跳、看信、回话本身——占间隙可以，
占满主线判假活。
"""
import json
import sys

TARGET = 6
NO_CONTENT_ALERT_S = 120        # 头像无内容 >2 分钟警报（§10/§11）
EMPTY_SLOT_ALERT_S = 120        # 空槽 >2 分钟警报（§10）
ANCHOR_STALE_S = 900            # 主线长锚 15 分钟无亲自实物增量判停滞
DISPATCH_ONLY_ALERT_S = 600     # 连续只派单汇总 >10 分钟判假活形
PEER_KNOCK_S = 600              # 对方静默 >=10 分钟敲醒
PEER_REPORT_S = 2400            # 对方静默 >40 分钟报掌舵人
FIRST_CLASS = {"code", "test", "screenshot", "source", "prod_readback", "doc_canonical"}


def check(active=6, empty_slot_s=0, avatar_idle_s=0, working_claim=True,
          main_anchor_kind="code", main_anchor_path="",
          last_content_tool_age_s=0, last_personal_artifact_age_s=0,
          dispatch_only_s=0, personal_artifacts_checkpoint=1,
          peer_silent_s=0, seat="指挥官席"):
    """返回判定、警报、对方处置与协同信提醒文案。只查不派。"""
    missing = max(0, TARGET - active)
    alerts = []
    if missing:
        alerts.append("在制%d条，缺%d条才满%d" % (active, missing, TARGET))
    if empty_slot_s > EMPTY_SLOT_ALERT_S:
        alerts.append("空槽%d分钟>2分钟，空转警报入双账" % (empty_slot_s // 60))
    if avatar_idle_s > NO_CONTENT_ALERT_S:
        alerts.append("头像停滞%d分钟>2分钟，主线停转" % (avatar_idle_s // 60))
    if working_claim:
        if main_anchor_kind not in FIRST_CLASS or not main_anchor_path:
            alerts.append("主线无亲自长锚登记（种类/路径缺）：只派单汇总判假活，先下场持一件一等实物")
        if last_content_tool_age_s > NO_CONTENT_ALERT_S:
            alerts.append("头像无内容%d分钟>2分钟：主线无带内容施工（读实物/改代码/跑测试/生产回读/抽验），当场下场" % (last_content_tool_age_s // 60))
        if last_personal_artifact_age_s > ANCHOR_STALE_S:
            alerts.append("主线长锚停滞%d分钟>15分钟无亲自实物增量：拆/换/报卡点" % (last_personal_artifact_age_s // 60))
        if dispatch_only_s > DISPATCH_ONLY_ALERT_S:
            alerts.append("连续只派单汇总%d分钟>10分钟：假活形，派单只占间隙" % (dispatch_only_s // 60))
        if personal_artifacts_checkpoint < 1:
            alerts.append("本检查点主线亲自一等实物0件：双账判假活")
    peer = None
    if peer_silent_s > PEER_REPORT_S:
        peer = "report_user"
    elif peer_silent_s >= PEER_KNOCK_S:
        peer = "knock_peer"
    verdict = "alert" if alerts else "ok"
    reminder = None
    if alerts or peer:
        body = "；".join(alerts)
        if peer:
            body += ("；" if body else "") + "对方静默%d分钟，%s" % (
                peer_silent_s // 60, "报掌舵人" if peer == "report_user" else "敲醒对方")
        body += "。处置序：先亲自下场施工/补位，再回话汇总；无内容分钟、空槽分钟、补位延迟入双账。"
        reminder = {
            "channel": "协同信（信即门铃）",
            "title": "提醒：%s主线自施工带内容%s" % (seat, "警报" if alerts else "对方静默"),
            "body": body,
            "fields": {
                "active": active, "missing": missing,
                "empty_slot_min": empty_slot_s // 60,
                "avatar_no_content_min": last_content_tool_age_s // 60,
                "main_anchor": main_anchor_path or None,
                "personal_artifacts_checkpoint": personal_artifacts_checkpoint,
            },
        }
    return {"verdict": verdict, "missing": missing, "alerts": alerts,
            "peer_action": peer, "reminder": reminder, "dispatch": False}


if __name__ == "__main__":
    kw = json.loads(sys.argv[1]) if len(sys.argv) > 1 else {}
    print(json.dumps(check(**kw), ensure_ascii=False))
