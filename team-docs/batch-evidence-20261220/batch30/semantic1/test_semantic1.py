"""数据语义一测试 (batch30 第2线)。python3 test_semantic1.py"""
import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from semantic1 import SemanticLayer, SemanticError, freshness_label

NOW = 1_800_000_000

def rec(**kw):
    r = {"text": "港口吞吐量同比上升, 原文证据保留。",
         "source": "official-release-2026-12", "source_kind": "official",
         "category": "cat03", "country": "CN", "user_lang": "zh-CN",
         "original_lang": "zh-CN", "verdict": "待补",
         "fetched_at": NOW - 600,
         "dims": {"topic": "港口", "quantity": "吞吐量"},
         "numbers": [{"value": 12.5, "source": "official-release-2026-12"}],
         "shelf_pointer": "aladdin-data/shelf/x.md"}
    r.update(kw); return r

def expect_err(fn, label):
    try:
        fn()
    except SemanticError:
        return
    raise AssertionError(f"should reject: {label}")

def main():
    n = 0
    L = SemanticLayer()
    # 1 入层产目录卡: 判定色/新鲜度/三坐标/八维槽位齐
    c = L.ingest(rec(), now=NOW); n += 1
    assert c["verdict"] == "待补" and c["freshness"] == "fresh"
    assert (c["country"], c["user_lang"], c["original_lang"]) == ("CN", "zh-CN", "zh-CN")
    assert c["dims_filled"] == 2 and len(c["dims"]) == 8
    assert "text" not in c and c["excerpt"]  # 目录卡不存全文
    # 2 幂等去重: 同原文再入返回旧卡, 卡数不增
    c2 = L.ingest(rec(), now=NOW); n += 1
    assert c2["card_id"] == c["card_id"] and len(L.cards) == 1
    # 3 三坐标不推断: 原文英文/用户中文/国家US 各登记各的
    c3 = L.ingest(rec(text="Port throughput rose.", country="US",
                      original_lang="en", verdict="过",
                      fetched_at=NOW - 90000), now=NOW); n += 1
    assert c3["original_lang"] == "en" and c3["user_lang"] == "zh-CN"
    assert c3["freshness"] == "stale"
    # 4 缺字段/坏枚举拒绝
    for kw, label in [({"source": ""}, "no source"),
                      ({"source_kind": "rumor"}, "bad kind"),
                      ({"category": "港口"}, "invented category"),
                      ({"verdict": "大概对"}, "bad verdict"),
                      ({"dims": {"mood": "x"}}, "unknown dim")]:
        expect_err(lambda kw=kw: L.ingest(rec(text="t"+label, **kw), now=NOW), label)
    n += 1
    # 5 无来源标签数字拒绝 (无标签按幻觉)
    expect_err(lambda: L.ingest(rec(text="n1", numbers=[{"value": 99}]), now=NOW),
               "untagged number"); n += 1
    # 6 密钥值/字段拒绝, 指纹引用放行
    expect_err(lambda: L.ingest(rec(text="k1", api_key="x"), now=NOW), "key field")
    expect_err(lambda: L.ingest(rec(text="sk-" + "a" * 20), now=NOW), "key value")
    L.ingest(rec(text="fp ok", key_fingerprint="fp-123"), now=NOW); n += 1
    # 7 新鲜度四档 + unknown 不编造 + 未来时间拒绝
    assert freshness_label(NOW - 60, NOW) == "fresh"
    assert freshness_label(NOW - 7200, NOW) == "recent"
    assert freshness_label(NOW - 3 * 86400, NOW) == "stale"
    assert freshness_label(NOW - 30 * 86400, NOW) == "expired"
    assert freshness_label(None, NOW) == "unknown"
    expect_err(lambda: freshness_label(NOW + 60, NOW), "future"); n += 1
    # 8 查询: 类目/判定/原文语言/维度槽位过滤
    assert len(L.query(category="cat03")) == 3
    assert len(L.query(verdict="过")) == 1
    assert len(L.query(original_lang="en")) == 1
    assert len(L.query(dim="topic", dim_value="港口")) == 3
    assert len(L.query(dim="cause")) == 0
    expect_err(lambda: L.query(dim="mood"), "bad dim query"); n += 1
    # 9 哈希验真: 原文对得上过, 篡改检出
    assert L.verify(c["card_id"], rec()["text"]) is True
    assert L.verify(c["card_id"], rec()["text"] + "改") is False; n += 1
    # 10 统计与审计
    s = L.stats(); n += 1
    assert s["cards"] == 3 and s["by_verdict"]["过"] == 1
    assert any(a["action"] == "ingest_duplicate" for a in L.audit)
    print(f"semantic1 tests {n}/{n} passed; stats={s}")

if __name__ == "__main__":
    main()
