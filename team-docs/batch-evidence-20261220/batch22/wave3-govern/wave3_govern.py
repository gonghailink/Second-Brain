"""吸收第三波 治理主权人审 样机 (2026-12-20 batch22 wave3-govern).

源: batch19/absorption-build-order.md 第三波 10 件:
F-004+F-012 后量子路线图, F-064 资产盘点节律, F-065 安全控制映射,
F-066 风险治理框架, F-068 数据三权分置, F-073 隐私框架,
F-078 自进化人审闸, F-104 人审呈裁形态, F-114 人类监督度量.

依赖对账: 第二波开关 (同意/授权面) 已备; 与 batch13 用户保存 (平台只见密文,
管理员读他人全拒)、batch14 同意门 (默认关可撤) 合并口径, 不重做保存/同意本体,
本样机补治理层: 三权分置判定、隐私用途闸、人审闸与监督度量、风险/控制/资产台账、
后量子迁移登记. 框架草案标 draft 不冒充定版; 法律文案/数据流通口径过法律审核
才上线 (保留域); 判定标题未逐条外核官方源/许可, 不冒充吸收完成.
未部署, 未接生产总线.
"""
import hashlib
import json
from dataclasses import dataclass, field

# F-068 数据三权分置: 所有权 / 使用权 / 经营权 分离, 平台只握经营面开关
RIGHTS = ("ownership", "use", "operation")
# F-073 隐私用途枚举: 用途外使用一律拒 (purpose limitation)
PURPOSES = ("service", "aggregate", "support", "legal")
# F-004/F-012 后量子: 量子脆弱算法登记 (形态层, 标准细节待官方源外核)
QUANTUM_VULNERABLE = ("rsa", "ecdsa", "ecdh", "dsa", "dh")
PQC_CANDIDATES = ("ml-kem", "ml-dsa", "slh-dsa")  # 登记候选, 不冒充已选型定版
MIGRATION_STAGES = ("inventoried", "planned", "hybrid", "migrated", "retired")
# F-065 控制状态: 草案对照, 非合规结论
CONTROL_STATES = ("draft", "mapped", "implemented", "verified", "gap")
# F-078 自进化提案状态
EVOLUTION_STATES = ("proposed", "human_approved", "human_rejected", "applied", "rolled_back")


def _reject_secret(value):
    if isinstance(value, str) and value.startswith(("sk-", "secret", "Bearer ", "ghp_")):
        raise ValueError("key value rejected: fingerprint reference only")


@dataclass
class Wave3Govern:
    assets: dict = field(default_factory=dict)       # F-064 aid -> dict
    controls: dict = field(default_factory=dict)     # F-065 cid -> dict
    risks: dict = field(default_factory=dict)        # F-066 rid -> dict
    data_rights: dict = field(default_factory=dict)  # F-068 dataset -> {right: holder}
    consents: dict = field(default_factory=dict)     # F-073 (user,purpose)->bool 默认关
    crypto: dict = field(default_factory=dict)       # F-004/012 kid -> dict
    proposals: dict = field(default_factory=dict)    # F-078 pid -> dict
    packs: dict = field(default_factory=dict)        # F-104 pack_id -> dict
    reviews: list = field(default_factory=list)      # F-114 人审记录
    audit: list = field(default_factory=list)        # 哈希链审计 (承第二波 F-123)

    # ---- 审计哈希链, 篡改可检 ----
    def _audit(self, event, **kw):
        prev = self.audit[-1]["hash"] if self.audit else "genesis"
        row = {"seq": len(self.audit) + 1, "event": event, "prev": prev, **kw}
        row["hash"] = hashlib.sha256(
            json.dumps(row, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]
        self.audit.append(row)
        return row

    def verify_audit(self):
        prev = "genesis"
        for row in self.audit:
            if row["prev"] != prev:
                return False
            body = {k: v for k, v in row.items() if k != "hash"}
            h = hashlib.sha256(json.dumps(
                body, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]
            if h != row["hash"]:
                return False
            prev = row["hash"]
        return True

    # ---- F-064 资产盘点节律: 登记 + 到期未盘点告警 ----
    def register_asset(self, aid, kind, owner, cadence_days, last_checked_day):
        if cadence_days <= 0:
            raise ValueError("cadence_days must be positive")
        self.assets[aid] = {"kind": kind, "owner": owner,
                            "cadence_days": cadence_days,
                            "last_checked_day": last_checked_day}
        self._audit("asset_register", aid=aid, kind=kind)

    def overdue_assets(self, today):
        return sorted(aid for aid, a in self.assets.items()
                      if today - a["last_checked_day"] > a["cadence_days"])

    def check_asset(self, aid, today):
        self.assets[aid]["last_checked_day"] = today
        self._audit("asset_check", aid=aid, day=today)

    # ---- F-065 安全控制映射: 对照表 + 覆盖率, 草案不冒充定版 ----
    def map_control(self, cid, framework_ref, organ, state="draft"):
        if state not in CONTROL_STATES:
            raise ValueError(f"unknown control state {state}")
        self.controls[cid] = {"framework_ref": framework_ref, "organ": organ,
                              "state": state, "status_label": "draft-mapping"}
        self._audit("control_map", cid=cid, state=state)

    def control_coverage(self):
        if not self.controls:
            return None  # 无数据不编数
        done = sum(1 for c in self.controls.values()
                   if c["state"] in ("implemented", "verified"))
        return round(done / len(self.controls), 4)

    # ---- F-066 风险治理框架: 风险登记 + 阈值升级 ----
    def register_risk(self, rid, title, likelihood, impact, owner, review_cadence_days):
        if not (1 <= likelihood <= 5 and 1 <= impact <= 5):
            raise ValueError("likelihood/impact must be 1..5")
        score = likelihood * impact
        self.risks[rid] = {"title": title, "likelihood": likelihood,
                           "impact": impact, "score": score, "owner": owner,
                           "review_cadence_days": review_cadence_days,
                           "escalate": score >= 15}  # 高风险升级呈裁, 不自决
        self._audit("risk_register", rid=rid, score=score)
        return self.risks[rid]

    def escalated_risks(self):
        return sorted(rid for rid, r in self.risks.items() if r["escalate"])

    # ---- F-068 数据三权分置: 所有权在用户, 平台只握经营开关 ----
    def set_data_rights(self, dataset, ownership, use, operation):
        # 所有权不得登记为平台: 数据主权在用户 (2026-12-19 定版)
        if ownership == "platform":
            raise PermissionError("ownership stays with user, never platform")
        self.data_rights[dataset] = {"ownership": ownership, "use": use,
                                     "operation": operation}
        self._audit("data_rights", dataset=dataset, ownership=ownership)

    def can_view_raw(self, dataset, actor):
        """原始数据仅所有权人可见; 管理员/平台一律拒 (承 batch13 保存口径)."""
        rights = self.data_rights[dataset]
        return actor == rights["ownership"]

    def can_use_aggregate(self, dataset, actor):
        """聚合使用须使用权登记 + 同意面 (F-073) 双过, 见 aggregate_gate."""
        return self.data_rights[dataset]["use"] == actor

    # ---- F-073 隐私框架: 同意默认关、可撤、用途限定、最小化 ----
    def set_consent(self, user, purpose, granted):
        if purpose not in PURPOSES:
            raise ValueError(f"unknown purpose {purpose}")
        self.consents[(user, purpose)] = bool(granted)
        self._audit("consent", user=user, purpose=purpose, granted=bool(granted))

    def aggregate_gate(self, dataset, actor, user, min_group=50, group_size=0):
        """脱敏聚合三闸: 使用权 + 逐类同意 (默认关) + 最小群抑制."""
        if not self.can_use_aggregate(dataset, actor):
            return (False, "no use right")
        if not self.consents.get((user, "aggregate"), False):
            return (False, "consent off (default)")
        if group_size < min_group:
            return (False, "below min group, suppressed")
        return (True, "ok")

    # ---- F-004+F-012 后量子路线图: 密码资产登记 + 迁移优先序 ----
    def register_crypto(self, kid, algorithm, data_lifetime_years, stage="inventoried",
                        key_fingerprint=None):
        if stage not in MIGRATION_STAGES:
            raise ValueError(f"unknown migration stage {stage}")
        _reject_secret(key_fingerprint)
        algo = algorithm.lower()
        vulnerable = algo in QUANTUM_VULNERABLE
        self.crypto[kid] = {"algorithm": algo, "vulnerable": vulnerable,
                            "data_lifetime_years": data_lifetime_years,
                            "stage": stage,
                            # 先收割后解密风险: 长寿命数据 + 脆弱算法 = 先迁
                            "hndl_risk": vulnerable and data_lifetime_years >= 10}
        self._audit("crypto_register", kid=kid, algorithm=algo, vulnerable=vulnerable)
        return self.crypto[kid]

    def migration_priority(self):
        pending = [(kid, c) for kid, c in self.crypto.items()
                   if c["vulnerable"] and c["stage"] not in ("migrated", "retired")]
        return [kid for kid, _ in sorted(
            pending, key=lambda kv: -kv[1]["data_lifetime_years"])]

    def advance_migration(self, kid, stage):
        if stage not in MIGRATION_STAGES:
            raise ValueError(f"unknown migration stage {stage}")
        cur = MIGRATION_STAGES.index(self.crypto[kid]["stage"])
        if MIGRATION_STAGES.index(stage) < cur:
            raise ValueError("migration stage cannot go backwards")
        self.crypto[kid]["stage"] = stage
        self._audit("crypto_migrate", kid=kid, stage=stage)

    # ---- F-078 自进化人审闸: AI 提案, 真人批, 快照/回滚必填 ----
    def propose_evolution(self, pid, title, proposer, snapshot_ref, rollback_ref):
        if not snapshot_ref or not rollback_ref:
            raise ValueError("snapshot and rollback refs required (可逆锁)")
        self.proposals[pid] = {"title": title, "proposer": proposer,
                               "snapshot_ref": snapshot_ref,
                               "rollback_ref": rollback_ref,
                               "state": "proposed", "approver": None}
        self._audit("evolution_propose", pid=pid, proposer=proposer)

    def review_evolution(self, pid, approver, approver_is_human, approve):
        p = self.proposals[pid]
        if not approver_is_human:
            raise PermissionError("self-evolution gate: human approver only")
        if approver == p["proposer"]:
            raise PermissionError("proposer cannot approve own evolution")
        p["state"] = "human_approved" if approve else "human_rejected"
        p["approver"] = approver
        self._audit("evolution_review", pid=pid, approver=approver, approve=approve)

    def apply_evolution(self, pid):
        p = self.proposals[pid]
        if p["state"] != "human_approved":
            raise PermissionError("not human-approved: cannot apply")
        p["state"] = "applied"
        self._audit("evolution_apply", pid=pid)

    # ---- F-104 人审呈裁形态: 呈报包必填字段, 保留域标注 ----
    def submit_pack(self, pack_id, title, options, recommendation, evidence_refs,
                    reserved=False):
        if len(options) < 2:
            raise ValueError("pack needs at least two options")
        if recommendation not in options:
            raise ValueError("recommendation must be one of options")
        if not evidence_refs:
            raise ValueError("evidence refs required: no evidence, no pack")
        self.packs[pack_id] = {"title": title, "options": list(options),
                               "recommendation": recommendation,
                               "evidence_refs": list(evidence_refs),
                               "reserved": reserved, "decision": None}
        self._audit("pack_submit", pack_id=pack_id, reserved=reserved)

    def decide_pack(self, pack_id, decider, decider_is_human, choice):
        pack = self.packs[pack_id]
        if pack["reserved"] and not decider_is_human:
            raise PermissionError("reserved domain: human decider only")
        if choice not in pack["options"]:
            raise ValueError("choice must be one of options")
        pack["decision"] = {"decider": decider, "choice": choice}
        self._audit("pack_decide", pack_id=pack_id, decider=decider, choice=choice)

    # ---- F-114 人类监督度量: 批准/推翻/时延 + 橡皮图章检出 ----
    def record_review(self, reviewer, decision, latency_seconds, ai_recommendation):
        if decision not in ("approve", "reject", "override"):
            raise ValueError(f"unknown review decision {decision}")
        self.reviews.append({"reviewer": reviewer, "decision": decision,
                             "latency_seconds": latency_seconds,
                             "ai_recommendation": ai_recommendation})

    def oversight_metrics(self, rubber_stamp_seconds=5):
        if not self.reviews:
            return None  # 无数据不编数
        n = len(self.reviews)
        approves = sum(1 for r in self.reviews if r["decision"] == "approve")
        overrides = sum(1 for r in self.reviews if r["decision"] == "override")
        fast = sum(1 for r in self.reviews
                   if r["decision"] == "approve"
                   and r["latency_seconds"] < rubber_stamp_seconds)
        return {"reviews": n,
                "approve_rate": round(approves / n, 4),
                "override_rate": round(overrides / n, 4),
                "avg_latency_seconds": round(
                    sum(r["latency_seconds"] for r in self.reviews) / n, 2),
                # 秒批批准占比高 = 监督形同虚设信号, 须报偏差
                "rubber_stamp_rate": round(fast / n, 4),
                "rubber_stamp_alarm": (fast / n) >= 0.5}
