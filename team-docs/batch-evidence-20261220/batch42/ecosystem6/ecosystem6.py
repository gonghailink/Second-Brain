"""生态接口六样机 v0（本地未部署，未接生产总线，公共面时点属掌舵人保留）。

承 batch32 ecosystem1 / batch34 ecosystem2 / batch36 ecosystem3 联邦面
/ batch38 ecosystem4 运营面 / batch40 ecosystem5 入口编排面，本层
import 真器官 EcosystemGate 不重写，共享同一 fed/质量/处置/双审账本，
补第六层治理与公开面：
- 公开目录面：只露平台开+厂商审核过的公开卡，叠加新鲜度与质量判定色；
  endpoint/钥匙指纹/owner 永不外露，平台关时诚实回空不编造节点。
- 影子评估：候选节点与现役节点同题对照只记结果不切流量，样本不足
  判待补；影子胜出只出建议，切流终裁归真人、须证据哈希。
- 政策版本治理：配额/处置/审核 SLA 等政策提案须另一真人批准才升
  版本登记；AI 提案与自批拒绝，登记不偷改在跑参数。
- 值班与交接：值班表只登记真人，交接包汇总待审/告警/争议/申诉/
  影子待裁，正文与信号不入包；无人值班诚实标待补。
- 透明报告：逐节点公开面汇总（新鲜度/质量判定/处置档/用量单位），
  金额 amount=None 待团队定案，禁止先卖后算；报告哈希封存。
- 检查点/审计排水：本层状态包哈希快照（含 ecosystem5 检查点），
  篡改拒恢复；审计增量排水确定性 event_id、游标幂等。
"""
import hashlib
import json
import os
import sys
import time

sys.path.insert(0, os.path.join(os.path.dirname(__file__),
                                "..", "..", "batch40", "ecosystem5"))
from ecosystem5 import EcosystemGate  # noqa: E402

MIN_SHADOW_SAMPLES = 5
POLICY_KINDS = ("quota", "discipline", "review_sla", "alert",
                "quality", "delegation")


def _h(obj):
    return hashlib.sha256(
        json.dumps(obj, sort_keys=True, ensure_ascii=False,
                   default=str).encode()).hexdigest()


class EcosystemCommons:
    """第六层：公开目录 + 影子评估 + 政策治理 + 值班交接 + 透明报告。"""

    def __init__(self, clock=None, daily_quota_units=1000, gate=None):
        self.clock = clock or time.time
        self.gate = gate or EcosystemGate(
            clock=self.clock, daily_quota_units=daily_quota_units)
        self.ops = self.gate.ops
        self.shadows = {}    # shadow_id -> {...}
        self.policies = {}   # policy_id -> {...}
        self.policy_versions = {k: 1 for k in POLICY_KINDS}
        self.roster = {}     # actor -> {human, since}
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

    # --- 公开目录面：公开卡 + 新鲜度 + 质量判定色，不露内部面 ---
    def public_catalogue(self, capability=None, language=None,
                         category=None):
        cards = self.ops.fed.discover(capability=capability,
                                      language=language,
                                      category=category)
        out = []
        for card in cards:
            nid = card["node_id"]
            qual = self.ops.quality_of(nid)
            row = dict(card)
            row["freshness"] = self.ops.fed.freshness(nid)
            row["quality_verdict"] = qual["verdict"]
            row["quality_samples"] = qual["samples"]
            # 公开面只给判定色不给原始分与处置细节，防探闸
            out.append(row)
        return {"verdict": "过" if out else "待补",
                "platform_on": self.ops.fed.sock.platform_on,
                "nodes": out,
                "note": "endpoint/key/owner 永不外露"}

    # --- 影子评估：同题对照只记账不切流，切流归真人 ---
    def open_shadow(self, shadow_id, incumbent, candidate, capability):
        if shadow_id in self.shadows:
            raise ValueError("duplicate shadow")
        for nid in (incumbent, candidate):
            if nid not in self.ops.fed.cards:
                raise KeyError(nid)
        if incumbent == candidate:
            raise ValueError("incumbent and candidate must differ")
        self.shadows[shadow_id] = {
            "shadow_id": shadow_id, "incumbent": incumbent,
            "candidate": candidate, "capability": capability,
            "results": {"incumbent": {"ok": 0, "fail": 0},
                        "candidate": {"ok": 0, "fail": 0}},
            "status": "running", "decision": None}
        self._log("system", "shadow_open", candidate, shadow_id)
        return shadow_id

    def record_shadow(self, shadow_id, side, outcome):
        if side not in ("incumbent", "candidate"):
            raise ValueError("side must be incumbent or candidate")
        if outcome not in ("ok", "fail"):
            raise ValueError("outcome must be ok or fail")
        rec = self.shadows[shadow_id]
        if rec["status"] != "running":
            raise ValueError("shadow already decided")
        rec["results"][side][outcome] += 1
        return self.shadow_verdict(shadow_id)

    def shadow_verdict(self, shadow_id):
        rec = self.shadows[shadow_id]
        scores = {}
        for side in ("incumbent", "candidate"):
            r = rec["results"][side]
            n = r["ok"] + r["fail"]
            scores[side] = {"samples": n,
                            "score": round(r["ok"] / n, 4) if n else None}
        enough = all(scores[s]["samples"] >= MIN_SHADOW_SAMPLES
                     for s in scores)
        if not enough:
            return {"shadow": shadow_id, "verdict": "待补",
                    "scores": scores,
                    "reason": f"samples<{MIN_SHADOW_SAMPLES} 不给假结论"}
        cand = scores["candidate"]["score"]
        inc = scores["incumbent"]["score"]
        rec_kind = ("promote_candidate" if cand > inc else
                    "keep_incumbent")
        return {"shadow": shadow_id, "verdict": "过",
                "scores": scores, "recommendation": rec_kind,
                "note": "只建议不切流，切流终裁归真人"}

    def decide_shadow(self, shadow_id, decider, is_human, promote,
                      evidence_hash):
        if not is_human:
            raise PermissionError("shadow cutover is human-only")
        if not evidence_hash:
            raise ValueError("cutover decision requires evidence hash")
        verdict = self.shadow_verdict(shadow_id)
        if verdict["verdict"] != "过":
            raise PermissionError("insufficient shadow samples")
        rec = self.shadows[shadow_id]
        rec["status"] = "decided"
        rec["decision"] = {"decider": decider,
                           "promote": bool(promote),
                           "evidence_hash": evidence_hash,
                           "ts": int(self.clock())}
        self._log(decider, "shadow_decided", rec["candidate"],
                  f"{shadow_id}:{'promote' if promote else 'keep'}")
        return {"shadow": shadow_id, "status": "decided",
                "promote": bool(promote),
                "note": "登记裁定，切流执行另走三圈开关"}

    # --- 政策版本治理：提案 + 另一真人批准才升版本 ---
    def propose_policy(self, policy_id, kind, proposer, is_human,
                       change_hash):
        if not is_human:
            raise PermissionError("policy proposal is human-only")
        if kind not in POLICY_KINDS:
            raise ValueError(f"unknown policy kind: {kind}")
        if not change_hash:
            raise ValueError("policy change requires hash")
        if policy_id in self.policies:
            raise ValueError("duplicate policy proposal")
        self.policies[policy_id] = {
            "policy_id": policy_id, "kind": kind,
            "proposer": proposer, "change_hash": change_hash,
            "status": "pending", "approver": None}
        self._log(proposer, "policy_proposed", kind, policy_id)
        return policy_id

    def decide_policy(self, policy_id, approver, is_human, approve):
        if not is_human:
            raise PermissionError("policy approval is human-only")
        rec = self.policies[policy_id]
        if rec["status"] != "pending":
            raise ValueError("policy already decided")
        if approver == rec["proposer"]:
            raise PermissionError("proposer cannot approve own policy")
        rec["approver"] = approver
        if approve:
            rec["status"] = "approved"
            self.policy_versions[rec["kind"]] += 1
            rec["version"] = self.policy_versions[rec["kind"]]
        else:
            rec["status"] = "rejected"
            rec["version"] = self.policy_versions[rec["kind"]]
        self._log(approver, "policy_decided", rec["kind"],
                  f"{policy_id}:{rec['status']}:v{rec['version']}")
        return {"policy": policy_id, "status": rec["status"],
                "kind": rec["kind"], "version": rec["version"],
                "note": "登记版本，不偷改在跑参数"}

    # --- 值班表与交接包 ---
    def set_duty(self, actor, is_human, on_duty=True):
        if not is_human:
            raise PermissionError("duty roster is human-only")
        if on_duty:
            self.roster[actor] = {"actor": actor,
                                  "since": int(self.clock())}
        else:
            self.roster.pop(actor, None)
        self._log(actor, "duty_on" if on_duty else "duty_off",
                  "-", actor)
        return sorted(self.roster)

    def handover_pack(self):
        health = self.ops.health()
        pack = {
            "ts": int(self.clock()),
            "on_duty": sorted(self.roster),
            "duty_verdict": "过" if self.roster else "待补",
            "pending_applications":
                self.gate.pending_applications(),
            "open_alerts": [a for a in self.gate.alerts.values()
                            if a["status"] == "open"],
            "open_disputes": health["open_disputes"],
            "pending_appeals": health["pending_appeals"],
            "shadows_running": [s for s, r in self.shadows.items()
                                if r["status"] == "running"],
            "policies_pending": [p for p, r in self.policies.items()
                                 if r["status"] == "pending"],
            "policy_versions": dict(self.policy_versions),
            "health": health}
        pack["hash"] = _h({k: pack[k] for k in
                           ("ts", "on_duty", "open_disputes",
                            "pending_appeals")})
        return pack

    # --- 透明报告：公开面汇总，金额待定案 ---
    def transparency_report(self, day=None):
        daily = self.gate.daily_report(day=day)
        rows = []
        for row in daily["nodes"]:
            qual = self.ops.quality_of(row["node"])
            rows.append({"node": row["node"],
                         "freshness": row["freshness"],
                         "quality_verdict": qual["verdict"],
                         "quality_samples": qual["samples"],
                         "units": row["units"]})
        report = {"day": daily["day"], "nodes": rows,
                  "total_units": daily["total_units"],
                  "amount": None,
                  "amount_note": "待团队定案，禁止先卖后算",
                  "pending_applications":
                      daily["pending_applications"],
                  "open_alerts": daily["open_alerts"],
                  "policy_versions": dict(self.policy_versions)}
        report["hash"] = _h({k: report[k] for k in
                             ("day", "total_units",
                              "pending_applications")})
        return report

    # --- 检查点 / 审计排水 ---
    def checkpoint(self):
        state = {"shadows": self.shadows,
                 "policies": self.policies,
                 "policy_versions": self.policy_versions,
                 "roster": self.roster, "audit": self.audit,
                 "seq": self._seq, "gate": self.gate.checkpoint()}
        return {"state": state, "hash": _h(state)}

    def restore(self, snap):
        if _h(snap["state"]) != snap["hash"]:
            raise ValueError("checkpoint tampered")
        s = snap["state"]
        self.gate.restore(s["gate"])
        self.ops = self.gate.ops
        self.shadows = s["shadows"]
        self.policies = s["policies"]
        self.policy_versions = s["policy_versions"]
        self.roster = s["roster"]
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
            rows.append({"event_id": f"ecosystem6:{e['seq']}",
                         "organ": "ecosystem6", "actor": e["actor"],
                         "action": e["action"], "node": e["node"],
                         "detail_hash": _h(e["detail"]),
                         "hash": e["hash"]})
        new_cursor = self.audit[-1]["seq"] if self.audit else cursor
        return rows, new_cursor
