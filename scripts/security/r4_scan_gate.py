#!/usr/bin/env python3
"""R4 construction gate: dsh static scan fused into BLA gate scan face.
Approved R4 (2026-12-22): scan first, dual-mode/interrupt wait for phone face.
Policy tiers:
  ALWAYS_BLOCK = eval/external_net/remote_require unless declared AND approved
  DECLARE_OR_BLOCK = shell_exec/fs_write/env_read (declared -> warn, else block)
Permission manifest: {"schema":"r4-permissions/v1","entries":[
  {"path":"exact/rel.js" or "glob":"integrations/*/check.js",
   "permissions":["env_read"],"approved":true,"owner":"...","reason":"..."}]}
Draft entries (approved=false) never downgrade a block: no auto-whitelist.
BLA harden scan (secret/sourcemap/key) blocks regardless of declarations.
Read-only on targets; secret values never emitted.
"""
import fnmatch, hashlib, json, pathlib, re, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))  # bla_gate.py lands in same dir (R1)
from bla_gate import harden_scan, split_findings

DANGER=[(r"eval\s*\(","eval"),(r"child_process|execSync|spawn\s*\(","shell_exec"),
 (r"fetch\s*\(\s*['\"]https?://(?!localhost)","external_net"),(r"process\.env","env_read"),
 (r"fs\.(writeFile|unlink|rm)","fs_write"),(r"require\s*\(\s*['\"]https?","remote_require")]
ALWAYS_BLOCK={"eval","external_net","remote_require"}

def scan_source(source):
    return sorted({name for pat,name in DANGER if re.search(pat,source)})

def declared_for(rel, manifest):
    perms=set(); approved=set()
    for e in (manifest or {}).get("entries",[]):
        hit = e.get("path")==rel or (e.get("glob") and fnmatch.fnmatch(rel,e["glob"]))
        if hit:
            perms.update(e.get("permissions",[]))
            if e.get("approved"): approved.update(e.get("permissions",[]))
    return perms, approved

def judge(rel, hits, manifest):
    perms, approved = declared_for(rel, manifest)
    block=[]; warn=[]
    for h in hits:
        if h in ALWAYS_BLOCK:
            (warn if h in approved else block).append(h)
        elif h in perms and h in approved:
            warn.append(h)
        elif h in perms:
            block.append(h+":draft-unapproved")
        else:
            block.append(h+":undeclared")
    verdict="block" if block else ("warn" if warn else "pass")
    return {"path":rel,"hits":hits,"block":sorted(block),"warn":sorted(warn),"verdict":verdict}

def scan_tree(root, manifest=None):
    root=pathlib.Path(root); rows=[]; verdicts={"pass":0,"warn":0,"block":0}
    for p in sorted(root.rglob("*.js")):
        if "node_modules" in p.parts: continue
        src=p.read_text(errors="ignore"); rel=str(p.relative_to(root))
        r=judge(rel, scan_source(src), manifest)
        r["bytes"]=len(src.encode()); r["sha256"]=hashlib.sha256(src.encode()).hexdigest()[:8]
        verdicts[r["verdict"]]+=1; rows.append(r)
    # BLA harden face scoped to the same JS tree (whole-repo scan is R1 seal's
    # job; unscoped it walks every mesh letter and stalls the gate)
    bla_findings=[]
    for r in rows:
        for f in harden_scan(str(root/r["path"])):
            bla_findings.append({"file":r["path"],"kind":f["kind"]})
    bla_block, bla_warn = split_findings(bla_findings)
    return {"files":len(rows),"verdicts":verdicts,"rows":rows,
            "bla_scan_block":bla_block,"bla_scan_warn_count":len(bla_warn),
            "overall":"block" if (verdicts["block"] or bla_block) else "pass"}

def draft_manifest(scan):
    """Propose per-file declarations from real hits; approved=False always."""
    return {"schema":"r4-permissions/v1","status":"draft-needs-owner-confirm",
      "entries":[{"path":r["path"],"permissions":r["hits"],"approved":False,
                  "owner":"","reason":""} for r in scan["rows"] if r["hits"]]}

if __name__=="__main__":
    root=sys.argv[1]; manifest=json.load(open(sys.argv[2])) if len(sys.argv)>2 else None
    s=scan_tree(root, manifest)
    print(json.dumps({k:v for k,v in s.items() if k!="rows"},ensure_ascii=False))
    sys.exit(0 if s["overall"]=="pass" else 2)
