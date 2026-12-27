#!/usr/bin/env python3
"""Gemini参谋长 organ (local prototype, sellable=0).
图纸行: Gemini参谋——只献策不拍板不施工不持钥匙; 通用/方法问题原话直问;
凭证/钱/私人安排/团队内部对话/八维引擎核心永不外送; mcp:advise 限速可配置。
"""
import sys

FORBIDDEN = ("credential", "password", "api_key", "money", "payment",
             "private_arrangement", "internal_dialogue", "bawei_core", "engine_core")
DEFAULT_LIMITS = {"per_hour": 6, "per_day": 20}  # config, not hard-coded law

class Advisor:
    def __init__(self, limits=None, switch_on=True):
        self.limits = dict(limits or DEFAULT_LIMITS)
        self.switch_on = switch_on
        self.hour_count = 0
        self.day_count = 0
        self.queue = []

    def ask(self, question, category="method", embellished=False):
        if not self.switch_on:
            return {"ok": False, "reason": "switch_off_fail_closed"}
        if category in FORBIDDEN:
            return {"ok": False, "reason": "forbidden_category_never_sent"}
        if embellished:
            return {"ok": False, "reason": "ask_original_words_no_embellishment"}
        if not question or not question.strip():
            return {"ok": False, "reason": "empty_question"}
        if self.hour_count >= self.limits["per_hour"] or self.day_count >= self.limits["per_day"]:
            self.queue.append(question)
            return {"ok": False, "reason": "rate_limited_queued", "queued": len(self.queue)}
        self.hour_count += 1; self.day_count += 1
        # advice only: never decision, never build, never key, visible to whole team
        return {"ok": True, "sent_original_words": question, "advice_only": True,
                "can_decide": False, "can_build": False, "holds_key": False,
                "visible_to_team": True, "sellable": 0, "charging": False}

def selftest():
    a = Advisor(); n = 0
    r = a.ask("怎样持续工作?"); assert r["ok"] and r["advice_only"] and not r["can_decide"]; n += 1
    assert not a.ask("x", category="credential")["ok"]; n += 1
    assert not a.ask("x", category="bawei_core")["ok"]; n += 1
    assert not a.ask("x", category="internal_dialogue")["ok"]; n += 1
    assert not a.ask("x", embellished=True)["ok"]; n += 1
    assert not Advisor(switch_on=False).ask("q")["ok"]; n += 1
    b = Advisor(limits={"per_hour": 2, "per_day": 20})
    b.ask("1"); b.ask("2"); r = b.ask("3")
    assert not r["ok"] and r["queued"] == 1; n += 1
    c = Advisor(limits={"per_hour": 99, "per_day": 1}); c.ask("1")
    assert not c.ask("2")["ok"]; n += 1
    r = Advisor().ask("方法问题")
    assert r["visible_to_team"] and not r["holds_key"] and r["sellable"] == 0; n += 1
    assert not Advisor().ask("  ")["ok"]; n += 1
    print(f"selftest {n}/{n}"); return 0

if __name__ == "__main__":
    sys.exit(selftest() if "--selftest" in sys.argv else 0)
