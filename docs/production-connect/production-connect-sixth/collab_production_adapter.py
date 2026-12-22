"""生产接通六: collab SOCK-10 接今日真实协同账本信件(只读,不发信不写D1)。"""
import json, glob, sys, pathlib, collections
ROOT = pathlib.Path.home() / "workspace/brain-maintenance/realwork-20261222"
sys.path.insert(0, str(ROOT / "collab-chat-skeleton"))
from collab_chat import CollabChat, GateError, SWITCH_WORDS, REALTIME_TIER
LEDGER = pathlib.Path.home() / "workspace/repos/second-brain/mesh/events/2026/12/22"

def load_letters(ledger=LEDGER):
    files = sorted(glob.glob(str(ledger / "*.json")))
    letters, errors = [], []
    for f in files:
        try:
            d = json.load(open(f, encoding="utf-8"))
            if not d.get("id") or not d.get("title"):
                errors.append({"file": pathlib.Path(f).name, "error": "MISSING_ID_OR_TITLE"})
                continue
            letters.append(d)
        except Exception as e:
            errors.append({"file": pathlib.Path(f).name, "error": type(e).__name__})
    letters.sort(key=lambda d: (d.get("ts_bj") or "", d["id"]))
    return files, letters, errors

def actor_of(d):
    a = d.get("from_member")
    if a in ("commander", "liudi"):
        return a
    return "liudi" if d["id"].startswith("LIUDI") else "commander"

def run(ledger=LEDGER):
    files, letters, errors = load_letters(ledger)
    chat = CollabChat()
    cid = chat.create_channel("commander", "admin", "协同账本 2026-12-22")
    chat.join(cid, "liudi", "member")
    by_actor = collections.Counter()
    switch_mapped = collections.Counter()
    switch_unmapped = collections.Counter()
    seqs = []
    for d in letters:
        actor = actor_of(d)
        by_actor[actor] += 1
        sw = d.get("switch_word") or ""
        if sw in SWITCH_WORDS:
            switch_mapped[sw] += 1
        else:
            switch_unmapped[sw or "(none)"] += 1
            sw = ""
        seq = chat.post(cid, actor, "admin" if actor == "commander" else "member",
                        f"[{d['id']}] {d['title']}", switch_word=sw,
                        idempotency_key=d["id"])
        seqs.append(seq)
    # 幂等复投首封: 不重记
    first = letters[0] if letters else None
    dup_seq = None
    if first:
        dup_seq = chat.post(cid, actor_of(first), "member", f"[{first['id']}] {first['title']}",
                            idempotency_key=first["id"])
    msgs, cursor, tier = chat.poll(cid, "liudi", since_seq=0, limit=100000)
    tail, tail_cursor, _ = chat.poll(cid, "commander", since_seq=cursor)
    denied = {}
    try:
        chat.poll(cid, "outsider")
    except GateError as e:
        denied["outsider_poll"] = str(e)
    flushed, pending = chat.flush_batch()
    return {
        "date": "2026-12-22",
        "ledger_files": len(files),
        "letters_parsed": len(letters),
        "parse_errors": errors,
        "posted": len(msgs),
        "by_actor": dict(sorted(by_actor.items())),
        "switch_mapped": dict(sorted(switch_mapped.items())),
        "switch_unmapped_kept_as_plain": dict(sorted(switch_unmapped.items())),
        "seq_first": seqs[0] if seqs else None,
        "seq_last": seqs[-1] if seqs else None,
        "poll_cursor": cursor,
        "poll_tail_empty": tail == [] and tail_cursor == cursor,
        "realtime_tier": tier,
        "idempotent_repost_seq": dup_seq,
        "idempotent_ok": dup_seq == (seqs[0] if seqs else None),
        "denied": denied,
        "flush_batch": {"flushed": flushed, "pending": pending, "cap_per_day": 1000},
        "audit_entries": len(chat.audit_log(cid)),
        "latest_letter_id": letters[-1]["id"] if letters else None,
        "latest_ts_bj": letters[-1].get("ts_bj") if letters else None,
    }

if __name__ == "__main__":
    result = run()
    out = pathlib.Path(__file__).parent / "live-result.json"
    out.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(result, ensure_ascii=False, indent=2))
