"""生态接口四样机 v0（本地未部署，未接生产总线，公共面时点属掌舵人保留）。

承 batch32 ecosystem1（目录卡/三圈闸）/ batch34 ecosystem2（四类节点插座）
/ batch36 ecosystem3（联邦发现/版本/委托/心跳/配额），本层 import 真器官
EcosystemFederation 不重写，补第四层运营面：
- 节点质量账：只记本层真调用的成/败/拦，样本不足判待补不给假分；
  质量分只用于选路排序，永不自动处罚节点。
- 选路：按能力/语言从已发现节点里挑，死心跳/日落/配额满/被处置
  停用者排除，给出逐项理由；无候选回待补不编造节点。
- 违规处置梯队：警告→限流（配额折半）→停用（选路与调用双拦）→
  冻结（须人工终裁）；申诉须新证据哈希，AI 永不终裁处罚。
- 用量对账单：逐节点逐日单位账生成对账单（幂等、带哈希），
  金额 amount=None 待团队定案，禁止先卖后算；争议登记不改原账。
- 健康总览：新鲜度分布/停用数/配额临界/质量待补数，一眼看全生态。
- 检查点/审计排水：本层状态包哈希快照、篡改拒恢复；审计增量排水
  确定性 event_id、游标幂等，供统一账本收口。
"""
import hashlib
import json
import os
import sys
import time

sys.path.insert(0, os.path.join(os.path.dirname(__file__),
                                "..", "..", "batch36", "ecosystem3"))
from ecosystem3 import EcosystemFederation  # noqa: E402

MIN_QUALITY_SAMPLES = 5
LADDER = ("none", "warning", "limited", "suspended", "frozen")
QUOTA_WARN_RATIO = 0.8


def _h(obj):
    return hashlib.sha256(
        json.dumps(obj, sort_keys=True, ensure_ascii=False).encode()
    ).hexdigest()


class EcosystemOps:
    def __init__(self, clock=None, daily_quota_units=1000, fed=None):
        self.clock = clock or time.time
        self.fed = fed or EcosystemFederation(
            clock=self.clock, daily_quota_units=daily_quota_units)
        self.quality = {}    # node_id -> {ok, fail, blocked}
        self.discipline = {}  # node_id -> {level, history:[...]}
        self.appeals = {}    # appeal_id -> {...}
        self.statements = {}  # statement_id -> {...}
        self.disputes = {}   # dispute_id -> {...}
        self.audit = []
        self._seq = 0

    def _log(self, actor, action, node_id, detail=""):
        self._seq += 1
        prev = self.audit[-1]["hash"] if self.audit else "0" * 64
        entry = {"seq": self._seq, "ts": int(self.clock()), "actor": actor,
                 "action": action, "node": node_id, "detail": detail,
                 "prev": prev}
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

    # --- 调用：过处置闸后走联邦真调用，成败入质量账 ---
    def _level(self, node_id):
        return self.discipline.get(node_id, {}).get("level", "none")

    def _quota_factor(self, node_id):
        return 0.5 if self._level(node_id) == "limited" else 1.0

    def call(self, node_id, scope, units=1, actor=None):
        q = self.quality.setdefault(
            node_id, {"ok": 0, "fail": 0, "blocked": 0})
        level = self._level(node_id)
        if level in ("suspended", "frozen"):
            q["blocked"] += 1
            self._log(actor or node_id, "call_blocked_discipline",
                      node_id, level)
            raise PermissionError(f"node_{level}")
        cap = int(self.fed.daily_quota_units * self._quota_factor(node_id))
        if self.fed.usage_units(node_id) + units > cap:
            q["blocked"] += 1
            self._log(actor or node_id, "call_blocked_limited_quota",
                      node_id, f"cap={cap}")
            raise PermissionError("limited_quota_exceeded")
        try:
            result = self.fed.call(node_id, scope, units=units,
                                   actor=actor)
        except PermissionError:
            q["blocked"] += 1
            raise
        except RuntimeError:
            q["fail"] += 1
            raise
        q["ok"] += 1
        return result

    def record_outcome(self, node_id, outcome):
        # 真节点联调回填口：只收 ok/fail 两种实测结果，不收自报分数
        if outcome not in ("ok", "fail"):
            raise ValueError("outcome must be ok or fail")
        if node_id not in self.fed.cards:
            raise KeyError(node_id)
        q = self.quality.setdefault(
            node_id, {"ok": 0, "fail": 0, "blocked": 0})
        q[outcome] += 1
        return self.quality_of(node_id)

    def quality_of(self, node_id):
        q = self.quality.get(node_id, {"ok": 0, "fail": 0, "blocked": 0})
        samples = q["ok"] + q["fail"]
        if samples < MIN_QUALITY_SAMPLES:
            return {"node": node_id, "verdict": "待补",
                    "samples": samples, "score": None, **q}
        return {"node": node_id, "verdict": "过", "samples": samples,
                "score": round(q["ok"] / samples, 4), **q}

    # --- 选路：只在已发现（平台开+审核过）节点里挑 ---
    def route(self, capability=None, language=None, category=None,
              scope="read"):
        cards = self.fed.discover(capability=capability,
                                  language=language, category=category)
        ranked, excluded = [], []
        for card in cards:
            nid = card["node_id"]
            reasons = []
            if self._level(nid) in ("suspended", "frozen"):
                excluded.append({"node": nid,
                                 "why": f"discipline_{self._level(nid)}"})
                continue
            if self.fed._sunset_passed(nid):
                excluded.append({"node": nid, "why": "sunset_passed"})
                continue
            fresh = self.fed.freshness(nid)
            if fresh == "dead":
                excluded.append({"node": nid, "why": "heartbeat_dead"})
                continue
            cap = int(self.fed.daily_quota_units
                      * self._quota_factor(nid))
            used = self.fed.usage_units(nid)
            if used >= cap:
                excluded.append({"node": nid, "why": "quota_full"})
                continue
            ok, why = self.fed.sock.can_call(nid, scope)
            if not ok:
                excluded.append({"node": nid, "why": why})
                continue
            qual = self.quality_of(nid)
            # 排序：质量分（待补按中性 0.5 并标注）→ 新鲜度 → 用量低
            score = qual["score"] if qual["score"] is not None else 0.5
            reasons.append(f"quality={qual['verdict']}"
                           f"{'' if qual['score'] is None else qual['score']}")
            reasons.append(f"freshness={fresh}")
            reasons.append(f"usage={used}/{cap}")
            if self._level(nid) == "limited":
                reasons.append("limited_quota_half")
            ranked.append({"node": nid, "score": score,
                           "fresh_rank": 0 if fresh == "fresh" else 1,
                           "usage": used, "reasons": reasons})
        ranked.sort(key=lambda r: (-r["score"], r["fresh_rank"],
                                   r["usage"], r["node"]))
        if not ranked:
            return {"verdict": "待补", "node": None,
                    "excluded": excluded,
                    "reason": "no_eligible_node"}
        best = ranked[0]
        return {"verdict": "过", "node": best["node"],
                "reasons": best["reasons"],
                "candidates": [r["node"] for r in ranked],
                "excluded": excluded}

    # --- 违规处置梯队：逐级升，冻结与解除须人工 ---
    def report_violation(self, node_id, actor, evidence_hash, kind):
        if node_id not in self.fed.cards:
            raise KeyError(node_id)
        if not evidence_hash:
            raise ValueError("violation requires evidence hash")
        d = self.discipline.setdefault(node_id,
                                       {"level": "none", "history": []})
        idx = LADDER.index(d["level"])
        if idx >= len(LADDER) - 1:
            return {"node": node_id, "level": d["level"],
                    "note": "already_frozen"}
        d["level"] = LADDER[idx + 1]
        d["history"].append({"ts": int(self.clock()), "actor": actor,
                             "kind": kind, "evidence": evidence_hash,
                             "level": d["level"]})
        self._log(actor, "violation", node_id,
                  f"{kind}->{d['level']}")
        return {"node": node_id, "level": d["level"]}

    def appeal(self, appeal_id, node_id, owner, new_evidence_hash):
        if not new_evidence_hash:
            raise ValueError("appeal requires new evidence hash")
        d = self.discipline.get(node_id)
        if not d or d["level"] == "none":
            raise ValueError("nothing to appeal")
        seen = {h["evidence"] for h in d["history"]}
        if new_evidence_hash in seen:
            raise ValueError("appeal evidence must be new")
        self.appeals[appeal_id] = {
            "node": node_id, "owner": owner,
            "evidence": new_evidence_hash, "status": "pending",
            "level_at_appeal": d["level"]}
        self._log(owner, "appeal", node_id, appeal_id)
        return appeal_id

    def decide_appeal(self, appeal_id, decider, is_human, uphold):
        # 处罚终裁永不 AI：is_human 不是真人一律拒绝
        if not is_human:
            raise PermissionError("penalty final decision is human-only")
        a = self.appeals[appeal_id]
        if a["status"] != "pending":
            raise ValueError("appeal already decided")
        a["status"] = "upheld" if uphold else "rejected"
        a["decider"] = decider
        if uphold:
            d = self.discipline[a["node"]]
            idx = LADDER.index(d["level"])
            d["level"] = LADDER[max(0, idx - 1)]  # 只降一级，不一笔勾销
            d["history"].append({"ts": int(self.clock()),
                                 "actor": decider, "kind": "appeal_upheld",
                                 "evidence": a["evidence"],
                                 "level": d["level"]})
        self._log(decider, "appeal_decided", a["node"],
                  f"{appeal_id}:{a['status']}")
        return {"appeal": appeal_id, "status": a["status"],
                "level": self._level(a["node"])}

    # --- 用量对账单：单位账，金额待定案 ---
    def statement(self, node_id, day=None):
        day = day or self.fed._day()
        sid = f"stmt-{node_id}-{day}"
        if sid in self.statements:
            return self.statements[sid]  # 幂等：同日同节点同一张
        units = self.fed.usage.get((node_id, day), 0)
        owner = self.fed.sock.nodes[node_id]["owner"]
        stmt = {"statement_id": sid, "node": node_id, "owner": owner,
                "day": day, "units": units, "amount": None,
                "amount_note": "待团队定案，禁止先卖后算",
                "quality": self.quality_of(node_id)["verdict"]}
        stmt["hash"] = _h({k: stmt[k] for k in
                           ("statement_id", "node", "owner", "day",
                            "units")})
        self.statements[sid] = stmt
        self._log(owner, "statement", node_id, f"{day}:{units}u")
        return stmt

    def dispute(self, dispute_id, statement_id, owner, reason_hash):
        stmt = self.statements[statement_id]
        if stmt["owner"] != owner:
            raise PermissionError("only statement owner may dispute")
        if not reason_hash:
            raise ValueError("dispute requires reason hash")
        # 争议只登记不改原账，终裁归人工对账面
        self.disputes[dispute_id] = {
            "statement": statement_id, "owner": owner,
            "reason": reason_hash, "status": "open",
            "units_unchanged": stmt["units"]}
        self._log(owner, "dispute", stmt["node"], dispute_id)
        return dispute_id

    # --- 健康总览 ---
    def health(self):
        fresh = {"fresh": 0, "stale": 0, "dead": 0}
        suspended, quota_warn, quality_pending = [], [], []
        for nid in self.fed.cards:
            fresh[self.fed.freshness(nid)] += 1
            if self._level(nid) in ("suspended", "frozen"):
                suspended.append(nid)
            cap = int(self.fed.daily_quota_units
                      * self._quota_factor(nid))
            if cap and self.fed.usage_units(nid) / cap >= QUOTA_WARN_RATIO:
                quota_warn.append(nid)
            if self.quality_of(nid)["verdict"] == "待补":
                quality_pending.append(nid)
        return {"platform_on": self.fed.sock.platform_on,
                "nodes": len(self.fed.cards),
                "discoverable": len(self.fed.discover()),
                "freshness": fresh, "suspended": suspended,
                "quota_warn": quota_warn,
                "quality_pending": quality_pending,
                "open_disputes": sum(1 for d in self.disputes.values()
                                     if d["status"] == "open"),
                "pending_appeals": sum(
                    1 for a in self.appeals.values()
                    if a["status"] == "pending")}

    # --- 检查点 / 审计排水 ---
    def checkpoint(self):
        state = {"quality": self.quality,
                 "discipline": self.discipline,
                 "appeals": self.appeals,
                 "statements": self.statements,
                 "disputes": self.disputes,
                 "audit": self.audit, "seq": self._seq}
        return {"state": state, "hash": _h(state)}

    def restore(self, snap):
        if _h(snap["state"]) != snap["hash"]:
            raise ValueError("checkpoint tampered")
        s = snap["state"]
        self.quality = s["quality"]
        self.discipline = s["discipline"]
        self.appeals = s["appeals"]
        self.statements = s["statements"]
        self.disputes = s["disputes"]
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
            rows.append({"event_id": f"ecosystem4:{e['seq']}",
                         "organ": "ecosystem4", "actor": e["actor"],
                         "action": e["action"], "node": e["node"],
                         "detail_hash": _h(e["detail"]),
                         "hash": e["hash"]})
        new_cursor = self.audit[-1]["seq"] if self.audit else cursor
        return rows, new_cursor
