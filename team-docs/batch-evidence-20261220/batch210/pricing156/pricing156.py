"""收费生存一五六:复核监督再监督层。
承 pricing155(完成监督复核/争议监督复核/升级复核监督/SLA
监督复核/延期监督复核/年度监督复核/监督复核包,import
真器官不重写,共享同一 ops/gov 账本),补第一百五十六层:
完成复核监督(已监督复核完成须第一百四十六真人监督+证据,未监督逐项报
偏差,只登记不改记录 late 不洗白)、争议复核监督(异于登记/
回执复核/开案/处置及历代复核监督一百四十六方,监督不等于回执转
confirmed)、升级监督复核(已监督复核升级须异人复核,未监督不可
复核冒充,复核不关闭跟踪不冒充已修复不自动切换)、SLA 复核监督、
延期复核监督(was_overdue 留痕)、年度复核监督(监督不推进
last_reviewed、不挂 cron)、复核监督包(不过优先待补次之)、
检查点(深拷贝)/审计排水。异人闸全代链收集(历代器官
completion/dispute/escalation/sla/extension/annual 记录的
oversight_by/reviewed_by 及登记/提案/升级等原始方全收集,
不漏早期代)。口径:生存第一;金额建议非定案;
钱永不 AI 终裁;S/C/费率与三指标无真值判待补不编造。
未部署未接生产总线未挂真 cron。"""
import copy
import hashlib
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..",
                                "batch209", "pricing155"))
import pricing155  # noqa: E402

_ACTOR_FIELDS = ("oversight_by", "reviewed_by", "registered_by",
                 "proposed_by", "approved_by", "owner", "escalated_by",
                 "confirmed_by", "claimed_by", "opened_by",
                 "resolved_by", "signed_by", "done_by")


def _h(obj):
    return hashlib.sha256(json.dumps(
        obj, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]


class SurvivalReviewOversight156:
    """第一百五十六层:复核监督再监督,共享 pricing155 账本。"""

    def __init__(self, review=None):
        self.p = review or pricing155.SurvivalOversightReview155()
        self.p155 = self.p
        self.p154 = self.p.p154
        self.p153 = self.p.p153
        self.p152 = self.p.p152
        self.p151 = self.p.p151
        self.p150 = self.p.p150
        self.p149 = self.p.p149
        self.p148 = self.p.p148
        self.p147 = self.p.p147
        self.p146 = self.p.p146
        self.p145 = self.p.p145
        self.p144 = self.p.p144
        self.p143 = self.p.p143
        self.p142 = self.p.p142
        self.p141 = self.p.p141
        self.p140 = self.p.p140
        self.p139 = self.p.p139
        self.p138 = self.p.p138
        self.p137 = self.p.p137
        self.p136 = self.p.p136
        self.p135 = self.p.p135
        self.p134 = self.p.p134
        self.p133 = self.p.p133
        self.p132 = self.p.p132
        self.p131 = self.p.p131
        self.p130 = self.p.p130
        self.p129 = self.p.p129
        self.p128 = self.p.p128
        self.p127 = self.p.p127
        self.p126 = self.p.p126
        self.p125 = self.p.p125
        self.p124 = self.p.p124
        self.p123 = self.p.p123
        self.p122 = self.p.p122
        self.p121 = self.p.p121
        self.p120 = self.p.p120
        self.p119 = self.p.p119
        self.p118 = self.p.p118
        self.p117 = self.p.p117
        self.p116 = self.p.p116
        self.p115 = self.p.p115
        self.p114 = self.p.p114
        self.p113 = self.p.p113
        self.p112 = self.p.p112
        self.p111 = self.p.p111
        self.p110 = self.p.p110
        self.p109 = self.p.p109
        self.p108 = self.p.p108
        self.p107 = self.p.p107
        self.p106 = self.p.p106
        self.p105 = self.p.p105
        self.p104 = self.p.p104
        self.p103 = self.p.p103
        self.p102 = self.p.p102
        self.p101 = self.p.p101
        self.p100 = self.p.p100
        self.p99 = self.p.p99
        self.p98 = self.p.p98
        self.p97 = self.p.p97
        self.p96 = self.p.p96
        self.p95 = self.p.p95
        self.p94 = self.p.p94
        self.p93 = self.p.p93
        self.p92 = self.p.p92
        self.p91 = self.p.p91
        self.p90 = self.p.p90
        self.p89 = self.p.p89
        self.p88 = self.p.p88
        self.p87 = self.p.p87
        self.p86 = self.p.p86
        self.p85 = self.p.p85
        self.p84 = self.p.p84
        self.p83 = self.p.p83
        self.p82 = self.p.p82
        self.p81 = self.p.p81
        self.p80 = self.p.p80
        self.p79 = self.p.p79
        self.p78 = self.p.p78
        self.p77 = self.p.p77
        self.p76 = self.p.p76
        self.p75 = self.p.p75
        self.p74 = self.p.p74
        self.p73 = self.p.p73
        self.p72 = self.p.p72
        self.p71 = self.p.p71
        self.p70 = self.p.p70
        self.p69 = self.p.p69
        self.p68 = self.p.p68
        self.p67 = self.p.p67
        self.p66 = self.p.p66
        self.p65 = self.p.p65
        self.p64 = self.p.p64
        self.p63 = self.p.p63
        self.p62 = self.p.p62
        self.p61 = self.p.p61
        self.p60 = self.p.p60
        self.p59 = self.p.p59
        self.p58 = self.p.p58
        self.p57 = self.p.p57
        self.p56 = self.p.p56
        self.p55 = self.p.p55
        self.p54 = self.p.p54
        self.p53 = self.p.p53
        self.p52 = self.p.p52
        self.p51 = self.p.p51
        self.p50 = self.p.p50
        self.p49 = self.p.p49
        self.p48 = self.p.p48
        self.p47 = self.p.p47
        self.p46 = self.p.p46
        self.p45 = self.p.p45
        self.p44 = self.p.p44
        self.p43 = self.p.p43
        self.p42 = self.p.p42
        self.p41 = self.p.p41
        self.p40 = self.p.p40
        self.p39 = self.p.p39
        self.p38 = self.p.p38
        self.p37 = self.p.p37
        self.p36 = self.p.p36
        self.p35 = self.p.p35
        self.p34 = self.p.p34
        self.p33 = self.p.p33
        self.p32 = self.p.p32
        self.p31 = self.p.p31
        self.p30 = self.p.p30
        self.p29 = self.p.p29
        self.p28 = self.p.p28
        self.p27 = self.p.p27
        self.p26 = self.p.p26
        self.p25 = self.p.p25
        self.p24 = self.p.p24
        self.p23 = self.p.p23
        self.p22 = self.p.p22
        self.p21 = self.p.p21
        self.p20 = self.p.p20
        self.p19 = self.p.p19
        self.p18 = self.p.p18
        self.z, self.y, self.x, self.w = (self.p.z, self.p.y,
                                          self.p.x, self.p.w)
        self.o, self.v, self.a = self.p.o, self.p.v, self.p.a
        self.r, self.c = self.p.r, self.p.c
        self.g, self.ops = self.p.g, self.p.ops
        self.completion_oversight = {}
        self.dispute_oversight = {}
        self.escalation_review = {}
        self.sla_oversight = []
        self.extension_oversight = {}
        self.annual_oversight = []
        self.audit = []

    def _layers(self):
        objs, seen, cur = [], set(), self.p
        while cur is not None and id(cur) not in seen:
            seen.add(id(cur))
            objs.append(cur)
            cur = getattr(cur, "p", None)
        for name in ("z", "y", "x", "w", "o", "v", "a", "r", "c"):
            obj = getattr(self.p, name, None)
            if obj is not None and id(obj) not in seen:
                seen.add(id(obj))
                objs.append(obj)
        return objs

    def _prior_actors(self, attrs, key=None):
        actors = set()
        for obj in self._layers():
            for attr in attrs:
                rec = getattr(obj, attr, None)
                if isinstance(rec, dict):
                    rec = rec.get(key) if key is not None else rec
                elif isinstance(rec, list):
                    rec = rec[-1] if rec else None
                if isinstance(rec, dict):
                    for field in _ACTOR_FIELDS:
                        if rec.get(field):
                            actors.add(rec[field])
        return actors

    def _log(self, kind, detail):
        prev = self.audit[-1]["hash"] if self.audit else "0" * 16
        row = {"seq": len(self.audit) + 1, "kind": kind,
               "detail": detail, "prev": prev}
        row["hash"] = _h(row)
        self.audit.append(row)
        return row

    @staticmethod
    def _human(actor_kind, what):
        if actor_kind != "human":
            raise ValueError(f"AI {what}拒绝:钱永不 AI 终裁")

    def oversee_completion_review(self, month, task, actor,
                                  evidence_hash, actor_kind="human"):
        self._human(actor_kind, "监督完成监督复核")
        key = f"{month}:{task}"
        rev = self.p.completion_reviews.get(key)
        if rev is None:
            raise ValueError("完成监督复核未复核不可监督")
        if not evidence_hash:
            raise ValueError("完成复核监督须证据哈希")
        prior = self._prior_actors(
            ("completions", "completion_reviews", "completion_oversight",
             "completion_closure"), key)
        if actor in prior:
            raise ValueError("监督人须异于登记/监督/复核及历代复核监督人")
        if key in self.completion_oversight:
            raise ValueError("完成监督复核已监督")
        rec = self.a.completions[key]
        out = {"key": key, "oversight_by": actor,
               "evidence_hash": evidence_hash, "late": rec["late"],
               "record_changed": False}
        self.completion_oversight[key] = out
        self._log("completion_review_oversight",
                  {"key": key, "actor": actor, "late": rec["late"]})
        return out

    def completion_oversight_status(self, month):
        reviewed = [k for k in self.p.completion_reviews
                    if k.startswith(month + ":")]
        unoverseen = [k for k in reviewed
                      if k not in self.completion_oversight]
        return {"reviewed": reviewed, "unoverseen": unoverseen,
                "verdict": "不过" if unoverseen else "过",
                "auto_overseen": False}

    def oversee_dispute_review(self, month, actor, evidence_hash,
                               actor_kind="human"):
        self._human(actor_kind, "监督争议监督复核")
        rev = self.p.dispute_reviews.get(month)
        if rev is None:
            raise ValueError("争议监督复核未复核不可监督")
        if not evidence_hash:
            raise ValueError("争议复核监督须证据哈希")
        prior = self._prior_actors(
            ("publish_receipts", "dispute_cases", "dispute_reviews",
             "dispute_oversight", "dispute_closure"), month)
        if actor in prior:
            raise ValueError("监督人须异于登记/回执复核/开案/处置"
                             "及历代复核监督人")
        if month in self.dispute_oversight:
            raise ValueError("争议监督复核已监督")
        out = {"month": month, "oversight_by": actor,
               "evidence_hash": evidence_hash,
               "receipt_confirmed": False}
        self.dispute_oversight[month] = out
        self._log("dispute_review_oversight",
                  {"month": month, "actor": actor})
        return out

    def review_escalation_oversight(self, pid, actor, evidence_hash,
                                    actor_kind="human"):
        self._human(actor_kind, "复核复测升级监督复核")
        ov = self.p.escalation_oversight.get(pid)
        if ov is None:
            raise ValueError("复测升级监督复核未监督不可复核")
        if not evidence_hash:
            raise ValueError("升级监督复核须证据哈希")
        prior = self._prior_actors(
            ("retest_escalations", "retest_tracking",
             "escalation_oversight", "escalation_review"), pid)
        if actor in prior:
            raise ValueError("复核人须异于升级/确认/跟踪认领"
                             "及历代复核监督人")
        if pid in self.escalation_review:
            raise ValueError("复测升级监督复核已复核")
        tr = self.o.retest_tracking[pid]
        out = {"pid": pid, "reviewed_by": actor,
               "evidence_hash": evidence_hash,
               "tracking_closed": tr["status"] != "open",
               "auto_switched": False, "fixed_claimed": False}
        self.escalation_review[pid] = out
        self._log("retest_escalation_oversight_review",
                  {"pid": pid, "actor": actor})
        return out

    def escalation_review_status(self):
        overseen = list(self.p.escalation_oversight)
        unreviewed = [p for p in overseen
                      if p not in self.escalation_review]
        return {"overseen": overseen, "unreviewed": unreviewed,
                "verdict": "不过" if unreviewed else "过",
                "auto_reviewed": False}

    def oversee_sla_review(self, actor, evidence_hash,
                           actor_kind="human"):
        self._human(actor_kind, "监督 SLA 监督复核")
        if not self.p.sla_reviews:
            raise ValueError("SLA 监督复核未复核不可监督")
        if not evidence_hash:
            raise ValueError("SLA 复核监督须证据哈希")
        last = self.p.sla_reviews[-1]
        prior = self._prior_actors(
            ("sla_review", "sla_review_done", "sla_done",
             "sla_reviews", "sla_oversight", "sla_closure"))
        if actor in prior:
            raise ValueError("监督人须异于完成登记/周期登记"
                             "及历代复核监督人")
        if any(r["done_on"] == last["done_on"]
               for r in self.sla_oversight):
            raise ValueError("该次 SLA 监督复核已监督")
        out = {"done_on": last["done_on"], "oversight_by": actor,
               "evidence_hash": evidence_hash, "auto_overseen": False}
        self.sla_oversight.append(out)
        self._log("sla_review_oversight",
                  {"actor": actor, "done_on": last["done_on"]})
        return out

    def oversee_extension_review(self, eid, actor, evidence_hash,
                                 actor_kind="human"):
        self._human(actor_kind, "监督延期监督复核")
        rev = self.p.extension_reviews.get(eid)
        if rev is None:
            raise ValueError("延期监督复核未复核不可监督")
        if not evidence_hash:
            raise ValueError("延期复核监督须证据哈希")
        ext = self.v.extensions[eid]
        prior = self._prior_actors(
            ("extensions", "extension_reviews", "extension_oversight",
             "extension_closure"), eid)
        item = self.a.action_items.get(ext["aid"], {})
        if item.get("owner"):
            prior.add(item["owner"])
        if actor in prior:
            raise ValueError("监督人须异于提案/批准/负责人"
                             "及历代复核监督人")
        if eid in self.extension_oversight:
            raise ValueError("延期监督复核已监督")
        out = {"eid": eid, "oversight_by": actor,
               "evidence_hash": evidence_hash,
               "was_overdue": ext["was_overdue"], "due_changed": False}
        self.extension_oversight[eid] = out
        self._log("extension_review_oversight",
                  {"eid": eid, "actor": actor,
                   "was_overdue": ext["was_overdue"]})
        return out

    def oversee_annual_review(self, actor, evidence_hash,
                              actor_kind="human"):
        self._human(actor_kind, "监督年度监督复核")
        if not self.p.annual_reviews:
            raise ValueError("年度监督复核未复核不可监督")
        if not evidence_hash:
            raise ValueError("年度复核监督须证据哈希")
        last = self.p.annual_reviews[-1]
        prior = self._prior_actors(
            ("annual_done", "annual_reviews", "annual_oversight",
             "annual_closure"))
        cycle = getattr(self.v, "annual_review", None)
        if isinstance(cycle, dict) and cycle.get("registered_by"):
            prior.add(cycle["registered_by"])
        if actor in prior:
            raise ValueError("监督人须异于完成登记/周期登记"
                             "及历代复核监督人")
        if any(r["done_on"] == last["done_on"]
               for r in self.annual_oversight):
            raise ValueError("该次年度监督复核已监督")
        out = {"done_on": last["done_on"], "oversight_by": actor,
               "evidence_hash": evidence_hash, "auto_overseen": False,
               "last_reviewed_changed": False, "cron_mounted": False}
        self.annual_oversight.append(out)
        self._log("annual_review_oversight",
                  {"actor": actor, "done_on": last["done_on"]})
        return out

    def review_oversight_pack156(self, today, month,
                                runway_assumptions=None):
        body = {"oversight_review":
                    self.p.oversight_review_pack155(
                        today, month, runway_assumptions),
                "completion_oversight":
                    self.completion_oversight_status(month),
                "dispute_overseen": sorted(self.dispute_oversight),
                "escalation_review":
                    self.escalation_review_status(),
                "annual_oversight": len(self.annual_oversight),
                "amounts_are_suggestions": True, "ai_final_money": False,
                "cron_mounted": False}
        pending = []
        if body["oversight_review"]["verdict"] == "待补":
            pending.append("oversight_review")
        bad = []
        if body["oversight_review"]["verdict"] == "不过":
            bad.append("oversight_review")
        if body["completion_oversight"]["verdict"] == "不过":
            bad.append("completion_oversight")
        if body["escalation_review"]["verdict"] == "不过":
            bad.append("escalation_review")
        body["pending"] = pending
        body["verdict"] = "不过" if bad else ("待补" if pending else "过")
        body["pack_hash"] = _h(body)
        return body

    def daily_pack156(self, today, month):
        return self.review_oversight_pack156(today, month)

    def checkpoint(self):
        body = {"oversight_review": self.p.checkpoint(),
                "completion_oversight": self.completion_oversight,
                "dispute_oversight": self.dispute_oversight,
                "escalation_review": self.escalation_review,
                "sla_oversight": self.sla_oversight,
                "extension_oversight": self.extension_oversight,
                "annual_oversight": self.annual_oversight,
                "audit": self.audit}
        return {"body": copy.deepcopy(body), "hash": _h(body)}

    def restore(self, snap):
        if _h(snap["body"]) != snap["hash"]:
            raise ValueError("检查点哈希不符,拒绝恢复")
        b = copy.deepcopy(snap["body"])
        self.p.restore(b["oversight_review"])
        self.p155 = self.p
        self.p154 = self.p.p154
        self.p153 = self.p.p153
        self.p152 = self.p.p152
        self.p151 = self.p.p151
        self.p150 = self.p.p150
        self.p149 = self.p.p149
        self.p148 = self.p.p148
        self.p147 = self.p.p147
        self.p146 = self.p.p146
        self.p145 = self.p.p145
        self.p144 = self.p.p144
        self.p143 = self.p.p143
        self.p142 = self.p.p142
        self.p141 = self.p.p141
        self.p140 = self.p.p140
        self.p139 = self.p.p139
        self.p138 = self.p.p138
        self.p137 = self.p.p137
        self.p136 = self.p.p136
        self.p135 = self.p.p135
        self.p134 = self.p.p134
        self.p133 = self.p.p133
        self.p132 = self.p.p132
        self.p131 = self.p.p131
        self.p130 = self.p.p130
        self.p129 = self.p.p129
        self.p128 = self.p.p128
        self.p127 = self.p.p127
        self.p126 = self.p.p126
        self.p125 = self.p.p125
        self.p124 = self.p.p124
        self.p123 = self.p.p123
        self.p122 = self.p.p122
        self.p121 = self.p.p121
        self.p120 = self.p.p120
        self.p119 = self.p.p119
        self.p118 = self.p.p118
        self.p117 = self.p.p117
        self.p116 = self.p.p116
        self.p115 = self.p.p115
        self.p114 = self.p.p114
        self.p113 = self.p.p113
        self.p112 = self.p.p112
        self.p111 = self.p.p111
        self.p110 = self.p.p110
        self.p109 = self.p.p109
        self.p108 = self.p.p108
        self.p107 = self.p.p107
        self.p106 = self.p.p106
        self.p105 = self.p.p105
        self.p104 = self.p.p104
        self.p103 = self.p.p103
        self.p102 = self.p.p102
        self.p101 = self.p.p101
        self.p100 = self.p.p100
        self.p99 = self.p.p99
        self.p98 = self.p.p98
        self.p97 = self.p.p97
        self.p96 = self.p.p96
        self.p95 = self.p.p95
        self.p94 = self.p.p94
        self.p93 = self.p.p93
        self.p92 = self.p.p92
        self.p91 = self.p.p91
        self.p90 = self.p.p90
        self.p89 = self.p.p89
        self.p88 = self.p.p88
        self.p87 = self.p.p87
        self.p86 = self.p.p86
        self.p85 = self.p.p85
        self.p84 = self.p.p84
        self.p83 = self.p.p83
        self.p82 = self.p.p82
        self.p81 = self.p.p81
        self.p80 = self.p.p80
        self.p79 = self.p.p79
        self.p78 = self.p.p78
        self.p77 = self.p.p77
        self.p76 = self.p.p76
        self.p75 = self.p.p75
        self.p74 = self.p.p74
        self.p73 = self.p.p73
        self.p72 = self.p.p72
        self.p71 = self.p.p71
        self.p70 = self.p.p70
        self.p69 = self.p.p69
        self.p68 = self.p.p68
        self.p67 = self.p.p67
        self.p66 = self.p.p66
        self.p65 = self.p.p65
        self.p64 = self.p.p64
        self.p63 = self.p.p63
        self.p62 = self.p.p62
        self.p61 = self.p.p61
        self.p60 = self.p.p60
        self.p59 = self.p.p59
        self.p58 = self.p.p58
        self.p57 = self.p.p57
        self.p56 = self.p.p56
        self.p55 = self.p.p55
        self.p54 = self.p.p54
        self.p53 = self.p.p53
        self.p52 = self.p.p52
        self.p51 = self.p.p51
        self.p50 = self.p.p50
        self.p49 = self.p.p49
        self.p48 = self.p.p48
        self.p47 = self.p.p47
        self.p46 = self.p.p46
        self.p45 = self.p.p45
        self.p44 = self.p.p44
        self.p43 = self.p.p43
        self.p42 = self.p.p42
        self.p41 = self.p.p41
        self.p40 = self.p.p40
        self.p39 = self.p.p39
        self.p38 = self.p.p38
        self.p37 = self.p.p37
        self.p36 = self.p.p36
        self.p35 = self.p.p35
        self.p34 = self.p.p34
        self.p33 = self.p.p33
        self.p32 = self.p.p32
        self.p31 = self.p.p31
        self.p30 = self.p.p30
        self.p29 = self.p.p29
        self.p28 = self.p.p28
        self.p27 = self.p.p27
        self.p26 = self.p.p26
        self.p25 = self.p.p25
        self.p24 = self.p.p24
        self.p23 = self.p.p23
        self.p22 = self.p.p22
        self.p21 = self.p.p21
        self.p20 = self.p.p20
        self.p19 = self.p.p19
        self.p18 = self.p.p18
        self.z, self.y, self.x, self.w = (self.p.z, self.p.y,
                                          self.p.x, self.p.w)
        self.o, self.v, self.a = self.p.o, self.p.v, self.p.a
        self.r, self.c = self.p.r, self.p.c
        self.g, self.ops = self.p.g, self.p.ops
        self.completion_oversight = b["completion_oversight"]
        self.dispute_oversight = b["dispute_oversight"]
        self.escalation_review = b["escalation_review"]
        self.sla_oversight = b["sla_oversight"]
        self.extension_oversight = b["extension_oversight"]
        self.annual_oversight = b["annual_oversight"]
        self.audit = b["audit"]
        if not self.verify_audit():
            raise ValueError("审计链断,拒绝恢复")
        return True

    def audit_drain(self, cursor=0):
        rows = [{"event_id": f"pricing156:{r['seq']}", "kind": r["kind"],
                 "detail": r["detail"], "hash": r["hash"]}
                for r in self.audit if r["seq"] > cursor]
        return {"rows": rows,
                "cursor": self.audit[-1]["seq"] if self.audit else cursor}

    def verify_audit(self):
        prev = "0" * 16
        for row in self.audit:
            if row["prev"] != prev:
                return False
            body = {k: row[k] for k in ("seq", "kind", "detail", "prev")}
            if _h(body) != row["hash"]:
                return False
            prev = row["hash"]
        return True


if __name__ == "__main__":
    q = SurvivalReviewOversight156()
    p = q.ops.gov.close_and_archive("2026-12", {"member": 11}, "2026-12-20")
    q.ops.gov.raise_alerts(p)
    pack = q.review_oversight_pack156("2026-12-20", "2026-12")
    print(p["operating"], p["team"], pack["verdict"], pack["pending"],
          pack["pack_hash"])
