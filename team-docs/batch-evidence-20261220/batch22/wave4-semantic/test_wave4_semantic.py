import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wave4_semantic import (  # noqa: E402
    ActivityManager, GroundingQueue, Ontology, VoiceSession,
    aggregate_deidentified, check_citation, compile_components,
    decompose_query, morning_rundown, route_task, transcribe,
)

SRC = {"s1": "D1 reads yesterday 4052347 of 5000000 limit",
       "s2": "cockpit twelve charts line bar donut scatter"}


def test_citation_pass():
    assert check_citation("D1 reads 4052347 limit", SRC)["verdict"] == "过"


def test_citation_no_source_pending():
    assert check_citation("anything", {})["verdict"] == "待补"


def test_citation_unsupported_fails():
    assert check_citation("quantum banana spaceship zebra", SRC)["verdict"] == "不过"


def test_decompose_and_grounding_queue_resume():
    assert len(decompose_query("查D1读数;查驾驶舱图")) == 2
    q = GroundingQueue()
    q.submit("D1 reads limit; unknown zebra topic xyz")
    done = q.run(SRC)
    assert done[0]["verdict"] == "过" and done[1]["verdict"] == "不过"
    assert q.pending == []


def test_ontology_certify_gate_and_card():
    o = Ontology().learn(["brain cockpit chart", "brain semantic chart"])
    assert o.catalogue_card()["verdict"] == "待补"  # 未认证不出卡
    o.certify("expert-1")
    card = o.catalogue_card()
    assert card["certified"] and "brain" in card["terms"] and card["hash"]


def test_ontology_export_import_roundtrip():
    o = Ontology().learn(["alpha beta", "alpha gamma"])
    o2 = Ontology.import_(o.export())
    assert o2.terms == o.terms and o2.edges == o.edges
    assert o2.certified is False  # 导入后须再认证


def test_route_sensitive_never_cloud():
    assert route_task({"sensitive": True, "size": 99999}) == "local"
    assert route_task({"size": 99999}) == "cloud"
    assert route_task({"size": 10}) == "local"


def test_transcribe_diarize_and_glossary():
    segs = [{"speaker": "A", "start": 0, "end": 1, "text": "看八为"},
             {"speaker": "A", "start": 1, "end": 2, "text": "判定"},
             {"speaker": "B", "start": 2, "end": 3, "text": "好"}]
    out = transcribe(segs, {"八为": "八维"})
    assert len(out) == 2 and out[0]["text"] == "看八维判定" and out[0]["end"] == 2


def test_full_duplex_barge_in():
    v = VoiceSession()
    v.speak("正在汇报")
    assert v.listening and v.speaking  # 同时听说
    v.barge_in("停一下")
    assert ("interrupted", None) in v.events and not v.speaking
    v.narrate_tool("d1_usage")
    assert ("tool", "d1_usage") in v.events


def test_activity_hangup_continues_and_notifies():
    m = ActivityManager()
    aid = m.start("查账", ["拉数", "对账"])
    m.advance(aid)
    m.hangup(aid)
    assert m.advance(aid) == (2, 2)
    assert m.notifications == [aid]


def test_morning_rundown_privacy():
    items = [{"title": "CI红", "priority": 9, "source": "ci"},
             {"title": "日程冲突", "priority": 5, "conflict": True, "source": "cal"},
             {"title": "私密邮件", "priority": 9, "source": "mail"}]
    r = morning_rundown(items, privacy_off=["mail"])
    assert r["priorities"] == ["CI红"] and r["conflicts"] == ["日程冲突"]
    assert r["hidden_by_privacy"] == 1 and r["inbox"] == 2


def test_aggregate_min_cohort_suppress():
    recs = [{"category": "cat01", "value": 1.0}] * 49 + \
           [{"category": "cat02", "value": 2.0}] * 50
    out = aggregate_deidentified(recs)
    assert out["cat01"]["verdict"] == "抑制"
    assert out["cat02"] == {"verdict": "发布", "n": 50, "mean": 2.0}


def test_components_whitelist_compile():
    tree = compile_components([{"type": "chart", "props": {"kind": "line"}},
                               {"type": "badge", "props": {"text": "过"}}])
    assert tree["count"] == 2


def test_components_reject_script_and_unknown():
    for bad in ([{"type": "chart", "script": "alert(1)"}],
                [{"type": "iframe"}]):
        try:
            compile_components(bad)
            raise AssertionError("should reject")
        except ValueError:
            pass


if __name__ == "__main__":
    fns = [v for k, v in sorted(globals().items()) if k.startswith("test_")]
    for fn in fns:
        fn()
        print("ok", fn.__name__)
    print(f"{len(fns)}/{len(fns)} passed")
