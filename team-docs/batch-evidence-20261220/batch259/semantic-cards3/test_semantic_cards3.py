import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import semantic_cards3 as sc

DATA = json.loads((Path(__file__).parent / "cards3.json").read_text())
EU = DATA["eu_card"]


def test_doors_waf_not_bypassed_cellar_legal():
    doors = {d["door"]: d for d in DATA["doors"]}
    assert doors["eurlex-eli-oj"]["status"] == 202
    assert doors["eurlex-eli-oj"]["waf_action"] == "challenge"
    assert doors["cellar-celex-xhtml"]["status"] == 200
    assert "publications.europa.eu/resource/cellar/" in EU["url"]


def test_eu_card_real_original():
    assert EU["class"] == "eu-trade" and EU["registry_id"] == "eu-sanctions"
    assert EU["chars"] > 300000 and len(EU["segments"]) > 100
    assert "Union Customs Code" in EU["excerpt"]
    assert EU["audit"]["verdict"] == "过"
    assert EU["claims_bawei_verdict"] is False
    assert "非八维判定" in EU["verdict_label"]


def test_corpus_8of9_to_9of9():
    assert len(DATA["corpus8_classes"]) == 8
    assert "eu-trade" not in DATA["corpus8_classes"]
    assert DATA["rerun_8of9"]["ok"] == 28
    assert DATA["rerun_9of9"]["ok"] == 32


def test_refusal_no_contamination():
    for r in (DATA["rerun_8of9"], DATA["rerun_9of9"]):
        assert r["contamination"] == []
        assert all(x["hits"] == [] for x in r["refusal"])


def test_rerun_live_matches_recorded():
    cards8 = sc.load_cards8()
    assert sc.rerun(cards8)["ok"] == 28
    assert sc.rerun(cards8 + [EU])["ok"] == 32


def test_not_claimed_blind_score():
    assert "不冒充盲分" in DATA["note"]
