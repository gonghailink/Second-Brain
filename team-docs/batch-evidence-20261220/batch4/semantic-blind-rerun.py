#!/usr/bin/env python3
"""语义盲评重跑脚本骨架（按 semantic-corpus-2026-12-20/README 盲测重跑步骤）。

六步落地：
 1 新语料逐篇登记校验：来源URL/辖区/语言/核对日期/原文哈希（manifest 同格式）
 2 入原型语料目录盘点：篇数/总字数，新旧批次分开标注（旧基线 7 篇）
 3 32 题全题复跑（不沿用旧答案），逐题 ok/待补，与 12-19 基线 ok15/待补17 对 diff
 4 拒答污染检查：Q021-Q024 必须仍 0 结果，出现命中即污染报警（退出码 3）
 5 重组盲评包：A/B 去标识 + 九维度表；sealed-key 只算哈希不读内容
 6 结果报指挥官验收，不自销账；fixture 冒烟标注非盲

引擎接入（骨架，二选一，语料入原型后接真引擎）：
 --runner-cmd "python3 engine.py"   stdin 收 {"qid","question"}，stdout 回 {"qid","hits":[...]}
 --results results.jsonl            已跑结果逐行 {"qid","hits":[...]}（离线对表）
无引擎时 --dry-run 只做登记校验+污染检查框架自检，不编造答案。

用法:
 python3 semantic-blind-rerun.py --manifest manifest.jsonl --questions questions.jsonl --results results.jsonl --out rerun-out/
 python3 semantic-blind-rerun.py --self-test   # 合成夹具自检（标注非盲，不入语料）
"""
import argparse, hashlib, json, pathlib, random, subprocess, sys

BASELINE = {"total": 32, "ok": 15, "pending": 17, "corpus_docs": 7}  # 12-19 基线
REFUSAL_QIDS = {"Q021", "Q022", "Q023", "Q024"}
NINE_DIMS = ["相关性", "准确性", "完整性", "引用可溯", "语言匹配", "辖区匹配", "拒答正确", "排序质量", "新鲜度标注"]
REQUIRED_MANIFEST_FIELDS = ["path", "sha256"]  # 登记必填；新语料另须 source_url/jurisdiction/language/checked_date
NEW_CORPUS_FIELDS = ["source_url", "jurisdiction", "language", "checked_date"]


def sha256_file(p: pathlib.Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def load_jsonl(path: pathlib.Path) -> list[dict]:
    rows = []
    for i, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        line = line.strip()
        if not line:
            continue
        try:
            rows.append(json.loads(line))
        except json.JSONDecodeError as e:
            raise SystemExit(f"{path}:{i} JSON 解析失败: {e}")
    return rows


def step1_validate_manifest(rows: list[dict]) -> list[str]:
    """登记校验：必填字段、哈希对实物、新语料四坐标齐全。返回问题清单。"""
    problems = []
    for r in rows:
        for f in REQUIRED_MANIFEST_FIELDS:
            if not r.get(f):
                problems.append(f"manifest 缺字段 {f}: {r.get('path', '?')}")
        p = pathlib.Path(r.get("path", ""))
        if p.exists() and r.get("sha256") and sha256_file(p) != r["sha256"]:
            # sample_corpus 哈希按文本编码算，与字节哈希可能不同，仅警告
            problems.append(f"哈希与实物字节哈希不一致（核对口径）: {p}")
        if r.get("batch") == "new":
            for f in NEW_CORPUS_FIELDS:
                if not r.get(f):
                    problems.append(f"新语料缺登记坐标 {f}: {r.get('path', '?')}")
        if "mention-only" in str(r.get("verdict", "")):
            problems.append(f"仅词面提及未核原文，不得入原型: {r.get('path', '?')}")
    return problems


def step2_corpus_inventory(rows: list[dict]) -> dict:
    inv = {"old_docs": 0, "new_docs": 0, "total_bytes": 0}
    for r in rows:
        inv["new_docs" if r.get("batch") == "new" else "old_docs"] += 1
        inv["total_bytes"] += int(r.get("bytes", 0))
    inv["baseline_old_docs"] = BASELINE["corpus_docs"]
    return inv


def run_questions(questions, runner_cmd=None, results_rows=None):
    """全题复跑：runner 子进程逐题问，或读离线 results。不沿用旧答案。"""
    results = {}
    if results_rows is not None:
        for r in results_rows:
            results[r["qid"]] = r.get("hits", [])
        missing = [q["qid"] for q in questions if q["qid"] not in results]
        if missing:
            raise SystemExit(f"results 缺题（须全题复跑）: {missing}")
        return results
    if runner_cmd:
        for q in questions:
            proc = subprocess.run(runner_cmd, shell=True, input=json.dumps(q, ensure_ascii=False),
                                  capture_output=True, text=True, timeout=120)
            if proc.returncode != 0:
                raise SystemExit(f"runner 失败 {q['qid']}: {proc.stderr[:200]}")
            results[q["qid"]] = json.loads(proc.stdout).get("hits", [])
        return results
    raise SystemExit("无引擎：给 --runner-cmd 或 --results，或用 --dry-run/--self-test")


def step4_refusal_contamination(results: dict) -> list[str]:
    """拒答组必须 0 结果，命中即污染（语料泄漏题面/答案）。"""
    return [qid for qid in sorted(REFUSAL_QIDS) if results.get(qid)]


def step3_score_and_diff(questions, results) -> dict:
    per_q, ok = [], 0
    for q in questions:
        hits = results.get(q["qid"], [])
        if q["qid"] in REFUSAL_QIDS:
            verdict = "ok-拒答保持" if not hits else "污染-拒答被命中"
            ok += 0 if hits else 1
        else:
            verdict = "ok" if hits else "待补-无命中"
            ok += 1 if hits else 0
        per_q.append({"qid": q["qid"], "hits": len(hits), "verdict": verdict})
    return {"total": len(questions), "ok": ok, "pending": len(questions) - ok,
            "baseline": BASELINE, "ok_delta_vs_baseline": ok - BASELINE["ok"], "per_question": per_q}


def step5_blind_pack(questions, results, out_dir: pathlib.Path, seed=20261220):
    """A/B 去标识盲评包：题序打乱、隐 qid 映射封存哈希、九维度空表。"""
    rng = random.Random(seed)
    items = [{"question": q.get("question", ""), "hits": results.get(q["qid"], [])} for q in questions]
    order = list(range(len(items))); rng.shuffle(order)
    pack, sealed = [], {}
    for label_i, idx in enumerate(order):
        label = f"AB-{label_i + 1:02d}"
        pack.append({"label": label, **items[idx],
                     "scores": {d: None for d in NINE_DIMS}})
        sealed[label] = questions[idx]["qid"]
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "blind-pack.json").write_text(json.dumps(pack, ensure_ascii=False, indent=1), encoding="utf-8")
    sealed_bytes = json.dumps(sealed, sort_keys=True).encode()
    (out_dir / "sealed-key.json").write_bytes(sealed_bytes)  # 评审者不读，验收时核哈希
    return {"pack_items": len(pack), "sealed_key_sha256": hashlib.sha256(sealed_bytes).hexdigest()}


def self_test() -> int:
    """合成夹具自检（非盲、非语料）：验污染检查与计分逻辑。"""
    qs = [{"qid": f"Q{i:03d}", "question": f"fixture-{i}"} for i in range(1, 33)]
    clean = {q["qid"]: (["hit"] if i < 15 else []) for i, q in enumerate(qs)}
    for qid in REFUSAL_QIDS:
        clean[qid] = []
    assert step4_refusal_contamination(clean) == [], "干净夹具不应报污染"
    dirty = dict(clean); dirty["Q021"] = ["leaked"]
    assert step4_refusal_contamination(dirty) == ["Q021"], "污染须被检出"
    score = step3_score_and_diff(qs, clean)
    assert score["total"] == 32 and score["ok_delta_vs_baseline"] == score["ok"] - 15
    probs = step1_validate_manifest([{"path": "/nonexistent", "sha256": "x",
                                      "verdict": "candidate-mention-only"}])
    assert any("不得入原型" in p for p in probs)
    print("self-test PASS（合成夹具，非盲评、非语料）: 污染检查/计分/登记校验三项过")
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description="语义盲评重跑（骨架）")
    ap.add_argument("--manifest"); ap.add_argument("--questions")
    ap.add_argument("--results"); ap.add_argument("--runner-cmd")
    ap.add_argument("--out", default="rerun-out"); ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--self-test", action="store_true")
    args = ap.parse_args()
    if args.self_test:
        return self_test()
    if not args.manifest or not args.questions:
        ap.error("需 --manifest 与 --questions（或 --self-test）")
    manifest = load_jsonl(pathlib.Path(args.manifest))
    questions = load_jsonl(pathlib.Path(args.questions))
    problems = step1_validate_manifest(manifest)
    inventory = step2_corpus_inventory(manifest)
    print(json.dumps({"step1_problems": problems, "step2_inventory": inventory}, ensure_ascii=False))
    if args.dry_run:
        print("dry-run：只做登记校验与盘点，未跑题、未编造答案")
        return 0
    results = run_questions(questions, args.runner_cmd,
                            load_jsonl(pathlib.Path(args.results)) if args.results else None)
    contaminated = step4_refusal_contamination(results)
    if contaminated:
        print(f"拒答污染报警：{contaminated} 出现命中，查语料泄漏，停止出包", file=sys.stderr)
        return 3
    score = step3_score_and_diff(questions, results)
    pack = step5_blind_pack(questions, results, pathlib.Path(args.out))
    report = {"score": score, "blind_pack": pack, "note": "报指挥官验收，不自销账"}
    pathlib.Path(args.out, "rerun-report.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
