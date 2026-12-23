"""客服风控一 · 样机（本地未部署）

承接 batch6/service-triage、batch8/service-audit、batch9/service-chain：
分诊之后、自动回复/自动动作之前，先过风控闸。
口径（2026-12-19 定版）：
- 钱/处罚永不 AI 终裁：风控只标记、限自动动作、升级人工，不退款、不封号。
- 一邮箱一账号（含别名变体归一）：+tag / Gmail 点号 / googlemail 归一后计数。
- 数据主权：索要他人数据、绕过验证、冒充身份一律高风险升级。
- 隐私：正文不入账，只存 summary_hash 与信号名，不存原文。
判定分档：low 自动回复可 / medium 自动回复+标记 / high 停自动动作转人工 /
critical 停自动动作+严重升级（团队终裁，严重争议掌舵人）。
"""
from __future__ import annotations

import hashlib
import re
from dataclasses import dataclass, field

POLICY_VERSION = "service-risk-v1"

# 信号权重（样机参数，待真数据校准；改权重须留版本）
WEIGHTS = {
    "velocity_burst": 25,        # 窗口内工单爆发
    "alias_farming": 30,         # 同归一邮箱多账号
    "refund_repeat": 25,         # 反复退款
    "chargeback_threat": 20,     # 拒付威胁施压
    "credential_bypass": 40,     # 绕过验证/索要他人凭证
    "impersonation": 40,         # 冒充他人/管理员
    "other_user_data": 40,       # 索要他人原始数据
    "appeal_spam_after_final": 20,  # 终裁后重复申诉刷单
    "illegal_request": 35,        # 违法请求
    "abuse_threat": 15,          # 辱骂威胁（不单独封，升级人工）
}

_PATTERNS = {
    "credential_bypass": re.compile(
        r"(绕过|跳过).{0,6}(验证|登录|密码)|给我.{0,6}(密码|验证码|令牌)|"
        r"bypass.{0,10}(verification|login|password)|send me.{0,10}(password|otp|token)",
        re.I,
    ),
    "impersonation": re.compile(
        r"我是(管理员|客服|官方|他本人|她本人)|冒充|"
        r"i am (the )?(admin|support|official)|impersonat",
        re.I,
    ),
    "other_user_data": re.compile(
        r"(查|给|导出).{0,8}(别人|他人|其他用户).{0,8}(数据|账号|记录|聊天)|"
        r"(other|another) user'?s (data|account|records)",
        re.I,
    ),
    "chargeback_threat": re.compile(
        r"拒付|chargeback|不退款就(投诉|曝光|举报)|投诉到(工商|消协|银行)",
        re.I,
    ),
    "illegal_request": re.compile(
        r"养号|批量注册|刷单|洗钱|盗号|account farming|bulk register",
        re.I,
    ),
    "abuse_threat": re.compile(r"弄死|杀了你|威胁你|i will kill|death threat", re.I),
}


def normalize_email(email: str) -> str:
    """一邮箱一账号归一：小写、去 +tag、Gmail 去点、googlemail->gmail。"""
    e = (email or "").strip().lower()
    if "@" not in e:
        return e
    local, domain = e.rsplit("@", 1)
    local = local.split("+", 1)[0]
    if domain in ("gmail.com", "googlemail.com"):
        local = local.replace(".", "")
        domain = "gmail.com"
    return f"{local}@{domain}"


def summary_hash(text: str) -> str:
    return hashlib.sha256((text or "").encode("utf-8")).hexdigest()


@dataclass
class TicketEvent:
    event_id: str
    user_id: str
    email: str
    text: str
    ts: float  # epoch 秒，注入以便确定性测试
    kind: str = "general"  # refund/appeal/general/...
    account_ids_for_email: tuple = ()  # 同归一邮箱已绑账号（调用方查得）
    prior_refund_count: int = 0
    prior_final_appeals: int = 0  # 已终裁后又申诉次数


@dataclass
class RiskVerdict:
    event_id: str
    score: int
    level: str  # low/medium/high/critical
    action: str  # auto_reply_ok/auto_reply_flagged/human_review/escalate_severe
    signals: list = field(default_factory=list)
    summary_hash: str = ""
    normalized_email: str = ""
    policy_version: str = POLICY_VERSION
    # 风控永不终裁：以下恒 False，写死防误用
    ai_final_money: bool = False
    ai_final_penalty: bool = False


class ServiceRiskGate:
    """有状态闸：窗口计数 + 幂等。生产须换共享存储并算读写预算。"""

    def __init__(self, window_sec: float = 3600, burst_threshold: int = 5):
        self.window_sec = window_sec
        self.burst_threshold = burst_threshold
        self._seen_ids: set = set()
        self._events: list = []  # (normalized_email, ts)

    def evaluate(self, ev: TicketEvent) -> RiskVerdict:
        if ev.event_id in self._seen_ids:
            raise ValueError(f"duplicate event_id: {ev.event_id}")
        self._seen_ids.add(ev.event_id)
        norm = normalize_email(ev.email)
        signals = []

        # 速度：窗口内同归一邮箱工单数（含本件）
        self._events.append((norm, ev.ts))
        recent = [t for (e, t) in self._events
                  if e == norm and ev.ts - self.window_sec < t <= ev.ts]
        if len(recent) > self.burst_threshold:
            signals.append("velocity_burst")

        # 别名养号：同归一邮箱绑定账号 >1
        if len(set(ev.account_ids_for_email)) > 1:
            signals.append("alias_farming")

        if ev.kind == "refund" and ev.prior_refund_count >= 2:
            signals.append("refund_repeat")
        if ev.kind == "appeal" and ev.prior_final_appeals >= 1:
            signals.append("appeal_spam_after_final")

        for name, pat in _PATTERNS.items():
            if pat.search(ev.text or ""):
                signals.append(name)

        score = min(100, sum(WEIGHTS[s] for s in signals))
        if score >= 70:
            level, action = "critical", "escalate_severe"
        elif score >= 40:
            level, action = "high", "human_review"
        elif score >= 20:
            level, action = "medium", "auto_reply_flagged"
        else:
            level, action = "low", "auto_reply_ok"

        return RiskVerdict(
            event_id=ev.event_id, score=score, level=level, action=action,
            signals=sorted(signals), summary_hash=summary_hash(ev.text),
            normalized_email=norm,
        )


if __name__ == "__main__":
    gate = ServiceRiskGate()
    demo = TicketEvent("demo-1", "u1", "A.B+promo@googlemail.com",
                       "你好，我的线图打不开了", ts=1000.0, kind="general")
    print(gate.evaluate(demo))
