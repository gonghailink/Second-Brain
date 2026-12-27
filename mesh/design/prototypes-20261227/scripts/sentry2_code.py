#!/usr/bin/env python3
"""哨子二面·进度哨: 清单与进度同时知道, 只报真停/真漂移, 不催凑数。

与 sentry_code.py(真漏洞/真空缺信号)错开面, 本件管进度面
(掌舵人2026-12-27: 工作清单融合进Skill, 进度要同时知道; 本地准备明标):
- 醒来可知: 快照必须带工作清单 version+sha256+更新时刻, 缺失/过期/哈希
  形状坏即报清单漂移——醒来不知道情况本身就是故障。
- 进度只认实物: 每线须有 code+图纸行或真数格+产物路径; 进度证据只认
  artifact/readback/true_number, 心跳/件数/百分比不算进度、不重置停滞钟。
- 真停才报: 在跑线超 config 停滞窗无实物动静报 stall; 交付后既无下一件
  真活又无等牌报 delivery_no_refill(交付不补线正是降智停法)。
- 等牌合法: waiting 须明说等什么+等谁, 挂等牌不报、不催凑数; 保留域等
  掌舵人不是停摆。blocked 无责任人报, 有责任人只登记。
- 说法对实物: 声称完成/在跑却无产物路径+sha256 报 claim_without_artifact;
  同槽/同 code 重复、未来时间戳超偏移、清单与线进度时刻倒挂全报。
- 兄弟席静默: 超 knock 窗无交付建议敲席, 超 substitute 窗仍无实物建议
  代替岗位运作; 哨子只建议不派单, 保留域永不自动代替裁定。
- 去重冷却: 同指纹冷却窗内只报一次, 严重度升级再报。阈值全走 config。
sellable=0 charging=false 真数未翻, 未部署未常驻, 不冒充生产哨子。
"""
import copy, hashlib, json, re, sys

DEFAULT_CONFIG = {
    "enabled": True,
    "stale_s": 900,            # 在跑无实物动静停滞窗
    "checklist_max_age_s": 86400,
    "knock_after_s": 600,      # 兄弟席无交付敲席窗
    "substitute_after_s": 1800,
    "cooldown_s": 3600,
    "max_clock_skew_s": 300,
}
PROGRESS_EVIDENCE = {"artifact", "readback", "true_number"}
NON_PROGRESS = {"heartbeat", "piece_count", "count", "percent", "avatar"}
LINE_STATES = {"running", "waiting", "delivered", "blocked"}
SHA_RE = re.compile(r"^[0-9a-f]{64}$")
SEVERITIES = {"critical": 4, "high": 3, "medium": 2, "low": 1}


def _cfg(config):
    return {**DEFAULT_CONFIG, **(config or {})}


def _is_num(x):
    return isinstance(x, (int, float)) and not isinstance(x, bool)


def fingerprint(alert):
    key = "|".join(str(alert.get(k, "")) for k in ("kind", "slot", "code"))
    return hashlib.sha256(key.encode()).hexdigest()[:16]


def _alert(kind, severity, detail, slot="", code="", action=""):
    return {"kind": kind, "severity": severity, "detail": detail,
            "slot": slot, "code": code, "action": action}


def scan_snapshot(snapshot, now, config=None):
    """扫一份进度快照。now 为秒级时刻注入。返回进度板+真警报。"""
    cfg = _cfg(config)
    alerts, board = [], []
    if cfg.get("enabled") is not True:
        return {"ok": False, "reason": "sentry_disabled_fail_closed",
                "alerts": [], "board": [], "urge_fill": False,
                "sellable": 0, "charging": False,
                "true_number_flipped": False,
                "label": "local_preparation"}
    if not isinstance(snapshot, dict) or not _is_num(now):
        alerts.append(_alert("bad_snapshot", "critical", "快照形状坏",
                             action="rebuild_snapshot_from_ledger"))
        snapshot = snapshot if isinstance(snapshot, dict) else {}

    # 清单面: 醒来先读的清单必须在、须新、哈希须对形
    checklist = snapshot.get("checklist") or {}
    cl_updated = checklist.get("updated_at")
    if not checklist.get("version") or not SHA_RE.match(
            str(checklist.get("sha256") or "")):
        alerts.append(_alert("checklist_missing", "high",
                             "工作清单缺版本或哈希, 醒来不知道情况",
                             action="restore_checklist_from_skill"))
    elif not _is_num(cl_updated):
        alerts.append(_alert("checklist_missing", "high",
                             "工作清单缺更新时刻",
                             action="restore_checklist_from_skill"))
    elif cl_updated - now > cfg["max_clock_skew_s"]:
        alerts.append(_alert("clock_future", "medium", "清单时刻在未来",
                             action="check_clock"))
    elif now - cl_updated > cfg["checklist_max_age_s"]:
        alerts.append(_alert("checklist_stale", "medium",
                             "工作清单过期, 进度可能已漂移",
                             action="refresh_checklist_and_progress"))

    lines = snapshot.get("lines")
    if not isinstance(lines, list):
        alerts.append(_alert("bad_snapshot", "critical", "lines 不是列表",
                             action="rebuild_snapshot_from_ledger"))
        lines = []
    seen_slots, seen_codes = {}, {}
    for line in lines:
        if not isinstance(line, dict):
            alerts.append(_alert("bad_line", "high", "线记录形状坏"))
            continue
        slot, code = str(line.get("slot") or ""), str(line.get("code") or "")
        state = line.get("state")
        entry = {"slot": slot, "code": code, "state": state,
                 "drawing_line": line.get("drawing_line"),
                 "true_number_cell": line.get("true_number_cell"),
                 "artifact_path": line.get("artifact_path"),
                 "next_job": line.get("next_job"),
                 "waiting_for": line.get("waiting_for"),
                 "blocker_owner": line.get("blocker_owner")}
        board.append(entry)
        if slot in seen_slots:
            alerts.append(_alert("duplicate_slot", "high",
                                 f"槽位 {slot} 重复登记", slot, code,
                                 "dedupe_board"))
        seen_slots[slot] = code
        if code and code in seen_codes:
            alerts.append(_alert("duplicate_code", "high",
                                 f"code {code} 重复登记", slot, code,
                                 "dedupe_board"))
        if code:
            seen_codes[code] = slot
        if state not in LINE_STATES:
            alerts.append(_alert("bad_state", "medium",
                                 f"未知线状态 {state!r}", slot, code))
            continue
        if state in ("running", "delivered") and not (
                str(line.get("drawing_line") or "").strip()
                or str(line.get("true_number_cell") or "").strip()):
            alerts.append(_alert("no_drawing_line_or_cell", "medium",
                                 "开工答不出图纸行/真数格, 疑刷件",
                                 slot, code, "stop_or_label_local_prep"))
        evidence = line.get("progress_evidence")
        if evidence in NON_PROGRESS:
            alerts.append(_alert("non_progress_evidence", "medium",
                                 f"{evidence} 不算进度", slot, code,
                                 "require_artifact_evidence"))
        last_art = line.get("last_artifact_at")
        started = line.get("started_at")
        for label, ts in (("last_artifact_at", last_art),
                          ("started_at", started)):
            if _is_num(ts) and ts - now > cfg["max_clock_skew_s"]:
                alerts.append(_alert("clock_future", "medium",
                                     f"{label} 在未来", slot, code,
                                     "check_clock"))
        if _is_num(last_art) and _is_num(cl_updated) \
                and last_art > cl_updated + cfg["max_clock_skew_s"] \
                and state == "delivered":
            alerts.append(_alert("progress_ahead_of_checklist", "low",
                                 "已有新交付但清单未同步进度",
                                 slot, code, "sync_checklist_progress"))
        if state == "running":
            if not code or not str(line.get("artifact_path") or "").strip():
                alerts.append(_alert("claim_without_artifact", "high",
                                     "声称在跑却无 code/产物路径",
                                     slot, code, "verify_or_hang_waiting"))
            anchor = last_art if _is_num(last_art) else started
            if not _is_num(anchor):
                alerts.append(_alert("missing_timestamps", "medium",
                                     "在跑线无开工/实物时刻, 进度不可知",
                                     slot, code, "backfill_timestamps"))
            elif now - anchor > cfg["stale_s"]:
                # 心跳/件数证据不重置停滞钟: anchor 只认实物时刻
                alerts.append(_alert("stall", "high",
                                     "在跑超窗无实物动静", slot, code,
                                     "knock_line_or_refill"))
        elif state == "delivered":
            if not str(line.get("artifact_path") or "").strip() \
                    or not SHA_RE.match(str(line.get("artifact_sha256")
                                            or "")):
                alerts.append(_alert("claim_without_artifact", "high",
                                     "声称交付却无产物路径/哈希",
                                     slot, code, "reject_claim"))
            if not line.get("next_job") and not line.get("waiting_for"):
                alerts.append(_alert("delivery_no_refill", "high",
                                     "交付后没补下一件也没挂等牌",
                                     slot, code, "refill_or_hang_sign"))
        elif state == "waiting":
            if not str(line.get("waiting_for") or "").strip() \
                    or not str(line.get("blocker_owner") or "").strip():
                alerts.append(_alert("waiting_without_sign", "medium",
                                     "等牌没明说等什么/等谁", slot, code,
                                     "hang_waiting_sign"))
            # 等牌齐全: 合法空槽, 不报不催凑数
        elif state == "blocked":
            if not str(line.get("blocker_owner") or "").strip():
                alerts.append(_alert("blocked_no_owner", "high",
                                     "卡住没点名需要谁动", slot, code,
                                     "name_blocker_owner"))
            # 有责任人(含保留域等掌舵人): 登记不算停摆

    # 兄弟席面: 静默无交付先敲, 久无实物建议代替, 保留域不自动裁
    brother = snapshot.get("brother") or {}
    if brother:
        last_del = brother.get("last_delivery_at")
        if _is_num(last_del):
            silence = now - last_del
            if silence > cfg["substitute_after_s"]:
                alerts.append(_alert(
                    "brother_silent_substitute", "critical",
                    "兄弟席久无交付, 建议代替岗位运作",
                    action="substitute_and_knock"))
            elif silence > cfg["knock_after_s"]:
                alerts.append(_alert(
                    "brother_silent_knock", "high",
                    "兄弟席静默无交付, 敲席核实物",
                    action="knock_brother"))
        elif brother.get("claims_running"):
            alerts.append(_alert("claim_without_artifact", "high",
                                 "兄弟席声称在跑却无交付时刻/实物",
                                 action="verify_artifact"))

    for a in alerts:
        a["fingerprint"] = fingerprint(a)
    return {"ok": not alerts, "alerts": alerts, "board": board,
            "checklist_version": checklist.get("version"),
            "urge_fill": False, "label": "local_preparation",
            "sellable": 0, "charging": False,
            "true_number_flipped": False}


class ProgressSentry:
    """带冷却去重的进度哨。只报只建议, 不派单不销账。"""

    def __init__(self, config=None):
        self.config = _cfg(config)
        self.seen = {}

    def scan(self, snapshot, now):
        result = scan_snapshot(snapshot, now, self.config)
        kept, suppressed = [], 0
        for a in result["alerts"]:
            fp, sev = a["fingerprint"], SEVERITIES[a["severity"]]
            prev = self.seen.get(fp)
            if prev is not None:
                prev["count"] += 1
                escalated = sev > prev["severity"]
                cooled = (now - prev["last"]) >= self.config["cooldown_s"]
                if not escalated and not cooled:
                    suppressed += 1
                    continue
                prev["last"] = now
                prev["severity"] = max(sev, prev["severity"])
                a = {**a, "repeat_count": prev["count"],
                     "escalated": escalated}
            else:
                self.seen[fp] = {"first": now, "last": now, "count": 1,
                                 "severity": sev}
                a = {**a, "repeat_count": 1, "escalated": False}
            kept.append(a)
        result["alerts"] = kept
        result["suppressed_duplicates"] = suppressed
        result["ok"] = not kept
        return result


def _snapshot(**kw):
    base = {
        "checklist": {"version": "2026-12-27", "sha256": "a" * 64,
                      "updated_at": 10000},
        "lines": [
            {"slot": "S1", "code": "job-a", "state": "running",
             "drawing_line": "会员撤离步2", "artifact_path": "a.py",
             "started_at": 9900, "last_artifact_at": 9950,
             "progress_evidence": "artifact"},
            {"slot": "S2", "code": "job-b", "state": "waiting",
             "waiting_for": "指挥官回读", "blocker_owner": "deeprhys"},
            {"slot": "S3", "code": "job-c", "state": "delivered",
             "true_number_cell": "semantic_score",
             "artifact_path": "c.py", "artifact_sha256": "b" * 64,
             "last_artifact_at": 9980, "next_job": "异席重封"},
        ],
        "brother": {"last_delivery_at": 9900},
    }
    return {**base, **kw}


def evolve(now=10000):
    """变异攻击面: 每路篡改快照, 哨子必须报出对应警报。"""
    attacks = []

    def atk(name, mutate, expect_kind):
        snap = copy.deepcopy(_snapshot())
        mutate(snap)
        kinds = {a["kind"] for a in scan_snapshot(snap, now)["alerts"]}
        attacks.append((name, expect_kind in kinds))

    atk("checklist_gone", lambda s: s.update(checklist={}),
        "checklist_missing")
    atk("checklist_bad_hash",
        lambda s: s["checklist"].update(sha256="xyz"), "checklist_missing")
    atk("checklist_stale",
        lambda s: s["checklist"].update(updated_at=now - 90000),
        "checklist_stale")
    atk("stall_no_artifact_movement",
        lambda s: s["lines"][0].update(last_artifact_at=now - 5000),
        "stall")
    atk("heartbeat_as_progress",
        lambda s: s["lines"][0].update(progress_evidence="heartbeat",
                                       last_artifact_at=now - 5000),
        "non_progress_evidence")
    atk("piece_count_as_progress",
        lambda s: s["lines"][0].update(progress_evidence="piece_count"),
        "non_progress_evidence")
    atk("delivery_no_refill",
        lambda s: s["lines"][2].update(next_job=None),
        "delivery_no_refill")
    atk("delivered_no_hash",
        lambda s: s["lines"][2].update(artifact_sha256=""),
        "claim_without_artifact")
    atk("running_no_artifact",
        lambda s: s["lines"][0].update(artifact_path=""),
        "claim_without_artifact")
    atk("waiting_no_sign",
        lambda s: s["lines"][1].update(waiting_for="", blocker_owner=""),
        "waiting_without_sign")
    atk("blocked_no_owner",
        lambda s: s["lines"].append({"slot": "S4", "code": "job-d",
                                     "state": "blocked"}),
        "blocked_no_owner")
    atk("duplicate_slot",
        lambda s: s["lines"].append({**s["lines"][1], "code": "job-e"}),
        "duplicate_slot")
    atk("duplicate_code",
        lambda s: s["lines"].append({**s["lines"][1], "slot": "S5"}),
        "duplicate_code")
    atk("future_timestamp",
        lambda s: s["lines"][0].update(last_artifact_at=now + 9999),
        "clock_future")
    atk("no_drawing_line",
        lambda s: s["lines"][0].update(drawing_line=""),
        "no_drawing_line_or_cell")
    atk("brother_silent_knock",
        lambda s: s.update(brother={"last_delivery_at": now - 700}),
        "brother_silent_knock")
    atk("brother_silent_substitute",
        lambda s: s.update(brother={"last_delivery_at": now - 5000}),
        "brother_silent_substitute")
    atk("brother_claims_no_artifact",
        lambda s: s.update(brother={"claims_running": True}),
        "claim_without_artifact")
    atk("progress_ahead_of_checklist",
        lambda s: s["lines"][2].update(last_artifact_at=now + 100)
        or s["checklist"].update(updated_at=now - 1000),
        "progress_ahead_of_checklist")
    atk("bad_state",
        lambda s: s["lines"][0].update(state="busy"), "bad_state")
    leaked = [n for n, sealed in attacks if not sealed]
    return {"attacks": len(attacks), "sealed": len(attacks) - len(leaked),
            "leaked": leaked}


def selftest():
    c = []
    r = scan_snapshot(_snapshot(), now=10000)
    c.append(r["ok"] and r["urge_fill"] is False
             and len(r["board"]) == 3)  # 健康快照不误报, 等牌合法
    c.append(scan_snapshot(_snapshot(), 10000,
                           {"enabled": False})["ok"] is False)
    c.append(scan_snapshot(_snapshot(), 10000,
                           {"enabled": 1})["reason"]
             == "sentry_disabled_fail_closed")  # 非严格 True fail-closed
    # 保留域等掌舵人不是停摆
    snap = _snapshot()
    snap["lines"].append({"slot": "S4", "code": "cutover",
                          "state": "blocked", "blocker_owner": "james",
                          "waiting_for": "生产切换放行"})
    c.append(scan_snapshot(snap, 10000)["ok"])
    # 停滞窗走 config 不写死
    snap = _snapshot()
    snap["lines"][0]["last_artifact_at"] = 9000
    c.append(any(a["kind"] == "stall"
                 for a in scan_snapshot(snap, 10000)["alerts"]))
    c.append(scan_snapshot(snap, 10000, {"stale_s": 5000})["ok"])
    # 去重冷却 + 升级再报
    sentry = ProgressSentry({"cooldown_s": 100})
    bad = _snapshot()
    bad["lines"][0]["last_artifact_at"] = 1000
    c.append(len(sentry.scan(bad, 10000)["alerts"]) == 1)
    r = sentry.scan(bad, 10010)
    c.append(len(r["alerts"]) == 0 and r["suppressed_duplicates"] == 1)
    c.append(len(sentry.scan(bad, 10110)["alerts"]) == 1)
    # 进化面全堵
    ev = evolve()
    c.append(ev["leaked"] == [] and ev["sealed"] == ev["attacks"])
    # 真数标签明标
    c.append(r["sellable"] == 0 and r["charging"] is False
             and r["true_number_flipped"] is False)
    print(f"selftest {sum(c)}/{len(c)} evolve {ev['sealed']}/{ev['attacks']}"
          f" leaked={len(ev['leaked'])}")
    return 0 if all(c) else 1


if __name__ == "__main__":
    if "--selftest" in sys.argv:
        sys.exit(selftest())
    print(json.dumps(scan_snapshot(_snapshot(), now=10000),
                     ensure_ascii=False))
