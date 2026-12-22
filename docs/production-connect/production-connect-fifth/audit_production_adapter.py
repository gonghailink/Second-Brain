"""生产接通五: audit 骨架接 mesh 真账本信件 (只读).

Reads today's real CMD/LIUDI letters from second-brain ledger, records each
into audit skeleton hash chain with file sha256 as evidence_ref. No writes
to ledger, no deploy.
"""
import hashlib
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "audit-skeleton"))
from audit import AuditLog, AuditError  # noqa: E402

LEDGER = Path.home() / "workspace/repos/second-brain/mesh/events/2026/12/22"


def load_letters(ledger=LEDGER):
    letters = []
    for p in sorted(Path(ledger).glob("*.json")):
        raw = p.read_bytes()
        try:
            d = json.loads(raw)
        except Exception:
            letters.append({"file": p.name, "parse_error": True})
            continue
        letters.append({
            "file": p.name,
            "id": d.get("id") or p.stem,
            "actor": d.get("from_member") or ("commander" if p.name.startswith("CMD") else "liudi"),
            "switch_word": d.get("switch_word") or "letter",
            "title": (d.get("title") or "")[:80],
            "ts": d.get("ts_bj"),
            "sha256": hashlib.sha256(raw).hexdigest(),
        })
    return letters


def run(ledger=LEDGER):
    letters = load_letters(ledger)
    ok = [x for x in letters if not x.get("parse_error")]
    log = AuditLog()
    for x in ok:
        log.record(x["actor"], "letter", x["id"], evidence_ref="sha256:" + x["sha256"],
                   detail=x["switch_word"] + " " + x["title"], ts=x["ts"])
    verify = log.verify_chain()
    by_actor = {}
    for x in ok:
        by_actor[x["actor"]] = by_actor.get(x["actor"], 0) + 1
    # negative checks: public read denied, delete reserved
    denied = {}
    for name, fn in [("public_query", lambda: log.query("public")),
                     ("delete", lambda: log.delete(1))]:
        try:
            fn(); denied[name] = None
        except AuditError as e:
            denied[name] = str(e)
    return {
        "letters_total": len(letters), "letters_parsed": len(ok),
        "parse_errors": [x["file"] for x in letters if x.get("parse_error")],
        "by_actor": by_actor, "chain": verify, "denied": denied,
        "audit_entries": len(log.query("admin")),
    }


if __name__ == "__main__":
    result = run()
    (HERE / "live-result.json").write_text(json.dumps(result, ensure_ascii=False, indent=2))
    print(json.dumps(result, ensure_ascii=False, indent=2))
