"""生态接口五样机 v0（本地未部署，未接生产总线，公共面时点属掌舵人保留）。

承 batch32 ecosystem1 / batch34 ecosystem2 / batch36 ecosystem3 联邦面
/ batch38 ecosystem4 运营面，本层 import 真器官 EcosystemOps 不重写，
共享同一 fed/质量/处置账本，补第五层入口与编排面：
- 入驻双审队列：申请先入队，能力审 + 合规审两位不同真人双过才登记
  进联邦；登记不等于开通——平台总开关/厂商审核/用户授权三圈仍各自
  把关。钥匙只收指纹引用，总线域名/内部标记拒登记，拒绝须理由哈希。
- 故障转移编排：按 ecosystem4 选路候选顺序逐个真执行（executor 注入），
  失败记质量账并转移下一候选，单位预算封顶，幂等键重放不重复执行；
  全候选失败诚实回不过，不编造结果。
- 节点退役迁移：退役前先找替代候选，无替代判待补；关闭须数据归还 +
  删除双证明哈希与真人确认，缺一不关。
- 告警面：健康总览派生告警（死心跳/停用/配额临界/未结争议申诉），
  同键去重，真人认领，恢复后自动消解留痕。
- 运营日报：逐节点对账单汇总单位账，金额 amount=None 待团队定案；
  D1 读写预算估算带假设标签，对处置一档判定。
- 检查点/审计排水：本层状态包哈希快照（含 ecosystem4 检查点），
  篡改拒恢复；审计增量排水确定性 event_id、游标幂等。
"""
import hashlib
import json
import os
import sys
import time

sys.path.insert(0, os.path.join(os.path.dirname(__file__),
                                "..", "..", "batch38", "ecosystem4"))
from ecosystem4 import EcosystemOps  # noqa: E402

BUS_MARKERS = ("gw.333200.xyz", "internal://", "nexus-bus")
SECRET_MARKERS = ("sk-", "api_key=", "password=", "secret=")
REVIEW_SLA_S = 72 * 3600
D1_READ_TIER1 = 3_500_000
D1_WRITE_TIER1 = 70_000


def _h(obj):
    return hashlib.sha256(
        json.dumps(obj, sort_keys=True, ensure_ascii=False,
                   default=str).encode()).hexdigest()


class EcosystemGate:
    """第五层：入驻双审 + 故障转移编排 + 退役迁移 + 告警 + 日报。"""

    def __init__(self, clock=None, daily_quota_units=1000, ops=None):
        self.clock = clock or time.time
        self.ops = ops or EcosystemOps(
            clock=self.clock, daily_quota_units=daily_quota_units)
        self.applications = {}   # app_id -> {...}
        self.chains = {}         # idempotency_key -> trace
        self.retirements = {}    # node_id -> {...}
        self.alerts = {}         # alert_key -> {...}
        self.audit = []
        self._seq = 0

    def _log(self, actor, action, node_id, detail=""):
        self._seq += 1
        prev = self.audit[-1]["hash"] if self.audit else "0" * 64
        entry = {"seq": self._seq, "ts": int(self.clock()),
                 "actor": actor, "action": action, "node": node_id,
                 "detail": detail, "prev": prev}
        entry["hash"] = _h({k: entry[k] for k in
                            ("seq", "ts", "actor", "action", "node",
                             "detail", "prev")})
        self.audit.append(entry)
        return entry

    def verify_audit(self):
        prev = "0" * 64
        for e in self.audit:
            if e["prev"] != prev:
                return False
            if e["hash"] != _h({k: e[k] for k in
                                ("seq", "ts", "actor", "action", "node",
                                 "detail", "prev")}):
                return False
            prev = e["hash"]
        return True

    # --- 入驻双审队列 ---
    def submit_application(self, app_id, node_id, owner, node_type, name,
                           protocols, endpoint_label, key_ref,
                           scopes=("read",), capabilities=(),
                           categories=(), languages=(),
                           version="1.0.0", schema_versions=("1",)):
        if app_id in self.applications:
            raise ValueError("duplicate application")
        if node_id in self.ops.fed.cards:
            raise ValueError("node already registered")
        blob = f"{endpoint_label} {key_ref}".lower()
        if any(m in blob for m in BUS_MARKERS):
            raise ValueError("bus endpoint must never be exposed")
        if any(m in blob for m in SECRET_MARKERS):
            raise ValueError("key value rejected, fingerprint only")
        if not capabilities:
            raise ValueError("capabilities required")
        self.applications[app_id] = {
            "app_id": app_id, "node_id": node_id, "owner": owner,
            "node_type": node_type, "name": name,
            "protocols": list(protocols),
            "endpoint_label": endpoint_label, "key_ref": key_ref,
            "scopes": list(scopes), "capabilities": list(capabilities),
            "categories": list(categories),
            "languages": list(languages), "version": version,
            "schema_versions": list(schema_versions),
            "status": "pending", "reviews": {},
            "submitted_at": int(self.clock())}
        self._log(owner, "application_submitted", node_id, app_id)
        return app_id

    def review_application(self, app_id, reviewer, is_human, lane,
                           approve, reason_hash=""):
        # 双审终裁归真人：AI 审核一律拒绝；两道审须不同人
        if not is_human:
            raise PermissionError("onboarding review is human-only")
        if lane not in ("capability", "compliance"):
            raise ValueError("lane must be capability or compliance")
        app = self.applications[app_id]
        if app["status"] != "pending":
            raise ValueError("application already decided")
        if reviewer == app["owner"]:
            raise PermissionError("applicant cannot review own node")
        other = [r for ln, r in app["reviews"].items() if ln != lane]
        if other and other[0]["reviewer"] == reviewer:
            raise PermissionError("two lanes need distinct reviewers")
        if not approve and not reason_hash:
            raise ValueError("rejection requires reason hash")
        app["reviews"][lane] = {"reviewer": reviewer,
                                "approve": bool(approve),
                                "reason_hash": reason_hash,
                                "ts": int(self.clock())}
        self._log(reviewer, f"review_{lane}", app["node_id"],
                  f"{app_id}:{'ok' if approve else 'reject'}")
        if not approve:
            app["status"] = "rejected"
            return {"app": app_id, "status": "rejected"}
        if len(app["reviews"]) == 2:
            # 双过才登记进联邦；登记不开通，三圈开关仍各自把关
            self.ops.fed.register(
                app["node_id"], app["owner"], app["node_type"],
                app["name"], app["protocols"], app["endpoint_label"],
                app["key_ref"], scopes=tuple(app["scopes"]),
                capabilities=tuple(app["capabilities"]),
                categories=tuple(app["categories"]),
                languages=tuple(app["languages"]),
                version=app["version"],
                schema_versions=tuple(app["schema_versions"]))
            app["status"] = "registered"
            self._log(reviewer, "application_registered",
                      app["node_id"], app_id)
            return {"app": app_id, "status": "registered",
                    "node": app["node_id"],
                    "note": "registered_not_open_three_circles_pending"}
        return {"app": app_id, "status": "pending",
                "awaiting": [ln for ln in ("capability", "compliance")
                             if ln not in app["reviews"]]}

    def pending_applications(self):
        now = int(self.clock())
        out = []
        for app in self.applications.values():
            if app["status"] != "pending":
                continue
            age = now - app["submitted_at"]
            out.append({"app": app["app_id"], "node": app["node_id"],
                        "age_s": age, "sla_breached": age > REVIEW_SLA_S,
                        "awaiting": [ln for ln in
                                     ("capability", "compliance")
                                     if ln not in app["reviews"]]})
        return sorted(out, key=lambda a: -a["age_s"])

    # --- 故障转移编排：选路候选逐个真执行 ---
    def call_chain(self, capability, executor, scope="read", units=1,
                   language=None, category=None, max_attempts=3,
                   budget_units=None, idempotency_key=None,
                   actor=None):
        if idempotency_key and idempotency_key in self.chains:
            return self.chains[idempotency_key]  # 重放不重复执行
        route = self.ops.route(capability=capability,
                               language=language, category=category,
                               scope=scope)
        if route["verdict"] != "过":
            trace = {"verdict": "待补", "node": None, "result": None,
                     "attempts": [], "excluded": route["excluded"],
                     "reason": "no_eligible_node"}
            if idempotency_key:
                self.chains[idempotency_key] = trace
            return trace
        attempts, spent = [], 0
        for nid in route["candidates"][:max_attempts]:
            if budget_units is not None and spent + units > budget_units:
                attempts.append({"node": nid, "outcome": "budget_stop"})
                break
            try:
                result = executor(nid)
            except Exception as exc:  # 执行失败记质量账，转移下一候选
                self.ops.record_outcome(nid, "fail")
                attempts.append({"node": nid, "outcome": "fail",
                                 "error": type(exc).__name__})
                spent += units
                continue
            try:
                self.ops.call(nid, scope, units=units, actor=actor)
            except PermissionError as exc:
                attempts.append({"node": nid, "outcome": "blocked",
                                 "error": str(exc)})
                continue
            spent += units
            attempts.append({"node": nid, "outcome": "ok"})
            trace = {"verdict": "过", "node": nid, "result": result,
                     "attempts": attempts, "spent_units": spent}
            self._log(actor or nid, "call_chain_ok", nid,
                      f"attempts={len(attempts)}")
            if idempotency_key:
                self.chains[idempotency_key] = trace
            return trace
        trace = {"verdict": "不过", "node": None, "result": None,
                 "attempts": attempts, "spent_units": spent,
                 "reason": "all_candidates_failed"}
        self._log(actor or "system", "call_chain_failed", capability,
                  f"attempts={len(attempts)}")
        if idempotency_key:
            self.chains[idempotency_key] = trace
        return trace

    # --- 节点退役迁移 ---
    def retirement_plan(self, node_id):
        card = self.ops.fed.cards[node_id]
        caps = card["capabilities"]
        replacements = {}
        for cap in caps:
            r = self.ops.route(capability=cap)
            cands = [c for c in r.get("candidates", [])
                     if c != node_id]
            replacements[cap] = cands
        covered = all(replacements[c] for c in caps)
        plan = {"node": node_id, "capabilities": caps,
                "replacements": replacements,
                "verdict": "过" if covered else "待补",
                "steps": ["deprecate_with_sunset", "drain_calls",
                          "data_return_proof", "deletion_proof",
                          "human_close"]}
        self.retirements[node_id] = {"plan": plan, "status": "planned"}
        self._log("system", "retirement_plan", node_id, plan["verdict"])
        return plan

    def close_retirement(self, node_id, actor, is_human,
                         return_proof_hash, deletion_proof_hash):
        if not is_human:
            raise PermissionError("retirement close is human-only")
        if not return_proof_hash or not deletion_proof_hash:
            raise ValueError("return + deletion proofs both required")
        rec = self.retirements.get(node_id)
        if not rec:
            raise ValueError("no retirement plan")
        if rec["plan"]["verdict"] != "过":
            raise PermissionError("no replacement, cannot close")
        rec["status"] = "closed"
        rec["closed_by"] = actor
        rec["proofs"] = {"return": return_proof_hash,
                         "deletion": deletion_proof_hash}
        self._log(actor, "retirement_closed", node_id, "")
        return {"node": node_id, "status": "closed"}

    # --- 告警面：健康派生，同键去重，真人认领，恢复消解 ---
    def evaluate_alerts(self):
        h = self.ops.health()
        wanted = {}
        for nid in h["suspended"]:
            wanted[f"suspended:{nid}"] = ("critical", nid)
        for nid in h["quota_warn"]:
            wanted[f"quota_warn:{nid}"] = ("warning", nid)
        for nid, card in self.ops.fed.cards.items():
            if self.ops.fed.freshness(nid) == "dead":
                wanted[f"heartbeat_dead:{nid}"] = ("warning", nid)
        if h["open_disputes"]:
            wanted["open_disputes"] = ("warning", None)
        if h["pending_appeals"]:
            wanted["pending_appeals"] = ("warning", None)
        for key, (sev, nid) in wanted.items():
            if key not in self.alerts or \
                    self.alerts[key]["status"] == "resolved":
                self.alerts[key] = {"key": key, "severity": sev,
                                    "node": nid, "status": "open",
                                    "since": int(self.clock()),
                                    "acked_by": None}
                self._log("system", "alert_open", nid or "-", key)
        for key, alert in self.alerts.items():
            if key not in wanted and alert["status"] != "resolved":
                alert["status"] = "resolved"
                alert["resolved_at"] = int(self.clock())
                self._log("system", "alert_resolved",
                          alert["node"] or "-", key)
        return [a for a in self.alerts.values()
                if a["status"] != "resolved"]

    def ack_alert(self, key, actor, is_human):
        if not is_human:
            raise PermissionError("alert ack is human-only")
        alert = self.alerts[key]
        if alert["status"] == "resolved":
            raise ValueError("alert already resolved")
        alert["status"] = "acked"
        alert["acked_by"] = actor
        self._log(actor, "alert_acked", alert["node"] or "-", key)
        return alert

    # --- 运营日报 + D1 预算 ---
    def daily_report(self, day=None):
        rows, total_units = [], 0
        for nid in sorted(self.ops.fed.cards):
            stmt = self.ops.statement(nid, day=day)
            total_units += stmt["units"]
            rows.append({"node": nid, "units": stmt["units"],
                         "quality": self.ops.quality_of(nid)["verdict"],
                         "level": self.ops._level(nid),
                         "freshness": self.ops.fed.freshness(nid)})
        report = {"day": day or self.ops.fed._day(), "nodes": rows,
                  "total_units": total_units, "amount": None,
                  "amount_note": "待团队定案，禁止先卖后算",
                  "health": self.ops.health(),
                  "pending_applications":
                      len(self.pending_applications()),
                  "open_alerts": len([a for a in self.alerts.values()
                                      if a["status"] == "open"])}
        report["hash"] = _h({k: report[k] for k in
                             ("day", "total_units")})
        return report

    def d1_budget(self, nodes=None, calls_per_node_day=None,
                  reviews_per_day=None):
        if nodes is None or calls_per_node_day is None:
            return {"verdict": "待补", "reason": "inputs_missing",
                    "assumptions": "假设带标签，缺输入不编造"}
        reviews = reviews_per_day or 0
        # 假设：每调用读 6 行写 3 行（选路/三圈/配额/质量/审计），
        # 每审核读 4 写 2；样机暂定，生产按实测校准
        reads = nodes * calls_per_node_day * 6 + reviews * 4
        writes = nodes * calls_per_node_day * 3 + reviews * 2
        verdict = "过" if reads <= D1_READ_TIER1 and \
            writes <= D1_WRITE_TIER1 else "不过"
        return {"verdict": verdict, "reads_per_day": reads,
                "writes_per_day": writes,
                "read_tier1": D1_READ_TIER1,
                "write_tier1": D1_WRITE_TIER1,
                "assumptions": "call=6r/3w review=4r/2w 样机暂定"}

    # --- 检查点 / 审计排水 ---
    def checkpoint(self):
        state = {"applications": self.applications,
                 "chains": {k: {kk: vv for kk, vv in v.items()
                                if kk != "result"}
                            for k, v in self.chains.items()},
                 "retirements": self.retirements,
                 "alerts": self.alerts, "audit": self.audit,
                 "seq": self._seq, "ops": self.ops.checkpoint()}
        return {"state": state, "hash": _h(state)}

    def restore(self, snap):
        if _h(snap["state"]) != snap["hash"]:
            raise ValueError("checkpoint tampered")
        s = snap["state"]
        self.ops.restore(s["ops"])
        self.applications = s["applications"]
        self.retirements = s["retirements"]
        self.alerts = s["alerts"]
        self.audit = s["audit"]
        self._seq = s["seq"]
        if not self.verify_audit():
            raise ValueError("audit chain broken after restore")
        return True

    def drain_audit(self, cursor=0):
        rows = []
        for e in self.audit:
            if e["seq"] <= cursor:
                continue
            rows.append({"event_id": f"ecosystem5:{e['seq']}",
                         "organ": "ecosystem5", "actor": e["actor"],
                         "action": e["action"], "node": e["node"],
                         "detail_hash": _h(e["detail"]),
                         "hash": e["hash"]})
        new_cursor = self.audit[-1]["seq"] if self.audit else cursor
        return rows, new_cursor
