"""语义入层闸面两修 (batch67 逐线补位, 2026-12-20) — 修 batch64 两接缝。

承 batch64/semantic-ingest6.md 第五节修法规格, import batch51
SemanticIngest 真器官不重写管线, 只升闸面:
1. REGISTRY 每类 domain -> domains 列表; cn-health 登记
   [nhsa.gov.cn, gov.cn] (主源在前/对照在后), 其余八类单元素
   承现值。dims.entity 取主源域 (reg["domain"] 兼容键 = domains[0])。
2. 域名闸: host 命中登记列表任一才过; card_role=primary/无 role
   须命中首域, cross_check 须命中非首域, 串位拒; 未知 role 拒。
3. segment 闸: segment_required 类 segment 非字典/缺
   page_from/page_to/页码非正整数 (bool 不算)/page_to<page_from,
   一律 IngestError (不再 AttributeError 打穿 ingest_many 隔离);
   非 segment 类带了 segment 也验类型。
未采原文/未入层真卡, 合成文本只验闸面; 未部署未接生产总线。
"""
import copy
import sys
from pathlib import Path
from urllib.parse import urlparse

_BASE = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(_BASE / "batch51/semantic-ingest1"))

from semantic_ingest1 import (  # noqa: E402
    DOC_KINDS, MIN_TEXT_CHARS, REGISTRY as REGISTRY1, IngestError,
    SemanticIngest, _DATE, _SHA, _sha,
)

# domains 列表升版: cn-health 双域, 其余单元素承 batch51 现值
_EXTRA_DOMAINS = {"cn-health": ["gov.cn"]}
REGISTRY = {}
for _cid, _reg in REGISTRY1.items():
    _r = copy.deepcopy(_reg)
    _r["domains"] = [_reg["domain"]] + _EXTRA_DOMAINS.get(_cid, [])
    _r["domain"] = _r["domains"][0]  # 兼容键: dims.entity 取主源域
    REGISTRY[_cid] = _r

CARD_ROLES = ("primary", "cross_check", "segment")


def _host_matches(host, domain):
    return host == domain or host.endswith("." + domain)


class SemanticGateFix(SemanticIngest):
    """batch51 入层器官 + batch64 两接缝闸面修正。"""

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
        parsed = urlparse(m["url"])
        host = parsed.hostname or ""
        if parsed.scheme not in ("http", "https"):
            raise IngestError("url scheme must be http/https")
        role = m.get("card_role")
        if role is not None and role not in CARD_ROLES:
            raise IngestError(f"bad card_role: {role}")
        domains = reg["domains"]
        hit = [d for d in domains if _host_matches(host, d)]
        if not hit:
            raise IngestError(
                f"domain mismatch: {host} not in {domains}")
        # 最长域定归属: nhsa.gov.cn 本身是 gov.cn 子域,
        # 主源 host 会同时命中两域, 取最长者才不串位
        effective = max(hit, key=len)
        if role == "cross_check":
            if len(domains) < 2:
                raise IngestError(
                    f"{cid} has no cross-check domain registered")
            if effective == domains[0]:
                raise IngestError(
                    f"card_role cross_check must hit cross-check "
                    f"domain, not primary {domains[0]}: {host}")
        elif effective != domains[0]:
            raise IngestError(
                f"card_role {role or 'primary'} must hit primary "
                f"domain {domains[0]}: {host}")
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
        seg = m.get("segment")
        if reg.get("segment_required") or seg is not None:
            if not isinstance(seg, dict):
                raise IngestError(
                    "segment spec must be dict {page_from, page_to}, "
                    f"got {type(seg).__name__}; whole gazette refused")
            for k in ("page_from", "page_to"):
                v = seg.get(k)
                if isinstance(v, bool) or not isinstance(v, int) or v <= 0:
                    raise IngestError(
                        f"segment {k} must be positive int, got {v!r}")
            if seg["page_to"] < seg["page_from"]:
                raise IngestError("segment page_to < page_from")
        verdict = m.get("verdict", "待补")
        if verdict == "过" and not m.get("dual_route_evidence_hash"):
            raise IngestError("verdict 过 needs dual-route evidence; "
                              "official != true")
        return reg
