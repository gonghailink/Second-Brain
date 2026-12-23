"""接线收口一 (batch44 第1线): 语义八层入总线。

此前总线 14 器官一信封门覆盖采集/生态/收费/客服四域六代层,
数据语义 semantic1-8 八层一直本地独立、未入总线——本片收口此缺口:
新器官名 semantic, import SemanticClose(semantic8) 真器官不重写,
其 gov(semantic7)/ops(semantic6)/pipe(semantic5) 同一账本串联。
动作面: 门双审申请/审核/退役、经门入层、双路判定、公开回答面
(只回 answer_id/判定/引用, 内部打分不外露承器官)、覆盖与补齐计划、
到期复核认领/销解、人工校准、看门狗通知认领、阈值提案双人批、
阈值版本参数包、盲测就绪(不足待补不出分数)、容量预算、运营日报、
值班分派、通知投递账、检查点、审计排水、收口盘点。
角色闸: ask 任何已鉴权令牌(user_id 只来自令牌); apply_door 申请人
只来自令牌; 入层/判定/双审/退役/阈值/校准/值班/投递/检查点仅
admin/platform 真人面; 恢复不走总线(整状态替换属人工运维面)。
payload 自报身份剥离, 秘钥扫描/幂等/熔断/审计哈希链承接线八。
本地样机未部署, 未接生产总线; 真语料/真嵌入重排/十七类正本不在本片。
"""
import sys
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch43/mother-wire8", "batch31/mother-wire2",
          "batch43/semantic8"):
    sys.path.insert(0, str(ROOT / p))
from mother_wire8 import MotherWire8, _ser              # noqa: E402
from mother_wire2 import WireError, _scan_secrets      # noqa: E402
from semantic8 import SemanticClose                     # noqa: E402

SEMANTIC_ACTIONS = (
    "apply_door", "review_door", "retire_door", "ingest_via",
    "judge_metric", "ask", "coverage", "coverage_plan",
    "recheck_tasks", "claim_recheck", "resolve_recheck",
    "add_feedback", "calibration", "watchdog", "claim_notice",
    "propose_threshold", "approve_threshold", "pipeline_params",
    "blind_readiness", "blind", "capacity", "daily_report",
    "semantic_health", "add_shift", "on_duty", "suggest_assignee",
    "sync_deliveries", "ack_delivery", "fail_delivery",
    "semantic_checkpoint", "semantic_audit_drain", "closeout_inventory")
SEMANTIC_LAYERS = tuple(f"semantic{i}" for i in range(1, 9))
USER_ACTIONS = ("ask", "apply_door", "semantic_health",
                "closeout_inventory")
KNOWN_GAPS = ("真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
              "语义真语料与九类官方源真门联调", "十七类正本表对齐",
              "真嵌入/nemotron 重排经 gw 总线", "32 题真盲测同口径重跑",
              "采集真源 fetcher 与 25 源真名对账",
              "生态真节点联调与配额金额团队定案",
              "收费 S/C/费率真值登记与法律审核",
              "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose1(MotherWire8):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.semantic = SemanticClose()
        self._idem_close = {}

    def health(self):
        h = super().health()
        h["semantic_layers"] = list(SEMANTIC_LAYERS)
        h["semantic_wired"] = True
        return h

    def handle(self, envelope):
        if (not isinstance(envelope, dict)
                or envelope.get("organ") != "semantic"
                or envelope.get("action") not in SEMANTIC_ACTIONS):
            return super().handle(envelope)
        rid, t0 = uuid.uuid4().hex[:12], self.clock()
        action = envelope["action"]
        try:
            who = self._auth(envelope.get("token"))
            payload = dict(envelope.get("payload") or {})
            for k in ("actor", "role", "user_id", "by", "owner",
                      "reviewer", "proposer", "approver", "applicant",
                      "decider", "chair"):
                payload.pop(k, None)
            _scan_secrets(payload)
            idem = envelope.get("idempotency_key")
            if idem and idem in self._idem_close:
                self.bus._audit("idem_hit", "semantic", who["actor"],
                                {"action": action})
                out = {"request_id": rid, "ok": True,
                       "result": self._idem_close[idem]}
            else:
                self._breaker_gate("semantic")
                try:
                    result = _ser(self._dispatch_semantic(
                        action, payload, who))
                except WireError:
                    raise
                except Exception as e:
                    self._breaker_record("semantic", False)
                    self.bus._audit("organ_error", "semantic",
                                    who["actor"],
                                    {"action": action,
                                     "error": type(e).__name__})
                    raise WireError(
                        f"organ error semantic.{action}: {e}") from e
                self._breaker_record("semantic", True)
                self.bus._audit("call", "semantic", who["actor"],
                                {"action": action, "role": who["role"]})
                if idem:
                    self._idem_close[idem] = result
                out = {"request_id": rid, "ok": True, "result": result}
        except WireError as e:
            out = {"request_id": rid, "ok": False, "error": str(e)}
        elapsed = int((self.clock() - t0) * 1000)
        out.update(elapsed_ms=elapsed,
                   over_budget=elapsed > self.budget_ms)
        self._flush_audit()
        return out

    def _dispatch_semantic(self, action, p, who):
        actor, role = who["actor"], who["role"]
        if action not in USER_ACTIONS and role not in ("admin",
                                                       "platform"):
            raise WireError(f"semantic.{action} 仅 admin/platform 真人面")
        s, gov, ops = self.semantic, self.semantic.gov, \
            self.semantic.gov.ops
        now = p.get("now")
        if action == "apply_door":  # applicant 只来自令牌
            kw = {}
            if p.get("cadence_hours") is not None:
                kw["cadence_hours"] = p["cadence_hours"]
            return gov.apply_door(p["source"], p["door"],
                                  p["source_kind"], applicant=actor,
                                  category=p.get("category"), **kw)
        if action == "review_door":
            return gov.review_door(p["app_id"], p["aspect"], actor,
                                   bool(p["approve"]),
                                   reason_hash=p.get("reason_hash"))
        if action == "retire_door":
            return gov.retire_door(p["source"], actor,
                                   p["evidence_hash"],
                                   replacement=p.get("replacement"))
        if action == "ingest_via":
            return gov.ingest_via(p["record"], actor=actor, now=now)
        if action == "judge_metric":
            return ops.pipe.judge_metric(
                p["observations"],
                expected_routes=tuple(p.get("expected_routes") or ()),
                now=now)
        if action == "ask":  # user_id 只来自令牌, 公开面脱敏承器官
            return gov.ask(actor, p["question"],
                           answer_lang=p.get("answer_lang", "zh-CN"),
                           top_k=p.get("top_k", 3), now=now)
        if action == "coverage":
            return ops.coverage(now=now)
        if action == "coverage_plan":
            return gov.coverage_plan(now=now)
        if action == "recheck_tasks":
            return ops.recheck_tasks(now=now)
        if action == "claim_recheck":
            return ops.claim_recheck(p["task_id"], actor, now=now)
        if action == "resolve_recheck":
            return ops.resolve_recheck(p["task_id"], actor,
                                       p["observations"], now=now)
        if action == "add_feedback":
            return ops.add_feedback(p["answer_id"], p["human_verdict"],
                                    actor, p["evidence_hash"])
        if action == "calibration":
            return ops.calibration(min_samples=p.get("min_samples", 10))
        if action == "watchdog":
            return gov.watchdog(now=now)
        if action == "claim_notice":
            return gov.claim_notice(p["notice_id"], actor)
        if action == "propose_threshold":
            return gov.propose_threshold(actor, p["changes"],
                                         p["evidence_hash"])
        if action == "approve_threshold":
            return gov.approve_threshold(p["proposal_id"], actor,
                                         approve=p.get("approve", True))
        if action == "pipeline_params":
            return s.pipeline_params(
                expected_version=p.get("expected_version"))
        if action == "blind_readiness":
            return s.blind_readiness(min_cards=p.get("min_cards", 32),
                                     now=now)
        if action == "blind":
            return ops.pipe.blind(
                p["questions"], min_cards=p.get("min_cards", 1),
                mention_only_ids=tuple(p.get("mention_only_ids") or ()))
        if action == "capacity":
            return s.capacity(p.get("daily_ingests"),
                              p.get("daily_answers"),
                              p.get("daily_judgments", 0))
        if action == "daily_report":
            return s.daily_report(now=now)
        if action == "semantic_health":
            return s.health(now=now)
        if action == "add_shift":  # 值班人只来自令牌
            return s.add_shift(actor, p["start"], p["end"])
        if action == "on_duty":
            return {"on_duty": s.on_duty(now)}
        if action == "suggest_assignee":
            return s.suggest_assignee(now=now)
        if action == "sync_deliveries":
            return s.sync_deliveries()
        if action == "ack_delivery":
            return s.ack_delivery(p["notice_id"], actor)
        if action == "fail_delivery":
            return s.fail_delivery(p["notice_id"], p["reason_hash"],
                                   max_attempts=p.get("max_attempts", 3))
        if action == "semantic_checkpoint":
            return s.checkpoint()
        if action == "semantic_audit_drain":
            # 四层各有审计账与游标, 总线面聚合排水防下层审计漏账
            rows = (ops.pipe.audit_drain() + ops.audit_drain()
                    + gov.audit_drain() + s.audit_drain())
            return {"rows": rows}
        if action == "closeout_inventory":
            h = self.health()
            return {"wired_organs": h.get("wired", []),
                    "missing_organs": h.get("missing", []),
                    "semantic_layers": list(SEMANTIC_LAYERS),
                    "semantic_actions": len(SEMANTIC_ACTIONS),
                    "gen6_layers": h.get("gen6_layers", []),
                    "known_gaps": list(KNOWN_GAPS),
                    "verdict": "待补",
                    "note": "接线收口只清器官入总线缺口; "
                            "已知待补不因接线消失, 未部署"}
        raise WireError(f"unknown semantic action {action}")
