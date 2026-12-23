import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import semantic_cards2 as sc

DATA = json.loads((Path(__file__).parent / "cards2.json").read_text())
CARDS = DATA["cards"]


def test_six_cards_eu_pending():
    assert len(CARDS) == 6
    assert {c["class"] for c in CARDS} == {
        "cn-court", "us-housing", "cn-health", "us-sec", "long-cn", "long-en"}
    assert [p["class"] for p in DATA["pending"]] == ["eu-trade"]


def test_registry_mount_and_audit():
    for c in CARDS:
        assert c["registry_id"] in sc.sa.REG_IDS
        assert c["audit"]["verdict"] == "过"
        assert sc.audit_card(c)["admit"]


def test_long_en_ruling_labelled():
    c = next(x for x in CARDS if x["class"] == "long-en")
    assert c["registry_id"] == "semantic-legal"
    assert c["equivalence_pending"] is True
    assert "不冒充已裁定等价" in c["ruling"]


def test_no_bawei_impersonation():
    for c in CARDS:
        assert c["claims_bawei_verdict"] is False
        assert "非八维判定" in c["verdict_label"]
    bad = dict(CARDS[0], claims_bawei_verdict=True)
    assert not sc.audit_card(bad)["admit"]


def test_segments_and_hashes():
    for c in CARDS:
        assert c["chars"] >= 2000
        assert len(c["sha256"]) == 64
        assert sum(s["chars"] for s in c["segments"]) == c["chars"]
    long_cn = next(x for x in CARDS if x["class"] == "long-cn")
    assert len(long_cn["segments"]) > 100  # 公报切段不整塞


def test_search_over_cards():
    assert sc.sa.search(CARDS, "housing")
    assert sc.sa.search(CARDS, "医疗保障")


def test_short_text_rejected():
    try:
        sc.make_card2("eu-trade", "short", "u", "n", 5)
        raise AssertionError("should reject")
    except ValueError:
        pass
