#!/usr/bin/env python3
"""备份 version 证本地真跑:版本清单真生成+读回对账(只本地不联网不部署)。
真扫 repos/second-brain/backups/ 真包实算字节/sha256,版本取 env.ts 单源
SB_VERSION,生成 11 字段版本清单;独立读回重扫逐包对账;篡改负对照。
诚实边界:本地清单真生成 != 部署后 /export _meta 回读 != 2日 schedule
实跑,flips_version_proof=false,真数 0/4 不翻。"""
import hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

BASE = Path.home() / "workspace/brain-maintenance/realwork-20261224/backup-four-proofs"
SRC = Path.home() / "workspace/repos/second-brain/backups"
ENV = Path.home() / "workspace/repos/second-brain/src/env.ts"
COLD = BASE / "cold-store-local/NexusPrime/brain-cold"
OUT = BASE / "version-manifest-local"
CST = timezone(timedelta(hours=8))
NAME_RE = re.compile(r"^brain-(\d{4}-\d{2}-\d{2})\.json\.gpg$")

def sha256(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def scan():
    pkgs = []
    for p in sorted(SRC.glob("brain-*.json.gpg")):
        m = NAME_RE.match(p.name)
        if not m: continue
        pkgs.append({"date": m.group(1), "filename": p.name,
                     "ciphertext_bytes": p.stat().st_size, "ciphertext_sha256": sha256(p)})
    return pkgs
def brain_version():
    m = re.search(r'SB_VERSION\s*=\s*"(\d+\.\d+\.\d+)"', ENV.read_text())
    return m.group(1) if m else None

def build_manifest(pkgs, ver, now):
    cold_latest = None
    if pkgs:
        cp = COLD / pkgs[-1]["filename"]
        cold_latest = cp.exists() and sha256(cp) == pkgs[-1]["ciphertext_sha256"]
    return {
        "manifest_kind": "backup-version-manifest-local-true-run",
        "generated_at_cst": now,
        "source_dir": "repos/second-brain/backups",
        "brain_version": ver,
        "brain_version_source": "src/env.ts SB_VERSION",
        "package_count": len(pkgs),
        "total_ciphertext_bytes": sum(p["ciphertext_bytes"] for p in pkgs),
        "earliest_date": pkgs[0]["date"] if pkgs else None,
        "latest_date": pkgs[-1]["date"] if pkgs else None,
        "cold_store_latest_match": cold_latest,
        "packages": pkgs,
    }  # 恰 11 字段

def reconcile(manifest):
    """独立读回:重扫真包逐项对账,返回 checks dict。"""
    pkgs, ver = scan(), brain_version()
    by_name = {p["filename"]: p for p in pkgs}
    checks = {
        "manifest_fields_11": len(manifest) == 11,
        "package_count_match": manifest["package_count"] == len(pkgs) == len(manifest["packages"]),
        "total_bytes_match": manifest["total_ciphertext_bytes"] == sum(p["ciphertext_bytes"] for p in pkgs),
        "every_package_bytes_sha_match": all(
            by_name.get(p["filename"], {}).get("ciphertext_bytes") == p["ciphertext_bytes"] and
            by_name.get(p["filename"], {}).get("ciphertext_sha256") == p["ciphertext_sha256"]
            for p in manifest["packages"]),
        "no_extra_or_missing": set(by_name) == {p["filename"] for p in manifest["packages"]},
        "dates_ordered": [p["date"] for p in manifest["packages"]] == sorted(p["date"] for p in manifest["packages"]),
        "earliest_latest_match": bool(pkgs) and manifest["earliest_date"] == pkgs[0]["date"] and manifest["latest_date"] == pkgs[-1]["date"],
        "brain_version_match_env": manifest["brain_version"] == ver and ver is not None,
        "cold_store_latest_match": manifest["cold_store_latest_match"] is True,
    }
    return checks

def main():
    now = datetime.now(CST).strftime("%Y-%m-%d %H:%M:%S")
    manifest = build_manifest(scan(), brain_version(), now)
    OUT.mkdir(exist_ok=True)
    mpath = OUT / "version-manifest.json"
    mpath.write_text(json.dumps(manifest, ensure_ascii=False, indent=2))
    # 独立读回:从盘上重读清单再对账(不复用内存对象)
    reread = json.loads(mpath.read_text())
    checks = reconcile(reread)
    # 篡改负对照:改一包 sha 清单副本,对账必须检出
    tampered = json.loads(json.dumps(reread))
    tampered["packages"][-1]["ciphertext_sha256"] = "0" * 64
    tamper_checks = reconcile(tampered)
    checks["tamper_detected"] = tamper_checks["every_package_bytes_sha_match"] is False
    # 幂等复跑:同真包重生成,除 generated_at 外逐字一致
    again = build_manifest(scan(), brain_version(), now)
    checks["idempotent_regeneration"] = again == manifest
    receipt = {
        "run_at_cst": now, "outcome": "manifest_generated_and_reconciled" if all(checks.values()) else "reconcile_failed",
        "manifest_path": str(mpath.relative_to(Path.home())),
        "manifest_sha256": sha256(mpath), "manifest_fields": len(manifest),
        "brain_version": manifest["brain_version"], "package_count": manifest["package_count"],
        "total_ciphertext_bytes": manifest["total_ciphertext_bytes"],
        "earliest_date": manifest["earliest_date"], "latest_date": manifest["latest_date"],
        "latest_package": manifest["packages"][-1] if manifest["packages"] else None,
        "checks": checks, "flips_version_proof": False, "true_number": "0/4",
        "boundary": "本地清单真生成;部署后/export _meta回读+2日schedule实跑仍欠(部署保留域)",
    }
    rdir = BASE / "version-true-run-receipt"; rdir.mkdir(exist_ok=True)
    rpath = rdir / f"version-true-run-{datetime.now(CST).strftime('%Y%m%d-%H%M%S')}.json"
    rpath.write_text(json.dumps(receipt, ensure_ascii=False, indent=2))
    print(json.dumps(receipt, ensure_ascii=False, indent=2))
    return 0 if all(checks.values()) else 1

if __name__ == "__main__":
    sys.exit(main())
