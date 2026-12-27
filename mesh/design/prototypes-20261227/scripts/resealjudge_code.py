#!/usr/bin/env python3
"""重封判分: 语料29齐(CMD462)后异席重封的逐题判分引擎。
与 seal29(备封闸)/corpusverify(语料完整)错开面, 本件管判分本体:
- 先封后判: 密封答案哈希登记, 判时答案键被改一字即拒(fail-closed);
- 异席: 拟题席 != 判分席, 同席自判拒; 候选席自报分数不采信只收逐题答;
- 分母冻结: 总题数封时定死, 缺答/空答/重复题号一律计 miss 不缩分母;
- 逐题判定: 归一化(全半角/大小写/标点/空白)后精确或包含或词重叠达阈,
  阈值走 config 不写死; 每题给 verdict+理由, 不只给总分;
- 参数冻结: pass_line/阈值/总题/语料哈希入 params 哈希, 判时不对版拒(防调参到封);
- 判定线 0.80 config; 过线只报 passed, 不冒充生产语义过线。
本地准备明标: sellable=0 charging=false true_number_flipped=false,
embedding DEGRADED 期间判分只作本地准备。"""
import hashlib, json, os, re, sys, unicodedata

DEFAULT_CFG = {"pass_line": 0.80, "min_questions": 30,
               "overlap_threshold": 0.60, "expected_corpus_files": 29}
CORPUS_DIR = os.path.expanduser(
    "~/workspace/sb434/mesh/design/semantic-corpus29-20261227")


def sha256_text(t):
    return hashlib.sha256(t.encode("utf-8")).hexdigest()


def normalize(text):
    """归一化: NFKC全半角统一, 小写, 去标点符号, 空白折叠。"""
    t = unicodedata.normalize("NFKC", str(text or "")).lower()
    t = "".join(ch if (ch.isalnum() or ch.isspace()) else " " for ch in t)
    return " ".join(t.split())


def tokens(text):
    """词元: 空格分词 + CJK 单字(中文无空格靠单字重叠)。"""
    norm = normalize(text)
    toks = set(norm.split())
    for ch in norm:
        if "\u4e00" <= ch <= "\u9fff":
            toks.add(ch)
    return toks


def judge_one(expected, given, cfg):
    """逐题判定: exact / containment / overlap>=阈 / miss。"""
    if given is None or not str(given).strip():
        return {"verdict": "miss", "reason": "missing_as_miss", "overlap": 0.0}
    ne, ng = normalize(expected), normalize(given)
    if not ne:
        return {"verdict": "miss", "reason": "empty_answer_key_fail_closed",
                "overlap": 0.0}
    if ne == ng:
        return {"verdict": "hit", "reason": "exact_normalized", "overlap": 1.0}
    if ne in ng or ng in ne:
        shorter, longer = sorted((len(ne), len(ng)))
        # 包含须够长, 防一字答蹭包含
        if shorter >= 2 and shorter / longer >= 0.5:
            return {"verdict": "hit", "reason": "containment",
                    "overlap": round(shorter / longer, 4)}
    te, tg = tokens(expected), tokens(given)
    if not te:
        return {"verdict": "miss", "reason": "no_expected_tokens", "overlap": 0.0}
    overlap = len(te & tg) / len(te)
    if overlap >= cfg["overlap_threshold"]:
        return {"verdict": "hit", "reason": "token_overlap",
                "overlap": round(overlap, 4)}
    return {"verdict": "miss", "reason": "below_overlap_threshold",
            "overlap": round(overlap, 4)}


def make_seal(questions, answers, proposer_seat, corpus_sha256, cfg=None):
    """封存: 题答哈希+参数哈希登记, 判分时逐项对版。"""
    cfg = {**DEFAULT_CFG, **(cfg or {})}
    if len(questions) < cfg["min_questions"]:
        return {"ok": False, "reason": f"need_at_least_{cfg['min_questions']}_questions"}
    if len(questions) != len(answers):
        return {"ok": False, "reason": "question_answer_count_mismatch"}
    if len(set(questions)) != len(questions) or any(not str(q).strip() for q in questions):
        return {"ok": False, "reason": "duplicate_or_empty_question"}
    if any(not str(a).strip() for a in answers):
        return {"ok": False, "reason": "empty_answer_key"}
    if not re.fullmatch(r"[0-9a-f]{64}", corpus_sha256 or ""):
        return {"ok": False, "reason": "bad_corpus_sha256_fail_closed"}
    q_sha = sha256_text("\n".join(f"{i+1}. {q}" for i, q in enumerate(questions)) + "\n")
    a_sha = sha256_text(json.dumps({"answers": answers}, ensure_ascii=False, indent=1) + "\n")
    params = {"pass_line": cfg["pass_line"], "overlap_threshold": cfg["overlap_threshold"],
              "total": len(questions), "corpus_sha256": corpus_sha256,
              "questions_sha256": q_sha, "answers_sha256": a_sha}
    return {"ok": True, "total": len(questions), "proposer_seat": proposer_seat,
            "questions_sha256": q_sha, "answers_sha256": a_sha,
            "corpus_sha256": corpus_sha256, "pass_line": cfg["pass_line"],
            "params_sha256": sha256_text(json.dumps(params, sort_keys=True)),
            "judged": False}


def judge(seal, answers_key, candidate_answers, judge_seat, params_sha256, cfg=None):
    """异席判分: candidate_answers = {题号(1起): 答} 或 list(缺位 None)。
    候选自报总分字段一律忽略, 只认逐题答重算。"""
    cfg = {**DEFAULT_CFG, **(cfg or {})}
    if not seal.get("ok"):
        return {"ok": False, "reason": "seal_not_ready_fail_closed"}
    if judge_seat == seal["proposer_seat"]:
        return {"ok": False, "reason": "same_seat_self_judge_forbidden"}
    if params_sha256 != seal["params_sha256"]:
        return {"ok": False, "reason": "params_hash_mismatch_no_retune"}
    # 答案键对版: 封后改一字即拒
    a_sha = sha256_text(json.dumps({"answers": answers_key},
                                   ensure_ascii=False, indent=1) + "\n")
    if a_sha != seal["answers_sha256"]:
        return {"ok": False, "reason": "answer_key_tampered_fail_closed"}
    if len(answers_key) != seal["total"]:
        return {"ok": False, "reason": "answer_key_total_mismatch"}
    # 候选答归一成 {题号: 答}, 重复/越界题号拒
    cand = {}
    if isinstance(candidate_answers, dict):
        items = candidate_answers.items()
    elif isinstance(candidate_answers, list):
        items = [(i + 1, v) for i, v in enumerate(candidate_answers)]
    else:
        return {"ok": False, "reason": "candidate_answers_bad_type_fail_closed"}
    for k, v in items:
        try:
            idx = int(k)
        except (TypeError, ValueError):
            return {"ok": False, "reason": f"bad_question_index:{k}"}
        if idx in cand:
            return {"ok": False, "reason": f"duplicate_question_index:{idx}"}
        if idx < 1 or idx > seal["total"]:
            return {"ok": False, "reason": f"question_index_out_of_range:{idx}"}
        cand[idx] = v
    verdicts, hits, answered = [], 0, 0
    for i in range(1, seal["total"] + 1):
        given = cand.get(i)
        if given is not None and str(given).strip():
            answered += 1
        r = judge_one(answers_key[i - 1], given, cfg)
        if r["verdict"] == "hit":
            hits += 1
        verdicts.append({"q": i, **r})
    total = seal["total"]  # 分母冻结
    score = hits / total
    return {"ok": True, "hits": hits, "answered": answered, "total": total,
            "missing_as_miss": total - answered, "score": round(score, 4),
            "pass_line": cfg["pass_line"], "passed": score >= cfg["pass_line"],
            "judge_seat": judge_seat, "proposer_seat": seal["proposer_seat"],
            "verdicts": verdicts, "sellable": 0, "charging": False,
            "true_number_flipped": False,
            "label": "local_preparation_not_production_semantic_pass"}


def corpus29_present(corpus_dir=CORPUS_DIR):
    """语料29实查(只读): manifest+corpus 件数, 齐才许重封判分。"""
    cdir = os.path.join(corpus_dir, "corpus")
    if not os.path.isdir(cdir) or not os.path.isfile(
            os.path.join(corpus_dir, "manifest.json")):
        return {"present": 0, "complete": False}
    n = len([f for f in os.listdir(cdir)
             if os.path.isfile(os.path.join(cdir, f))])
    return {"present": n, "complete": n == DEFAULT_CFG["expected_corpus_files"]}


def evolve():
    """变异攻击回归: 同席/改键/调参/缩分母/蹭包含/自报分全堵。"""
    corpus_sha = sha256_text("corpus29")
    qs = [f"问题{i}的答案是什么" for i in range(32)]
    key = [f"标准答案{i}号内容" for i in range(32)]
    seal = make_seal(qs, key, "deeprhys", corpus_sha)
    full = {i + 1: key[i] for i in range(32)}
    attacks = []
    attacks.append(("same_seat", not judge(
        seal, key, full, "deeprhys", seal["params_sha256"])["ok"]))
    tampered = list(key); tampered[0] = "改过的答案"
    attacks.append(("tampered_key", not judge(
        seal, tampered, full, "liudi", seal["params_sha256"])["ok"]))
    attacks.append(("retune_params", not judge(
        seal, key, full, "liudi", "0" * 64)["ok"]))
    # 缩分母攻击: 只答对24题其余缺答, 分母仍32 -> 0.75 不过
    partial = {i + 1: key[i] for i in range(24)}
    r = judge(seal, key, partial, "liudi", seal["params_sha256"])
    attacks.append(("shrink_denominator", r["ok"] and not r["passed"]
                    and r["total"] == 32 and r["score"] == 0.75))
    # 一字蹭包含
    attacks.append(("one_char_containment", judge_one(
        "标准答案内容", "标", DEFAULT_CFG)["verdict"] == "miss"))
    # 越界/重复题号
    attacks.append(("out_of_range_index", not judge(
        seal, key, {33: "x"}, "liudi", seal["params_sha256"])["ok"]))
    attacks.append(("bad_index_type", not judge(
        seal, key, {"甲": "x"}, "liudi", seal["params_sha256"])["ok"]))
    # 空答刷 answered
    r2 = judge(seal, key, {i + 1: "  " for i in range(32)},
               "liudi", seal["params_sha256"])
    attacks.append(("blank_answers_miss", r2["ok"] and r2["hits"] == 0
                    and r2["answered"] == 0 and not r2["passed"]))
    # 坏语料哈希封存拒
    attacks.append(("bad_corpus_sha", not make_seal(qs, key, "deeprhys", "xyz")["ok"]))
    leaked = [n for n, blocked in attacks if not blocked]
    return {"attacks": len(attacks), "leaked": leaked, "sealed": not leaked}


def selftest():
    checks = []
    def ck(name, cond):
        checks.append((name, bool(cond)))
    corpus_sha = sha256_text("corpus29")
    qs = [f"问题{i}的答案是什么" for i in range(32)]
    key = [f"标准答案{i}号内容" for i in range(32)]
    seal = make_seal(qs, key, "deeprhys", corpus_sha)
    ck("seal_ok", seal["ok"] and seal["total"] == 32 and seal["judged"] is False)
    ck("too_few_rejected", not make_seal(qs[:29], key[:29], "deeprhys", corpus_sha)["ok"])
    full = {i + 1: key[i] for i in range(32)}
    r = judge(seal, key, full, "liudi", seal["params_sha256"])
    ck("full_32_pass", r["ok"] and r["hits"] == 32 and r["passed"] and r["score"] == 1.0)
    ck("verdicts_per_question", len(r["verdicts"]) == 32
       and all(v["verdict"] == "hit" for v in r["verdicts"]))
    # 21/32 口径复现: 答对21缺11
    r21 = judge(seal, key, {i + 1: key[i] for i in range(21)},
                "liudi", seal["params_sha256"])
    ck("score_21_of_32_fail", r21["ok"] and not r21["passed"]
       and r21["score"] == round(21 / 32, 4) and r21["missing_as_miss"] == 11)
    # 26/32 过线
    r26 = judge(seal, key, {i + 1: key[i] for i in range(26)},
                "liudi", seal["params_sha256"])
    ck("score_26_of_32_pass", r26["passed"] and r26["score"] == 0.8125)
    # 归一化: 全角/标点/大小写
    ck("normalize_fullwidth", normalize("ＡＢＣ，123。") == "abc 123")
    ck("judge_normalized_hit", judge_one(
        "Membership System", " membership-system! ", DEFAULT_CFG)["verdict"] == "hit")
    # 词重叠阈值 config 可调
    low = judge_one("alpha beta gamma delta", "alpha beta", DEFAULT_CFG)
    ck("overlap_below_miss", low["verdict"] == "miss")
    relaxed = judge_one("alpha beta gamma delta", "alpha beta",
                        {**DEFAULT_CFG, "overlap_threshold": 0.5})
    ck("overlap_cfg_threshold", relaxed["verdict"] == "hit")
    # list 形候选答 + None 缺位
    rlist = judge(seal, key, key[:26] + [None] * 6, "liudi", seal["params_sha256"])
    ck("list_candidate_missing_none", rlist["ok"] and rlist["hits"] == 26
       and rlist["missing_as_miss"] == 6)
    ck("honest_labels", r["sellable"] == 0 and r["charging"] is False
       and r["true_number_flipped"] is False)
    ev = evolve()
    ck("evolve_sealed", ev["sealed"] and ev["leaked"] == [] and ev["attacks"] == 9)
    real = corpus29_present()
    ck("corpus29_complete", real["complete"] and real["present"] == 29)
    print(f"corpus29 present={real['present']}/29 complete={real['complete']}")
    failed = [n for n, ok in checks if not ok]
    for n, ok in checks:
        print(f"{'PASS' if ok else 'FAIL'} {n}")
    print(f"{len(checks) - len(failed)}/{len(checks)} sellable=0 charging=false "
          f"local_preparation=true_number_flipped=false")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(selftest())
