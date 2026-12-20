"""语义入层一 (batch51 第2线, 2026-12-20) — 已核官方源入层管线样机。

承 batch44/46/47/49 语义真数一至四: 9 类官方源已核 8/9
(long-en FAR 语义等价/原词未齐待指挥官裁), 真卡 0 —— 已核未入层。
本片补入层这一段, import semantic5 四层管线真器官不重写:
- 登记表: 9 类状态/辖区/原文语言/期望域名承真数四对账表,
  深链只登记一手实核过的两条 (long-cn/long-en), 其余不编造 URL,
  manifest 由采集席带真 URL 来, 本层只验域名与字段齐备。
- manifest 五字段闸: url/辖区/原文语言/核对日期/sha256 必备,
  sha256 须与货架原文实算全等, 对不上拒入 (防摘录充语料)。
- mention-only / 过短文本拒绝; 说明面与法规原文分卡 (doc_kind 必填)。
- long-cn 整期公报须带切段规格 (页码), 不整期塞入。
- long-en 未裁前拒入; 裁定须真人 + 证据哈希, AI 裁定拒绝。
- 官方 != 真: 入层判定默认待补, 判过须带双路对照证据哈希。
- 目录卡指针 only: 全文留货架, 卡上 excerpt+哈希+shelf_pointer。
- 三坐标分开登记不推断; 十七类 cat01-17 占位不编类名。
- 覆盖面诚实: 入层类数/真卡数/盲测就绪判定, 不齐判待补不出分数。
未部署未接生产总线; 真原文采集存货架不在本片 (文本由调用方供)。
"""
import hashlib
import json
import re
import sys
import time
from pathlib import Path
from urllib.parse import urlparse

_BASE = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(_BASE / "batch37/semantic5"))

from semantic5 import SemanticPipeline  # noqa: E402

# 承 batch49 真数四对账表; domain 为期望域名后缀, 深链不编造
REGISTRY = {
    "cn-tax":     {"status": "verified", "doc_kind": "statute",
                   "country": "CN", "original_lang": "zh",
                   "domain": "chinatax.gov.cn", "basis": "batch44"},
    "us-labor":   {"status": "verified", "doc_kind": "guidance",
                   "country": "US", "original_lang": "en",
                   "domain": "dol.gov", "basis": "batch44"},
    "cn-court":   {"status": "verified", "doc_kind": "statute",
                   "country": "CN", "original_lang": "zh",
                   "domain": "court.gov.cn", "basis": "batch46"},
    "us-housing": {"status": "verified", "doc_kind": "guidance",
                   "country": "US", "original_lang": "en",
                   "domain": "hud.gov", "basis": "batch46"},
    "cn-health":  {"status": "verified", "doc_kind": "regulation",
                   "country": "CN", "original_lang": "zh",
                   "domain": "nhsa.gov.cn", "basis": "batch47"},
    "us-sec":     {"status": "verified", "doc_kind": "filing_index",
                   "country": "US", "original_lang": "en",
                   "domain": "sec.gov", "basis": "batch47"},
    "eu-trade":   {"status": "verified", "doc_kind": "regulation",
                   "country": "EU", "original_lang": "en",
                   "domain": "eur-lex.europa.eu", "basis": "batch47"},
    "long-cn":    {"status": "verified", "doc_kind": "statute",
                   "country": "CN", "original_lang": "zh",
                   "domain": "npc.gov.cn", "basis": "batch49",
                   "segment_required": True},
    "long-en":    {"status": "pending_ruling", "doc_kind": "contract_terms",
                   "country": "US", "original_lang": "en",
                   "domain": "acquisition.gov", "basis": "batch49",
                   "note": "FAR 52.212-4 语义等价/原词未齐, 待指挥官裁口径"},
}
DOC_KINDS = ("statute", "regulation", "guidance", "filing_index",
             "contract_terms")
MIN_TEXT_CHARS = 200
_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
_SHA = re.compile(r"^[0-9a-f]{64}$")


class IngestError(ValueError):
    pass


def _sha(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


class SemanticIngest:
    """manifest 闸 -> semantic5 管线入层+入索引 -> 覆盖对账。"""

    def __init__(self, pipeline=None):
        self.pipe = pipeline or SemanticPipeline()
        self.manifests = {}   # (class_id, sha256) -> manifest 登记
        self.rulings = {}     # class_id -> 裁定登记
        self.audit = []
        self._cursor = 0

    def _log(self, op, target, outcome="ok", detail=""):
        self.audit.append({"op": op, "target": target,
                           "outcome": outcome, "detail": detail,
                           "at": time.time()})

    # ---- long-en 口径裁定 (真人面) ----
    def rule_pending(self, class_id, decision, actor, actor_kind,
                     evidence_hash):
        reg = REGISTRY.get(class_id)
        if reg is None or reg["status"] != "pending_ruling":
            raise IngestError(f"not pending ruling: {class_id}")
        if actor_kind != "human":
            raise IngestError("ruling must be human, AI ruling rejected")
        if decision not in ("semantic_equiv", "require_original_terms"):
            raise IngestError(f"bad decision: {decision}")
        if not evidence_hash or not _SHA.match(str(evidence_hash)):
            raise IngestError("ruling needs evidence sha256")
        self.rulings[class_id] = {"decision": decision, "actor": actor,
                                  "evidence_hash": evidence_hash}
        self._log("rule", class_id, detail=decision)
        return dict(self.rulings[class_id])

    def _admissible(self, class_id):
        reg = REGISTRY[class_id]
        if reg["status"] == "verified":
            return True
        r = self.rulings.get(class_id)
        return bool(r and r["decision"] == "semantic_equiv")

    # ---- manifest 校验 ----
    def validate_manifest(self, manifest, text):
        m = manifest or {}
        cid = m.get("class_id")
        if cid not in REGISTRY:
            raise IngestError(f"unknown class: {cid}")
        reg = REGISTRY[cid]
        if not self._admissible(cid):
            raise IngestError(f"{cid} pending ruling, ingest refused")
        for f in ("url", "country", "original_lang", "user_lang",
                  "checked_date", "sha256", "shelf_pointer",
                  "category", "doc_kind"):
            if not m.get(f):
                raise IngestError(f"manifest missing field: {f}")
        host = urlparse(m["url"]).hostname or ""
        if urlparse(m["url"]).scheme not in ("http", "https"):
            raise IngestError("url scheme must be http/https")
        if not (host == reg["domain"] or host.endswith("." + reg["domain"])):
            raise IngestError(f"domain mismatch: {host} != {reg['domain']}")
        if m["country"] != reg["country"]:
            raise IngestError("country mismatch with registry")
        if m["original_lang"] != reg["original_lang"]:
            raise IngestError("original_lang mismatch with registry")
        if m["doc_kind"] not in DOC_KINDS:
            raise IngestError(f"bad doc_kind: {m['doc_kind']}")
        if m["doc_kind"] != reg["doc_kind"]:
            raise IngestError("doc_kind mismatch: 说明面与原文分卡, "
                              "不许冒充")
        if not _DATE.match(str(m["checked_date"])):
            raise IngestError("checked_date must be YYYY-MM-DD")
        if m.get("mention_only"):
            raise IngestError("mention-only rejected, not corpus")
        if not isinstance(text, str) or len(text) < MIN_TEXT_CHARS:
            raise IngestError(f"text too short (<{MIN_TEXT_CHARS} chars), "
                              "excerpt is not corpus")
        if not _SHA.match(str(m["sha256"])):
            raise IngestError("sha256 malformed")
        if _sha(text) != m["sha256"]:
            raise IngestError("sha256 mismatch with shelf text")
        if reg.get("segment_required"):
            seg = m.get("segment") or {}
            if not (seg.get("page_from") and seg.get("page_to")):
                raise IngestError("segment spec (page_from/page_to) "
                                  "required, whole gazette refused")
        verdict = m.get("verdict", "待补")
        if verdict == "过" and not m.get("dual_route_evidence_hash"):
            raise IngestError("verdict 过 needs dual-route evidence; "
                              "official != true")
        return reg

    # ---- 入层 ----
    def ingest(self, manifest, text, actor="collector", now=None):
        reg = self.validate_manifest(manifest, text)
        m = manifest
        key = (m["class_id"], m["sha256"])
        record = {
            "text": text,
            "source": m["url"],
            "source_kind": "official",
            "category": m["category"],
            "country": m["country"],
            "user_lang": m["user_lang"],
            "original_lang": m["original_lang"],
            "verdict": m.get("verdict", "待补"),
            "fetched_at": m.get("fetched_at"),
            "shelf_pointer": m["shelf_pointer"],
            "dims": {"topic": m["class_id"],
                     "entity": reg["domain"],
                     "evidence": m["doc_kind"]},
            "numbers": m.get("numbers") or [],
        }
        before = len(self.pipe.layer.cards)
        card = self.pipe.ingest(record, actor=actor, now=now)
        dup = len(self.pipe.layer.cards) == before
        if key not in self.manifests:
            self.manifests[key] = {**{k: m.get(k) for k in
                                      ("class_id", "url", "country",
                                       "original_lang", "user_lang",
                                       "checked_date", "sha256",
                                       "shelf_pointer", "category",
                                       "doc_kind", "segment")},
                                   "card_id": card["card_id"],
                                   "basis": reg["basis"]}
        self._log("ingest_duplicate" if dup else "ingest",
                  m["class_id"], detail=card["card_id"])
        return {"card": card, "duplicate": dup,
                "manifest": self.manifests[key]}

    def ingest_many(self, items, actor="collector", now=None):
        """逐条隔离: 一条坏不拖整批。items=[(manifest, text), ...]"""
        ok, bad = [], []
        for i, (m, text) in enumerate(items):
            try:
                ok.append(self.ingest(m, text, actor=actor,
                                      now=now)["card"]["card_id"])
            except (IngestError, ValueError) as e:
                bad.append({"index": i, "class_id": (m or {}).get("class_id"),
                            "error": str(e)})
        return {"ok": ok, "bad": bad}

    # ---- 覆盖对账 / 盲测就绪 ----
    def coverage(self):
        ingested = sorted({cid for cid, _ in self.manifests})
        verified = sorted(c for c, r in REGISTRY.items()
                          if r["status"] == "verified")
        pending = sorted(c for c in REGISTRY if c not in ingested)
        ready = len(ingested) == len(REGISTRY)
        return {"classes_total": len(REGISTRY),
                "verified": len(verified),
                "ingested_classes": ingested,
                "pending_classes": pending,
                "real_cards": len(self.pipe.layer.cards),
                "blind_ready": ready,
                "verdict": "过" if ready else "待补",
                "note": "9 类齐才出盲测分数" if not ready else "可跑盲测"}

    # ---- 检查点 / 排水 ----
    def checkpoint(self):
        snap = {"pipe": self.pipe.checkpoint(),
                "manifests": [dict(v) for v in self.manifests.values()],
                "rulings": self.rulings, "audit": self.audit}
        body = json.dumps(snap, ensure_ascii=False, sort_keys=True)
        return {"sha256": _sha(body), "body": body}

    @classmethod
    def restore(cls, pack):
        body = (pack or {}).get("body", "")
        if _sha(body) != (pack or {}).get("sha256"):
            raise IngestError("checkpoint hash mismatch; refuse restore")
        snap = json.loads(body)
        obj = cls(pipeline=SemanticPipeline.restore(snap["pipe"]))
        for m in snap["manifests"]:
            obj.manifests[(m["class_id"], m["sha256"])] = m
        obj.rulings = snap["rulings"]
        obj.audit = snap["audit"]
        obj._log("restore", f"manifests={len(obj.manifests)}")
        return obj

    def audit_drain(self):
        rows = [{"event_id": f"semantic-ingest1:{i}", **a}
                for i, a in enumerate(self.audit[self._cursor:],
                                      start=self._cursor)]
        self._cursor = len(self.audit)
        return rows
