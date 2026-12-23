#!/usr/bin/env python3
"""语义盲测可比子集打分（batch16 第3线）。

口径（semantic-corpus-2026-12-20/README 路径 c）：
 32 题 = 基线 ok15（可答且有语料）+ 拒答4（Q021-Q024，保持拒答即过）
        + 缺语料13（标缺语料，不计分、不拿 fixture 充数）
 可比子集 = ok15 + 拒答4 = 19 题；缺语料13 只列示、排除分母。
旧口径 ok15/待补17 把拒答4 计入待补，本模块把拒答单列，避免分母漂移。

输入三件（jsonl，qid 对齐，缺一报错不编造）：
 questions: {"qid","question"}
 baseline : {"qid","class": "comparable_ok"|"refusal"|"missing_corpus"}
 results  : {"qid","hits":[...]}   # 本轮实跑结果，不沿用旧答案
"""
import argparse
import hashlib
import json
import pathlib
import random
import sys

REFUSAL_QIDS = {"Q021", "Q022", "Q023", "Q024"}
EXPECTED = {"comparable_ok": 15, "refusal": 4, "missing_corpus": 13}
NINE_DIMS = ["相关性", "准确性", "完整性", "引用可溯", "语言匹配",
             "辖区匹配", "拒答正确", "排序质量", "新鲜度标注"]
CLASSES = set(EXPECTED)


def load_jsonl(path):
    rows = []
    for i, line in enumerate(pathlib.Path(path).read_text(encoding="utf-8").splitlines(), 1):
        line = line.strip()
        if not line:
            continue
        try:
            rows.append(json.loads(line))
        except json.JSONDecodeError as e:
            raise ValueError(f"{path}:{i} JSON 解析失败: {e}") from e
    return rows


def _index(rows, name):
    out = {}
    for r in rows:
        qid = r.get("qid")
        if not qid:
            raise ValueError(f"{name} 有行缺 qid: {r}")
        if qid in out:
            raise ValueError(f"{name} qid 重复: {qid}")
        out[qid] = r
    return out


def validate(questions, baseline, results, expected=None):
    """三件对齐 + 分类计数 + 拒答组身份校验。返回分类映射 qid->class。"""
    expected = expected or EXPECTED
    q = _index(questions, "questions")
    b = _index(baseline, "baseline")
    r = _index(results, "results")
    if set(q) != set(b) or set(q) != set(r):
        raise ValueError(
            f"三件 qid 不对齐: questions-only={sorted(set(q)-set(b)-set(r))} "
            f"baseline-diff={sorted(set(b)^set(q))} results-diff={sorted(set(r)^set(q))}")
    cls = {}
    counts = {c: 0 for c in CLASSES}
    for qid, row in b.items():
        c = row.get("class")
        if c not in CLASSES:
            raise ValueError(f"baseline {qid} class 非法: {c!r}（须 {sorted(CLASSES)}）")
        cls[qid] = c
        counts[c] += 1
    if counts != expected:
        raise ValueError(f"分类计数与基线口径不符: 实得 {counts} 期望 {expected}，不硬凑、不改分母")
    refusal = {qid for qid, c in cls.items() if c == "refusal"}
    if refusal != REFUSAL_QIDS:
        raise ValueError(f"拒答组须恰为 {sorted(REFUSAL_QIDS)}，实得 {sorted(refusal)}")
    for qid, row in r.items():
        if not isinstance(row.get("hits"), list):
            raise ValueError(f"results {qid} hits 须为 list")
    return cls


def score(questions, baseline, results, expected=None):
    """只对可比子集计分；缺语料排除分母，意外命中只标记待复核不计分。"""
    cls = validate(questions, baseline, results, expected)
    res = _index(results, "results")
    per_q, passed, comparable = [], 0, 0
    contamination, unexpected = [], []
    for qid in sorted(cls):
        hits = len(res[qid]["hits"])
        c = cls[qid]
        if c == "missing_corpus":
            verdict = "排除-缺语料"
            if hits:
                verdict = "排除-缺语料但有命中待复核"
                unexpected.append(qid)
        elif c == "refusal":
            comparable += 1
            if hits:
                verdict = "污染-拒答被命中"
                contamination.append(qid)
            else:
                verdict = "ok-拒答保持"
                passed += 1
        else:
            comparable += 1
            if hits:
                verdict = "ok"
                passed += 1
            else:
                verdict = "回归-基线ok本轮无命中"
        per_q.append({"qid": qid, "class": c, "hits": hits, "verdict": verdict})
    return {
        "total_questions": len(cls),
        "comparable_total": comparable,
        "comparable_pass": passed,
        "comparable_rate": round(passed / comparable, 4) if comparable else None,
        "baseline_comparable_pass": comparable,  # 基线 ok15 全过 + 拒答4 保持 = 19/19
        "pass_delta_vs_baseline": passed - comparable,
        "excluded_missing_corpus": sum(1 for c in cls.values() if c == "missing_corpus"),
        "refusal_contamination": contamination,
        "missing_unexpected_hits": unexpected,
        "per_question": per_q,
        "note": "缺语料13不计分；判定待指挥官验收，不自销账",
    }


def blind_pack(questions, baseline, results, out_dir, seed=20261220):
    """可比子集盲评包：只入19题，题序打乱、qid 封存只留哈希、九维度空表。"""
    cls = validate(questions, baseline, results)
    qmap = _index(questions, "questions")
    rmap = _index(results, "results")
    comparable = [qid for qid in sorted(cls) if cls[qid] != "missing_corpus"]
    rng = random.Random(seed)
    order = comparable[:]
    rng.shuffle(order)
    pack, sealed = [], {}
    for i, qid in enumerate(order, 1):
        label = f"AB-{i:02d}"
        pack.append({"label": label, "question": qmap[qid].get("question", ""),
                     "hits": rmap[qid]["hits"],
                     "scores": {d: None for d in NINE_DIMS}})
        sealed[label] = qid
    out = pathlib.Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    (out / "blind-pack.json").write_text(
        json.dumps(pack, ensure_ascii=False, indent=1), encoding="utf-8")
    sealed_bytes = json.dumps(sealed, sort_keys=True).encode()
    (out / "sealed-key.json").write_bytes(sealed_bytes)
    return {"pack_items": len(pack),
            "sealed_key_sha256": hashlib.sha256(sealed_bytes).hexdigest()}


def _fixture():
    """合成夹具（非盲、非语料）：32 题按 15/4/13 构造，只验逻辑。"""
    qs, base, res = [], [], []
    ok_ids = [f"Q{i:03d}" for i in range(1, 16)]
    miss_ids = [f"Q{i:03d}" for i in range(25, 38)]
    for qid in ok_ids:
        qs.append({"qid": qid, "question": f"fixture-{qid}"})
        base.append({"qid": qid, "class": "comparable_ok"})
        res.append({"qid": qid, "hits": ["hit"]})
    for qid in sorted(REFUSAL_QIDS):
        qs.append({"qid": qid, "question": f"fixture-{qid}"})
        base.append({"qid": qid, "class": "refusal"})
        res.append({"qid": qid, "hits": []})
    for qid in miss_ids:
        qs.append({"qid": qid, "question": f"fixture-{qid}"})
        base.append({"qid": qid, "class": "missing_corpus"})
        res.append({"qid": qid, "hits": []})
    return qs, base, res


def self_test():
    qs, base, res = _fixture()
    s = score(qs, base, res)
    assert s["comparable_total"] == 19 and s["comparable_pass"] == 19
    assert s["excluded_missing_corpus"] == 13 and s["pass_delta_vs_baseline"] == 0
    print("self-test PASS（合成夹具，非盲评、非语料）: 可比19全过、缺语料13排除")
    return 0


def main(argv=None):
    ap = argparse.ArgumentParser(description="语义盲测可比子集打分（ok15+拒答4，缺语料13排除）")
    ap.add_argument("--questions")
    ap.add_argument("--baseline")
    ap.add_argument("--results")
    ap.add_argument("--out", default="subset-out")
    ap.add_argument("--self-test", action="store_true")
    args = ap.parse_args(argv)
    if args.self_test:
        return self_test()
    if not (args.questions and args.baseline and args.results):
        ap.error("需 --questions/--baseline/--results 三件（或 --self-test）；缺件不编造")
    qs = load_jsonl(args.questions)
    base = load_jsonl(args.baseline)
    res = load_jsonl(args.results)
    try:
        report = score(qs, base, res)
    except ValueError as e:
        print(f"校验不过: {e}", file=sys.stderr)
        return 2
    if report["refusal_contamination"]:
        print(f"拒答污染报警: {report['refusal_contamination']}，查语料泄漏，停止出包",
              file=sys.stderr)
        return 3
    report["blind_pack"] = blind_pack(qs, base, res, args.out)
    out = pathlib.Path(args.out)
    (out / "subset-report.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
