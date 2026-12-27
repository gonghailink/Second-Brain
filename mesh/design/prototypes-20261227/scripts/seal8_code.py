#!/usr/bin/env python3
"""八变体新封: CMD459 派单, 候选冻结8变体诊断H22/32, 异席新封>=30题两文件,
同口径8变体全跑, 双闸分判。本席拟题不自判: 判分席==拟题席一律拒。
双闸: 闸一判分线(>=0.80), 闸二完整性(哈希对版/异席/先封后跑/同口径/缺答计miss)。
本地准备明标: 未部署, sellable=0, charging=false, 真数未翻, embedding DEGRADED
期间跑分只作本地准备不冒充生产语义分。"""
import hashlib, json, sys

PASS_LINE = 0.80
MIN_QUESTIONS = 30
VARIANT_COUNT = 8


def sha256_text(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def freeze_variants(variants):
    """候选冻结: 恰8变体, id唯一, 基因哈希冻结, 调参到封拒。"""
    if not variants or len(variants) != VARIANT_COUNT:
        return {"ok": False, "reason": f"need_exactly_{VARIANT_COUNT}_variants"}
    seen, frozen = set(), []
    for v in variants:
        vid = v.get("variant_id")
        if not vid or vid in seen:
            return {"ok": False, "reason": "duplicate_or_empty_variant"}
        seen.add(vid)
        if v.get("tuned_to_seal") or "sealed_answers" in (v.get("genome") or {}):
            return {"ok": False, "reason": "tuning_to_seal_forbidden"}
        genome = v.get("genome") or {}
        frozen.append({"variant_id": vid,
                       "genome_sha256": sha256_text(json.dumps(genome, sort_keys=True, ensure_ascii=False)),
                       "proposer_seat": v.get("proposer_seat", "liudi")})
    return {"ok": True, "frozen": frozen, "count": len(frozen),
            "freeze_sha256": sha256_text(json.dumps(frozen, sort_keys=True))}


def seal_package(questions, answers, proposer_seat="liudi"):
    """新封两文件准备: 题>=30, 题答同数, 哈希登记。只准备不判。"""
    if len(questions) < MIN_QUESTIONS:
        return {"ok": False, "reason": f"need_at_least_{MIN_QUESTIONS}_questions"}
    if len(questions) != len(answers):
        return {"ok": False, "reason": "question_answer_count_mismatch"}
    if len(set(questions)) != len(questions) or any(not q.strip() for q in questions):
        return {"ok": False, "reason": "duplicate_or_empty_question"}
    q_text = "\n".join(f"{i+1}. {q}" for i, q in enumerate(questions)) + "\n"
    a_text = json.dumps({"answers": answers}, ensure_ascii=False, indent=1) + "\n"
    return {"ok": True, "total": len(questions), "proposer_seat": proposer_seat,
            "questions_text": q_text, "answers_text": a_text,
            "questions_sha256": sha256_text(q_text),
            "answers_sha256": sha256_text(a_text),
            "pass_line": PASS_LINE, "judged": False}


def run_plan(frozen, seal):
    """同口径全跑计划: 8变体同一封题同一分母同一判定线, 缺一不跑。"""
    if not frozen.get("ok") or not seal.get("ok"):
        return {"ok": False, "reason": "freeze_or_seal_not_ready_fail_closed"}
    return {"ok": True, "same_caliber": True, "total": seal["total"],
            "pass_line": seal["pass_line"],
            "runs": [{"variant_id": f["variant_id"], "genome_sha256": f["genome_sha256"],
                      "questions_sha256": seal["questions_sha256"],
                      "answers_sha256": seal["answers_sha256"],
                      "missing_counts_miss": True} for f in frozen["frozen"]]}


def dual_gate_judge(run, hits, judge_seat, proposer_seat, seal_hash_ok,
                    sealed_before_run, tuned_to_seal=False):
    """双闸分判(异席执行): 闸二完整性先判, 不过整跑作废; 闸一判分线后判。
    本席不自判: judge==proposer 直接拒, 不产出分数。"""
    if judge_seat == proposer_seat:
        return {"ok": False, "reason": "same_seat_self_judge_forbidden", "judged": False}
    total = run.get("total") or 0
    gate2 = bool(seal_hash_ok and sealed_before_run and not tuned_to_seal
                 and total >= MIN_QUESTIONS and 0 <= hits <= total)
    if not gate2:
        return {"ok": True, "judged": True, "gate2_integrity": False,
                "gate1_score": None, "verdict": "作废", "reason": "integrity_gate_fail"}
    rate = hits / total
    return {"ok": True, "judged": True, "gate2_integrity": True,
            "gate1_score": rate, "hits": hits, "total": total,
            "verdict": "过" if rate >= PASS_LINE else "不过"}


def _selftest():
    checks = []
    def ck(name, cond): checks.append((name, bool(cond)))
    vs = [{"variant_id": f"v{i}", "genome": {"route": i}} for i in range(8)]
    fr = freeze_variants(vs)
    ck("freeze8_ok", fr["ok"] and fr["count"] == 8)
    ck("freeze7_reject", not freeze_variants(vs[:7])["ok"])
    ck("freeze_dup_reject", not freeze_variants(vs[:7] + [vs[0]])["ok"])
    bad = [dict(v) for v in vs]; bad[0] = {"variant_id": "v0", "genome": {}, "tuned_to_seal": True}
    ck("tuned_reject", not freeze_variants(bad)["ok"])
    qs = [f"新封题{i}" for i in range(32)]; ans = [f"答{i}" for i in range(32)]
    seal = seal_package(qs, ans)
    ck("seal32_ok", seal["ok"] and seal["total"] == 32 and not seal["judged"])
    ck("seal29_reject", not seal_package(qs[:29], ans[:29])["ok"])
    ck("seal_mismatch_reject", not seal_package(qs, ans[:31])["ok"])
    ck("seal_dup_reject", not seal_package(qs[:31] + [qs[0]], ans)["ok"])
    plan = run_plan(fr, seal)
    ck("plan8_same_caliber", plan["ok"] and len(plan["runs"]) == 8 and plan["same_caliber"]
       and len({r["questions_sha256"] for r in plan["runs"]}) == 1)
    ck("plan_fail_closed", not run_plan({"ok": False}, seal)["ok"])
    run = {"total": 32}
    ck("self_judge_reject", not dual_gate_judge(run, 32, "liudi", "liudi", True, True)["ok"])
    r = dual_gate_judge(run, 26, "deeprhys", "liudi", True, True)
    ck("gate_pass_26of32", r["gate2_integrity"] and r["verdict"] == "过")
    r = dual_gate_judge(run, 22, "deeprhys", "liudi", True, True)
    ck("gate_fail_22of32_H_diag", r["gate2_integrity"] and r["verdict"] == "不过")
    r = dual_gate_judge(run, 32, "deeprhys", "liudi", False, True)
    ck("hash_bad_void", not r["gate2_integrity"] and r["verdict"] == "作废")
    r = dual_gate_judge(run, 32, "deeprhys", "liudi", True, False)
    ck("not_sealed_first_void", r["verdict"] == "作废")
    r = dual_gate_judge(run, 32, "deeprhys", "liudi", True, True, tuned_to_seal=True)
    ck("tuned_void", r["verdict"] == "作废")
    passed = sum(1 for _, c in checks if c)
    for name, c in checks:
        print(("PASS " if c else "FAIL ") + name)
    print(f"selftest {passed}/{len(checks)} sellable=0 charging=false local_preparation=true")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    sys.exit(_selftest())
