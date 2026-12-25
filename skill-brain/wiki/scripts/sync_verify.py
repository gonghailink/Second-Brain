#!/usr/bin/env python3
"""团队同版同步对账件 (liudi-skill-sync-s1-1225, 2026-12-25)

用途: 指挥官席拉取 skill-brain/wiki 后, 按 bundle-sync-manifest.json 逐件验 sha256,
      任一不一致/缺失 => 判定"不装", exit 1, 列出差异件。本脚本只验不装:
      不复制、不覆盖、不删除任何文件, 不推仓, 不碰 D1。

同步集 (SYNC_SET, 相对 wiki/ 根, 2026-12-25 liudi-skill-manifest-s2-1225 按新候选集):
  FIXED 固定件 + skill-*.md 应用/进化报告(动态) + derived/*.md(动态, 含 derived/会员.md
  会员桥, 主席19:43裁定入包) + scripts/compile_preserve.py。
不同步 (本地件, 明标): chair-* 主席页, commander-323a9611/ 镜像, merged/ 合并树副本,
  simplemem-pilot/ (盲测未过, 未验收不推), .hot-auto.lock 锁文件, __pycache__。
  bundle-sync-manifest.json 本清单不自列。

用法:
  生成清单:  python3 sync_verify.py generate --wiki <本地wiki目录> --out bundle-sync-manifest.json
  拉取对账:  python3 sync_verify.py verify --manifest bundle-sync-manifest.json --root <拉取的skill-brain/wiki目录>
  仓库比对:  python3 sync_verify.py repo-diff --wiki <本地wiki目录> --repo <Second-Brain克隆> [--ref origin/main]
"""
import argparse, hashlib, json, subprocess, sys
from pathlib import Path

FIXED = ['README.md', 'bundle-sync-manifest.json', 'bundle.json', 'catalog-15skills.jsonl', 'cmd326-reconcile-search-20261225.md', 'cmd327-bcde-20261225.md', 'cmd328-a-merge-adjudication-20261225.md', 'cmd329-merge-construction-20261225.md', 'comparisons/index.md', 'concepts/index.md', 'derived22/01a-触发-日常.md', 'derived22/01b-触发-专项.md', 'derived22/02-方向.md', 'derived22/03-推演.md', 'derived22/04a1a-效率-派单结构.md', 'derived22/04a1b-效率-协同拼口.md', 'derived22/04a2-效率-补位卡死判定.md', 'derived22/04b-效率-双账.md', 'derived22/04c1-效率-自己带队.md', 'derived22/04c2-效率-自施工监管.md', 'derived22/05-监管.md', 'derived22/06-团队讨论.md', 'derived22/07-保留.md', 'derived22/08-对齐.md', 'derived22/09-恢复.md', 'derived22/10a-融合-设计文档.md', 'derived22/10b-融合-营销增长.md', 'derived22/10c-融合-文风简写.md', 'derived22/10d-融合-开发研究.md', 'derived22/10e-融合-外部技能元格.md', 'derived22/10f-融合-运维数据语义.md', 'derived22/10g-融合-视频提示词.md', 'derived22/10h-融合-记忆编译.md', 'derived22/index.md', 'entities/index.md', 'hot.md', 'index.md', 'log.jsonl', 'manifest-merged.jsonl', 'manifest.jsonl', 'manifest22.jsonl', 'merge-report-20261225.md', 'queries/index.md', 'scripts/hot_auto.py', 'scripts/merge_skill_brain.py', 'scripts/progress_sync.py', 'scripts/sync_verify.py', 'skill-apply-verify-20261225.md', 'skill-bundle-checklist-20261225.md', 'skill-catalog-apply-20261225.md', 'skill-entry-verify-20261225.md', 'skill-hotauto-20261225.md', 'skill-hotindex-20261225.md', 'skill-loghot-apply-20261225.md', 'skill-search-apply-20261225.md', 'skill-sync-report-20261225.md', 'skill-trigger-fill-20261225.md', 'skill-weave-verify-20261225.md', 'sources/index.md']

def sync_paths(wiki: Path):
    paths = [r for r in FIXED if r != "bundle-sync-manifest.json"]
    for pat in ("skill-*.md", "derived/*.md"):
        for p in sorted(wiki.glob(pat)):
            rel = p.relative_to(wiki).as_posix()
            if rel not in paths:
                paths.append(rel)
    if "scripts/compile_preserve.py" not in paths:
        paths.append("scripts/compile_preserve.py")
    return sorted(paths)

def sha_bytes(b: bytes): return hashlib.sha256(b).hexdigest()

def build_manifest(wiki: Path):
    files, missing = [], []
    for rel in sync_paths(wiki):
        p = wiki / rel
        if not p.is_file():
            missing.append(rel); continue
        data = p.read_bytes()
        files.append({"path": f"skill-brain/wiki/{rel}", "rel": rel,
                      "bytes": len(data), "sha256": sha_bytes(data)})
    return {"purpose": "团队Skill同版: 拉取后逐件验sha256, 不一致不装",
            "install_rule": "任一缺失/bytes不符/sha256不符 => 不装, exit 1; 全对版才可装",
            "file_count": len(files), "total_bytes": sum(f["bytes"] for f in files),
            "missing_at_generate": missing, "files": files}

def cmd_generate(a):
    m = build_manifest(Path(a.wiki))
    Path(a.out).write_text(json.dumps(m, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"manifest: {m['file_count']} files, {m['total_bytes']}B, missing={m['missing_at_generate']}")
    return 1 if m["missing_at_generate"] else 0

def cmd_verify(a):
    m = json.loads(Path(a.manifest).read_text(encoding="utf-8"))
    root = Path(a.root)
    bad = []
    for f in m["files"]:
        p = root / f["rel"]
        if not p.is_file():
            bad.append((f["rel"], "missing")); continue
        data = p.read_bytes()
        if len(data) != f["bytes"]:
            bad.append((f["rel"], f"bytes {len(data)}!={f['bytes']}"))
        elif sha_bytes(data) != f["sha256"]:
            bad.append((f["rel"], "sha256 mismatch"))
    if bad:
        print(f"判定: 不装 ({len(bad)}/{m['file_count']} 件不一致)")
        for rel, why in bad: print(f"  {rel}: {why}")
        return 1
    print(f"判定: 全对版 {m['file_count']}/{m['file_count']} 件 sha256 一致, 可装")
    return 0

def cmd_repo_diff(a):
    wiki, repo = Path(a.wiki), Path(a.repo)
    out = subprocess.run(["git", "-C", str(repo), "ls-tree", "-r", "-z", a.ref, "skill-brain/wiki"],
                         capture_output=True, check=True).stdout
    repo_files = {}
    for entry in out.decode("utf-8").split("\0"):
        if not entry: continue
        meta, path = entry.split("\t", 1)
        blob = meta.split()[2]
        data = subprocess.run(["git", "-C", str(repo), "cat-file", "blob", blob],
                              capture_output=True, check=True).stdout
        repo_files[path.removeprefix("skill-brain/wiki/")] = (len(data), sha_bytes(data))
    local = {f["rel"]: (f["bytes"], f["sha256"]) for f in build_manifest(wiki)["files"]}
    same = sorted(r for r in local if r in repo_files and local[r] == repo_files[r])
    differ = sorted(r for r in local if r in repo_files and local[r] != repo_files[r])
    local_only = sorted(r for r in local if r not in repo_files)
    repo_only = sorted(r for r in repo_files if r not in local)
    print(f"ref={a.ref} repo件={len(repo_files)} 本地同步集={len(local)}")
    print(f"同版 {len(same)}: {same}")
    print(f"异版 {len(differ)}: {[(r, local[r][0], repo_files[r][0]) for r in differ]}")
    print(f"本地有仓无 {len(local_only)}: {local_only}")
    print(f"仓有本地同步集外 {len(repo_only)}: {repo_only}")
    return 0

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); sub = ap.add_subparsers(dest="cmd", required=True)
    g = sub.add_parser("generate"); g.add_argument("--wiki", required=True); g.add_argument("--out", required=True)
    v = sub.add_parser("verify"); v.add_argument("--manifest", required=True); v.add_argument("--root", required=True)
    r = sub.add_parser("repo-diff"); r.add_argument("--wiki", required=True); r.add_argument("--repo", required=True); r.add_argument("--ref", default="origin/main")
    a = ap.parse_args()
    sys.exit({"generate": cmd_generate, "verify": cmd_verify, "repo-diff": cmd_repo_diff}[a.cmd](a))
