"""数据语义一 (batch30 第2线, 2026-12-20) — 语义数据层第一片样机。

口径对齐已定版:
- 大脑是调度一切不是储存一切: 本层只产目录卡指针 (catalogue card),
  原文留货架/来源, 卡上带哈希可验真, 不复制原文进脑。
- 全语言分析: 国家 / 用户语言 / 原文语言三坐标分开登记, 永不互相推断;
  查询用原文词, 证据留原文, 回答用用户语言 (本片只登记坐标与原文证据)。
- 八维判定色 + 来源新鲜度必带 (驾驶舱线图定版): 每条记录必带
  verdict (过/不过/待补) 与 freshness, 缺一不入层。
- 数字带来源标签: 无 source 的数值拒绝入层 (无标签按幻觉)。
- 官方 != 真: source_kind 只登记不背书, 双路对照留给判定面,
  本片只标 official/community/user/derived 四类不预判真伪。
- 十七类类目正本表未对齐前用 cat01-cat17 占位 (承 batch13 口径),
  不编造类目名。
- 密钥值永不入层: secret-like 字段名/值形态拒绝, 只许指纹引用。

未部署未接生产总线; 真采集源/真语料/嵌入重排不在本片。
"""
import hashlib
import json
import re
import time

CATEGORIES_17 = [f"cat{i:02d}" for i in range(1, 18)]
VERDICTS = ("过", "不过", "待补")
SOURCE_KINDS = ("official", "community", "user", "derived")
# 语义核心八维 (语义引擎 core 8, 扩展维另批; 维名是槽位不是八维钥匙)
CORE_DIMS = ("topic", "entity", "time", "place",
             "quantity", "stance", "cause", "evidence")
_SECRET_NAME = re.compile(r"(key|token|secret|password|credential|passwd)", re.I)
_SECRET_VALUE = re.compile(r"(sk-[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{20,}|-----BEGIN)")


class SemanticError(ValueError):
    pass


def _check_no_secret(obj, path=""):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if _SECRET_NAME.search(str(k)) and not str(k).endswith("_fingerprint"):
                raise SemanticError(f"secret-like field rejected: {path}{k}")
            _check_no_secret(v, path + str(k) + ".")
    elif isinstance(obj, (list, tuple)):
        for i, v in enumerate(obj):
            _check_no_secret(v, f"{path}{i}.")
    elif isinstance(obj, str) and _SECRET_VALUE.search(obj):
        raise SemanticError(f"secret-like value rejected at {path}")


def content_hash(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def freshness_label(fetched_at, now=None):
    """新鲜度徽标: <=1h fresh / <=24h recent / <=7d stale / 更久 expired。
    fetched_at 缺失 -> unknown (不编造新鲜度)。"""
    if fetched_at is None:
        return "unknown"
    now = time.time() if now is None else now
    age = now - fetched_at
    if age < 0:
        raise SemanticError("fetched_at in future")
    if age <= 3600:
        return "fresh"
    if age <= 86400:
        return "recent"
    if age <= 7 * 86400:
        return "stale"
    return "expired"


class SemanticLayer:
    """内存语义层: 入层校验 -> 目录卡 -> 按维/类目/语言坐标查询。"""

    def __init__(self):
        self.cards = {}       # card_id -> catalogue card (无原文全文)
        self._by_hash = {}    # content_hash -> card_id (去重)
        self.audit = []

    def _log(self, actor, action, target, outcome="ok", detail=""):
        self.audit.append({"actor": actor, "action": action,
                           "target": target, "outcome": outcome,
                           "detail": detail})

    def ingest(self, record, actor="collector", now=None):
        """record 必填: text(原文证据)/source/source_kind/category/
        country/user_lang/original_lang/verdict; 可选 fetched_at/dims/
        numbers[{value,source}]。返回目录卡; 同原文哈希幂等返回旧卡。"""
        _check_no_secret(record)
        for f in ("text", "source", "source_kind", "category",
                  "country", "user_lang", "original_lang", "verdict"):
            if not record.get(f):
                raise SemanticError(f"missing field: {f}")
        if record["source_kind"] not in SOURCE_KINDS:
            raise SemanticError(f"bad source_kind: {record['source_kind']}")
        if record["category"] not in CATEGORIES_17:
            raise SemanticError(f"bad category: {record['category']}")
        if record["verdict"] not in VERDICTS:
            raise SemanticError(f"bad verdict: {record['verdict']}")
        dims = record.get("dims") or {}
        bad = set(dims) - set(CORE_DIMS)
        if bad:
            raise SemanticError(f"unknown dims: {sorted(bad)}")
        for n in record.get("numbers") or []:
            if not n.get("source"):
                raise SemanticError("number without source tag rejected")
            if not isinstance(n.get("value"), (int, float)):
                raise SemanticError("number value must be numeric")
        h = content_hash(record["text"])
        if h in self._by_hash:
            card = self.cards[self._by_hash[h]]
            self._log(actor, "ingest_duplicate", card["card_id"],
                      detail="idempotent")
            return card
        card = {
            "card_id": "sem-" + h[:12],
            "content_hash": h,
            "excerpt": record["text"][:120],   # 证据摘录, 全文留货架
            "source": record["source"],
            "source_kind": record["source_kind"],
            "category": record["category"],
            # 三坐标分开登记, 不互相推断
            "country": record["country"],
            "user_lang": record["user_lang"],
            "original_lang": record["original_lang"],
            "verdict": record["verdict"],
            "freshness": freshness_label(record.get("fetched_at"), now),
            "fetched_at": record.get("fetched_at"),
            "dims": {d: dims.get(d) for d in CORE_DIMS},
            "dims_filled": sum(1 for d in CORE_DIMS if dims.get(d)),
            "numbers": record.get("numbers") or [],
            "shelf_pointer": record.get("shelf_pointer", ""),
        }
        self.cards[card["card_id"]] = card
        self._by_hash[h] = card["card_id"]
        self._log(actor, "ingest", card["card_id"],
                  detail=f"{card['category']}/{card['verdict']}/"
                         f"{card['freshness']}")
        return card

    def query(self, category=None, verdict=None, original_lang=None,
              country=None, dim=None, dim_value=None, freshness=None):
        """按类目/判定/语言坐标/维度槽位过滤; 无条件返回全部卡。"""
        out = []
        for c in self.cards.values():
            if category and c["category"] != category:
                continue
            if verdict and c["verdict"] != verdict:
                continue
            if original_lang and c["original_lang"] != original_lang:
                continue
            if country and c["country"] != country:
                continue
            if freshness and c["freshness"] != freshness:
                continue
            if dim:
                if dim not in CORE_DIMS:
                    raise SemanticError(f"unknown dim: {dim}")
                if not c["dims"].get(dim):
                    continue
                if dim_value and c["dims"][dim] != dim_value:
                    continue
            out.append(c)
        return out

    def verify(self, card_id, text):
        """拿原文验目录卡哈希: 货架原文被改即检出。"""
        card = self.cards.get(card_id)
        if card is None:
            raise SemanticError(f"unknown card: {card_id}")
        return content_hash(text) == card["content_hash"]

    def stats(self):
        by_verdict = {v: 0 for v in VERDICTS}
        by_fresh = {}
        for c in self.cards.values():
            by_verdict[c["verdict"]] += 1
            by_fresh[c["freshness"]] = by_fresh.get(c["freshness"], 0) + 1
        return {"cards": len(self.cards), "by_verdict": by_verdict,
                "by_freshness": by_fresh,
                "dims_avg_filled": round(
                    sum(c["dims_filled"] for c in self.cards.values())
                    / len(self.cards), 2) if self.cards else 0}
