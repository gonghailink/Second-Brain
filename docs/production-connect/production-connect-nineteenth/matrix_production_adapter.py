"""Production connect 19: matrix-social SOCK-13 <- today's real mesh ledger letters (read-only).
Switch stays default-off in production; enable() here is in-memory probe only, not an opening."""
import glob, json, os, sys
BASE = os.path.expanduser("~/workspace/brain-maintenance/realwork-20261222")
sys.path.insert(0, os.path.join(BASE, "matrix-social-skeleton"))
from matrix_social import MatrixSocial, Member, GateError

def expect_err(fn):
    try:
        fn(); return None
    except GateError as e:
        return str(e)

def run():
    files = sorted(glob.glob(os.path.expanduser("~/workspace/repos/second-brain/mesh/events/2026/12/22/*.json")))
    counts = {"commander": 0, "liudi": 0, "other": 0}
    for f in files:
        stem = os.path.basename(f)
        if stem.startswith("CMD"): counts["commander"] += 1
        elif stem.startswith("LIUDI"): counts["liudi"] += 1
        else: counts["other"] += 1
    m = MatrixSocial()
    default_off = expect_err(lambda: m.create_group("commander", "platform"))
    non_platform_enable = expect_err(lambda: m.enable("user", ["platform"]))
    m.enable("platform", ["platform"])  # in-memory probe only
    gid = m.create_group("commander", "platform")
    m.add_member(gid, "commander", Member("liudi", "member", "platform"))
    vendor_gate = expect_err(lambda: m.add_member(gid, "commander", Member("vendor-x", "member", "vendor")))
    unlabelled = expect_err(lambda: m.add_member(gid, "commander", Member("ai-x", "ai_third_party", "platform")))
    byo_no_key = expect_err(lambda: m.add_member(gid, "commander", Member("ai-byo", "ai_byo", "platform")))
    m.add_member(gid, "commander", Member("ai-x", "ai_third_party", "platform", labelled=True))
    tagged = m.post(gid, "ai-x", "probe")
    non_member = expect_err(lambda: m.post(gid, "outsider", "probe"))
    m.remove_member(gid, "commander", "ai-x")
    result = {
        "letters": len(files), "by_seat": counts,
        "switch_default": "off", "default_off_gate": default_off,
        "non_platform_enable": non_platform_enable,
        "group_members": sorted(m.groups[gid].members),
        "vendor_circle_gate": vendor_gate, "unlabelled_third_party": unlabelled,
        "byo_no_key_ref": byo_no_key, "third_party_tag": tagged,
        "non_member_post": non_member, "audit": len(m.audit_log(gid)),
        "enable_scope": "in-memory probe only, production switch remains default-off",
        "deployed": 0, "production_ui": "0/20", "sellable": 0,
    }
    return result

if __name__ == "__main__":
    r = run()
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "live-result.json")
    json.dump(r, open(out, "w"), ensure_ascii=False, indent=2)
    print(json.dumps(r, ensure_ascii=False))
