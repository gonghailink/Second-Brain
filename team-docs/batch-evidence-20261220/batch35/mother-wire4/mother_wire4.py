"""母体接线四: 接线三信封门之上, batch32/34 四新器官入总线。
采集(collect1 登记/档键/去重/写闸 + collect2 质检/修订/双路)、
生态(ecosystem2 统一插座)、收费(pricing2 生存线)、客服风控
(service1 风控闸 -> service2 处置队列真串联)。不重写器官。
口径: 生态开关默认关平台独握; 采集写面仅 platform/admin;
客服认领/裁定仅 admin/platform 人工(钱/处罚永不 AI 终裁);
秘钥嵌套扫描/幂等/熔断/审计哈希链承接线二三; actor 只来自令牌。
本地样机未部署, 不碰生产总线与真凭证。"""
import sys, time, uuid
from dataclasses import asdict
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch33/mother-wire3", "batch31/mother-wire2", "batch32/collect1",
          "batch34/collect2", "batch34/ecosystem2", "batch34/pricing2",
          "batch32/service1", "batch34/service2"):
    sys.path.insert(0, str(ROOT / p))
from mother_wire3 import MotherWire3          # noqa: E402
from mother_wire2 import WireError, _scan_secrets  # noqa: E402
from collect1 import CollectEngine, Source    # noqa: E402
from collect2 import Collect2, Point          # noqa: E402
from ecosystem2 import EcosystemSocket        # noqa: E402
import pricing2                               # noqa: E402
from service_risk import ServiceRiskGate, TicketEvent  # noqa: E402
from service_risk2 import ServiceRiskQueue    # noqa: E402

NEW_SWITCHES = {"ecosystem": False}   # 生态默认关; 采集/收费/客服治理面常开但角色闸
NEW_ORGANS = ("collect", "ecosystem", "pricing", "service_risk")


def _now(p):
    ts = p.get("now")
    return datetime.fromisoformat(ts) if ts else datetime.now(timezone.utc)


class MotherWire4(MotherWire3):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.new_switches = dict(NEW_SWITCHES)
        self.collect, self.collect2 = CollectEngine(), Collect2()
        self.eco = EcosystemSocket()
        self.gate, self.queue = ServiceRiskGate(), ServiceRiskQueue()
        self._idem4 = {}

    # --- 开关: 新开关平台独握, 旧开关承接线三 ---
    def set_switch(self, token, name, on):
        if name in self.new_switches:
            who = self._auth(token)
            if who["role"] != "platform":
                raise WireError("platform holds switch")
            self.new_switches[name] = bool(on)
            self.bus._audit("switch", name, who["actor"], {"on": bool(on)})
            self._flush_audit()
            return {"ok": True, "switch": name, "on": bool(on)}
        return super().set_switch(token, name, on)

    def health(self):
        h = super().health()
        h["wired"] = sorted(set(h["wired"]) | set(NEW_ORGANS))
        h["switches"].update(self.new_switches)
        return h

    # --- 信封门: 新器官走本层, 旧器官承接线三 ---
    def handle(self, envelope):
        if not isinstance(envelope, dict) or envelope.get("organ") not in NEW_ORGANS:
            return super().handle(envelope)
        rid, t0 = uuid.uuid4().hex[:12], self.clock()
        organ, action = envelope["organ"], envelope.get("action")
        try:
            who = self._auth(envelope.get("token"))
            if not action:
                raise WireError("action required")
            payload = dict(envelope.get("payload") or {})
            payload.pop("actor", None); payload.pop("role", None)
            _scan_secrets(payload)
            idem = envelope.get("idempotency_key")
            if idem and idem in self._idem4:
                self.bus._audit("idem_hit", organ, who["actor"], {"action": action})
                out = {"request_id": rid, "ok": True, "result": self._idem4[idem]}
            else:
                self._breaker_gate(organ)
                try:
                    result = self._dispatch(organ, action, payload, who)
                except WireError:
                    raise
                except Exception as e:  # 器官炸隔离, 计熔断
                    self._breaker_record(organ, False)
                    self.bus._audit("organ_error", organ, who["actor"],
                                    {"action": action, "error": type(e).__name__})
                    raise WireError(f"organ error {organ}.{action}: {e}") from e
                self._breaker_record(organ, True)
                self.bus._audit("call", organ, who["actor"],
                                {"action": action, "role": who["role"]})
                if idem:
                    self._idem4[idem] = result
                out = {"request_id": rid, "ok": True, "result": result}
        except WireError as e:
            out = {"request_id": rid, "ok": False, "error": str(e)}
        elapsed = int((self.clock() - t0) * 1000)
        out.update(elapsed_ms=elapsed, over_budget=elapsed > self.budget_ms)
        self._flush_audit()
        return out

    def _require(self, who, roles):
        if who["role"] not in roles:
            raise WireError(f"role {who['role']} not allowed, need {roles}")

    def _dispatch(self, organ, action, p, who):
        actor, role = who["actor"], who["role"]
        if organ == "collect":
            if action == "gate":
                return {"gate": self.collect.gate(),
                        "writes_today": self.collect.writes_today}
            if action == "freshness":
                return self.collect.freshness(_now(p))
            if action == "shelf":
                return self.collect2.shelf_manifest()
            if action == "cross_check":
                return self.collect2.cross_check(p["metric"], p["ts"],
                                                 p["src_a"], p["src_b"])
            self._require(who, ("platform", "admin"))  # 采集写面非公共面
            if action == "register_source":
                s = self.collect.register(Source(
                    name=p["name"], cadence_hours=p["cadence_hours"],
                    door=p.get("door", "official_api"),
                    category=p.get("category", ""), key_ref=p.get("key_ref", "")))
                return {"registered": s.name}
            if action == "claim":
                return self.collect.claim(p["source"], _now(p),
                                          p.get("trigger", "primary"))
            if action == "ingest":
                return self.collect.ingest(
                    p["source"], [tuple(x) for x in p["points"]],
                    derived=p.get("derived", False))
            if action == "qc_ingest":
                return self.collect2.ingest([Point(**x) for x in p["points"]],
                                             _now(p))
        if organ == "ecosystem":
            if action == "platform_switch":
                self._require(who, ("platform",))
                on = self.eco.platform_switch(p["on"], actor=actor)
                self.new_switches["ecosystem"] = bool(on)
                return {"platform_on": on}
            if action == "vendor_approve":
                self._require(who, ("platform",))
                self.eco.vendor_approve(p["node_id"], actor=actor)
                return {"approved": p["node_id"]}
            if role != "admin" and not self.new_switches["ecosystem"]:
                raise WireError("switch off: ecosystem")
            if action == "register":
                return {"node_id": self.eco.register(
                    p["node_id"], actor, p["node_type"], p["name"],
                    p["protocols"], p["endpoint_label"], p["key_ref"],
                    scopes=tuple(p.get("scopes", ("read",))))}
            if action == "authorize":
                self.eco.authorize(p["node_id"], actor, p["scopes"])
                return {"authorized": p["node_id"]}
            if action == "user_switch":
                self.eco.user_switch(p["node_id"], actor, p["on"])
                return {"user_on": bool(p["on"])}
            if action == "can_call":
                ok, why = self.eco.can_call(
                    p["node_id"], p.get("scope", "read"),
                    irreversible=p.get("irreversible", False))
                return {"can_call": ok, "why": why}
            if action == "call":
                return self.eco.call(
                    p["node_id"], p.get("scope", "read"),
                    irreversible=p.get("irreversible", False))
            if action == "read_payload":
                return self.eco.read_payload(p["node_id"], actor,
                                             is_admin=(role == "admin"))
        if organ == "pricing":
            if action == "survival_lines":
                return pricing2.survival_lines(S=p.get("S"))
            if action == "breakeven":
                return {"users": pricing2.breakeven_users(
                    p["line"], p["price"], p.get("fee_rate", 0.0))}
            if action == "dual_mode":
                return pricing2.dual_mode_choice(p["items"])
            if action == "compute_price":  # C 未询价器官诚实拦
                return {"price": pricing2.compute_price(
                    p.get("C"), p.get("fee_rate", 0.0))}
            if action == "access":  # 管理员超集同路, admin 只来自令牌
                return {"access": pricing2.access(
                    {"admin": role == "admin"}, p.get("plan_paid", False))}
            if action == "scenario":
                return pricing2.scenario(p["users"], p["conv"], p["price"],
                                         p.get("fee_rate", 0.0))
        if organ == "service_risk":
            if action == "evaluate":  # 风控闸 -> 处置队列真串联
                ev = TicketEvent(
                    event_id=p["event_id"], user_id=p.get("user_id", actor),
                    email=p["email"], text=p.get("text", ""),
                    ts=p.get("ts", time.time()), kind=p.get("kind", "general"),
                    account_ids_for_email=tuple(p.get("account_ids", ())),
                    prior_refund_count=p.get("prior_refund_count", 0),
                    prior_final_appeals=p.get("prior_final_appeals", 0))
                v = self.gate.evaluate(ev)
                q = self.queue.intake(
                    event_id=ev.event_id, user_id=ev.user_id, kind=ev.kind,
                    level=v.level, score=v.score, signals=v.signals,
                    summary_hash=v.summary_hash, ts=ev.ts)
                return {"level": v.level, "score": v.score,
                        "signals": v.signals, "action": v.action,
                        "ai_final_money": v.ai_final_money,
                        "ai_final_penalty": v.ai_final_penalty, **q}
            if action == "auto_reply_allowed":
                return {"allowed": self.queue.auto_reply_allowed(
                    p.get("user_id", actor))}
            if action == "queue":
                self._require(who, ("admin", "platform"))
                return [{"case_id": c.case_id, "level": c.level,
                         "score": c.score} for c in self.queue.queue()]
            if action in ("claim", "decide"):  # 人工终裁面
                self._require(who, ("admin", "platform"))
                if action == "claim":
                    c = self.queue.claim(p["case_id"], actor)
                else:
                    c = self.queue.decide(
                        p["case_id"], p["decision"], actor,
                        reason_hash=p.get("reason_hash", ""),
                        evidence_hash=p.get("evidence_hash", ""),
                        second_approver=p.get("second_approver", ""))
                return {"case_id": c.case_id, "status": c.status,
                        "decision": c.decision}
            if action == "appeal":
                c = self.queue.appeal(p["case_id"],
                                      new_evidence_hash=p["new_evidence_hash"],
                                      ts=p.get("ts", time.time()))
                return {"case_id": c.case_id, "status": c.status}
            if action == "metrics":
                self._require(who, ("admin", "platform"))
                return self.queue.metrics(p.get("now", time.time()))
        raise WireError(f"unknown action {organ}.{action}")
