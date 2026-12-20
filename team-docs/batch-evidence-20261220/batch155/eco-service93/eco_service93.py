"""生态客服九十三 · 跨域桥保障监督复核闭环再收口复核监督样机（本地未部署）。

承 batch154 eco-service92 真器官 import 串联，不重写，补第九十三层：
扫描复核监督（第八十九真人、late 不洗白）、争议监督复核（不转已核验、
amount=None）、升级监督复核（未关闭如实不过、不冒充已修复）、
延期监督复核（was_overdue 留痕）、金额复核监督（不开通、不接支付）、
交接复核监督（不改节律、不自动排班/认领）、收口包哈希封存
（不过优先、待补次之、缺真值不填零）、检查点含九十二代全状态
深拷贝（嵌套字典装配承二十五代实修）、篡改拒恢复、审计排水
eco-service93:<seq> 游标幂等。
钱/处罚永不 AI 终裁、正文不入账口径不变。
"""
from __future__ import annotations

import copy
import importlib
import hashlib
import json
import os
import sys
import time

_HERE = os.path.dirname(os.path.abspath(__file__))
for _p in ("../../batch154/eco-service92",
           "../../batch153/eco-service91",
           "../../batch152/eco-service90",
           "../../batch151/eco-service89",
           "../../batch150/eco-service88",
           "../../batch149/eco-service87",
           "../../batch148/eco-service86",
           "../../batch147/eco-service85",
           "../../batch146/eco-service84",
           "../../batch145/eco-service83",
           "../../batch144/eco-service82",
           "../../batch143/eco-service81",
           "../../batch142/eco-service80",
           "../../batch141/eco-service79",
           "../../batch140/eco-service78",
           "../../batch139/eco-service77",
           "../../batch138/eco-service76",
           "../../batch137/eco-service75",
           "../../batch136/eco-service74",
           "../../batch135/eco-service73",
           "../../batch134/eco-service72",
           "../../batch133/eco-service71",
           "../../batch132/eco-service70",
           "../../batch131/eco-service69",
           "../../batch130/eco-service68",
           "../../batch129/eco-service67",
           "../../batch128/eco-service66",
           "../../batch127/eco-service65",
           "../../batch126/eco-service64",
           "../../batch125/eco-service63",
           "../../batch124/eco-service62",
           "../../batch123/eco-service61",
           "../../batch122/eco-service60",
           "../../batch121/eco-service59",
           "../../batch120/eco-service58",
           "../../batch119/eco-service57",
           "../../batch118/eco-service56",
           "../../batch117/eco-service55",
           "../../batch116/eco-service54",
           "../../batch115/eco-service53",
           "../../batch114/eco-service52",
           "../../batch113/eco-service51",
           "../../batch112/eco-service50",
           "../../batch111/eco-service49",
           "../../batch110/eco-service48",
           "../../batch109/eco-service47",
           "../../batch108/eco-service46",
           "../../batch107/eco-service45",
           "../../batch106/eco-service44",
           "../../batch105/eco-service43",
           "../../batch104/eco-service42",
           "../../batch103/eco-service41",
           "../../batch102/eco-service40",
           "../../batch101/eco-service39",
           "../../batch100/eco-service38",
           "../../batch99/eco-service37",
           "../../batch98/eco-service36",
           "../../batch97/eco-service35",
           "../../batch96/eco-service34",
           "../../batch95/eco-service33",
           "../../batch94/eco-service32",
           "../../batch93/eco-service31",
           "../../batch92/eco-service30",
           "../../batch91/eco-service29",
           "../../batch90/eco-service28",
           "../../batch89/eco-service27",
           "../../batch88/eco-service26",
           "../../batch87/eco-service25",
           "../../batch86/eco-service24",
           "../../batch85/eco-service23",
           "../../batch84/eco-service22",
           "../../batch83/eco-service21",
           "../../batch82/eco-service20",
           "../../batch80/eco-service19",
           "../../batch78/eco-service18",
           "../../batch77/eco-service17",
           "../../batch75/eco-service16",
           "../../batch74/eco-service15",
           "../../batch73/eco-service14",
           "../../batch72/eco-service13",
           "../../batch71/eco-service12",
           "../../batch70/eco-service11",
           "../../batch68/eco-service10",
           "../../batch66/eco-service9", "../../batch63/eco-service8",
           "../../batch61/eco-service7", "../../batch59/eco-service6",
           "../../batch57/eco-service5", "../../batch54/eco-service4",
           "../../batch51/eco-service3", "../../batch48/eco-service2",
           "../../batch45/eco-service1"):
    sys.path.insert(0, os.path.normpath(os.path.join(_HERE, _p)))

from eco_service92 import (  # noqa: E402
    EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervision)

POLICY_VERSION = "eco-service93-v1"
_BASE = "closure_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_review_review_review_review_review_review_review_review_review_review_review_review_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review"


def _h(obj) -> str:
    return hashlib.sha256(
        json.dumps(obj, sort_keys=True, ensure_ascii=False,
                   default=str).encode("utf-8")).hexdigest()


class EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReview:
    """桥保障第九十三层。生产须换真鉴权、真值班表/通知通道、
    节律真挂载，并先算 D1 读写预算。"""

    def __init__(self, base=None, clock=None, **kw):
        if base is None:
            base = kw.pop(_BASE, None)
        if kw:
            raise TypeError(f"unexpected kwargs {list(kw)}")
        self.clock = clock or time.time
        self.base = base or \
            EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervision(
                clock=self.clock)
        setattr(self, _BASE, self.base)
        for _k, _v in vars(self.base).items():
            if _k.startswith(("closure_", "oversight", "supervision",
                              "assurance", "closeout", "gov", "ops",
                              "bridge")) and not hasattr(self, _k):
                setattr(self, _k, _v)
        self.scan_supervisions = {}
        self.dispute_reviews = {}
        self.escalation_reviews = {}
        self.extension_reviews = {}
        self.amount_supervisions = {}
        self.handover_supervisions = {}
        self._audit = []
        self._seq = 0

    def _log(self, action, ref, actor, detail_hash=""):
        self._seq += 1
        prev = self._audit[-1]["hash"] if self._audit else "genesis"
        row = {"seq": self._seq, "ts": int(self.clock()),
               "action": action, "ref": ref, "actor": actor,
               "detail_hash": detail_hash, "prev": prev}
        row["hash"] = _h(row)
        self._audit.append(row)
        return row

    def verify_audit(self) -> bool:
        prev = "genesis"
        for row in self._audit:
            body = {k: row[k] for k in
                    ("seq", "ts", "action", "ref", "actor",
                     "detail_hash", "prev")}
            if row["prev"] != prev or _h(body) != row["hash"]:
                return False
            prev = row["hash"]
        return True

    @staticmethod
    def _require_human(actor, actor_kind):
        if actor_kind != "human" or not actor:
            raise PermissionError("human-only; money/penalty "
                                  "never AI-final")

    def _prior(self, attrs, key, extra=()):
        """全代链异人收集：逐代同类登记的 reviewer/supervisor
        加源头登记人，任一重合即拒。"""
        prior = {a for a in extra if a}
        # 早期代不在 .base 链上、靠别名器官挂着，一并走
        stack = [self.base] + [v for v in vars(self).values()
                               if type(v).__name__.startswith(
                                   "EcoService")]
        seen = set()
        while stack:
            node = stack.pop()
            if node is None or id(node) in seen:
                continue
            seen.add(id(node))
            if type(node).__name__.startswith("EcoService"):
                for attr in attrs:
                    store = getattr(node, attr, None)
                    if isinstance(store, dict) and key in store:
                        row = store[key]
                        if isinstance(row, dict):
                            for field in ("reviewer", "supervisor"):
                                if row.get(field):
                                    prior.add(row[field])
                nxt = getattr(node, "base", None)
                if nxt is not None:
                    stack.append(nxt)
        return prior

    def _gate(self, actor, actor_kind, prior, evidence_hash,
              store, key, dup_msg):
        self._require_human(actor, actor_kind)
        if actor in prior:
            raise PermissionError("actor must differ from all "
                                  "prior actors")
        if not evidence_hash:
            raise ValueError("evidence hash required")
        if key in store:
            raise ValueError(dup_msg)

    def supervise_scan_review(self, index, *, supervisor,
                              evidence_hash, actor_kind="human"):
        prev92 = self.base.scan_reviews.get(index)
        if prev92 is None:
            raise ValueError("supervise only reviewed late scan")
        comp = self.assurance.scan_completions[index]
        prior = self._prior(("scan_supervisions", "scan_reviews"),
                            index, (comp["actor"],))
        self._gate(supervisor, actor_kind, prior, evidence_hash,
                   self.scan_supervisions, index,
                   "scan supervision already supervised")
        row = {"index": index, "supervisor": supervisor,
               "evidence_hash": evidence_hash, "late": True,
               "late_seconds": comp["late_seconds"],
               "note": "监督不改逾期记录"}
        self.scan_supervisions[index] = row
        self._log("scan_review_supervision", str(index),
                  supervisor, evidence_hash)
        return dict(row)

    def unsupervised_scan_reviews(self):
        return [{"index": i, "reviewer": r["reviewer"],
                 "late_seconds": r["late_seconds"]}
                for i, r in self.base.scan_reviews.items()
                if i not in self.scan_supervisions]

    def review_dispute_supervision(self, month, *, reviewer,
                                   evidence_hash,
                                   actor_kind="human"):
        prev92 = self.base.dispute_supervisions.get(month)
        if prev92 is None:
            raise ValueError("review only supervised dispute")
        dispute = self.supervision.receipt_disputes[month]
        receipt = self.assurance.publish_receipts[month]
        prior = self._prior(
            ("dispute_reviews", "dispute_supervisions"), month,
            (dispute["actor"], dispute["resolver"],
             receipt["actor"], receipt["reviewer"]))
        self._gate(reviewer, actor_kind, prior, evidence_hash,
                   self.dispute_reviews, month,
                   "dispute review already reviewed")
        row = {"month": month, "reviewer": reviewer,
               "evidence_hash": evidence_hash,
               "channel_verified_by_prototype": False,
               "amount": None,
               "note": "复核登记不等于回执转已核验"}
        self.dispute_reviews[month] = row
        self._log("dispute_supervision_review", month, reviewer,
                  evidence_hash)
        return dict(row)

    def review_escalation_supervision(self, proposal_id, *,
                                      reviewer, evidence_hash,
                                      actor_kind="human"):
        prev92 = self.base.escalation_supervisions.get(proposal_id)
        if prev92 is None:
            raise ValueError("review only supervised escalation")
        esc = self.oversight.tracking_escalations[proposal_id]
        tracking = self.supervision.retest_trackings[proposal_id]
        prior = self._prior(
            ("escalation_reviews", "escalation_supervisions"),
            proposal_id,
            (esc["actor"], esc["confirmer"],
             tracking["opener"], tracking["claimer"]))
        self._gate(reviewer, actor_kind, prior, evidence_hash,
                   self.escalation_reviews, proposal_id,
                   "escalation review already reviewed")
        unclosed = tracking["status"] != "closed"
        row = {"proposal_id": proposal_id, "reviewer": reviewer,
               "evidence_hash": evidence_hash,
               "tracking_unclosed": unclosed,
               "verdict": "不过" if unclosed else "过",
               "fixed_claimed": False, "auto_switch": False,
               "note": "复核只报，不关闭跟踪不冒充已修复"}
        self.escalation_reviews[proposal_id] = row
        self._log("escalation_supervision_review", proposal_id,
                  reviewer, evidence_hash)
        return dict(row)

    def review_extension_supervision(self, extension_id, *,
                                     reviewer, evidence_hash,
                                     now=None, actor_kind="human"):
        prev92 = self.base.extension_supervisions.get(extension_id)
        if prev92 is None:
            raise ValueError("review only supervised extension")
        ext = self.supervision.action_extensions[extension_id]
        action = self.assurance.review_actions[ext["action_id"]]
        prior = self._prior(
            ("extension_reviews", "extension_supervisions"),
            extension_id,
            (ext["proposer"], ext["approver"], action["owner"]))
        self._gate(reviewer, actor_kind, prior, evidence_hash,
                   self.extension_reviews, extension_id,
                   "extension review already reviewed")
        now = self.clock() if now is None else now
        still_overdue = action["status"] == "open" and \
            now > action["due_ts"]
        row = {"extension_id": extension_id, "reviewer": reviewer,
               "evidence_hash": evidence_hash,
               "was_overdue": ext["was_overdue"],
               "still_overdue": still_overdue,
               "verdict": "不过" if still_overdue else "过",
               "note": "复核不改延期与逾期记录"}
        self.extension_reviews[extension_id] = row
        self._log("extension_supervision_review", extension_id,
                  reviewer, evidence_hash)
        return dict(row)

    def supervise_amount_review(self, decision_id, *, supervisor,
                                evidence_hash,
                                actor_kind="human"):
        prev92 = self.base.amount_reviews.get(decision_id)
        if prev92 is None:
            raise ValueError("supervise only reviewed followup")
        followup = self.assurance.amount_followups[decision_id]
        prior = self._prior(
            ("amount_supervisions", "amount_reviews",
             "amount_followup_reviews"), decision_id,
            (followup["actor"], followup["closer"]))
        self._gate(supervisor, actor_kind, prior, evidence_hash,
                   self.amount_supervisions, decision_id,
                   "amount supervision already supervised")
        row = {"decision_id": decision_id, "supervisor": supervisor,
               "evidence_hash": evidence_hash, "amount": None,
               "applied": False,
               "note": "监督登记不等于开通，支付施工属保留域"}
        self.amount_supervisions[decision_id] = row
        self._log("amount_review_supervision", decision_id,
                  supervisor, evidence_hash)
        return dict(row)

    def supervise_handover_review(self, index, *, supervisor,
                                  evidence_hash,
                                  actor_kind="human"):
        prev92 = self.base.handover_reviews.get(index)
        if prev92 is None:
            raise ValueError("supervise only reviewed disposition")
        disp = self.supervision.handover_dispositions[index]
        prior = self._prior(
            ("handover_supervisions", "handover_reviews"), index,
            (disp["actor"], disp["reviewer"]))
        self._gate(supervisor, actor_kind, prior, evidence_hash,
                   self.handover_supervisions, index,
                   "handover supervision already supervised")
        row = {"index": index, "supervisor": supervisor,
               "evidence_hash": evidence_hash,
               "overdue_seconds": disp["overdue_seconds"],
               "auto_schedule": False, "auto_claim": False,
               "note": "监督不改变节律实况"}
        self.handover_supervisions[index] = row
        self._log("handover_review_supervision", str(index),
                  supervisor, evidence_hash)
        return dict(row)

    def capacity_budget(self, **kw):
        return self.base.capacity_budget(**kw)

    def closure_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_review_review_review_review_review_review_review_review_review_review_review_review_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_pack(
            self, now=None, *, scan_interval_seconds=None,
            handover_interval_seconds=None):
        now = self.clock() if now is None else now
        base = getattr(self.base, _BASE[:-7] + "_pack")(
            now, scan_interval_seconds=scan_interval_seconds,
            handover_interval_seconds=handover_interval_seconds)
        unreviewed_scans = self.unsupervised_scan_reviews()
        unreviewed_disputes = [
            m for m in self.base.dispute_supervisions
            if m not in self.dispute_reviews]
        unclosed_escalations = [
            pid for pid, r in self.escalation_reviews.items()
            if r["tracking_unclosed"]]
        items = {_BASE: base["verdict"],
                 "unsupervised_scan_reviews":
                     "不过" if unreviewed_scans else "过",
                 "unreviewed_dispute_supervisions":
                     "不过" if unreviewed_disputes else "过",
                 "unclosed_reviewed_escalations":
                     "不过" if unclosed_escalations else "过"}
        if "不过" in items.values():
            verdict = "不过"
        elif "待补" in items.values():
            verdict = "待补"
        else:
            verdict = "过"
        pack = {"ts": int(now), "verdict": verdict, "items": items,
                _BASE: base,
                "unsupervised_scan_reviews": unreviewed_scans,
                "unreviewed_dispute_supervisions":
                    unreviewed_disputes,
                "unclosed_reviewed_escalations":
                    unclosed_escalations,
                "amount": None, "ai_final_money": False,
                "ai_final_penalty": False,
                "policy_version": POLICY_VERSION}
        pack["hash"] = _h({k: pack[k] for k in
                           ("ts", "verdict", "items")})
        return pack

    def checkpoint(self) -> str:
        # 嵌套字典装配承二十五代实修：旧式字符串转义嵌套体积
        # 逐代翻倍（二十四代约 430MB），字典嵌套回落百 KB 级，
        # 十四代以下仍用其原检查点状态字典。
        chain = []
        node = self
        while getattr(node, "base", None) is not None:
            chain.append(node)
            node = node.base
        state = json.loads(node.checkpoint())["state"]
        for organ in reversed(chain):
            basekey = next(k for k, v in vars(organ).items()
                           if v is organ.base and k != "base")
            own = {basekey: state}
            for attr, val in vars(organ).items():
                if attr.startswith(("scan_", "dispute_",
                                    "escalation_", "extension_",
                                    "amount_", "handover_")):
                    own[attr] = copy.deepcopy(val)
            own["audit"] = copy.deepcopy(organ._audit)
            own["seq"] = organ._seq
            state = own
        return json.dumps({"state": state, "hash": _h(state)},
                          ensure_ascii=False, sort_keys=True)

    @classmethod
    def restore(cls, blob, *, commons=None, service=None, clock=None):
        snap = json.loads(blob)
        if _h(snap["state"]) != snap["hash"]:
            raise ValueError("checkpoint tampered")
        states = []
        s = snap["state"]
        while True:
            key = next((k for k, v in s.items()
                        if k.startswith("closure_")
                        and isinstance(v, dict)), None)
            if key is None:
                break
            states.append(s)
            s = s[key]
        # s 为十四代状态，其底座仍是原式字符串检查点
        mod14 = importlib.import_module("eco_service14")
        cls14 = next(v for v in vars(mod14).values()
                      if isinstance(v, type)
                      and v.__module__ == mod14.__name__
                      and v.__name__.startswith("EcoService"))
        bottom = json.dumps({"state": s, "hash": _h(s)},
                            ensure_ascii=False, sort_keys=True)
        node = cls14.restore(bottom, commons=commons,
                             service=service, clock=clock)
        gen = 15
        for state in reversed(states):
            if gen == 93:
                organ_cls = cls
            else:
                mod = importlib.import_module(f"eco_service{gen}")
                organ_cls = next(
                    v for v in vars(mod).values()
                    if isinstance(v, type)
                    and v.__module__ == mod.__name__
                    and v.__name__.startswith("EcoService"))
            organ = organ_cls(base=node, clock=clock)
            for attr, val in state.items():
                if attr.startswith("closure_"):
                    continue
                if attr == "audit":
                    organ._audit = val
                elif attr == "seq":
                    organ._seq = val
                elif attr.startswith(("scan_", "handover_")):
                    setattr(organ, attr,
                            {int(k): v for k, v in val.items()})
                else:
                    setattr(organ, attr, val)
            if not organ.verify_audit():
                raise ValueError("audit chain broken after restore")
            node = organ
            gen += 1
        return node

    def drain_audit(self, cursor=0):
        rows = [{"event_id": f"eco-service93:{r['seq']}",
                 "organ": "eco-service93", "action": r["action"],
                 "ref": r["ref"], "actor": r["actor"],
                 "detail_hash": r["detail_hash"], "hash": r["hash"]}
                for r in self._audit if r["seq"] > cursor]
        new_cursor = self._audit[-1]["seq"] if self._audit else cursor
        return rows, new_cursor
