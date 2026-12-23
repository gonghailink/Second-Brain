import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from notification_production_adapter import classify, run

def test_classify():
    assert classify({"level": "routine", "title": "x"}) == "routine"
    assert classify({"level": "normal", "title": "【心跳】在跑"}) == "routine"
    assert classify({"level": "urgent", "title": "卡点报告"}) == "blocker"
    assert classify({"level": "normal", "title": "保留域待批"}) == "reserved"
    assert classify({"level": "urgent", "title": "偏差"}) == "deviation"
    assert classify({"level": "normal", "title": "交付"}) == "milestone"

def test_live():
    r = run()
    assert r["letters_parsed"] == r["ledger_files"] > 0
    assert r["parse_errors"] == []
    assert sum(r["levels"].values()) == r["letters_parsed"]
    assert sum(r["outcomes"].values()) == r["letters_parsed"]
    assert r["outcomes"].get("notified", 0) == sum(r["inbox_unread"].values())
    assert r["denied"]["duplicate"] == "duplicate_suppressed"
    assert r["denied"]["external_email"] == "external_reserved_pending_approval"
    assert r["denied"]["mute_blocker"] == "critical_cannot_mute"
    assert r["denied"]["member_other"] == "member_self_only"
    assert r["denied"]["no_evidence"] == "evidence_required"
    assert r["denied"]["heartbeat"] == "silent_level_no_notify"

if __name__ == "__main__":
    test_classify(); test_live(); print("PASS 2/2")
