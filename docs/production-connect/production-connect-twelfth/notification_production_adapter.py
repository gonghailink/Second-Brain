"""生产接通十二: notification SOCK-20 接今日真实协同账本信件(只读分级入箱,外部不直发)。
映射律(明标): level=routine 或标题含心跳 -> silent 静默; 标题含卡点/阻塞 -> blocker;
标题含保留域/待批 -> reserved; level=urgent -> deviation; 其余 -> milestone。
无 evidence 字段的信件按骨架律拒绝通知(evidence_required),不虚报。"""
import collections, glob, hashlib, json, pathlib, sys
ROOT = pathlib.Path.home() / "workspace/brain-maintenance/realwork-20261222"
sys.path.insert(0, str(ROOT / "notification-skeleton"))
from notification import NotificationSkeleton
LEDGER = pathlib.Path.home() / "workspace/repos/second-brain/mesh/events/2026/12/22"

def classify(d):
    title = d.get("title") or ""
    if d.get("level") == "routine" or "心跳" in title:
        return "routine"
    if "卡点" in title or "阻塞" in title:
        return "blocker"
    if "保留域" in title or "待批" in title:
        return "reserved"
    if d.get("level") == "urgent":
        return "deviation"
    return "milestone"

def run(ledger=LEDGER):
    files = sorted(glob.glob(str(pathlib.Path(ledger) / "*.json")))
    n = NotificationSkeleton()
    platform = {"id": "platform", "circle": "platform"}
    levels, outcomes, errors = collections.Counter(), collections.Counter(), []
    parsed = 0
    for f in files:
        try:
            raw = pathlib.Path(f).read_bytes()
            d = json.loads(raw.decode("utf-8"))
        except Exception as e:
            errors.append({"file": pathlib.Path(f).name, "error": type(e).__name__})
            continue
        parsed += 1
        level = classify(d)
        levels[level] += 1
        to_user = d.get("to") or "commander"
        if to_user == "deeprhys":
            to_user = "commander"
        evidence = d.get("evidence") or None
        r = n.notify(platform, to_user, level, d.get("title") or d.get("id") or pathlib.Path(f).stem,
                     d.get("id") or pathlib.Path(f).stem, channel="letter",
                     evidence=(hashlib.sha256(raw).hexdigest() if evidence else None))
        outcomes["notified" if r.get("ok") else r.get("why")] += 1
    # 负测: 重复投递抑制 / 外部通道只待批 / blocker 不可静音 / 成员只能通知自己 / 无证据拒绝
    first = next((u for u in n.inbox if n.inbox[u]), "commander")
    dup_key = next(iter(n.seen))[1] if n.seen else "none"
    denied = {
        "duplicate": n.notify(platform, first, "milestone", "dup", dup_key,
                              channel="letter", evidence="x").get("why"),
        "external_email": n.notify(platform, "commander", "milestone", "ext", "ext-1",
                                   channel="email", evidence="x").get("why"),
        "mute_blocker": n.set_pref({"id": "commander"}, "blocker", False).get("why"),
        "member_other": n.notify({"id": "liudi", "circle": "user"}, "commander",
                                 "milestone", "hi", "m-1", evidence="x").get("why"),
        "no_evidence": n.notify(platform, "commander", "milestone", "hi", "m-2").get("why"),
        "heartbeat": n.notify(platform, "commander", "heartbeat", "hb", "m-3",
                              evidence="x").get("why"),
    }
    return {"ledger_files": len(files), "letters_parsed": parsed, "parse_errors": errors,
            "levels": dict(sorted(levels.items())), "outcomes": dict(sorted(outcomes.items())),
            "inbox_unread": {u: n.unread(u) for u in sorted(n.inbox)},
            "pending_external": len(n.pending_external), "denied": denied,
            "audit_entries": len(n.audit_log())}

if __name__ == "__main__":
    r = run()
    out = pathlib.Path(__file__).parent / "live-result.json"
    out.write_text(json.dumps(r, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(r, ensure_ascii=False))
