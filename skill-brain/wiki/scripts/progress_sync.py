#!/usr/bin/env python3
"""Skill大脑进度同步机制 v1 (CMD202612250320, 2026-12-25)

一次完善口径:
- log.jsonl 只记实物指针: ts/slot/actor/event/artifact/sha256/bytes/status/note(一句话)
  不记闪念、不记凭证: 字段名或值命中凭证模式直接拒绝写入 (fail-closed)。
- log 哈希链: 每行 entry_hash = sha256(prev_hash + canonical_json(本行除entry_hash)),
  篡改/删行/乱序 verify 必点名。append-only, 纠错用新行 supersedes 旧行, 不改旧行。
- manifest.jsonl 一源一行 (承 pilot), hash 变才重编, 没变 skip 有账 (compile-log)。
- hot.md derived 只放指针+一句话状态, 由 log 尾部+开关账尾部生成, 可删可重建。
- 同步 GitHub 私仓/团队 Skill: bundle 清单 (路径+sha256+bytes) 先行;
  推仓闸: 无 --chair-approved <裁定引用> 只出 dry-run 计划不推 (主席裁后推,
  不自动乱推未验收的); 推仓即门铃叫醒对方拉取, 对方按 bundle hash 对账。
- 双账底账: report 出实物数/总字节/log行数/token变化(无真数恒 null 待补不垫)。
- 三层不破: 正本唯一真相, manifest/log 只记账, hot/derived 可重建, 无第四真相源。

用法:
  progress_sync.py append --slot S4 --actor liudi --event 交付 --artifact <path> --status done --note "..."
  progress_sync.py hot [--ledger ~/hooks/state/switch-ledger.jsonl]
  progress_sync.py verify
  progress_sync.py bundle [--out bundle.json]
  progress_sync.py push-plan [--chair-approved <ref>]   # 无裁定引用恒 dry-run
  progress_sync.py report
"""
import argparse, hashlib, json, os, re, sys
from datetime import datetime, timezone, timedelta

WIKI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOG = os.path.join(WIKI, "log.jsonl")
MANIFEST = os.path.join(WIKI, "manifest.jsonl")
HOT = os.path.join(WIKI, "hot.md")
CST = timezone(timedelta(hours=8))
GENESIS = "0" * 64
# 凭证拦截: 字段名与值双查, 命中拒绝 (只记指针不记值)
CRED_KEY = re.compile(r"(token|secret|password|passwd|api[_-]?key|credential|private[_-]?key|bearer|cookie|session)", re.I)
CRED_VAL = re.compile(r"(sk-[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{20,}|github_pat_|AKIA[0-9A-Z]{16}|-----BEGIN|eyJ[A-Za-z0-9_-]{20,}\.)")
ALLOWED_EVENTS = {"开工", "交付", "验收", "销账", "卡点", "裁定", "同步", "纠错"}

def now():
    return datetime.now(CST).isoformat(timespec="seconds")

def sha256_bytes(b): return hashlib.sha256(b).hexdigest()
def sha256_file(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""): h.update(chunk)
    return h.hexdigest()

def read_log():
    if not os.path.exists(LOG): return []
    rows = []
    with open(LOG, encoding="utf-8") as f:
        for i, line in enumerate(f, 1):
            line = line.strip()
            if line: rows.append((i, json.loads(line)))
    return rows

def canonical(row):
    return json.dumps({k: v for k, v in row.items() if k != "entry_hash"},
                      ensure_ascii=False, sort_keys=True, separators=(",", ":"))

def entry_hash(prev, row):
    return sha256_bytes((prev + canonical(row)).encode("utf-8"))

def check_no_credential(row):
    for k, v in row.items():
        if CRED_KEY.search(str(k)):
            raise SystemExit(f"拒绝写入: 字段名命中凭证模式 {k} (log只记实物指针不记凭证)")
        if isinstance(v, str) and CRED_VAL.search(v):
            raise SystemExit(f"拒绝写入: 字段 {k} 值命中凭证模式 (log只记实物指针不记凭证)")

def cmd_append(a):
    if a.event not in ALLOWED_EVENTS:
        raise SystemExit(f"拒绝写入: event 须为 {sorted(ALLOWED_EVENTS)} 之一, 闪念不进 log")
    art = os.path.expanduser(a.artifact)
    if not os.path.isfile(art):
        raise SystemExit(f"拒绝写入: 实物不存在 {a.artifact} (没实物不记交付)")
    rows = read_log()
    prev = rows[-1][1]["entry_hash"] if rows else GENESIS
    row = {"seq": (rows[-1][1]["seq"] + 1 if rows else 1), "ts": now(),
           "slot": a.slot, "actor": a.actor, "event": a.event,
           "artifact": a.artifact, "sha256": sha256_file(art),
           "bytes": os.path.getsize(art), "status": a.status,
           "note": (a.note or "")[:200], "prev_hash": prev}
    if a.supersedes: row["supersedes"] = a.supersedes
    check_no_credential(row)
    row["entry_hash"] = entry_hash(prev, row)
    with open(LOG, "a", encoding="utf-8") as f:
        f.write(json.dumps(row, ensure_ascii=False) + "\n")
    print(json.dumps({"appended_seq": row["seq"], "entry_hash": row["entry_hash"],
                      "artifact": a.artifact, "sha256": row["sha256"], "bytes": row["bytes"]},
                     ensure_ascii=False))

def resolve_artifact(p):
    """log artifact 路径解析: 绝对/~/ 原样; 相对路径以 wiki 目录为基准
    (log 住 wiki/, 相对指针默认相对 wiki), 不依赖调用方 cwd——
    旧版直接 expanduser 后按 cwd 找, cwd 非 wiki 时相对件全误报缺失。
    候选序: wiki/rel > wiki父目录/rel (兼容 wiki/ 前缀) > cwd/rel;
    都不存在返回 wiki/rel, 缺失点名仍报原登记串。"""
    p = os.path.expanduser(p or "")
    if os.path.isabs(p):
        return os.path.normpath(p)
    for cand in (os.path.join(WIKI, p),
                 os.path.join(os.path.dirname(WIKI), p),
                 os.path.join(os.getcwd(), p)):
        if os.path.isfile(cand):
            return os.path.normpath(cand)
    return os.path.normpath(os.path.join(WIKI, p))

def cmd_verify(_a):
    rows = read_log(); prev = GENESIS; problems = []
    for i, row in rows:
        if row.get("prev_hash") != prev:
            problems.append(f"line{i} seq{row.get('seq')} prev_hash断链")
        if entry_hash(row.get("prev_hash", ""), row) != row.get("entry_hash"):
            problems.append(f"line{i} seq{row.get('seq')} entry_hash不符(篡改或乱序)")
        try: check_no_credential(row)
        except SystemExit as e: problems.append(f"line{i} {e}")
        art = resolve_artifact(row.get("artifact", ""))
        # superseded 按解析后绝对路径比对: 相对/绝对两种登记串指同一实物也算取代
        superseded = any(r2.get("supersedes") == row.get("seq") or (resolve_artifact(r2.get("artifact", "")) == art and r2.get("seq", 0) > row.get("seq", 0)) for _, r2 in rows)
        if os.path.isfile(art):
            if sha256_file(art) != row.get("sha256") and not superseded:
                problems.append(f"line{i} seq{row.get('seq')} 实物hash已变(过期,须新行登记): {row.get('artifact')}")
        else:
            problems.append(f"line{i} seq{row.get('seq')} 实物缺失: {row.get('artifact')}")
        prev = row.get("entry_hash", prev)
    man = 0
    if os.path.exists(MANIFEST):
        man = sum(1 for l in open(MANIFEST, encoding="utf-8") if l.strip())
    print(json.dumps({"log_rows": len(rows), "manifest_rows": man,
                      "chain_ok": not problems, "problems": problems}, ensure_ascii=False))
    return 0 if not problems else 1

def cmd_hot(a):
    rows = read_log()
    lines = ["# hot 快照 (derived, 可删可重建, 只放指针)",
             f"- 生成: {now()}; log行数: {len(rows)}; manifest: wiki/manifest.jsonl",
             "- 身份指针: ~/IDENTITY.md; 规则指针: ~/AGENTS.md; 记忆指针: ~/MEMORY.md",
             "- 入口指针(两入口, 目录卡15张不含此二, 新席勿漏): ①触发入口 custom-skills/flash-ignition/SKILL.md (唯一入口, 触发表指回本wiki) ②章法入口 custom-skills/obsidian-wiki-brain/SKILL.md (薄格10h, 三层不破)",
             "## 最近进度 (log尾部, 实物指针)"]
    for _, r in rows[-12:]:
        lines.append(f"- seq{r['seq']} {r['ts']} {r['slot']} {r['event']} {r['artifact']} sha256:{r['sha256'][:12]} {r['status']}")
    ledger = os.path.expanduser(a.ledger)
    if os.path.exists(ledger):
        latest = {}
        for line in open(ledger, encoding="utf-8"):
            try: r = json.loads(line)
            except Exception: continue
            if r.get("slot") in ("S1","S2","S3","S4","S5","S6"):
                latest[r["slot"]] = r
        lines.append("## 开工队列指针 (开关账每槽最新, file-order)")
        for s in sorted(latest):
            r = latest[s]
            lines.append(f"- {s} {r.get('code','?')} {r.get('event', r.get('action','?'))} @{r.get('ts','?')}")
    lines.append("- 未结: 以 log/开关账/正本为准, hot 与账冲突以账为准当场重写")
    text = "\n".join(lines) + "\n"
    with open(HOT, "w", encoding="utf-8") as f: f.write(text)
    print(json.dumps({"hot": HOT, "bytes": len(text.encode()), "sha256": sha256_bytes(text.encode())}, ensure_ascii=False))

def bundle_files():
    out = []
    for name in ("manifest.jsonl", "log.jsonl", "hot.md", "README.md"):
        p = os.path.join(WIKI, name)
        if os.path.isfile(p):
            out.append({"path": f"skill-brain/wiki/{name}", "local": p,
                        "sha256": sha256_file(p), "bytes": os.path.getsize(p)})
    p = os.path.abspath(__file__)
    out.append({"path": "skill-brain/wiki/scripts/progress_sync.py", "local": p,
                "sha256": sha256_file(p), "bytes": os.path.getsize(p)})
    return out

def cmd_bundle(a):
    files = bundle_files()
    bundle = {"generated_at": now(), "repo": "gonghailink/Second-Brain",
              "purpose": "团队Skill同版: 对方拉取后按sha256逐件对账, 不符不装",
              "files": [{k: v for k, v in f.items() if k != "local"} for f in files],
              "total_bytes": sum(f["bytes"] for f in files)}
    if a.out:
        with open(os.path.expanduser(a.out), "w", encoding="utf-8") as f:
            json.dump(bundle, f, ensure_ascii=False, indent=2)
    print(json.dumps(bundle, ensure_ascii=False))

def cmd_push_plan(a):
    files = bundle_files()
    if not a.chair_approved:
        print(json.dumps({"mode": "dry-run", "reason": "无主席裁定引用, 不自动乱推未验收的 (主席裁后推)",
                          "files": [f["path"] for f in files],
                          "total_bytes": sum(f["bytes"] for f in files)}, ensure_ascii=False))
        return 0
    print(json.dumps({"mode": "ready-to-push", "chair_approved_ref": a.chair_approved,
                      "files": [{k: v for k, v in f.items() if k != "local"} for f in files],
                      "next": "单次push_files推bundle, 推仓即门铃叫醒对方拉取hash对账, 回读对版才记同步行"},
                     ensure_ascii=False))

def cmd_report(_a):
    rows = read_log()
    arts = {r["artifact"] for _, r in rows}
    print(json.dumps({"log_rows": len(rows), "artifacts_registered": len(arts),
                      "artifact_bytes_sum": sum(r["bytes"] for _, r in rows),
                      "token_change": None, "token_note": "无真数恒null待补不垫",
                      "dual_ledger": "实物数×log行数可查, 空转藏不住"}, ensure_ascii=False))

def main():
    p = argparse.ArgumentParser(); sub = p.add_subparsers(dest="cmd", required=True)
    ap = sub.add_parser("append")
    ap.add_argument("--slot", required=True); ap.add_argument("--actor", required=True)
    ap.add_argument("--event", required=True); ap.add_argument("--artifact", required=True)
    ap.add_argument("--status", default="done"); ap.add_argument("--note", default="")
    ap.add_argument("--supersedes", type=int)
    hp = sub.add_parser("hot"); hp.add_argument("--ledger", default="~/hooks/state/switch-ledger.jsonl")
    sub.add_parser("verify")
    bp = sub.add_parser("bundle"); bp.add_argument("--out")
    pp = sub.add_parser("push-plan"); pp.add_argument("--chair-approved")
    sub.add_parser("report")
    a = p.parse_args()
    fn = {"append": cmd_append, "hot": cmd_hot, "verify": cmd_verify,
          "bundle": cmd_bundle, "push-plan": cmd_push_plan, "report": cmd_report}[a.cmd]
    sys.exit(fn(a) or 0)

if __name__ == "__main__":
    main()
