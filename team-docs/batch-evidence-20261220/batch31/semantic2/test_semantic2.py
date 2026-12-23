import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from semantic2 import SemanticIndex, Semantic2Error, decompose, tokenize

def card(cid, excerpt, verdict="过", freshness="fresh", **kw):
    d = {"card_id": cid, "excerpt": excerpt, "verdict": verdict,
         "freshness": freshness, "source": "src-" + cid, "orig_lang": "zh"}
    d.update(kw); return d

def build():
    return SemanticIndex([
        card("c1", "港口吞吐量同比增长, 集装箱量上升"),
        card("c2", "港口吞吐量数据待核实", verdict="待补", freshness="stale"),
        card("c3", "港口吞吐量旧闻已证伪", verdict="不过"),
        card("c4", "用电量与机械开工时长同步上升"),
        card("c5", "stablecoin supply rose this week", freshness="recent"),
    ])

def test_tokenize_cjk_bigram_and_latin():
    t = tokenize("港口吞吐 stablecoin 2026")
    assert "港口" in t and "stablecoin" in t and "2026" in t

def test_decompose_compound():
    assert len(decompose("港口吞吐怎样; 用电量怎样")) == 2
    assert decompose("单个问题") == ["单个问题"]

def test_search_ranks_relevant_first():
    hits = build().search("港口吞吐量")
    assert hits and hits[0]["card_id"] == "c1"

def test_rejected_excluded_by_default():
    ids = [h["card_id"] for h in build().search("港口吞吐量")]
    assert "c3" not in ids
    ids2 = [h["card_id"] for h in build().search("港口吞吐量", include_rejected=True)]
    assert "c3" in ids2

def test_pending_downweighted_and_labelled():
    hits = build().search("港口吞吐量")
    pend = [h for h in hits if h["card_id"] == "c2"]
    assert pend and pend[0]["verdict"] == "待补" and pend[0]["freshness"] == "stale"

def test_compound_query_fusion_covers_both():
    ids = [h["card_id"] for h in build().search("港口吞吐量; 用电量开工时长", top_k=5)]
    assert "c1" in ids and "c4" in ids

def test_answer_every_claim_cited():
    a = build().answer("港口吞吐量")
    assert a["claims"] and all(c["citation"] in a["text"] for c in a["claims"])
    assert a["citations"] == [c["citation"] for c in a["claims"]]

def test_no_evidence_refuses_not_fabricate():
    a = build().answer("火星殖民地人口")
    assert a["verdict"] == "待补" and a["claims"] == [] and "不编造" in a["text"]

def test_bad_card_and_empty_question_rejected():
    idx = SemanticIndex()
    for bad in ({"excerpt": "x", "verdict": "过"}, card("x", "y", verdict="也许")):
        try:
            idx.add(bad); assert False
        except Semantic2Error:
            pass
    try:
        build().search("  "); assert False
    except Semantic2Error:
        pass

def test_audit_and_lang_coord():
    idx = build()
    a = idx.answer("stablecoin supply", answer_lang="en")
    assert a["answer_lang"] == "en" and a["claims"][0]["citation"] == "c5"
    assert idx.audit and idx.audit[-1]["op"] == "search"
