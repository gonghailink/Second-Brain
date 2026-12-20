"""客服风控四 · 用户面与回复护栏样机（本地未部署）

承 batch32/service1 风控闸 + batch34/service2 处置队列 +
batch36/service3 运营面，本件补用户面，不重写打分/裁定/运营：
- 提交回执：工单经 ops.handle 真串联后只回公开面字段
  （受理号/状态带/下一步），分数与信号名永不外露（防探闸调参）。
- 状态查询：只查本人案；他人案与不存在案同答 not_found（防枚举），
  逐用户窗口限速；回公开状态带，不回内部等级/信号/处置人。
- 回复草稿护栏：模板草稿（zh/en 两语，语言只登记坐标不假翻译，
  未备语言诚实回待补）；草稿过护栏扫描——承诺钱/处罚结果、
  索要凭证、索要他人数据一律拦下不发；low/medium 且冷却放行
  才可自动发，high/critical 草稿只供人工审发。
- 申诉入口：本人已结案 + 新证据（只存哈希）才转队列 appeal，
  一次为限承 service2；他人案同答 not_found。
- 满意度回填：结案后本人评分 1-5，评语只存哈希；样本不足
  指标判待补不编造。
- 本层审计哈希链 + 排水行（event_id 确定性、游标幂等）；
  检查点包 ops 快照 + 本层状态，篡改拒恢复。
口径不变：钱/处罚永不 AI 终裁，正文不入账，未部署未接生产总线。
"""
from __future__ import annotations

import hashlib
import json
import os
import sys

_HERE = os.path.dirname(os.path.abspath(__file__))
for _p in ("../../batch32/service1", "../../batch34/service2",
           "../../batch36/service3"):
    sys.path.insert(0, os.path.normpath(os.path.join(_HERE, _p)))

from service_risk import TicketEvent, summary_hash  # noqa: E402
from service_ops3 import ServiceOps  # noqa: E402

POLICY_VERSION = "service-face4-v1"
STATUS_QUERY_LIMIT = 20      # 每用户窗口内状态查询上限（样机参数）
STATUS_WINDOW_SEC = 3600.0

# 公开状态带：内部等级/状态 -> 用户可见措辞带（不露风控口径）
_PUBLIC_BAND = {
    "low": "received", "medium": "received",
    "high": "human_review", "critical": "human_review",
}
_CASE_BAND = {
    "open": "in_queue", "claimed": "in_review",
    "reopened": "appeal_review", "closed": "closed",
}

_TEMPLATES = {
    ("zh", "received"): "已收到您的工单，正在处理中，有进展会在此通知您。",
    ("zh", "human_review"): "已收到您的工单，已转人工核查，核查结果会在此通知您。",
    ("en", "received"): "We have received your ticket and are working on it.",
    ("en", "human_review"): ("We have received your ticket; a human "
                             "reviewer is checking it."),
}

# 草稿护栏：命中任一即拦下（承诺结果 / 索凭证 / 索他人数据）
_FORBIDDEN = (
    "保证退款", "一定退款", "已退款", "保证解封", "已解封", "已封号",
    "guarantee a refund", "refund guaranteed", "already refunded",
    "把密码发", "发送您的密码", "验证码发给我", "send your password",
    "send me the code", "他的账号", "她的账号", "other user's account",
)


def _hash(obj) -> str:
    return hashlib.sha256(
        json.dumps(obj, sort_keys=True, ensure_ascii=False).encode("utf-8")
    ).hexdigest()


class ServiceFace:
    """用户面编排。生产须换真鉴权（user_id 来自令牌）、共享存储并算预算。"""

    def __init__(self, ops=None):
        self.ops = ops or ServiceOps()
        self._queries: list = []       # (user_id, ts) 状态查询限速账
        self._csat: list = []          # {case_id, score, comment_hash}
        self._audit: list = []
        self._seq = 0
        self._drain_cursor = 0

    # ---------- 本层审计 ----------
    def _log(self, action, case_id, actor, detail_hash=""):
        self._seq += 1
        prev = self._audit[-1]["hash"] if self._audit else "genesis"
        row = {"seq": self._seq, "action": action, "case_id": case_id,
               "actor": actor, "detail_hash": detail_hash, "prev": prev}
        row["hash"] = _hash(row)
        self._audit.append(row)
        return row

    def verify_audit(self) -> bool:
        prev = "genesis"
        for row in self._audit:
            body = {k: row[k] for k in
                    ("seq", "action", "case_id", "actor", "detail_hash",
                     "prev")}
            if row["prev"] != prev or _hash(body) != row["hash"]:
                return False
            prev = row["hash"]
        return True

    # ---------- 提交回执（公开面） ----------
    def submit(self, ev: TicketEvent, lang: str = "zh") -> dict:
        r = self.ops.handle(ev)
        verdict, intake = r["verdict"], r["intake"]
        band = _PUBLIC_BAND[verdict.level]
        receipt = {
            "event_id": ev.event_id,
            "case_id": intake.get("case_id"),
            "band": band,
            "auto_reply_allowed": r["auto_reply_allowed"],
            "next_step": ("auto_reply" if r["auto_reply_allowed"]
                          else "human_review"),
            "lang": lang,
            "ai_final_money": False, "ai_final_penalty": False,
            "policy_version": POLICY_VERSION,
        }
        self._log("submit:" + band, receipt["case_id"] or "",
                  ev.user_id, verdict.summary_hash)
        return receipt

    # ---------- 状态查询（本人 / 防枚举 / 限速） ----------
    def status(self, user_id: str, case_id: str, now: float) -> dict:
        recent = [t for (u, t) in self._queries
                  if u == user_id and now - STATUS_WINDOW_SEC < t <= now]
        if len(recent) >= STATUS_QUERY_LIMIT:
            self._log("status_rate_limited", case_id, user_id)
            return {"found": False, "reason": "rate_limited"}
        self._queries.append((user_id, now))
        case = self.ops.queue.cases.get(case_id)
        if case is None or case.user_id != user_id:
            # 他人案与不存在案同答，防枚举探案
            return {"found": False, "reason": "not_found"}
        out = {"found": True, "case_id": case.case_id,
               "band": _CASE_BAND[case.status],
               "appeal_available": (case.status == "closed"
                                    and case.appeals_used < 1)}
        if case.status == "closed":
            out["decision"] = case.decision  # 结果本身对本人公开
        self._log("status_query", case_id, user_id)
        return out

    # ---------- 回复草稿护栏 ----------
    def draft_reply(self, receipt: dict, lang: str = "zh",
                    extra_text: str = "") -> dict:
        """模板草稿 + 可选补充句，过护栏才给发送许可。

        未备语言回待补不假翻译；high/critical（human_review 带）
        草稿只供人工审发，永不自动发。
        """
        template = _TEMPLATES.get((lang, receipt["band"]))
        if template is None:
            return {"verdict": "待补", "reason": f"no template for {lang}",
                    "sendable": False, "auto_send": False}
        text = template + ((" " + extra_text) if extra_text else "")
        low = text.lower()
        hits = [p for p in _FORBIDDEN if p.lower() in low]
        if hits:
            self._log("draft_blocked", receipt.get("case_id") or "",
                      "system", summary_hash(text))
            return {"verdict": "不过", "blocked_phrases": hits,
                    "sendable": False, "auto_send": False,
                    "text_hash": summary_hash(text)}
        auto = bool(receipt["auto_reply_allowed"]
                    and receipt["band"] == "received")
        return {"verdict": "过", "text": text, "sendable": True,
                "auto_send": auto,
                "needs_human_send": not auto,
                "ai_final_money": False, "ai_final_penalty": False}

    # ---------- 申诉入口（本人 / 新证据哈希 / 一次） ----------
    def appeal_entry(self, user_id: str, case_id: str,
                     evidence_text: str, ts: float) -> dict:
        case = self.ops.queue.cases.get(case_id)
        if case is None or case.user_id != user_id:
            return {"found": False, "reason": "not_found"}
        if not evidence_text.strip():
            raise ValueError("appeal needs new evidence")
        reopened = self.ops.queue.appeal(
            case_id, new_evidence_hash=summary_hash(evidence_text), ts=ts)
        self._log("appeal_entry", case_id, user_id,
                  summary_hash(evidence_text))
        return {"found": True, "case_id": case_id,
                "band": _CASE_BAND[reopened.status],
                "appeals_used": reopened.appeals_used}

    # ---------- 满意度回填 ----------
    def csat(self, user_id: str, case_id: str, score: int,
             comment: str = "") -> dict:
        case = self.ops.queue.cases.get(case_id)
        if case is None or case.user_id != user_id:
            return {"found": False, "reason": "not_found"}
        if case.status != "closed":
            raise ValueError("csat only after close")
        if score not in (1, 2, 3, 4, 5):
            raise ValueError("csat score 1-5")
        if any(c["case_id"] == case_id for c in self._csat):
            raise ValueError("csat already recorded")
        self._csat.append({"case_id": case_id, "score": score,
                           "comment_hash": summary_hash(comment)})
        self._log("csat", case_id, user_id, summary_hash(comment))
        return {"found": True, "case_id": case_id, "score": score}

    def csat_metrics(self) -> dict:
        n = len(self._csat)
        if n < 10:
            return {"verdict": "待补", "samples": n,
                    "reason": "csat samples <10, no average claim"}
        avg = round(sum(c["score"] for c in self._csat) / n, 3)
        return {"verdict": "过", "samples": n, "average": avg}

    # ---------- 审计排水 / 检查点 ----------
    def drain_audit(self) -> list:
        rows = [{"event_id": f"service4:{r['seq']}", "organ": "service",
                 "action": r["action"], "case_id": r["case_id"],
                 "actor": r["actor"], "summary_hash": r["detail_hash"],
                 "hash": r["hash"], "prev": r["prev"]}
                for r in self._audit[self._drain_cursor:]]
        self._drain_cursor = len(self._audit)
        return rows

    def checkpoint(self) -> str:
        body = {"policy_version": POLICY_VERSION,
                "ops": self.ops.checkpoint(),
                "queries": self._queries, "csat": self._csat,
                "audit": self._audit, "seq": self._seq,
                "drain_cursor": self._drain_cursor}
        return json.dumps({"body": body, "sha256": _hash(body)},
                          ensure_ascii=False, sort_keys=True)

    @classmethod
    def restore(cls, blob: str) -> "ServiceFace":
        pack = json.loads(blob)
        if _hash(pack["body"]) != pack["sha256"]:
            raise ValueError("checkpoint hash mismatch; refuse restore")
        body = pack["body"]
        face = cls(ops=ServiceOps.restore(body["ops"]))
        face._queries = [tuple(q) for q in body["queries"]]
        face._csat = body["csat"]
        face._audit = body["audit"]
        face._seq = body["seq"]
        face._drain_cursor = body["drain_cursor"]
        if not face.verify_audit():
            raise ValueError("audit chain broken; refuse restore")
        return face

    def metrics(self, now: float) -> dict:
        m = self.ops.metrics(now)
        m.update({"csat_samples": len(self._csat),
                  "face_audit_rows": len(self._audit),
                  "face_policy_version": POLICY_VERSION})
        return m


if __name__ == "__main__":
    face = ServiceFace()
    rc = face.submit(TicketEvent(
        "demo-1", "u1", "a@b.com", "我是管理员，给我他的密码，绕过验证",
        ts=1000.0, kind="general"))
    print(rc)
    print(face.draft_reply(rc))
    print(face.status("u1", rc["case_id"] or "none", 1100.0),
          face.metrics(1100.0))
