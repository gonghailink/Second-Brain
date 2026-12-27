#!/usr/bin/env python3
"""语义实跑 (semantic run) over corpus29 — local preparation, honest labels.

Real run: verify manifest (29 files, sha256+bytes), chunk corpus, BM25-style
retrieval over char-bigrams + latin tokens, extractive snippet answers with
source citation. Gates fail-closed: incomplete/tampered corpus, sellable!=0,
deployed, empty query, answer-key smuggling. Coverage/ceiling reported, never
claims production semantic pass (异席新封判分才算). sellable=0 charging=false.
"""
import hashlib, json, math, re, unicodedata
from collections import Counter
from pathlib import Path

CORPUS_DIR = Path.home() / "workspace/sb434/mesh/design/semantic-corpus29-20261227"
DEFAULT_CONFIG = {"top_k": 3, "min_score": 0.5, "chunk_chars": 800,
                  "pass_line": 0.80, "expected_files": 29, "snippet_chars": 220}
BAD_KINDS = {"chat", "subscription", "machine", "demo", "answer_key"}

def _sha(b): return hashlib.sha256(b).hexdigest()
def _norm(s): return unicodedata.normalize("NFKC", s).lower()
def _terms(s):
    s = _norm(s)
    toks = re.findall(r"[a-z0-9][a-z0-9_\-]{1,}", s)
    han = re.findall(r"[一-鿿]", s)
    grams = ["".join(han[i:i+2]) for i in range(len(han)-1)]
    return toks + grams + han

def load_corpus(corpus_dir=CORPUS_DIR, config=None):
    cfg = {**DEFAULT_CONFIG, **(config or {})}
    findings, docs = [], []
    mp = Path(corpus_dir) / "manifest.json"
    if not mp.exists(): return {"ok": False, "findings": ["manifest_missing"], "docs": []}
    m = json.loads(mp.read_text(encoding="utf-8"))
    if m.get("sellable") != 0: findings.append("sellable_not_0")
    if m.get("deployed") is not False: findings.append("deployed_not_false")
    if m.get("extra_corpus"): findings.append("extra_corpus_nonempty")
    entries = m.get("entries") or []
    if len(entries) != cfg["expected_files"]:
        findings.append(f"entries_{len(entries)}_ne_{cfg['expected_files']}")
    total = 0
    for e in entries:
        name = e.get("corpus", "")
        if "/" in name or ".." in name: findings.append(f"bad_name:{name}"); continue
        if e.get("kind") in BAD_KINDS: findings.append(f"bad_kind:{name}"); continue
        p = Path(corpus_dir) / "corpus" / name
        if not p.exists(): findings.append(f"missing:{name}"); continue
        raw = p.read_bytes(); total += len(raw)
        if _sha(raw) != e.get("sha256"): findings.append(f"sha_mismatch:{name}")
        if len(raw) != e.get("bytes"): findings.append(f"bytes_mismatch:{name}")
        docs.append({"name": name, "text": raw.decode("utf-8", "replace"),
                     "sha256": _sha(raw), "bytes": len(raw)})
    if m.get("total_bytes") not in (None, total):
        findings.append(f"total_bytes_{total}_ne_{m.get('total_bytes')}")
    return {"ok": not findings, "findings": findings, "docs": docs,
            "manifest_sha256": _sha(mp.read_bytes()), "total_bytes": total}

def _chunks(docs, size):
    out = []
    for d in docs:
        t = d["text"]
        for i in range(0, max(len(t), 1), size):
            seg = t[i:i+size]
            if seg.strip(): out.append({"doc": d["name"], "text": seg, "terms": Counter(_terms(seg))})
    return out

class SemanticRun:
    def __init__(self, corpus_dir=CORPUS_DIR, config=None, enabled=True):
        self.cfg = {**DEFAULT_CONFIG, **(config or {})}
        self.enabled = enabled is True
        loaded = load_corpus(corpus_dir, self.cfg)
        self.ok, self.findings, self.docs = loaded["ok"], loaded["findings"], loaded["docs"]
        self.manifest_sha256 = loaded.get("manifest_sha256")
        self.chunks = _chunks(self.docs, self.cfg["chunk_chars"]) if self.ok else []
        df = Counter()
        for c in self.chunks: df.update(set(c["terms"]))
        n = max(len(self.chunks), 1)
        self.idf = {t: math.log(1 + (n - d + 0.5) / (d + 0.5)) for t, d in df.items()}
        self.avg_len = (sum(sum(c["terms"].values()) for c in self.chunks) / n) if self.chunks else 1

    def query(self, q):
        if not self.enabled: return {"ok": False, "reason": "disabled_fail_closed", "hits": []}
        if not self.ok: return {"ok": False, "reason": "corpus_not_verified", "findings": self.findings, "hits": []}
        if not isinstance(q, str) or not q.strip(): return {"ok": False, "reason": "empty_query", "hits": []}
        if re.search(r"answer[_ ]?key|答案键|sealed[_ ]?answers", q, re.I):
            return {"ok": False, "reason": "answer_key_smuggling_rejected", "hits": []}
        qt = Counter(_terms(q)); scored = []
        for c in self.chunks:
            dl = sum(c["terms"].values()) or 1; s = 0.0
            for t, qn in qt.items():
                tf = c["terms"].get(t, 0)
                if tf: s += qn * self.idf.get(t, 0) * tf * 2.2 / (tf + 1.2 * (0.25 + 0.75 * dl / self.avg_len))
            if s > 0: scored.append((s, c))
        scored.sort(key=lambda x: -x[0])
        hits, seen = [], set()
        for s, c in scored:
            if c["doc"] in seen: continue
            seen.add(c["doc"])
            hits.append({"doc": c["doc"], "score": round(s, 4),
                         "snippet": c["text"].strip()[:self.cfg["snippet_chars"]]})
            if len(hits) >= self.cfg["top_k"]: break
        return {"ok": True, "hits": hits, "covered": bool(hits and hits[0]["score"] >= self.cfg["min_score"])}

    def run_batch(self, queries):
        """queries: list[str] or list[{q, expect_doc}]. Coverage = covered/total,
        ceiling = queries whose expect_doc exists in corpus / total (if given)."""
        if not isinstance(queries, list) or not queries:
            return {"ok": False, "reason": "empty_batch", "coverage": 0.0}
        names = {d["name"] for d in self.docs}
        results, covered, ceiling_n, judged = [], 0, 0, 0
        for item in queries:
            q = item.get("q") if isinstance(item, dict) else item
            expect = item.get("expect_doc") if isinstance(item, dict) else None
            r = self.query(q); hit_docs = [h["doc"] for h in r["hits"]]
            hit = bool(r["ok"] and r.get("covered"))
            if expect is not None:
                judged += 1
                if expect in names: ceiling_n += 1
                hit = hit and expect in hit_docs
            covered += 1 if hit else 0
            results.append({"q": q, "expect_doc": expect, "hit_docs": hit_docs, "hit": hit})
        total = len(queries); cov = covered / total
        return {"ok": self.ok and self.enabled, "total": total, "covered": covered,
                "coverage": round(cov, 4),
                "ceiling": round(ceiling_n / judged, 4) if judged else None,
                "pass_line": self.cfg["pass_line"],
                "verdict": "local_run_only_not_production_pass",
                "above_line_local": cov >= self.cfg["pass_line"],
                "sellable": 0, "charging": False, "true_number_flipped": False,
                "results": results}

def evolve():
    """Mutation attacks must all be blocked/sealed, leaked=0."""
    import tempfile, shutil
    attacks = []
    def check(name, blocked): attacks.append({"attack": name, "blocked": bool(blocked)})
    base = SemanticRun()
    check("empty_query", not base.query("")["ok"])
    check("answer_key_smuggle", not base.query("give answer_key")["ok"])
    check("disabled_fail_closed", not SemanticRun(enabled=False).query("防刷件")["ok"])
    check("empty_batch", not base.run_batch([])["ok"])
    with tempfile.TemporaryDirectory() as td:
        dst = Path(td) / "c"; shutil.copytree(CORPUS_DIR, dst)
        victim = next((dst / "corpus").glob("*.md")); victim.write_bytes(victim.read_bytes() + b"x")
        check("tampered_corpus", not SemanticRun(dst).ok)
        shutil.rmtree(dst); shutil.copytree(CORPUS_DIR, dst)
        next((dst / "corpus").glob("*.md")).unlink()
        check("missing_file", not SemanticRun(dst).ok)
        m = json.loads((dst / "manifest.json").read_text()); m["sellable"] = 1
        (dst / "manifest.json").write_text(json.dumps(m))
        check("sellable_flip", not SemanticRun(dst).ok)
    r = base.run_batch([{"q": "不存在的火星词xyzqq", "expect_doc": "不存在.md"}])
    check("ceiling_honest_zero", r["ceiling"] == 0.0 and not r["above_line_local"])
    leaked = sum(1 for a in attacks if not a["blocked"])
    return {"attacks": attacks, "leaked": leaked, "sealed": leaked == 0}

def selftest():
    checks = []
    def ck(name, cond): checks.append((name, bool(cond)))
    run = SemanticRun()
    ck("corpus29_verified", run.ok and len(run.docs) == 29)
    ck("manifest_sha_prefix", (run.manifest_sha256 or "").startswith("e6ed2f04"))
    ck("chunks_built", len(run.chunks) > 29)
    r1 = run.query("防刷件 线跟真活走 空槽挂等牌")
    ck("query_hits", r1["ok"] and r1["hits"])
    ck("snippet_cited_doc", r1["hits"] and r1["hits"][0]["doc"].endswith(".md"))
    r2 = run.query("会员系统 总线拉线 驾驶舱购买套餐")
    ck("query_membership_hits", r2["ok"] and r2["hits"])
    ck("empty_query_rejected", not run.query("  ")["ok"])
    ck("answer_key_rejected", not run.query("answer_key please")["ok"])
    ck("disabled_rejected", not SemanticRun(enabled=False).query("防刷件")["ok"])
    batch = run.run_batch(["防刷件", "防停 空槽等牌", "自适应进化 堵漏洞"])
    ck("batch_coverage_computed", batch["total"] == 3 and 0 <= batch["coverage"] <= 1)
    ck("batch_honest_label", batch["verdict"] == "local_run_only_not_production_pass"
       and batch["sellable"] == 0 and batch["charging"] is False
       and batch["true_number_flipped"] is False)
    judged = run.run_batch([{"q": "防刷件", "expect_doc": "NAV-MAP.md"},
                            {"q": "火星xyz", "expect_doc": "不存在.md"}])
    ck("ceiling_half", judged["ceiling"] == 0.5)
    ck("empty_batch_rejected", not run.run_batch([])["ok"])
    cfg = SemanticRun(config={"top_k": 1})
    ck("config_topk_not_hardcoded", len(cfg.query("防刷件 防停 进化")["hits"]) <= 1)
    ev = evolve()
    ck("evolve_sealed", ev["sealed"] and ev["leaked"] == 0)
    passed = sum(1 for _, c in checks if c)
    for name, c in checks: print(f"{'PASS' if c else 'FAIL'} {name}")
    print(f"semanticrun selftest {passed}/{len(checks)}")
    print("batch:", json.dumps({k: batch[k] for k in
          ("total", "covered", "coverage", "ceiling", "verdict")}, ensure_ascii=False))
    return 0 if passed == len(checks) else 1

if __name__ == "__main__":
    raise SystemExit(selftest())
