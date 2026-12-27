#!/usr/bin/env python3
"""语料核验: CMD462 语料29件入仓 manifest sha256 e6ed2f04, 共133234B。
逐件核 corpus 文件 sha256+bytes 对 manifest, 缺件/多件/重复/篡改/路径穿越全报。
核验过只证明语料完整入仓, 不证明语义过线; sellable=0 未部署真数未翻。"""
import hashlib, json, os, re, sys, tempfile

EXPECTED_MANIFEST_SHA256 = "e6ed2f04f4d0558afe86cfc00215a681df50f48116ef925acd65c2520670deb3"
EXPECTED_FILES = 29
EXPECTED_TOTAL_BYTES = 133234
SHA_RE = re.compile(r"^[0-9a-f]{64}$")
DEFAULT_DIR = os.path.expanduser(
    "~/workspace/sb434/mesh/design/semantic-corpus29-20261227")


def sha256_bytes(data):
    return hashlib.sha256(data).hexdigest()


def verify(corpus_dir, manifest_bytes=None, expected_manifest_sha256=EXPECTED_MANIFEST_SHA256,
           expected_files=EXPECTED_FILES, expected_total_bytes=EXPECTED_TOTAL_BYTES):
    """核一包语料: manifest 本体哈希 + entries 逐件 + 目录实物对账。"""
    findings = []
    manifest_path = os.path.join(corpus_dir, "manifest.json")
    if manifest_bytes is None:
        if not os.path.isfile(manifest_path):
            return {"ok": False, "findings": ["manifest_missing"], "verified": 0,
                    "files": 0, "sellable": 0, "deployed": False,
                    "true_number_flipped": False}
        manifest_bytes = open(manifest_path, "rb").read()
    manifest_sha = sha256_bytes(manifest_bytes)
    if expected_manifest_sha256 and manifest_sha != expected_manifest_sha256:
        findings.append("manifest_sha_mismatch")
    try:
        m = json.loads(manifest_bytes.decode("utf-8"))
    except Exception:
        return {"ok": False, "findings": findings + ["manifest_bad_json"],
                "manifest_sha256": manifest_sha, "verified": 0, "files": 0,
                "sellable": 0, "deployed": False, "true_number_flipped": False}
    if m.get("kind") != "semantic_corpus_manifest":
        findings.append("kind_mismatch")
    entries = m.get("entries") or []
    if m.get("files") != len(entries):
        findings.append("files_count_vs_entries")
    if expected_files is not None and len(entries) != expected_files:
        findings.append(f"entries_{len(entries)}_ne_{expected_files}")
    names = [e.get("corpus", "") for e in entries]
    if len(set(names)) != len(names):
        findings.append("duplicate_corpus_name")
    shas = [e.get("sha256", "") for e in entries]
    if len(set(shas)) != len(shas):
        findings.append("duplicate_sha256")
    total = sum(e.get("bytes", 0) for e in entries if isinstance(e.get("bytes"), int))
    if m.get("total_bytes") != total:
        findings.append("total_bytes_vs_entries")
    if expected_total_bytes is not None and total != expected_total_bytes:
        findings.append(f"total_{total}_ne_{expected_total_bytes}")
    if m.get("extra_corpus"):
        findings.append("extra_corpus_nonempty")
    if m.get("sellable") != 0:
        findings.append("sellable_not_zero")
    if m.get("deployed") is not False:
        findings.append("deployed_not_false")

    corpus_sub = os.path.join(corpus_dir, "corpus")
    verified, per_file = 0, []
    for e in entries:
        name = e.get("corpus", "")
        if (not name or name != os.path.basename(name) or ".." in name
                or "/" in name or "\\" in name or "\x00" in name):
            findings.append(f"path_traversal:{name}"); continue
        if not SHA_RE.match(e.get("sha256", "")):
            findings.append(f"bad_sha_format:{name}"); continue
        if not isinstance(e.get("bytes"), int) or e["bytes"] < 0:
            findings.append(f"bad_bytes:{name}"); continue
        path = os.path.join(corpus_sub, name)
        if not os.path.isfile(path):
            findings.append(f"missing:{name}"); continue
        data = open(path, "rb").read()
        ok = len(data) == e["bytes"] and sha256_bytes(data) == e["sha256"]
        per_file.append({"corpus": name, "bytes": len(data), "ok": ok})
        if len(data) != e["bytes"]:
            findings.append(f"bytes_mismatch:{name}")
        if sha256_bytes(data) != e["sha256"]:
            findings.append(f"sha_mismatch:{name}")
        if ok:
            verified += 1
    if os.path.isdir(corpus_sub):
        on_disk = sorted(os.listdir(corpus_sub))
        for extra in sorted(set(on_disk) - set(names)):
            findings.append(f"extra_on_disk:{extra}")
        for gone in sorted(set(names) - set(on_disk)):
            if f"missing:{gone}" not in findings:
                findings.append(f"missing:{gone}")
    else:
        findings.append("corpus_dir_missing")
    return {"ok": not findings and verified == len(entries) == (expected_files or len(entries)),
            "findings": findings, "manifest_sha256": manifest_sha,
            "verified": verified, "files": len(entries), "total_bytes": total,
            "per_file": per_file, "sellable": 0, "deployed": False,
            "true_number_flipped": False,
            "label": "corpus_integrity_only_not_semantic_pass"}


def evolve(corpus_dir=DEFAULT_DIR):
    """变异攻击: 篡改一字节/删件/多件/改manifest/穿越名, 全须被抓。"""
    base = verify(corpus_dir)
    attacks = []
    with tempfile.TemporaryDirectory() as td:
        import shutil
        def clone():
            dst = os.path.join(td, f"c{len(attacks)}")
            shutil.copytree(corpus_dir, dst)
            return dst
        # 1 篡改语料一字节
        d = clone(); p = os.path.join(d, "corpus", os.listdir(os.path.join(d, "corpus"))[0])
        data = bytearray(open(p, "rb").read()); data[0] ^= 1
        open(p, "wb").write(bytes(data))
        attacks.append(("tamper_byte", not verify(d)["ok"]))
        # 2 删件
        d = clone(); os.remove(os.path.join(d, "corpus", os.listdir(os.path.join(d, "corpus"))[0]))
        attacks.append(("delete_file", not verify(d)["ok"]))
        # 3 多件
        d = clone(); open(os.path.join(d, "corpus", "extra.md"), "w").write("x")
        attacks.append(("extra_file", not verify(d)["ok"]))
        # 4 改 manifest total
        d = clone(); mp = os.path.join(d, "manifest.json")
        m = json.load(open(mp)); m["total_bytes"] += 1
        open(mp, "w").write(json.dumps(m, ensure_ascii=False))
        attacks.append(("manifest_tamper", not verify(d)["ok"]))
        # 5 manifest 换 sellable=1
        d = clone(); mp = os.path.join(d, "manifest.json")
        m = json.load(open(mp)); m["sellable"] = 1
        open(mp, "w").write(json.dumps(m, ensure_ascii=False))
        attacks.append(("sellable_flip", not verify(d)["ok"]))
        # 6 穿越名 entry
        d = clone(); mp = os.path.join(d, "manifest.json")
        m = json.load(open(mp)); m["entries"][0]["corpus"] = "../manifest.json"
        open(mp, "w").write(json.dumps(m, ensure_ascii=False))
        attacks.append(("traversal_name", not verify(d)["ok"]))
    leaked = [n for n, caught in attacks if not caught]
    return {"base_ok": base["ok"], "attacks": len(attacks), "leaked": leaked,
            "sealed": base["ok"] and not leaked}


def selftest():
    checks = []
    def ck(name, cond): checks.append((name, bool(cond)))
    real = verify(DEFAULT_DIR)
    ck("manifest_sha_e6ed2f04", real["manifest_sha256"] == EXPECTED_MANIFEST_SHA256)
    ck("files_29", real["files"] == 29)
    ck("verified_29_29", real["verified"] == 29)
    ck("total_133234", real["total_bytes"] == 133234)
    ck("no_findings", real["findings"] == [])
    ck("ok_true", real["ok"])
    ck("per_file_all_ok", len(real["per_file"]) == 29 and all(x["ok"] for x in real["per_file"]))
    ck("honest_labels", real["sellable"] == 0 and not real["deployed"]
       and not real["true_number_flipped"])
    ck("missing_dir_fails", not verify("/nonexistent-corpus-dir")["ok"])
    ck("bad_manifest_json", not verify(DEFAULT_DIR, manifest_bytes=b"{bad")["ok"])
    wrong = verify(DEFAULT_DIR, expected_manifest_sha256="0" * 64)
    ck("wrong_expected_sha_caught", "manifest_sha_mismatch" in wrong["findings"])
    ev = evolve()
    ck("evolve_base_ok", ev["base_ok"])
    ck("evolve_sealed_leaked0", ev["sealed"] and ev["leaked"] == [])
    ck("evolve_6_attacks", ev["attacks"] == 6)
    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(f"{'PASS' if ok else 'FAIL'} {name}")
    print(f"{passed}/{len(checks)} verified={real['verified']}/{real['files']} "
          f"manifest={real['manifest_sha256'][:8]} total={real['total_bytes']}")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "verify":
        r = verify(sys.argv[2] if len(sys.argv) > 2 else DEFAULT_DIR)
        print(json.dumps({k: v for k, v in r.items() if k != "per_file"},
                         ensure_ascii=False))
        raise SystemExit(0 if r["ok"] else 1)
    raise SystemExit(selftest())
