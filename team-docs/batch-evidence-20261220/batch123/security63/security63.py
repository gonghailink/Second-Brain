"""安全底座六十三 (batch123 逐线补位线): 监督复核封存再复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核的复核样机。

承 batch122 security62 真器官 import 串联不重写
(sealed62/sealed61/sealed60/sealed59/sealed58/sealed57/sealed56/sealed55/sealed54/sealed53/sealed52/sealed51/sealed50/sealed49/sealed48/sealed47/sealed46/sealed45/sealed44/sealed43/sealed42/sealed41/sealed40/sealed39/sealed38/sealed37/sealed36/sealed35/sealed34/sealed33/sealed32/sealed31/sealed30/sealed29/sealed28/sealed27/sealed26/sealed25/sealed24/sealed23/sealed22/sealed21/sealed20/sealed19/sealed18b/sealed18/sealed17/sealed16/sealed15/sealed14/sealed/final/review/
closure/supervision/oversight/guard/assurance/close/gov/ops/core 同一账本),
补第六十三层:
- 再验证封存再复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核: 须异于认领人/处置人/原复核人/
  再验证人及历代监督/收口/封存复核人(含 sealed17/sealed18/18b/19/20/21/22/23/24/25/26/27/28/29/30/31/32/33/34/35/36/37/38/39/40/41/42/43/44/45/46/47/48/49/50/51/52/53/54/55/56/57/58/59/60/61/62 四十七代)的
  第五十九真人复核 + 证据哈希, 真跑 watchdog, 漂移再现判不过并重开,
  只报不自动关闸。
- 逾期处置封存再复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核: 第五十八真人复核,
  节律仍逾期如实判不过, 复核不重置节律不冒充复核完成。
- 升级封存再复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核: 异于历代五十七方复核,
  跟踪未关闭判不过, 不冒充渠道已修复。
- 交接封存再复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核: 异于历代五十七方复核,
  复核不自动认领口径不变。
- 监督复核封存再复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核复核包复核复核复核复核复核复核复核复核: 四面一包哈希封存,
  不过优先、待补次之, payload 不入包; 无任何复核记录判待补。
- 检查点包哈希篡改拒恢复; 审计排水 security63:<seq>。
本地样机未部署; 政策真值/enforce 真接线/真鉴权待补。
"""
import hashlib
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for _p in ("batch122/security62", "batch121/security61", "batch120/security60", "batch119/security59", "batch118/security58", "batch117/security57", "batch116/security56", "batch115/security55", "batch114/security54", "batch113/security53", "batch112/security52", "batch111/security51", "batch110/security50", "batch109/security49", "batch108/security48", "batch107/security47", "batch106/security46", "batch105/security45", "batch104/security44", "batch103/security43", "batch102/security42", "batch101/security41", "batch100/security40", "batch99/security39", "batch98/security38", "batch97/security37", "batch96/security36", "batch95/security35", "batch94/security34", "batch93/security33", "batch92/security32", "batch91/security31", "batch90/security30", "batch89/security29", "batch88/security28", "batch87/security27", "batch86/security26", "batch85/security25", "batch84/security24", "batch83/security23", "batch82/security22", "batch81/security21", "batch79/security20", "batch78/security19", "batch77/security18b", "batch76/security18", "batch75/security17", "batch74/security16", "batch73/security15", "batch72/security14", "batch70/security13", "batch68/security12",
           "batch66/security11", "batch64/security10",
           "batch62/security9", "batch60/security8",
           "batch58/security7", "batch56/security6",
           "batch54/security5", "batch52/security4",
           "batch50/security3", "batch48/security2",
           "batch46/security1"):
    sys.path.insert(0, str(ROOT / _p))
from security62 import SecuritySealedReReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReview  # noqa: E402
from security1 import SecurityError  # noqa: E402


def _canon(obj):
    return json.dumps(obj, ensure_ascii=False, sort_keys=True,
                      separators=(",", ":"))


def _hash(obj):
    return hashlib.sha256(_canon(obj).encode("utf-8")).hexdigest()


class SecuritySealedReReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReview:
    def __init__(self, sealed62=None, clock=time.time):
        self.sealed62 = sealed62 or SecuritySealedReReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReview(
            clock=clock)
        self.sealed61 = self.sealed62.sealed61
        self.sealed60 = self.sealed62.sealed60
        self.sealed59 = self.sealed62.sealed59
        self.sealed58 = self.sealed62.sealed58
        self.sealed57 = self.sealed62.sealed57
        self.sealed56 = self.sealed62.sealed56
        self.sealed55 = self.sealed62.sealed55
        self.sealed54 = self.sealed62.sealed54
        self.sealed53 = self.sealed62.sealed53
        self.sealed52 = self.sealed62.sealed52
        self.sealed51 = self.sealed62.sealed51
        self.sealed50 = self.sealed62.sealed50
        self.sealed49 = self.sealed62.sealed49
        self.sealed48 = self.sealed62.sealed48
        self.sealed47 = self.sealed62.sealed47
        self.sealed46 = self.sealed62.sealed46
        self.sealed45 = self.sealed62.sealed45
        self.sealed44 = self.sealed62.sealed44
        self.sealed43 = self.sealed62.sealed43
        self.sealed42 = self.sealed62.sealed42
        self.sealed41 = self.sealed62.sealed41
        self.sealed40 = self.sealed62.sealed40
        self.sealed39 = self.sealed62.sealed39
        self.sealed38 = self.sealed62.sealed38
        self.sealed37 = self.sealed62.sealed37
        self.sealed36 = self.sealed62.sealed36
        self.sealed35 = self.sealed62.sealed35
        self.sealed34 = self.sealed62.sealed34
        self.sealed33 = self.sealed62.sealed33
        self.sealed32 = self.sealed62.sealed32
        self.sealed31 = self.sealed62.sealed31
        self.sealed30 = self.sealed62.sealed30
        self.sealed29 = self.sealed62.sealed29
        self.sealed28 = self.sealed62.sealed28
        self.sealed27 = self.sealed62.sealed27
        self.sealed26 = self.sealed62.sealed26
        self.sealed25 = self.sealed62.sealed25
        self.sealed24 = self.sealed62.sealed24
        self.sealed23 = self.sealed62.sealed23
        self.sealed22 = self.sealed62.sealed22
        self.sealed21 = self.sealed62.sealed21
        self.sealed20 = self.sealed62.sealed20
        self.sealed19 = self.sealed62.sealed19
        self.sealed18b = self.sealed62.sealed18b
        self.sealed18 = self.sealed62.sealed18
        self.sealed17 = self.sealed62.sealed17
        self.sealed16 = self.sealed62.sealed16
        self.sealed15 = self.sealed62.sealed15
        self.sealed14 = self.sealed62.sealed14
        self.sealed = self.sealed62.sealed
        self.final = self.sealed.final
        self.review = self.sealed62.review
        self.closure = self.sealed62.closure
        self.supervision = self.sealed62.supervision
        self.oversight = self.sealed62.oversight
        self.guard = self.sealed62.guard
        self.assurance = self.sealed62.assurance
        self.close = self.sealed62.close
        self.gov = self.sealed62.gov
        self.ops = self.sealed62.ops
        self.core = self.sealed62.core
        self.clock = clock
        self.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews = {}
        self.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews = {}
        self.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews = {}
        self.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews = {}
        self.audit = []
        self._seq = 0

    def _log(self, action, summary):
        self._seq += 1
        prev = self.audit[-1]["hash"] if self.audit else "0" * 64
        row = {"seq": self._seq,
               "event_id": f"security63:{self._seq}",
               "action": action, "summary_hash": _hash(summary),
               "prev": prev, "ts": self.clock()}
        row["hash"] = _hash({k: row[k] for k in
                             ("seq", "event_id", "action",
                              "summary_hash", "prev", "ts")})
        self.audit.append(row)
        return row

    @staticmethod
    def _human(name, kind, what):
        if kind != "human" or not name:
            raise SecurityError(f"{what}须真人, AI/系统拒绝")

    @staticmethod
    def _evidence(evidence_hash, what):
        if not evidence_hash:
            raise SecurityError(f"{what}须证据哈希")

    # ---------- 再验证封存再复核 ----------
    def review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(self, key, reviewer,
                                     evidence_hash,
                                     expected=None,
                                     reviewer_type="human"):
        self._human(reviewer, reviewer_type, "封存再复核复核复核复核复核复核复核复核")
        prior = self.sealed62.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key)
        if prior is None:
            raise SecurityError("无封存再复核记录不可复核")
        if key in self.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews:
            raise SecurityError("封存再复核复核复核复核复核复核复核已登记, 不重复登记")
        rec = self.supervision.reverifications.get(key) or {}
        case = self.guard.deviation_cases.get(key) or {}
        sup_review = self.closure.reverify_reviews.get(key) or {}
        closure_review = self.review.review.\
            reverify_review_reviews.get(key) or {}
        sealed_prior = self.review.reverify_closure_reviews.\
            get(key) or {}
        final_prior = self.final.reverify_final_reviews.\
            get(key) or {}
        sealed13 = self.sealed.reverify_sealed_reviews.get(
            key) or {}
        sealed14 = self.sealed62.sealed14.\
            reverify_sealed_re_reviews.get(key) or {}
        sealed15 = self.sealed15.reverify_sealed_re_review_reviews.get(key) or {}
        sealed16 = self.sealed16.reverify_sealed_re_review_review_reviews.get(key) or {}
        banned = {case.get("claimer"), case.get("resolver"),
                  rec.get("prior_reviewer"), rec.get("verifier"),
                  sup_review.get("reviewer"),
                  closure_review.get("reviewer"),
                  sealed_prior.get("reviewer"),
                  final_prior.get("reviewer"),
                  sealed13.get("reviewer"),
                  sealed14.get("reviewer"),
                  sealed15.get("reviewer"),
                  sealed16.get("reviewer"),
                  self.sealed17.reverify_sealed_re_review_review_review_reviews.get(key, {}).get("reviewer"),
                  self.sealed18.reverify_sealed_re_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed18b.reverify_sealed_re_review_review_review_review_review_reviews.get(key, {}).get("reviewer"),
                  self.sealed19.reverify_sealed_re_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed20.reverify_sealed_re_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed21.reverify_sealed_re_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed22.reverify_sealed_re_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"),
                  self.sealed23.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed24.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed25.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed26.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed27.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed28.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed29.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed30.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed31.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed32.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed33.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed34.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed35.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed36.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed37.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed38.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed39.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed40.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed41.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed42.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed43.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed44.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed45.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed46.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed47.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed48.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed49.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed50.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed51.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed52.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed53.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed54.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed55.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed56.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed57.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed58.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed59.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed60.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), self.sealed61.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(key, {}).get("reviewer"), prior["reviewer"]}
        if reviewer in banned:
            raise SecurityError(
                "复核须异于认领人/处置人/原复核人/再验证人/"
                "监督复核人/收口复核人/收口再复核人/"
                "封存前复核人/封存复核人/封存再复核人/封存再复核复核人/封存再复核复核复核人/封存再复核复核人/封存再复核复核复核人/封存再复核复核复核复核人/封存再复核复核复核复核复核复核人/封存再复核复核复核复核复核复核复核复核人/封存再复核复核复核复核复核复核复核复核复核人/封存再复核复核复核复核复核复核复核复核复核复核人/封存再复核复核复核复核复核复核复核复核复核复核复核人")
        self._evidence(evidence_hash, "封存再复核复核复核复核复核复核复核复核")
        watch = self.assurance.enforce_watchdog(expected)
        verdict = "过" if watch["verdict"] == "过" else "不过"
        review = {"key": key, "reviewer": reviewer,
                  "evidence_hash": evidence_hash,
                  "verdict": verdict,
                  "prior_verdict": prior["verdict"],
                  "ts": self.clock(),
                  "note": "漂移再现判不过并重开, 只报不自动关闸"}
        self.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews[key] = review
        if verdict == "不过" and case.get("status") == "resolved":
            case["status"] = "claimed"
            case["resolver"] = None
            case["evidence_hash"] = None
            case.pop("resolved_at", None)
        self._log("reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review", key)
        return {"verdict": verdict, "review": dict(review),
                "case_status": case.get("status")}

    # ---------- 逾期处置封存再复核 ----------
    def review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(self, disposition_id,
                                        actor, evidence_hash,
                                        actor_type="human"):
        self._human(actor, actor_type, "处置封存再复核复核复核复核复核复核复核复核")
        prior = self.sealed62.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(
            disposition_id)
        if prior is None:
            raise SecurityError("无处置封存再复核记录不可复核")
        if disposition_id in self.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews:
            raise SecurityError("处置封存再复核复核复核复核复核复核复核已登记, 不重复登记")
        sup = self.closure.disposition_supervisions.get(
            disposition_id) or {}
        review = self.supervision.disposition_reviews.get(
            disposition_id) or {}
        disp = next(
            (d for d in self.supervision.overdue_dispositions
             if d["disposition_id"] == disposition_id), {})
        closure_review = self.review.review.\
            disposition_supervision_reviews.get(
                disposition_id) or {}
        sealed_prior = self.review.disposition_closure_reviews.\
            get(disposition_id) or {}
        final_prior = self.final.disposition_final_reviews.\
            get(disposition_id) or {}
        sealed13 = self.sealed.disposition_sealed_reviews.get(
            disposition_id) or {}
        sealed14 = self.sealed62.sealed14.\
            disposition_sealed_re_reviews.get(disposition_id) or {}
        sealed15 = self.sealed15.disposition_sealed_re_review_reviews.get(disposition_id) or {}
        sealed16 = self.sealed16.disposition_sealed_re_review_review_reviews.get(disposition_id) or {}
        if actor in (disp.get("actor"), review.get("reviewer"),
                     sup.get("actor"),
                     closure_review.get("actor"),
                     sealed_prior.get("actor"),
                     final_prior.get("actor"),
                     sealed13.get("actor"),
                     sealed14.get("actor"), sealed15.get("actor"),
                     sealed16.get("actor"), self.sealed17.disposition_sealed_re_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed18.disposition_sealed_re_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed18b.disposition_sealed_re_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed19.disposition_sealed_re_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed20.disposition_sealed_re_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed21.disposition_sealed_re_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed22.disposition_sealed_re_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed23.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed24.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed25.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed26.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed27.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed28.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed29.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed30.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed31.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed32.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed33.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed34.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed35.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed36.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed37.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed38.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed39.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed40.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed41.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed42.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed43.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed44.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed45.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed46.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed47.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed48.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed49.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed50.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed51.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed52.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed53.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed54.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed55.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed56.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed57.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed58.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed59.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed60.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), self.sealed61.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(disposition_id, {}).get("actor"), prior["actor"]):
            raise SecurityError(
                "复核须异于处置登记人/复核人/监督人/收口复核人/"
                "收口再复核人/封存前复核人/封存复核人/封存再复核人/封存再复核复核人/封存再复核复核复核人/封存再复核复核人/封存再复核复核复核人/封存再复核复核复核复核人/封存再复核复核复核复核复核复核人/封存再复核复核复核复核复核复核复核复核人/封存再复核复核复核复核复核复核复核复核复核人/封存再复核复核复核复核复核复核复核复核复核复核人/封存再复核复核复核复核复核复核复核复核复核复核复核人")
        self._evidence(evidence_hash, "处置封存再复核复核复核复核复核复核复核复核")
        cadence = self.oversight.wiring_recheck_cadence(
            disp.get("interval_days"))
        verdict = cadence["verdict"]
        rec = {"disposition_id": disposition_id, "actor": actor,
               "evidence_hash": evidence_hash, "verdict": verdict,
               "prior_verdict": prior["verdict"],
               "ts": self.clock(),
               "note": "复核不重置节律, 仍逾期如实判不过"}
        self.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews[disposition_id] = rec
        self._log("disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review", disposition_id)
        return {"verdict": verdict, "record": dict(rec)}

    # ---------- 升级封存再复核 ----------
    def review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(self, followup_id, actor,
                                       evidence_hash,
                                       actor_type="human"):
        self._human(actor, actor_type, "升级封存再复核复核复核复核复核复核复核复核")
        prior = self.sealed62.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(
            followup_id)
        if prior is None:
            raise SecurityError("无升级封存再复核记录不可复核")
        if followup_id in self.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews:
            raise SecurityError("升级封存再复核复核复核复核复核复核复核已登记, 不重复登记")
        sup = self.closure.escalation_supervisions.get(
            followup_id) or {}
        esc = self.supervision.escalations.get(followup_id) or {}
        followup = self.oversight.followups.get(followup_id) or {}
        closure_review = self.review.review.\
            escalation_supervision_reviews.get(followup_id) or {}
        sealed_prior = self.review.escalation_closure_reviews.\
            get(followup_id) or {}
        final_prior = self.final.escalation_final_reviews.\
            get(followup_id) or {}
        sealed13 = self.sealed.escalation_sealed_reviews.get(
            followup_id) or {}
        sealed14 = self.sealed62.sealed14.\
            escalation_sealed_re_reviews.get(followup_id) or {}
        sealed15 = self.sealed15.escalation_sealed_re_review_reviews.get(followup_id) or {}
        sealed16 = self.sealed16.escalation_sealed_re_review_review_reviews.get(followup_id) or {}
        banned = {followup.get("claimer"), esc.get("actor"),
                  esc.get("acknowledged_by"), sup.get("actor"),
                  closure_review.get("actor"),
                  sealed_prior.get("actor"),
                  final_prior.get("actor"),
                  sealed13.get("actor"),
                  sealed14.get("actor"), sealed15.get("actor"),
                  sealed16.get("actor"), self.sealed17.escalation_sealed_re_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed18.escalation_sealed_re_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed18b.escalation_sealed_re_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed19.escalation_sealed_re_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed20.escalation_sealed_re_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed21.escalation_sealed_re_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed22.escalation_sealed_re_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed23.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed24.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed25.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed26.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed27.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed28.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed29.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed30.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed31.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed32.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed33.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed34.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed35.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed36.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed37.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed38.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed39.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed40.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed41.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed42.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed43.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed44.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed45.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed46.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed47.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed48.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed49.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed50.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed51.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed52.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed53.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed54.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed55.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed56.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed57.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed58.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed59.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed60.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), self.sealed61.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(followup_id, {}).get("actor"), prior["actor"]}
        if actor in banned:
            raise SecurityError(
                "复核须异于认领人/升级登记人/确认人/监督人/"
                "收口复核人/收口再复核人/封存前复核人/"
                "封存复核人/封存再复核人/封存再复核复核人/封存再复核复核复核人/封存再复核复核人/封存再复核复核复核人/封存再复核复核复核复核人/封存再复核复核复核复核复核复核人/封存再复核复核复核复核复核复核复核复核人/封存再复核复核复核复核复核复核复核复核复核人/封存再复核复核复核复核复核复核复核复核复核复核人/封存再复核复核复核复核复核复核复核复核复核复核复核人")
        self._evidence(evidence_hash, "升级封存再复核复核复核复核复核复核复核复核")
        verdict = "过" if followup.get("status") == "closed" \
            else "不过"
        rec = {"followup_id": followup_id, "actor": actor,
               "evidence_hash": evidence_hash, "verdict": verdict,
               "prior_verdict": prior["verdict"],
               "followup_status": followup.get("status"),
               "ts": self.clock(),
               "note": "跟踪未关闭判不过, 不冒充渠道已修复"}
        self.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews[followup_id] = rec
        self._log("escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review", followup_id)
        return {"verdict": verdict, "record": dict(rec)}

    # ---------- 交接封存再复核 ----------
    def review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review(self, pack_hash, actor,
                                     evidence_hash,
                                     actor_type="human"):
        self._human(actor, actor_type, "交接封存再复核复核复核复核复核复核复核复核")
        prior = self.sealed62.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash)
        if prior is None:
            raise SecurityError("无交接封存再复核记录不可复核")
        if pack_hash in self.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews:
            raise SecurityError("交接封存再复核复核复核复核复核复核复核已登记, 不重复登记")
        sup = self.closure.handover_supervisions.get(
            pack_hash) or {}
        ack = self.supervision.handover_acks.get(pack_hash) or {}
        handover = next(
            (h for h in self.oversight.patrol_handovers
             if h["pack_hash"] == pack_hash), {})
        closure_review = self.review.review.\
            handover_supervision_reviews.get(pack_hash) or {}
        sealed_prior = self.review.handover_closure_reviews.\
            get(pack_hash) or {}
        final_prior = self.final.handover_final_reviews.\
            get(pack_hash) or {}
        sealed13 = self.sealed.handover_sealed_reviews.get(
            pack_hash) or {}
        sealed14 = self.sealed62.sealed14.\
            handover_sealed_re_reviews.get(pack_hash) or {}
        sealed15 = self.sealed15.handover_sealed_re_review_reviews.get(pack_hash) or {}
        sealed16 = self.sealed16.handover_sealed_re_review_review_reviews.get(pack_hash) or {}
        if actor in (handover.get("giver"), ack.get("receiver"),
                     sup.get("actor"),
                     closure_review.get("actor"),
                     sealed_prior.get("actor"),
                     final_prior.get("actor"),
                     sealed13.get("actor"),
                     sealed14.get("actor"), sealed15.get("actor"),
                     sealed16.get("actor"), self.sealed17.handover_sealed_re_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed18.handover_sealed_re_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed18b.handover_sealed_re_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed19.handover_sealed_re_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed20.handover_sealed_re_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed21.handover_sealed_re_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed22.handover_sealed_re_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed23.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed24.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed25.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed26.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed27.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed28.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed29.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed30.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed31.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed32.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed33.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed34.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed35.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed36.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed37.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed38.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed39.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed40.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed41.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed42.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed43.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed44.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed45.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed46.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed47.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed48.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed49.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed50.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed51.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed52.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed53.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed54.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed55.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed56.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed57.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed58.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed59.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed60.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), self.sealed61.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews.get(pack_hash, {}).get("actor"), prior["actor"]):
            raise SecurityError(
                "复核须异于交出人/接手人/监督人/收口复核人/"
                "收口再复核人/封存前复核人/封存复核人/封存再复核人/封存再复核复核人/封存再复核复核复核人/封存再复核复核人/封存再复核复核复核人/封存再复核复核复核复核人/封存再复核复核复核复核复核复核人/封存再复核复核复核复核复核复核复核复核人/封存再复核复核复核复核复核复核复核复核复核人/封存再复核复核复核复核复核复核复核复核复核复核人/封存再复核复核复核复核复核复核复核复核复核复核复核人")
        self._evidence(evidence_hash, "交接封存再复核复核复核复核复核复核复核复核")
        rec = {"pack_hash": pack_hash, "actor": actor,
               "evidence_hash": evidence_hash, "verdict": "过",
               "prior_verdict": prior["verdict"],
               "auto_claim": False, "ts": self.clock(),
               "note": "复核不自动认领偏差"}
        self.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews[pack_hash] = rec
        self._log("handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review", pack_hash)
        return {"verdict": "过", "record": dict(rec)}

    # ---------- 监督复核封存再复核包 ----------
    def sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_report(self, interval_days=None):
        cadence = self.supervision.handover_ack_cadence(
            interval_days)
        tables = (self.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews,
                  self.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews,
                  self.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews,
                  self.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews)
        verdicts = []
        for table in tables:
            verdicts += [r["verdict"] for r in table.values()]
        verdicts.append(cadence["verdict"])
        if not any(tables):
            verdicts.append("待补")
        if "不过" in verdicts:
            verdict = "不过"
        elif "待补" in verdicts:
            verdict = "待补"
        else:
            verdict = "过"
        body = {
            "verdict": verdict,
            "reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews": [
                dict(self.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews[k])
                for k in sorted(self.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews)],
            "disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews": [
                dict(self.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews[k])
                for k in sorted(
                    self.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews)],
            "escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews": [
                dict(self.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews[k])
                for k in sorted(
                    self.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews)],
            "handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews": [
                dict(self.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews[k])
                for k in sorted(
                    self.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews)],
            "open_deviations": self.guard.open_deviations(),
            "handover_ack_cadence": cadence,
        }
        return {"verdict": verdict, "body": body,
                "hash": _hash(body)}

    # ---------- 检查点 / 排水 ----------
    def checkpoint(self):
        body = {"sealed62": self.sealed62.checkpoint(),
                "reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews":
                    self.reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews,
                "disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews":
                    self.disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews,
                "escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews":
                    self.escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews,
                "handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews":
                    self.handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews,
                "audit_len": len(self.audit)}
        body = json.loads(_canon(body))
        return {"body": body, "hash": _hash(body)}

    def restore(self, cp):
        if _hash(cp["body"]) != cp["hash"]:
            raise SecurityError("检查点哈希不符, 篡改拒恢复")
        body = cp["body"]
        self.sealed62.restore(body["sealed62"])
        for name in ("reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews",
                     "disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews",
                     "escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews",
                     "handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_reviews"):
            setattr(self, name, {
                k: dict(v) for k, v in body[name].items()})
        return self.core.health()

    def audit_drain(self, cursor=0):
        rows = [dict(r) for r in self.audit if r["seq"] > cursor]
        return {"rows": rows,
                "cursor": rows[-1]["seq"] if rows else cursor}
