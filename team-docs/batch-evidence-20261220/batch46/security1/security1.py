"""安全底座一 (batch46 第1线): 中央策略判定点样机。

此前安全件散在各层: batch20 wave1 七检(最小权限/注入扫描/敏感确认/
出口白名单/漏洞验真/资产节律/NIST 映射)是静态审计函数, batch27
audit-ledger 是统一审计账本, 各器官又各自带角色闸——缺一个运行时
收口: 所有器官动作先过同一判定点, 默认拒绝, 逐闸给因, 判定落账。

本层 import wave1_security 与 AuditLedger 真器官不重写, 补运行时面:
- 政策登记双人批: 提案人/批准人须两位不同真人, AI 提案/自批拒绝;
  政策登记不等于开通, 批准后才生效, 版本递增旧版保留。
- evaluate 逐闸判定: 政策存在(未知器官/动作默认拒绝 fail-closed)→
  角色→scope 子集→第三方禁授 scope(承 wave1)→敏感动作人工确认
  (确认人须真人且异于发起人, AI 自批无效)→payload 秘钥深扫描
  (值拒绝, 只许指纹/占位符引用)→文本注入扫描(承 wave1)→出口
  白名单(承 wave1)→逐 actor 限速。任一闸不过即 deny 并逐项给因。
- 全局/器官冻结开关: platform/admin 真人可冻, 冻结后一切动作拒绝
  (管理员不豁免), 解冻须真人; 冻结本身落审计。
- 拒绝自动开安全事件: 同 actor 同类合并计数, 真人认领/凭证据哈希
  关闭, AI 关闭拒绝; 事件只存原因类与计数, payload 原文不入账。
- 幂等: 同 idempotency_key 同请求重放回既有判定不重复落账/计数,
  同键异请求冲突拒绝。
- 审计: 每次判定落 AuditLedger 哈希链(summary 只存哈希), 排水
  游标幂等; 检查点包政策/事件/计数哈希, 篡改拒恢复。
本地样机未部署, 未接生产总线; 真鉴权(actor/role 须来自令牌)、
政策真值登记、限速阈值真数据校准、审计落 D1 前算读写预算待补。
"""
import hashlib
import json
import re
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for _p in ("batch20/wave1-security", "batch27/audit-ledger"):
    sys.path.insert(0, str(ROOT / _p))
from wave1_security import (  # noqa: E402
    audit_connector_grant, scan_skill_text, egress_check, nist_checklist,
    SENSITIVE)
from audit_ledger import AuditLedger  # noqa: E402

ROLES = {"human", "ai", "system", "platform", "vendor", "user", "admin"}
_SECRET_KEY = re.compile(r"(api_?key|token|secret|password|passwd|credential|private_?key)", re.I)
_SECRET_VAL = re.compile(r"(sk-[A-Za-z0-9]{8,}|ghp_[A-Za-z0-9]{8,}|AKIA[0-9A-Z]{12,}|Bearer\s+[A-Za-z0-9._-]{12,})")
_PLACEHOLDER = re.compile(r"^\$\{secret:[A-Za-z0-9_.-]+\}$")


class SecurityError(ValueError):
    pass


def _canon(obj):
    return json.dumps(obj, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def _hash(obj):
    return hashlib.sha256(_canon(obj).encode("utf-8")).hexdigest()


def _scan_secrets(obj, path="payload"):
    """深扫描: secret-like 键(指纹/引用/哈希后缀除外)与值形态拒绝."""
    hits = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            ks = str(k)
            if (_SECRET_KEY.search(ks)
                    and not ks.endswith(("_fingerprint", "_ref", "_hash"))
                    and not (isinstance(v, str) and _PLACEHOLDER.match(v))):
                hits.append(f"{path}.{ks}")
            hits += _scan_secrets(v, f"{path}.{ks}")
    elif isinstance(obj, (list, tuple)):
        for i, v in enumerate(obj):
            hits += _scan_secrets(v, f"{path}[{i}]")
    elif isinstance(obj, str) and _SECRET_VAL.search(obj):
        hits.append(path)
    return hits


def _texts(obj):
    if isinstance(obj, dict):
        for v in obj.values():
            yield from _texts(v)
    elif isinstance(obj, (list, tuple)):
        for v in obj:
            yield from _texts(v)
    elif isinstance(obj, str):
        yield obj


class SecurityFoundation:
    def __init__(self, ledger_path=None, rate_limit=60, rate_window=60,
                 clock=time.time):
        self.ledger = AuditLedger(ledger_path)
        self.rate_limit = rate_limit
        self.rate_window = rate_window
        self.clock = clock
        self.policies = {}          # (organ, action) -> policy dict (生效版)
        self.policy_history = []    # 全部版本, 旧版保留
        self.proposals = {}         # proposal_id -> proposal
        self._prop_seq = 0
        self.frozen = {"global": False, "organs": set()}
        self.incidents = {}         # incident_id -> incident
        self._inc_seq = 0
        self._idem = {}             # key -> (request_hash, decision)
        self._rate = {}             # actor -> [ts]
        self.counts = {"allow": 0, "deny": 0}
        self._eval_seq = 0

    # ---------- 政策登记双人批 ----------
    def propose_policy(self, organ, action, roles, scopes, proposer,
                       proposer_type="human", sensitive=None, reason_hash=""):
        if proposer_type != "human":
            raise SecurityError("政策提案须真人, AI/系统提案拒绝")
        if not organ or not action or not proposer:
            raise SecurityError("organ/action/proposer 必填")
        bad = set(roles) - ROLES
        if bad:
            raise SecurityError(f"未知角色: {sorted(bad)}")
        if not roles:
            raise SecurityError("roles 不可空(空角色等于无人可执行, 须明示)")
        self._prop_seq += 1
        pid = f"pol-{self._prop_seq}"
        self.proposals[pid] = {
            "proposal_id": pid, "organ": organ, "action": action,
            "roles": sorted(set(roles)), "scopes": sorted(set(scopes or [])),
            "sensitive": (action in SENSITIVE) if sensitive is None else bool(sensitive),
            "proposer": proposer, "reason_hash": reason_hash,
            "status": "pending", "approver": None}
        return dict(self.proposals[pid])

    def approve_policy(self, proposal_id, approver, approver_type="human"):
        prop = self.proposals.get(proposal_id)
        if prop is None:
            raise SecurityError(f"提案不存在: {proposal_id}")
        if prop["status"] != "pending":
            raise SecurityError(f"提案已终局: {prop['status']}")
        if approver_type != "human":
            raise SecurityError("政策批准须真人, AI 批准拒绝")
        if approver == prop["proposer"]:
            raise SecurityError("自批拒绝: 批准人须异于提案人")
        prop["status"] = "approved"
        prop["approver"] = approver
        key = (prop["organ"], prop["action"])
        version = self.policies.get(key, {}).get("version", 0) + 1
        policy = {k: prop[k] for k in
                  ("organ", "action", "roles", "scopes", "sensitive",
                   "proposer", "approver")}
        policy["version"] = version
        self.policies[key] = policy
        self.policy_history.append(dict(policy))
        self._audit(approver, "human", "security.policy_approve",
                    f"{prop['organ']}:{prop['action']}", "ok",
                    f"v{version}")
        return dict(policy)

    def reject_policy(self, proposal_id, rejecter, reason_hash,
                      rejecter_type="human"):
        prop = self.proposals.get(proposal_id)
        if prop is None or prop["status"] != "pending":
            raise SecurityError("提案不存在或已终局")
        if rejecter_type != "human" or rejecter == prop["proposer"]:
            raise SecurityError("拒绝须异于提案人的真人")
        if not reason_hash:
            raise SecurityError("拒绝须理由哈希")
        prop["status"] = "rejected"
        prop["approver"] = rejecter
        return dict(prop)

    # ---------- 冻结开关 ----------
    def set_freeze(self, actor, actor_type, frozen, organ=None):
        if actor_type not in ("human", "admin", "platform"):
            raise SecurityError("冻结/解冻须 platform/admin 真人面")
        if organ:
            (self.frozen["organs"].add if frozen
             else self.frozen["organs"].discard)(organ)
            target = f"organ:{organ}"
        else:
            self.frozen["global"] = bool(frozen)
            target = "global"
        self._audit(actor, actor_type,
                    "security.freeze" if frozen else "security.unfreeze",
                    target, "ok", "")
        return {"frozen_global": self.frozen["global"],
                "frozen_organs": sorted(self.frozen["organs"])}

    # ---------- 审计 ----------
    def _audit(self, actor, actor_type, action, target, outcome, summary):
        self._eval_seq += 1
        return self.ledger.append(
            f"security1:{self._eval_seq}", actor,
            actor_type if actor_type in ROLES else "system",
            action, target, outcome=outcome, summary=summary)

    def audit_drain(self, cursor=0):
        rows = [dict(r) for r in self.ledger.records if r["seq"] > cursor]
        return {"rows": rows,
                "next_cursor": rows[-1]["seq"] if rows else cursor}

    # ---------- 事件队列 ----------
    def _open_incident(self, actor, category, organ, action):
        for inc in self.incidents.values():
            if (inc["status"] in ("open", "claimed")
                    and inc["actor"] == actor
                    and inc["category"] == category):
                inc["count"] += 1
                inc["last_target"] = f"{organ}:{action}"
                return inc
        self._inc_seq += 1
        inc = {"incident_id": f"sec-inc-{self._inc_seq}", "actor": actor,
               "category": category, "count": 1, "status": "open",
               "last_target": f"{organ}:{action}", "claimed_by": None,
               "evidence_hash": ""}
        self.incidents[inc["incident_id"]] = inc
        return inc

    def claim_incident(self, incident_id, claimer, claimer_type="human"):
        inc = self.incidents.get(incident_id)
        if inc is None or inc["status"] != "open":
            raise SecurityError("事件不存在或不可认领")
        if claimer_type != "human":
            raise SecurityError("安全事件认领须真人")
        inc["status"] = "claimed"
        inc["claimed_by"] = claimer
        return dict(inc)

    def close_incident(self, incident_id, closer, evidence_hash,
                       closer_type="human"):
        inc = self.incidents.get(incident_id)
        if inc is None or inc["status"] != "claimed":
            raise SecurityError("事件不存在或未认领")
        if closer_type != "human":
            raise SecurityError("安全事件关闭须真人, AI 终裁拒绝")
        if closer != inc["claimed_by"]:
            raise SecurityError("只有认领人可关闭")
        if not evidence_hash:
            raise SecurityError("关闭须证据哈希")
        inc["status"] = "closed"
        inc["evidence_hash"] = evidence_hash
        return dict(inc)

    # ---------- 中央判定 ----------
    def evaluate(self, actor, actor_type, organ, action, scopes=None,
                 payload=None, egress_host=None, secret_ref=None,
                 confirmed_by=None, confirmed_type=None,
                 idempotency_key=None, now=None):
        now = self.clock() if now is None else now
        req = {"actor": actor, "actor_type": actor_type, "organ": organ,
               "action": action, "scopes": sorted(scopes or []),
               "payload": payload or {}, "egress_host": egress_host,
               "secret_ref": secret_ref, "confirmed_by": confirmed_by}
        req_hash = _hash(req)
        if idempotency_key:
            old = self._idem.get(idempotency_key)
            if old:
                if old[0] == req_hash:
                    return dict(old[1], replayed=True)
                raise SecurityError("幂等键冲突: 同键异请求拒绝")
        gates = []

        def gate(name, ok, reason):
            gates.append({"gate": name, "check": "pass" if ok else "fail",
                          "reason": reason})
            return ok

        policy = self.policies.get((organ, action))
        frozen = self.frozen["global"] or organ in self.frozen["organs"]
        gate("freeze", not frozen,
             "冻结中, 一切动作拒绝(管理员不豁免)" if frozen else "未冻结")
        gate("policy", policy is not None,
             f"政策 v{policy['version']}" if policy
             else "无生效政策, 默认拒绝(fail-closed)")
        if policy is not None:
            gate("role", actor_type in policy["roles"],
                 f"角色 {actor_type} {'在' if actor_type in policy['roles'] else '不在'}政策角色表")
            missing = set(policy["scopes"]) - set(scopes or [])
            gate("scope", not missing,
                 f"缺 scope {sorted(missing)}" if missing else "scope 齐")
            kind = "third_party" if actor_type == "vendor" else "self"
            grant = audit_connector_grant(kind, scopes or ["read"])
            gate("least_privilege", grant["check"] != "fail", grant["reason"])
            if policy["sensitive"]:
                ok = (confirmed_by and confirmed_type == "human"
                      and confirmed_by != actor)
                gate("sensitive_confirm", bool(ok),
                     "敏感动作已异人真人确认" if ok
                     else "敏感动作须异于发起人的真人确认, AI 自批无效")
        secret_hits = _scan_secrets(payload or {})
        gate("secret_scan", not secret_hits,
             f"秘钥值拒绝入系统: {secret_hits}" if secret_hits
             else "无秘钥值(指纹/占位符放行)")
        # 占位符引用是合法形态, 扫描前剥离防 wave1 注入式误杀 ${secret:...}
        text = _PLACEHOLDER.sub("", "\n".join(_texts(payload or {})))[:20000]
        text = re.sub(r"\$\{secret:[A-Za-z0-9_.-]+\}", "", text)
        inj = scan_skill_text(text) if text else {"check": "pass", "hits": []}
        gate("injection_scan", inj["check"] == "pass",
             f"注入形态命中 {len(inj['hits'])}" if inj["hits"] else "无注入形态")
        if egress_host:
            eg = egress_check(egress_host, secret_ref)
            gate("egress", eg["check"] == "pass", eg["reason"])
        stamps = [t for t in self._rate.get(actor, [])
                  if now - t < self.rate_window]
        rate_ok = len(stamps) < self.rate_limit
        gate("rate_limit", rate_ok,
             f"窗口内 {len(stamps)}/{self.rate_limit}" if rate_ok
             else f"限速触发 {len(stamps)}/{self.rate_limit}")
        allow = all(g["check"] == "pass" for g in gates)
        if allow:
            stamps.append(now)
        self._rate[actor] = stamps
        self.counts["allow" if allow else "deny"] += 1
        failed = [g["gate"] for g in gates if g["check"] == "fail"]
        incident = None
        if not allow:
            incident = dict(self._open_incident(
                actor, failed[0], organ, action))
        self._audit(actor, actor_type, f"security.evaluate.{action}",
                    f"{organ}:{action}", "allow" if allow else "deny",
                    _canon({"gates": gates, "req": req_hash}))
        decision = {"decision": "allow" if allow else "deny",
                    "verdict": "过" if allow else "不过",
                    "actor": actor, "organ": organ, "action": action,
                    "policy_version": policy["version"] if policy else None,
                    "gates": gates, "failed_gates": failed,
                    "incident": incident, "replayed": False, "ts": now}
        if idempotency_key:
            self._idem[idempotency_key] = (req_hash, decision)
        return decision

    # ---------- 健康/检查点 ----------
    def health(self):
        ok, why = self.ledger.verify()
        open_inc = [i for i in self.incidents.values()
                    if i["status"] in ("open", "claimed")]
        return {"policies": len(self.policies),
                "policy_versions": len(self.policy_history),
                "pending_proposals": sum(
                    1 for p in self.proposals.values()
                    if p["status"] == "pending"),
                "frozen_global": self.frozen["global"],
                "frozen_organs": sorted(self.frozen["organs"]),
                "counts": dict(self.counts),
                "open_incidents": len(open_inc),
                "audit_ok": ok, "audit_why": why,
                "audit_checkpoint": self.ledger.checkpoint(),
                "nist": nist_checklist(
                    ["least_privilege", "audit_log", "injection_scan",
                     "egress_whitelist", "sensitive_confirm"])}

    def checkpoint(self):
        body = {"policies": [dict(p) for p in self.policy_history],
                "incidents": [dict(i) for i in self.incidents.values()],
                "counts": dict(self.counts),
                "frozen_global": self.frozen["global"],
                "frozen_organs": sorted(self.frozen["organs"]),
                "audit_checkpoint": self.ledger.checkpoint()}
        return {"body": body, "hash": _hash(body)}

    def restore(self, cp):
        if _hash(cp["body"]) != cp["hash"]:
            raise SecurityError("检查点哈希不符, 篡改拒恢复")
        body = cp["body"]
        ok, why = self.ledger.verify_checkpoint(body["audit_checkpoint"])
        if not ok:
            raise SecurityError(f"审计 checkpoint 对不上: {why}")
        self.policy_history = [dict(p) for p in body["policies"]]
        self.policies = {(p["organ"], p["action"]): p
                         for p in self.policy_history}
        self.incidents = {i["incident_id"]: dict(i)
                          for i in body["incidents"]}
        self._inc_seq = len(self.incidents)
        self.counts = dict(body["counts"])
        self.frozen = {"global": body["frozen_global"],
                       "organs": set(body["frozen_organs"])}
        return self.health()
