#!/usr/bin/env python3
"""BLA landing gate, standalone (no sibling-module dependency).

Fuses package integrity (sha256 manifest compare) + hardening scan into one
verdict for mother-ship surfaces: cockpit package, skill repo, backup bundle.
Landing hardening vs bla-fusion-prep version:
  1. self-contained: shadow organs inlined, copy this one file to land it.
  2. seal refuses (exit 2, no manifest written) when scan finds block kinds,
     so a secret/sourcemap can never be sealed as "good".
  3. gate re-derives manifest_digest from manifest files and blocks on
     mismatch, so a tampered manifest cannot bless a tampered package
     (digest itself must still be stored/compared separately: no signing).
Policy: BLOCK changed/added/removed, secret-like, key-material, sourcemap.
WARN only: backup-file sidecars (manifest-driven copy excludes them).
Read-only on targets. Secret values never emitted."""
import datetime, hashlib, json, os, re, sys

SCHEMA = "bla-gate-manifest/v1"
SKIP_SUFFIX = (".bak", ".orig", ".tmp")
SECRET_PATTERNS = [
    ("private-key", re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----")),
    ("aws-key", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("sk-key", re.compile(r"\bsk-[A-Za-z0-9_-]{20,}\b")),
    ("bearer", re.compile(r"Bearer\s+[A-Za-z0-9._-]{24,}")),
]
HARDEN_SUFFIX = {".map": "sourcemap", ".bak": "backup-file", ".orig": "backup-file",
                 ".pem": "key-material", ".key": "key-material"}
BLOCK_KINDS = ("secret-like:", "key-material", "sourcemap")

def iter_files(root):
    for dp, dns, fns in os.walk(root):
        dns[:] = [d for d in dns if d not in (".git", "__pycache__", "node_modules")]
        for fn in sorted(fns):
            p = os.path.join(dp, fn)
            yield os.path.relpath(p, root), p

def sha256_file(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 16), b""):
            h.update(chunk)
    return h.hexdigest()

def manifest_files(root):
    files = {}
    for rel, p in iter_files(root):
        if rel.endswith(SKIP_SUFFIX) or ".bak-" in rel:
            continue
        files[rel] = {"bytes": os.path.getsize(p), "sha256": sha256_file(p)}
    return files

def digest_of(files):
    return hashlib.sha256(json.dumps(files, sort_keys=True).encode()).hexdigest()

def harden_scan(root):
    findings = []
    for rel, p in iter_files(root):
        for suf, kind in HARDEN_SUFFIX.items():
            if rel.endswith(suf) or ".bak-" in rel:
                findings.append({"file": rel, "kind": "backup-file" if ".bak-" in rel else kind})
                break
        if os.path.getsize(p) > 8_000_000:
            continue
        try:
            text = open(p, "r", encoding="utf-8", errors="strict").read()
        except (UnicodeDecodeError, OSError):
            continue
        for name, pat in SECRET_PATTERNS:
            if pat.search(text):
                findings.append({"file": rel, "kind": "secret-like:" + name})
    return findings

def split_findings(findings):
    block = [f for f in findings if f["kind"].startswith(BLOCK_KINDS)]
    warn = [f for f in findings if f not in block]
    return block, warn

def seal(root, out_path):
    block, warn = split_findings(harden_scan(root))
    if block:
        return {"verdict": "block", "stage": "seal", "scan_block": block,
                "scan_warn_count": len(warn), "manifest_written": False}
    files = manifest_files(root)
    doc = {"schema": SCHEMA,
           "sealed_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
           "root_name": os.path.basename(os.path.abspath(root)),
           "file_count": len(files),
           "total_bytes": sum(v["bytes"] for v in files.values()),
           "manifest_digest": digest_of(files), "files": files}
    with open(out_path, "w") as f:
        json.dump(doc, f, ensure_ascii=False, indent=1, sort_keys=True)
    return {"verdict": "sealed", "schema": SCHEMA, "file_count": doc["file_count"],
            "total_bytes": doc["total_bytes"], "manifest_digest": doc["manifest_digest"],
            "scan_warn_count": len(warn), "manifest_written": True}

def gate(root, manifest_path=None):
    block, warn = split_findings(harden_scan(root))
    result = {"root": os.path.abspath(root), "scan_block": block,
              "scan_warn_count": len(warn), "verify": None, "verdict": "pass"}
    if manifest_path:
        m = json.load(open(manifest_path))
        if m.get("schema") != SCHEMA or digest_of(m.get("files", {})) != m.get("manifest_digest"):
            result["verify"] = {"ok": False, "error": "manifest-digest-mismatch"}
            result["verdict"] = "block"
            return result
        cur, old = manifest_files(root), m["files"]
        changed = sorted(k for k in old.keys() & cur.keys()
                         if old[k]["sha256"] != cur[k]["sha256"])
        v = {"ok": not changed and set(old) == set(cur),
             "added": sorted(cur.keys() - old.keys()),
             "removed": sorted(old.keys() - cur.keys()),
             "changed": changed,
             "unchanged": len(old.keys() & cur.keys()) - len(changed)}
        result["verify"] = v
        result["manifest_digest"] = m["manifest_digest"][:8]
        if not v["ok"]:
            result["verdict"] = "block"
    if block:
        result["verdict"] = "block"
    return result

if __name__ == "__main__":
    cmd = sys.argv[1]
    if cmd == "seal":
        r = seal(sys.argv[2], sys.argv[3])
        print(json.dumps(r, ensure_ascii=False))
        sys.exit(0 if r["verdict"] == "sealed" else 2)
    elif cmd == "gate":
        r = gate(sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else None)
        print(json.dumps(r, ensure_ascii=False))
        sys.exit(0 if r["verdict"] == "pass" else 2)
    else:
        sys.exit("usage: bla_gate.py seal|gate <root> [manifest]")
