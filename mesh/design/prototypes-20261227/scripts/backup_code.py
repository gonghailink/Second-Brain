#!/usr/bin/env python3
"""备份四证判定: 解密复验/异地同步/不可变/恢复演练, 缺一不闭合.
图纸行: 备份四证。包面过 != 真证过; 合成演练不抬证; 缺证据 pending
不冒充; 删旧待批不自动删; sellable=0 charging=false。本地代码只判定,
不解密真包、不碰 R2、不删包。"""
import hashlib, sys

CERTS = ("decrypt_verify", "offsite_sync", "immutable", "restore_drill")

class BackupCerts:
    def __init__(self, evidence=None):
        # evidence: {cert: {"ok":bool,"synthetic":bool,"ref":str}}
        self.evidence = evidence or {}
    def verdict(self):
        rows = {}
        for c in CERTS:
            e = self.evidence.get(c)
            if not e:
                rows[c] = "pending"
            elif e.get("synthetic"):
                rows[c] = "synthetic_only"  # 合成不抬证
            elif e.get("ok") and e.get("ref"):
                rows[c] = "passed"
            else:
                rows[c] = "failed"
        passed = sum(1 for v in rows.values() if v == "passed")
        return {"certs": rows, "passed": passed, "total": 4,
                "closed": passed == 4, "sellable": 0, "charging": False}

def pack_face(packs):
    """包面核: 最新包+哈希对版, 只算包面不抬四证."""
    if not packs:
        return {"ok": False, "reason": "no_packs", "certs_raised": 0}
    latest = max(packs, key=lambda p: p["date"])
    digest = hashlib.sha256(latest.get("blob", b"")).hexdigest()
    ok = digest == latest.get("sha256") and latest.get("bytes", 0) > 0
    return {"ok": ok, "latest": latest["date"], "packs": len(packs),
            "certs_raised": 0, "reason": "face_only" if ok else "hash_mismatch"}

def prune_plan(packs, keep=2):
    """删旧只出计划待批, 永不自动删."""
    ordered = sorted(packs, key=lambda p: p["date"], reverse=True)
    return {"keep": [p["date"] for p in ordered[:keep]],
            "prune_candidates": [p["date"] for p in ordered[keep:]],
            "auto_delete": False, "requires_approval": True}

def selftest():
    checks = []
    v = BackupCerts().verdict()
    checks.append(v["passed"] == 0 and not v["closed"])  # 现状 0/4
    syn = {c: {"ok": True, "synthetic": True, "ref": "syn"} for c in CERTS}
    checks.append(BackupCerts(syn).verdict()["passed"] == 0)  # 合成不抬
    real = {c: {"ok": True, "ref": "ev-" + c} for c in CERTS}
    checks.append(BackupCerts(real).verdict()["closed"])
    part = dict(real); part["immutable"] = {"ok": False, "ref": "x"}
    checks.append(BackupCerts(part).verdict()["passed"] == 3)
    blob = b"brain-pack"
    packs = [{"date": "2026-12-27", "blob": blob, "bytes": len(blob),
              "sha256": hashlib.sha256(blob).hexdigest()},
             {"date": "2026-12-26", "blob": b"old", "bytes": 3,
              "sha256": hashlib.sha256(b"old").hexdigest()}]
    f = pack_face(packs)
    checks.append(f["ok"] and f["certs_raised"] == 0)
    bad = [dict(packs[0], sha256="0" * 64)]
    checks.append(not pack_face(bad)["ok"])
    checks.append(not pack_face([])["ok"])
    plan = prune_plan(packs + [{"date": "2026-12-25"}])
    checks.append(plan["prune_candidates"] == ["2026-12-25"]
                  and not plan["auto_delete"])
    n = sum(checks)
    print(f"selftest {n}/{len(checks)} certs=0/4 closed=False")
    return 0 if n == len(checks) else 1

if __name__ == "__main__":
    sys.exit(selftest() if "--selftest" in sys.argv else selftest())
