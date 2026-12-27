#!/usr/bin/env python3
"""语料29异席重封: CMD460 天花板24/32八题答案不在语料, 指挥官推
semantic-corpus29 (manifest标29件) 后异席重封判分。
闸: 语料齐全对版(manifest件数/逐件sha256/字节, 未齐fail-closed不重封)
+异席(拟题席!=判分席, 同席自判拒)+题>=30+先封后跑(题答哈希登记)
+分母冻结缺答计miss+判定线config不挪+不调参到封/不重用旧封
+语料只认正本出处(聊天/机器合成/演示版/答案键拒)。
本地准备明标: sellable=0, charging=false, 真数未翻, embedding DEGRADED
期间只作本地准备不冒充生产语义分; 本席只备封不自判。"""
import hashlib, json, os, sys

DEFAULT_CFG = {"pass_line": 0.80, "min_questions": 30, "expected_files": 29}
ALLOWED_PROVENANCE = {"blueprint", "brain_canonical", "ruling", "design", "skill_grid"}
REJECT_PROVENANCE = {"chat", "subscription", "machine_synthetic", "demo", "answer_key"}


def sha256_bytes(b):
    return hashlib.sha256(b).hexdigest()


def sha256_text(t):
    return sha256_bytes(t.encode("utf-8"))


def verify_corpus(manifest, files, cfg=None):
    """语料对版: files={name: bytes}. manifest件数/逐件哈希字节全对才齐。"""
    cfg = {**DEFAULT_CFG, **(cfg or {})}
    entries = (manifest or {}).get("entries") or []
    findings = []
    if (manifest or {}).get("kind") != "semantic_corpus_manifest":
        findings.append("bad_manifest_kind")
    if len(entries) != cfg["expected_files"]:
        findings.append(f"manifest_entries_{len(entries)}_ne_{cfg['expected_files']}")
    seen = set()
    for e in entries:
        name = e.get("corpus")
        if not name or name in seen:
            findings.append(f"duplicate_or_empty_entry:{name}")
            continue
        seen.add(name)
        prov = e.get("provenance", "skill_grid")
        if prov in REJECT_PROVENANCE or prov not in ALLOWED_PROVENANCE:
            findings.append(f"provenance_rejected:{name}:{prov}")
        data = files.get(name)
        if data is None:
            findings.append(f"missing_file:{name}")
            continue
        if len(data) != e.get("bytes"):
            findings.append(f"bytes_mismatch:{name}")
        if sha256_bytes(data) != e.get("sha256"):
            findings.append(f"sha256_mismatch:{name}")
    extra = sorted(set(files) - seen)
    if extra:
        findings.append(f"extra_files:{','.join(extra)}")
    return {"ok": not findings, "complete": not findings,
            "expected": cfg["expected_files"], "entries": len(entries),
            "present": len([n for n in seen if n in files]),
            "findings": findings,
            "corpus_sha256": sha256_text(json.dumps(
                sorted((e.get("corpus"), e.get("sha256")) for e in entries)))}


def load_corpus_dir(path):
    """读仓内语料目录+manifest (只读)。"""
    with open(os.path.join(path, "manifest.json"), "rb") as f:
        manifest = json.loads(f.read().decode("utf-8"))
    files = {}
    cdir = os.path.join(path, "corpus")
    if os.path.isdir(cdir):
        for name in sorted(os.listdir(cdir)):
            p = os.path.join(cdir, name)
            if os.path.isfile(p):
                with open(p, "rb") as f:
                    files[name] = f.read()
    return manifest, files


def seal_package(questions, answers, proposer_seat, corpus_check, cfg=None,
                 prior_seal_sha256=None):
    """异席重封准备: 语料未齐/题不足/同旧封一律拒。只备封不判。"""
    cfg = {**DEFAULT_CFG, **(cfg or {})}
    if not corpus_check.get("complete"):
        return {"ok": False, "reason": "corpus_incomplete_fail_closed",
                "findings": corpus_check.get("findings", [])}
    if len(questions) < cfg["min_questions"]:
        return {"ok": False, "reason": f"need_at_least_{cfg['min_questions']}_questions"}
    if len(questions) != len(answers):
        return {"ok": False, "reason": "question_answer_count_mismatch"}
    if len(set(questions)) != len(questions) or any(not str(q).strip() for q in questions):
        return {"ok": False, "reason": "duplicate_or_empty_question"}
    if any(not str(a).strip() for a in answers):
        return {"ok": False, "reason": "empty_answer"}
    q_text = "\n".join(f"{i+1}. {q}" for i, q in enumerate(questions)) + "\n"
    a_text = json.dumps({"answers": answers}, ensure_ascii=False, indent=1) + "\n"
    q_sha, a_sha = sha256_text(q_text), sha256_text(a_text)
    if prior_seal_sha256 and q_sha == prior_seal_sha256:
        return {"ok": False, "reason": "old_seal_reuse_forbidden"}
    params = {"pass_line": cfg["pass_line"], "total": len(questions),
              "corpus_sha256": corpus_check["corpus_sha256"],
              "questions_sha256": q_sha, "answers_sha256": a_sha}
    return {"ok": True, "total": len(questions), "proposer_seat": proposer_seat,
            "questions_text": q_text, "answers_text": a_text,
            "questions_sha256": q_sha, "answers_sha256": a_sha,
            "pass_line": cfg["pass_line"], "judged": False,
            "params_sha256": sha256_text(json.dumps(params, sort_keys=True))}


def judge(seal, judge_seat, hits, answered, params_sha256, cfg=None):
    """异席判分: 同席拒, 参数哈希不对版拒, 分母冻结缺答计miss。"""
    cfg = {**DEFAULT_CFG, **(cfg or {})}
    if not seal.get("ok"):
        return {"ok": False, "reason": "seal_not_ready_fail_closed"}
    if judge_seat == seal["proposer_seat"]:
        return {"ok": False, "reason": "same_seat_self_judge_forbidden"}
    if params_sha256 != seal["params_sha256"]:
        return {"ok": False, "reason": "params_hash_mismatch_no_retune"}
    total = seal["total"]
    if hits < 0 or answered < 0 or hits > answered or answered > total:
        return {"ok": False, "reason": "impossible_counts_fail_closed"}
    score = hits / total  # 缺答计miss: 分母永远total
    return {"ok": True, "hits": hits, "answered": answered, "total": total,
            "missing_as_miss": total - answered, "score": round(score, 4),
            "pass_line": cfg["pass_line"], "passed": score >= cfg["pass_line"],
            "judge_seat": judge_seat, "proposer_seat": seal["proposer_seat"]}


def ceiling(total, covered, cfg=None):
    """天花板: 覆盖/总数, 低于判定线重封也过不了先补语料。"""
    cfg = {**DEFAULT_CFG, **(cfg or {})}
    if total <= 0 or covered < 0 or covered > total:
        return {"ok": False, "reason": "impossible_ceiling_fail_closed"}
    c = covered / total
    return {"ok": True, "ceiling": round(c, 4), "total": total, "covered": covered,
            "can_pass": c >= cfg["pass_line"],
            "need_more_covered": max(0, int(cfg["pass_line"] * total + 0.999999) - covered)}


def evolve():
    """变异攻击回归: 未齐语料/同席/旧封/调参/假出处全堵。"""
    attacks = []
    man = {"kind": "semantic_corpus_manifest", "entries": [
        {"corpus": f"f{i}.md", "sha256": sha256_bytes(b"x"), "bytes": 1}
        for i in range(29)]}
    full = {f"f{i}.md": b"x" for i in range(29)}
    good = verify_corpus(man, full)
    qs = [f"q{i}" for i in range(32)]
    ans = [f"a{i}" for i in range(32)]
    seal = seal_package(qs, ans, "deeprhys", good)
    attacks.append(("incomplete_corpus", not verify_corpus(man, dict(list(full.items())[:21]))["ok"]))
    attacks.append(("tampered_file", not verify_corpus(man, {**full, "f0.md": b"y"})["ok"]))
    attacks.append(("chat_provenance", not verify_corpus(
        {"kind": "semantic_corpus_manifest", "entries": [
            {**e, "provenance": "chat"} for e in man["entries"]]}, full)["ok"]))
    attacks.append(("seal_on_incomplete", not seal_package(
        qs, ans, "deeprhys", verify_corpus(man, {}))["ok"]))
    attacks.append(("too_few_questions", not seal_package(qs[:29], ans[:29], "deeprhys", good)["ok"]))
    attacks.append(("old_seal_reuse", not seal_package(
        qs, ans, "deeprhys", good, prior_seal_sha256=seal["questions_sha256"])["ok"]))
    attacks.append(("same_seat_judge", not judge(seal, "deeprhys", 32, 32, seal["params_sha256"])["ok"]))
    attacks.append(("retune_params", not judge(seal, "liudi", 32, 32, "0" * 64)["ok"]))
    attacks.append(("impossible_hits", not judge(seal, "liudi", 33, 32, seal["params_sha256"])["ok"]))
    leaked = [n for n, blocked in attacks if not blocked]
    return {"attacks": len(attacks), "leaked": leaked, "sealed": not leaked}


def selftest():
    checks = []
    def ck(name, cond):
        checks.append((name, bool(cond)))
    man = {"kind": "semantic_corpus_manifest", "entries": [
        {"corpus": f"f{i}.md", "sha256": sha256_bytes(b"x"), "bytes": 1}
        for i in range(29)]}
    full = {f"f{i}.md": b"x" for i in range(29)}
    good = verify_corpus(man, full)
    ck("corpus29_complete", good["complete"] and good["present"] == 29)
    partial = verify_corpus(man, dict(list(full.items())[:21]))
    ck("corpus21_incomplete", not partial["complete"] and partial["present"] == 21)
    ck("extra_file_rejected", not verify_corpus(man, {**full, "zz.md": b"x"})["ok"])
    ck("bad_kind_rejected", not verify_corpus({**man, "kind": "x"}, full)["ok"])
    qs = [f"q{i}" for i in range(32)]
    ans = [f"a{i}" for i in range(32)]
    seal = seal_package(qs, ans, "deeprhys", good)
    ck("seal_ok_unjudged", seal["ok"] and seal["judged"] is False and seal["total"] == 32)
    ck("seal_hashes_present", len(seal["questions_sha256"]) == 64
       and len(seal["answers_sha256"]) == 64)
    r = judge(seal, "liudi", 26, 32, seal["params_sha256"])
    ck("judge_26_of_32_pass", r["ok"] and r["passed"] and r["score"] == 0.8125)
    r2 = judge(seal, "liudi", 21, 24, seal["params_sha256"])
    ck("missing_as_miss_fail", r2["ok"] and not r2["passed"]
       and r2["missing_as_miss"] == 8 and r2["score"] == round(21 / 32, 4))
    ck("same_seat_rejected", not judge(seal, "deeprhys", 32, 32, seal["params_sha256"])["ok"])
    c = ceiling(32, 24)
    ck("ceiling_24_cannot_pass", c["ok"] and not c["can_pass"] and c["need_more_covered"] == 2)
    ck("ceiling_32_can_pass", ceiling(32, 32)["can_pass"])
    ck("ceiling_impossible", not ceiling(32, 33)["ok"])
    ev = evolve()
    ck("evolve_sealed", ev["sealed"] and ev["leaked"] == [])
    # 真仓语料只读核验 (指挥官仍在推, 未齐如实报不冒充)
    repo = os.path.expanduser("~/workspace/sb434/mesh/design/semantic-corpus29-20261227")
    if os.path.isdir(repo):
        m2, f2 = load_corpus_dir(repo)
        real = verify_corpus(m2, f2)
        ck("real_corpus_checked_honest", real["entries"] == 29
           and real["present"] == len(f2)
           and (real["complete"] == (len(f2) == 29 and not real["findings"])))
        print(f"real_corpus present={real['present']}/29 complete={real['complete']}")
    failed = [n for n, ok in checks if not ok]
    for n, ok in checks:
        print(f"{'PASS' if ok else 'FAIL'} {n}")
    print(f"{len(checks) - len(failed)}/{len(checks)} sellable=0 charging=false "
          f"local_preparation=true_number_flipped=false")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(selftest())
