#!/usr/bin/env python3
"""漏洞哨子: 只报真漏洞/真空缺, 不催凑数, 信号去重。

掌舵人防刷件+防停定版落码(本地准备明标, 不冒充生产哨子已上线):
- 真漏洞才报: 须有 surface/pattern/severity + evidence_ref + reproduction,
  且状态 open/escalated; 无证据/已封死/已关闭一律不报, 防假漏洞刷件。
- 真空缺才报: 须指明图纸行或真数格 + 证据, 且确无在跑线; 只有空槽
  本身不是空缺, 不报、不催凑数。真空缺的动作只有两个: 有真活就补真活,
  没真活就挂等牌明说等什么, 永不建议拿刷件填槽。
- 信号去重: 同指纹(surface+pattern 归一化)在冷却窗内只报一次, 重复
  只计数; 严重度升级才再报; 冷却窗过后仍 open 才再报。回执/ack 类
  信号是循环燃料, 直接剔除不报。
- 件数/心跳/槽位计数类信号永不进报告: 件数不进验收, 哨子不催凑数。
阈值走 config 注入不写死。sellable=0 charging=false 真数未翻。
"""
import hashlib, json, re, sys

SEVERITIES = {"critical": 4, "high": 3, "medium": 2, "low": 1}
FILLER_KINDS = {"piece_count", "heartbeat", "slot_empty", "count", "test_count"}
ACK_KINDS = {"ack", "receipt", "回执"}
CLOSED_STATUSES = {"sealed", "closed", "fixed", "done"}
DEFAULT_CONFIG = {"cooldown_s": 3600}  # 冷却窗可配置, 不写死定版


def _norm(s):
    return re.sub(r"[^0-9a-z\u4e00-\u9fff]+", "", str(s or "").lower())


def fingerprint(signal):
    """信号指纹: 种类+面+模式归一化, 大小写/空白/标点变体同指纹。"""
    kind = signal.get("kind", "")
    if kind == "vulnerability":
        key = "|".join([kind, _norm(signal.get("surface")),
                        _norm(signal.get("pattern"))])
    elif kind == "vacancy":
        key = "|".join([kind, _norm(signal.get("drawing_line")),
                        _norm(signal.get("true_number_cell"))])
    else:
        key = "|".join([kind, _norm(signal.get("surface")),
                        _norm(signal.get("pattern"))])
    return hashlib.sha256(key.encode()).hexdigest()[:16]


def classify(signal):
    """判定信号报不报。返回 (verdict, reason)。
    verdict: alert(真漏洞) / vacancy(真空缺) / suppress(不报)。"""
    if not isinstance(signal, dict):
        return "suppress", "bad_signal"
    kind = signal.get("kind", "")
    if kind in ACK_KINDS or str(signal.get("title", "")).startswith("【回执"):
        return "suppress", "ack_loop"  # 回执是循环燃料, 不报不补办
    if kind in FILLER_KINDS:
        return "suppress", "filler_no_urge"  # 件数/心跳/空槽不催凑数
    if kind == "vulnerability":
        if signal.get("status", "open") in CLOSED_STATUSES:
            return "suppress", "already_closed"
        if signal.get("severity") not in SEVERITIES:
            return "suppress", "bad_severity"
        if not _norm(signal.get("surface")) or not _norm(signal.get("pattern")):
            return "suppress", "missing_surface_or_pattern"
        if not str(signal.get("evidence_ref") or "").strip():
            return "suppress", "missing_evidence"  # 没实物不报
        if not str(signal.get("reproduction") or "").strip():
            return "suppress", "missing_reproduction"
        return "alert", "true_vulnerability"
    if kind == "vacancy":
        if signal.get("running"):
            return "suppress", "already_running"  # 有线在跑不是空缺
        if not (_norm(signal.get("drawing_line"))
                or _norm(signal.get("true_number_cell"))):
            return "suppress", "no_drawing_line_or_cell"  # 空槽本身不报
        if not str(signal.get("evidence_ref") or "").strip():
            return "suppress", "missing_evidence"
        return "vacancy", "true_vacancy"
    return "suppress", "unknown_kind"


class Sentry:
    """哨子状态: seen 指纹 -> {first,last,count,severity}。只报不派单。"""

    def __init__(self, config=None):
        self.config = {**DEFAULT_CONFIG, **(config or {})}
        self.seen = {}

    def scan(self, signals, now=0):
        """扫一批信号。now 为秒级时刻(注入, 便于自测)。
        返回报告: alerts/vacancies 只含真信号, suppressed 只计数带原因,
        urge_fill 恒 False——哨子永不催凑数。"""
        alerts, vacancies, suppressed = [], [], {}
        for sig in signals or []:
            verdict, reason = classify(sig)
            if verdict == "suppress":
                suppressed[reason] = suppressed.get(reason, 0) + 1
                continue
            fp = fingerprint(sig)
            sev = SEVERITIES.get(sig.get("severity"), 0)
            prev = self.seen.get(fp)
            if prev is not None:
                prev["count"] += 1
                escalated = sev > prev["severity"]
                cooled = (now - prev["last"]) >= self.config["cooldown_s"]
                if not escalated and not cooled:
                    suppressed["duplicate"] = suppressed.get("duplicate", 0) + 1
                    continue
                prev["last"], prev["severity"] = now, max(sev, prev["severity"])
                entry = {**sig, "fingerprint": fp, "repeat_count": prev["count"],
                         "escalated": escalated}
            else:
                self.seen[fp] = {"first": now, "last": now, "count": 1,
                                 "severity": sev}
                entry = {**sig, "fingerprint": fp, "repeat_count": 1,
                         "escalated": False}
            if verdict == "alert":
                entry["action"] = "evolve_fix_and_regression_seal"
                alerts.append(entry)
            else:
                # 真空缺: 有真活补真活, 没真活挂等牌明说等什么, 不填刷件
                entry["action"] = ("refill_real_job" if sig.get("next_real_job")
                                   else "hang_waiting_sign")
                entry["waiting_for"] = sig.get("waiting_for") or sig.get(
                    "next_real_job") or "真活出现"
                vacancies.append(entry)
        return {"alerts": alerts, "vacancies": vacancies,
                "suppressed": suppressed, "urge_fill": False,
                "label": "local_preparation", "sellable": 0,
                "charging": False, "true_number_flipped": False}


def _vuln(**kw):
    base = {"kind": "vulnerability", "surface": "membership_gate",
            "pattern": "gate_bypass", "severity": "high", "status": "open",
            "evidence_ref": "probe-20261227", "reproduction": "replay bypass"}
    return {**base, **kw}


def _vacancy(**kw):
    base = {"kind": "vacancy", "drawing_line": "会员撤离步6",
            "true_number_cell": "step6_readback", "running": False,
            "evidence_ref": "ledger-20261227", "waiting_for": "指挥官回读"}
    return {**base, **kw}


def selftest():
    c = []
    s = Sentry()
    r = s.scan([_vuln()], now=1000)
    c.append(len(r["alerts"]) == 1 and r["urge_fill"] is False)  # 真漏洞才报
    c.append(classify(_vuln(evidence_ref=""))[1] == "missing_evidence")
    c.append(classify(_vuln(reproduction=""))[1] == "missing_reproduction")
    c.append(classify(_vuln(status="sealed"))[1] == "already_closed")
    c.append(classify({"kind": "slot_empty", "slot": "S3"})[1]
             == "filler_no_urge")  # 空槽不催凑数
    c.append(classify({"kind": "piece_count", "count": 181})[1]
             == "filler_no_urge")  # 件数不进报告
    c.append(classify({"kind": "ack", "title": "【回执·哨兵】x"})[1]
             == "ack_loop")
    r = s.scan([_vacancy()], now=1000)
    c.append(len(r["vacancies"]) == 1
             and r["vacancies"][0]["action"] == "hang_waiting_sign"
             and r["vacancies"][0]["waiting_for"] == "指挥官回读")
    c.append(classify(_vacancy(running=True))[1] == "already_running")
    c.append(classify({"kind": "vacancy", "evidence_ref": "e"})[1]
             == "no_drawing_line_or_cell")  # 无图纸行/真数格不算真空缺
    # 去重: 同指纹变体(大小写/标点)在冷却窗内只报一次
    r = s.scan([_vuln(surface="Membership Gate", pattern="gate-bypass"),
                _vuln()], now=1100)
    c.append(len(r["alerts"]) == 0 and r["suppressed"].get("duplicate") == 2)
    # 严重度升级再报
    r = s.scan([_vuln(severity="critical")], now=1200)
    c.append(len(r["alerts"]) == 1 and r["alerts"][0]["escalated"])
    # 冷却窗过后仍 open 再报; 冷却窗走 config 不写死
    s2 = Sentry({"cooldown_s": 10})
    s2.scan([_vuln()], now=0)
    c.append(len(s2.scan([_vuln()], now=5)["alerts"]) == 0)
    c.append(len(s2.scan([_vuln()], now=11)["alerts"]) == 1)
    # 一批内重复只报一次
    s3 = Sentry()
    r = s3.scan([_vuln(), _vuln(), _vuln()], now=0)
    c.append(len(r["alerts"]) == 1 and r["suppressed"].get("duplicate") == 2)
    # 真空缺有真活才补真活
    r = Sentry().scan([_vacancy(next_real_job="语料扩正本")], now=0)
    c.append(r["vacancies"][0]["action"] == "refill_real_job")
    print(f"selftest {sum(c)}/{len(c)}")
    return 0 if all(c) else 1


if __name__ == "__main__":
    if "--selftest" in sys.argv:
        sys.exit(selftest())
    demo = Sentry().scan([_vuln(), _vacancy(),
                          {"kind": "slot_empty", "slot": "S3"}], now=0)
    print(json.dumps(demo, ensure_ascii=False))
