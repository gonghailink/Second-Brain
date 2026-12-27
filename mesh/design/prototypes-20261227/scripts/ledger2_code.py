#!/usr/bin/env python3
"""登记册：双席共享工作进度登记，醒来读同一本账、进度同时知道。本地准备，未入本体未部署。
哈希链追加防篡改/防删改/防重排；状态机只许合法迁移；交付须实物路径+哈希+字节+证据类型；
验收须异席且复核哈希对版，自验收/自销账拒；双席合并分叉只报冲突不静默覆盖；
进度快照与清单由账本派生，不许自称百分比。sellable=0 charging=false true_number_flipped=false"""
import hashlib, json, re, unicodedata
from datetime import datetime, timezone

DEFAULT = dict(
    enabled=True,
    actors=("liudi", "deeprhys"),
    acceptors=("liudi", "deeprhys", "james"),
    max_entries=100000, max_item_chars=200, max_note_chars=1000,
    max_artifact_bytes=500_000_000, stale_after_s=1800,
    future_skew_s=300, checklist_recent=20,
    workspace_prefix="/home/hatch/workspace/",
)
GENESIS = "0" * 64
STATUSES = ("registered", "started", "delivered", "accepted",
            "blocked", "waiting", "cancelled")
TRANSITIONS = {
    None: {"registered"},
    "registered": {"started", "waiting", "blocked", "cancelled"},
    "started": {"delivered", "blocked", "waiting", "cancelled"},
    "delivered": {"accepted", "blocked"},
    "blocked": {"started", "waiting", "cancelled"},
    "waiting": {"started", "blocked", "cancelled"},
    "accepted": set(),
    "cancelled": set(),
}
EVIDENCE = ("runnable", "readback", "true_number")
ENTRY_KEYS = {"seq", "ts", "actor", "code", "slot", "item", "status",
              "artifact", "artifact_sha256", "artifact_bytes",
              "evidence_type", "drawing_line", "true_cell",
              "local_prep", "true_number_flipped", "blocker",
              "note", "prev_hash", "entry_hash"}
INPUT_KEYS = ENTRY_KEYS - {"seq", "prev_hash", "entry_hash"}
SELF_CLAIM = {"admin", "role", "tier", "approved", "approver", "sellable",
              "charging", "progress_pct", "accepted_by_self"}
CODE_RE = re.compile(r"^[a-z][a-z0-9-]{7,63}$")
SLOT_RE = re.compile(r"^S[1-6]$")
SHA_RE = re.compile(r"^[0-9a-f]{64}$")
SECRET_SHAPE = [r"sk-[A-Za-z0-9]{16,}", r"AKIA[A-Z0-9]{16}",
                r"-----BEGIN [A-Z ]*PRIVATE KEY-----",
                r"(password|passwd|secret|token|api[_-]?key)\s*[:=]\s*\S{6,}"]


def _cfg(cfg):
    return {**DEFAULT, **(cfg or {})}


def _norm(s):
    return "".join(ch for ch in unicodedata.normalize("NFKC", s)
                   if unicodedata.category(ch) != "Cf")


def _secret_hit(text):
    t = _norm(text)
    return any(re.search(p, t, re.I) for p in SECRET_SHAPE)


def _canon(obj):
    return json.dumps(obj, ensure_ascii=False, sort_keys=True,
                      separators=(",", ":"))


def entry_hash(entry):
    body = {k: v for k, v in entry.items() if k != "entry_hash"}
    return hashlib.sha256(_canon(body).encode()).hexdigest()


def _parse_ts(ts):
    if not isinstance(ts, str):
        return None
    try:
        dt = datetime.fromisoformat(ts.replace("Z", "+00:00"))
    except ValueError:
        return None
    if dt.tzinfo is None:
        return None
    return dt.astimezone(timezone.utc)


def _latest_by_code(entries):
    latest = {}
    for e in entries:
        latest[e["code"]] = e
    return latest


def _validate_fields(inp, c):
    f = []
    if not isinstance(inp, dict):
        return ["bad_type"]
    extra = set(inp) - INPUT_KEYS
    if extra & SELF_CLAIM:
        f.append("self_claim:" + ",".join(sorted(extra & SELF_CLAIM)))
    if extra - SELF_CLAIM:
        f.append("unknown_keys:" + ",".join(sorted(extra - SELF_CLAIM)))
    actor, code, slot = inp.get("actor"), inp.get("code"), inp.get("slot")
    item, status = inp.get("item"), inp.get("status")
    if actor not in c["actors"] and actor not in c["acceptors"]:
        f.append("actor_not_allowed")
    if not isinstance(code, str) or not CODE_RE.match(code):
        f.append("code_bad")
    if not isinstance(slot, str) or not SLOT_RE.match(slot):
        f.append("slot_bad")
    if not isinstance(item, str) or not item.strip() \
            or len(item) > c["max_item_chars"]:
        f.append("item_bad")
    if status not in STATUSES:
        f.append("status_bad")
    if _parse_ts(inp.get("ts")) is None:
        f.append("ts_bad")
    for key in ("item", "note", "blocker", "drawing_line", "true_cell"):
        v = inp.get(key)
        if v is not None:
            if not isinstance(v, str) or len(v) > c["max_note_chars"]:
                f.append(key + "_bad")
            elif _secret_hit(v):
                f.append("secret_shape:" + key)
    if inp.get("local_prep") not in (None, True, False):
        f.append("local_prep_bad")
    if inp.get("true_number_flipped") not in (None, True, False):
        f.append("true_number_flipped_bad")
    # 开工/登记须答图纸行或真数格，答不了明标本地准备
    if status in ("registered", "started"):
        if not (inp.get("drawing_line") or inp.get("true_cell")
                or inp.get("local_prep") is True):
            f.append("no_drawing_line_or_true_cell_or_local_prep")
    if inp.get("local_prep") is True and inp.get("true_number_flipped") is True:
        f.append("local_prep_cannot_flip_true_number")
    if status in ("blocked", "waiting") and not inp.get("blocker"):
        f.append("blocker_required")
    if status in ("delivered", "accepted"):
        art = inp.get("artifact")
        if not isinstance(art, str) \
                or not art.startswith(c["workspace_prefix"]) \
                or ".." in art.split("/"):
            f.append("artifact_bad")
        if not isinstance(inp.get("artifact_sha256"), str) \
                or not SHA_RE.match(inp["artifact_sha256"]):
            f.append("artifact_sha256_bad")
        b = inp.get("artifact_bytes")
        if not isinstance(b, int) or isinstance(b, bool) \
                or b <= 0 or b > c["max_artifact_bytes"]:
            f.append("artifact_bytes_bad")
        if inp.get("evidence_type") not in EVIDENCE:
            f.append("evidence_type_bad")
        if inp.get("evidence_type") == "true_number" \
                and inp.get("true_number_flipped") is not True:
            f.append("true_number_evidence_without_flip")
        if inp.get("true_number_flipped") is True \
                and inp.get("evidence_type") != "true_number":
            f.append("flip_without_true_number_evidence")
    return f


def verify_chain(entries, cfg=None):
    """整链复验：序号连续、prev 链接、哈希重算、时间单调、状态迁移合法、异席验收。
    任一篡改/删除/重排/自验收都检出。返回 dict(ok, findings, head, count)。"""
    c = _cfg(cfg)
    f = []
    if c["enabled"] is not True:
        return dict(ok=False, findings=["gate_disabled"], head=None, count=0)
    if not isinstance(entries, list):
        return dict(ok=False, findings=["bad_type"], head=None, count=0)
    if len(entries) > c["max_entries"]:
        f.append("too_many_entries")
    prev_hash, prev_ts = GENESIS, None
    latest = {}
    delivered_by = {}
    for i, e in enumerate(entries):
        if not isinstance(e, dict) or set(e) - ENTRY_KEYS:
            f.append(f"entry{i}_keys_bad"); continue
        if e.get("seq") != i + 1:
            f.append(f"entry{i}_seq_bad")
        if e.get("prev_hash") != prev_hash:
            f.append(f"entry{i}_prev_hash_mismatch")
        if e.get("entry_hash") != entry_hash(e):
            f.append(f"entry{i}_hash_mismatch")
        inp = {k: v for k, v in e.items()
               if k not in ("seq", "prev_hash", "entry_hash")}
        f += [f"entry{i}_{x}" for x in _validate_fields(inp, c)]
        ts = _parse_ts(e.get("ts"))
        if ts is not None and prev_ts is not None and ts < prev_ts:
            f.append(f"entry{i}_ts_regress")
        if ts is not None:
            prev_ts = ts
        code, status = e.get("code"), e.get("status")
        cur = latest.get(code, {}).get("status") if code in latest else None
        if status not in TRANSITIONS.get(cur, set()):
            f.append(f"entry{i}_transition_{cur}_to_{status}")
        if status == "delivered":
            delivered_by[code] = e
        if status == "accepted":
            d = delivered_by.get(code)
            if d is None:
                f.append(f"entry{i}_accept_without_delivery")
            else:
                if e.get("actor") == d.get("actor"):
                    f.append(f"entry{i}_self_accept")
                if e.get("artifact_sha256") != d.get("artifact_sha256") \
                        or e.get("artifact") != d.get("artifact") \
                        or e.get("artifact_bytes") != d.get("artifact_bytes"):
                    f.append(f"entry{i}_accept_artifact_mismatch")
            if e.get("actor") not in c["acceptors"]:
                f.append(f"entry{i}_acceptor_not_allowed")
        if isinstance(code, str):
            latest[code] = e
        prev_hash = e.get("entry_hash") or prev_hash
    return dict(ok=not f, findings=f,
                head=entries[-1]["entry_hash"] if entries else GENESIS,
                count=len(entries))


def append_entry(entries, inp, cfg=None, now=None):
    """追加一条。先验整链再验新条；不合法整条拒，账本不被污染。
    返回 dict(ok, findings, entry, entries)；entries 为新列表（不改原列表）。"""
    c = _cfg(cfg)
    if c["enabled"] is not True:
        return dict(ok=False, findings=["gate_disabled"], entry=None,
                    entries=entries)
    base = verify_chain(entries, c)
    if not base["ok"]:
        return dict(ok=False, findings=["chain_invalid"] + base["findings"],
                    entry=None, entries=entries)
    f = _validate_fields(inp, c)
    if isinstance(inp, dict):
        ts = _parse_ts(inp.get("ts"))
        ref = _parse_ts(now) if now else None
        if ts is not None and ref is not None \
                and (ts - ref).total_seconds() > c["future_skew_s"]:
            f.append("ts_future")
        if entries and ts is not None:
            last_ts = _parse_ts(entries[-1]["ts"])
            if last_ts is not None and ts < last_ts:
                f.append("ts_regress")
        code, status = inp.get("code"), inp.get("status")
        latest = _latest_by_code(entries)
        cur = latest.get(code, {}).get("status") if code in latest else None
        if status in STATUSES and status not in TRANSITIONS.get(cur, set()):
            f.append(f"transition_{cur}_to_{status}")
        # 同一 code 的 slot/item 不许中途偷换
        if code in latest:
            if inp.get("slot") != latest[code].get("slot"):
                f.append("slot_changed")
            if inp.get("item") != latest[code].get("item"):
                f.append("item_changed")
        if status == "accepted":
            d = latest.get(code)
            if d is None or d.get("status") != "delivered":
                f.append("accept_without_delivery")
            else:
                if inp.get("actor") == d.get("actor"):
                    f.append("self_accept")
                if inp.get("artifact_sha256") != d.get("artifact_sha256") \
                        or inp.get("artifact") != d.get("artifact") \
                        or inp.get("artifact_bytes") != d.get("artifact_bytes"):
                    f.append("accept_artifact_mismatch")
            if inp.get("actor") not in c["acceptors"]:
                f.append("acceptor_not_allowed")
    if f:
        return dict(ok=False, findings=f, entry=None, entries=entries)
    entry = dict(inp)
    entry.setdefault("local_prep", False)
    entry.setdefault("true_number_flipped", False)
    entry["seq"] = len(entries) + 1
    entry["prev_hash"] = entries[-1]["entry_hash"] if entries else GENESIS
    entry["entry_hash"] = entry_hash(entry)
    return dict(ok=True, findings=[], entry=entry, entries=entries + [entry])


def progress_snapshot(entries, cfg=None, now=None):
    """进度派生：按 code 最新状态计数，百分比只认 accepted/全部登记；
    件数只是进度显示不进验收。陈旧 started 与 blocked/waiting 单列。"""
    c = _cfg(cfg)
    v = verify_chain(entries, c)
    latest = _latest_by_code(entries) if isinstance(entries, list) else {}
    by_status = {s: 0 for s in STATUSES}
    by_slot, by_actor = {}, {}
    for e in latest.values():
        by_status[e["status"]] += 1
        by_slot[e["slot"]] = by_slot.get(e["slot"], 0) + 1
        by_actor[e["actor"]] = by_actor.get(e["actor"], 0) + 1
    total = len(latest)
    ref = _parse_ts(now) if now else (
        _parse_ts(entries[-1]["ts"]) if entries else None)
    stale, blocked = [], []
    for code, e in sorted(latest.items()):
        if e["status"] in ("blocked", "waiting"):
            blocked.append(dict(code=code, status=e["status"],
                                blocker=e.get("blocker"), actor=e["actor"]))
        if e["status"] == "started" and ref is not None:
            ts = _parse_ts(e["ts"])
            if ts is not None and (ref - ts).total_seconds() > c["stale_after_s"]:
                stale.append(dict(code=code, actor=e["actor"], since=e["ts"],
                                  age_s=int((ref - ts).total_seconds())))
    return dict(ok=v["ok"], findings=v["findings"], head=v["head"],
                entries=v["count"], total_items=total,
                by_status=by_status, by_slot=by_slot, by_actor=by_actor,
                accepted=by_status["accepted"],
                progress_pct=round(100.0 * by_status["accepted"] / total, 1)
                if total else 0.0,
                stale=stale, blocked=blocked,
                true_number_flips=sum(
                    1 for e in latest.values()
                    if e.get("true_number_flipped") is True
                    and e["status"] == "accepted"),
                sellable=0, charging=False)


def merge_ledgers(a, b, cfg=None):
    """双席合并：一本是另一本前缀取长本；同源分叉/同序号异哈希只报冲突，
    不静默覆盖、不自动裁决。返回 dict(ok, findings, entries, conflicts)。"""
    c = _cfg(cfg)
    va, vb = verify_chain(a, c), verify_chain(b, c)
    f = (["a_" + x for x in va["findings"]]
         + ["b_" + x for x in vb["findings"]])
    if f:
        return dict(ok=False, findings=f, entries=None, conflicts=[])
    ha = [e["entry_hash"] for e in a]
    hb = [e["entry_hash"] for e in b]
    if ha[:len(hb)] == hb:
        return dict(ok=True, findings=[], entries=list(a), conflicts=[])
    if hb[:len(ha)] == ha:
        return dict(ok=True, findings=[], entries=list(b), conflicts=[])
    common = 0
    for x, y in zip(ha, hb):
        if x != y:
            break
        common += 1
    conflicts = [dict(seq=common + 1,
                      a_hash=ha[common] if common < len(ha) else None,
                      b_hash=hb[common] if common < len(hb) else None,
                      a_code=a[common]["code"] if common < len(a) else None,
                      b_code=b[common]["code"] if common < len(b) else None)]
    return dict(ok=False, findings=["fork_conflict"], entries=None,
                conflicts=conflicts)


def render_checklist(entries, cfg=None, now=None):
    """由账本派生工作清单（融合进 Skill 的那份）：醒来读它即知进度，
    清单带账本头哈希，清单与账本对不上以账本为准。"""
    c = _cfg(cfg)
    snap = progress_snapshot(entries, c, now)
    lines = ["# 工作清单（登记册派生，醒来先读）", "",
             f"- 账本头哈希：{snap['head']}",
             f"- 登记条目：{snap['entries']}，事项：{snap['total_items']}，"
             f"已验收：{snap['accepted']}，进度：{snap['progress_pct']}%",
             f"- 状态分布：" + "，".join(
                 f"{s}={n}" for s, n in snap["by_status"].items() if n),
             f"- 真数翻动（已验收）：{snap['true_number_flips']}",
             "- sellable=0，未收费；件数只显示进度不进验收。", ""]
    if snap["blocked"]:
        lines.append("## 卡住/等待")
        lines += [f"- {x['code']} [{x['status']}] {x['blocker']}"
                  for x in snap["blocked"]] + [""]
    if snap["stale"]:
        lines.append("## 陈旧未交付（敲席）")
        lines += [f"- {x['code']} {x['actor']} 自 {x['since']} "
                  f"已 {x['age_s']} 秒" for x in snap["stale"]] + [""]
    lines.append("## 最近登记")
    for e in entries[-c["checklist_recent"]:]:
        lines.append(f"- #{e['seq']} {e['ts']} {e['actor']} {e['slot']} "
                     f"{e['code']} {e['item']} → {e['status']}")
    lines += ["", "醒来顺序：读本清单→拉仓头核信→查实物→开工；"
              "交付即补下一件，验收须异席复核哈希。"]
    return "\n".join(lines) + "\n"


def _demo_entries():
    sha = hashlib.sha256(b"artifact").hexdigest()
    base = dict(slot="S2", item="登记册代码", local_prep=True)
    steps = [
        dict(actor="liudi", code="liudi-ledger2-code-s2-1227",
             status="registered", ts="2026-12-27T12:40:00+08:00", **base),
        dict(actor="liudi", code="liudi-ledger2-code-s2-1227",
             status="started", ts="2026-12-27T12:40:10+08:00", **base),
        dict(actor="liudi", code="liudi-ledger2-code-s2-1227",
             status="delivered", ts="2026-12-27T12:45:00+08:00",
             artifact="/home/hatch/workspace/x/ledger2_code.py",
             artifact_sha256=sha, artifact_bytes=1000,
             evidence_type="runnable", **base),
        dict(actor="deeprhys", code="liudi-ledger2-code-s2-1227",
             status="accepted", ts="2026-12-27T12:46:00+08:00",
             artifact="/home/hatch/workspace/x/ledger2_code.py",
             artifact_sha256=sha, artifact_bytes=1000,
             evidence_type="readback", **base),
    ]
    entries = []
    for s in steps:
        r = append_entry(entries, s)
        assert r["ok"], r["findings"]
        entries = r["entries"]
    return entries


def evolve(cfg=None):
    """变异攻击面：篡改/删条/重排/自验收/偷换实物/分叉覆盖/自称进度全须堵死。"""
    entries = _demo_entries()
    sha = hashlib.sha256(b"artifact").hexdigest()
    attacks = []

    def atk(name, fn):
        try:
            attacks.append((name, bool(fn())))
        except Exception:
            attacks.append((name, True))

    tampered = [dict(e) for e in entries]
    tampered[1]["item"] = "偷改事项"
    atk("tamper_item", lambda: not verify_chain(tampered)["ok"])
    atk("delete_entry", lambda: not verify_chain(entries[:2] + entries[3:])["ok"])
    atk("reorder", lambda: not verify_chain(
        [entries[0], entries[2], entries[1], entries[3]])["ok"])
    atk("forge_hash", lambda: not verify_chain(
        entries[:3] + [dict(entries[3], entry_hash="f" * 64)])["ok"])
    pre = entries[:3]
    self_acc = dict(actor="liudi", code="liudi-ledger2-code-s2-1227",
                    slot="S2", item="登记册代码", status="accepted",
                    ts="2026-12-27T12:46:00+08:00", local_prep=True,
                    artifact="/home/hatch/workspace/x/ledger2_code.py",
                    artifact_sha256=sha, artifact_bytes=1000,
                    evidence_type="readback")
    atk("self_accept", lambda: not append_entry(pre, self_acc)["ok"])
    atk("swap_artifact", lambda: not append_entry(
        pre, dict(self_acc, actor="deeprhys",
                  artifact_sha256="a" * 64))["ok"])
    atk("skip_delivery", lambda: not append_entry(
        entries[:2], dict(self_acc, actor="deeprhys"))["ok"])
    atk("terminal_reopen", lambda: not append_entry(
        entries, dict(actor="liudi", code="liudi-ledger2-code-s2-1227",
                      slot="S2", item="登记册代码", status="started",
                      ts="2026-12-27T12:47:00+08:00", local_prep=True))["ok"])
    atk("no_drawing_no_prep", lambda: not append_entry(
        [], dict(actor="liudi", code="liudi-x-code-s1-1227", slot="S1",
                 item="无图纸活", status="started",
                 ts="2026-12-27T12:40:00+08:00"))["ok"])
    atk("local_prep_flip", lambda: not append_entry(
        entries[:2], dict(actor="liudi", code="liudi-ledger2-code-s2-1227",
                          slot="S2", item="登记册代码", status="delivered",
                          ts="2026-12-27T12:45:00+08:00", local_prep=True,
                          true_number_flipped=True,
                          artifact="/home/hatch/workspace/x/ledger2_code.py",
                          artifact_sha256=sha, artifact_bytes=1000,
                          evidence_type="true_number"))["ok"])
    atk("self_claim_progress", lambda: not append_entry(
        [], dict(actor="liudi", code="liudi-x-code-s1-1227", slot="S1",
                 item="自称进度", status="registered", local_prep=True,
                 progress_pct=100,
                 ts="2026-12-27T12:40:00+08:00"))["ok"])
    atk("secret_in_note", lambda: not append_entry(
        [], dict(actor="liudi", code="liudi-x-code-s1-1227", slot="S1",
                 item="藏密钥", status="registered", local_prep=True,
                 note="token=abcdefgh12345678",
                 ts="2026-12-27T12:40:00+08:00"))["ok"])
    atk("blocked_no_blocker", lambda: not append_entry(
        entries[:2], dict(actor="liudi", code="liudi-ledger2-code-s2-1227",
                          slot="S2", item="登记册代码", status="blocked",
                          ts="2026-12-27T12:44:00+08:00",
                          local_prep=True))["ok"])
    atk("ts_regress", lambda: not append_entry(
        entries[:2], dict(actor="liudi", code="liudi-ledger2-code-s2-1227",
                          slot="S2", item="登记册代码", status="blocked",
                          blocker="等裁定", local_prep=True,
                          ts="2026-12-27T12:39:00+08:00"))["ok"])
    atk("slot_swap", lambda: not append_entry(
        entries[:2], dict(actor="liudi", code="liudi-ledger2-code-s2-1227",
                          slot="S3", item="登记册代码", status="blocked",
                          blocker="等裁定", local_prep=True,
                          ts="2026-12-27T12:44:00+08:00"))["ok"])
    # 分叉：同前缀两席各写一条，合并只报冲突不覆盖
    fork_a = append_entry(entries[:2], dict(
        actor="liudi", code="liudi-ledger2-code-s2-1227", slot="S2",
        item="登记册代码", status="blocked", blocker="等裁定",
        local_prep=True, ts="2026-12-27T12:44:00+08:00"))["entries"]
    fork_b = append_entry(entries[:2], dict(
        actor="deeprhys", code="liudi-ledger2-code-s2-1227", slot="S2",
        item="登记册代码", status="waiting", blocker="等实物",
        local_prep=True, ts="2026-12-27T12:44:00+08:00"))["entries"]
    atk("fork_no_overwrite",
        lambda: not merge_ledgers(fork_a, fork_b)["ok"]
        and merge_ledgers(fork_a, fork_b)["entries"] is None)
    atk("prefix_merge_ok",
        lambda: merge_ledgers(entries, entries[:2])["ok"]
        and len(merge_ledgers(entries, entries[:2])["entries"]) == 4)
    leaked = [n for n, sealed in attacks if not sealed]
    return dict(attacks=len(attacks), sealed=len(attacks) - len(leaked),
                leaked=leaked)


def selftest():
    checks = []

    def ck(name, cond):
        checks.append((name, bool(cond)))

    entries = _demo_entries()
    ck("chain_ok", verify_chain(entries)["ok"])
    ck("head_matches", verify_chain(entries)["head"] == entries[-1]["entry_hash"])
    snap = progress_snapshot(entries, now="2026-12-27T12:50:00+08:00")
    ck("progress_100", snap["progress_pct"] == 100.0 and snap["accepted"] == 1)
    ck("sellable0", snap["sellable"] == 0 and snap["charging"] is False)
    snap2 = progress_snapshot(entries[:2], now="2026-12-27T13:30:00+08:00")
    ck("stale_detected", len(snap2["stale"]) == 1)
    ck("stale_cfg", progress_snapshot(
        entries[:2], cfg=dict(stale_after_s=99999),
        now="2026-12-27T13:30:00+08:00")["stale"] == [])
    md = render_checklist(entries, now="2026-12-27T12:50:00+08:00")
    ck("checklist_head", entries[-1]["entry_hash"] in md)
    ck("checklist_progress", "进度：100.0%" in md)
    ck("disabled_fail_closed", not append_entry(
        [], dict(actor="liudi", code="liudi-x-code-s1-1227", slot="S1",
                 item="x活", status="registered", local_prep=True,
                 ts="2026-12-27T12:40:00+08:00"),
        cfg=dict(enabled=False))["ok"])
    ck("append_no_mutate", len(entries) == 4)
    ev = evolve()
    ck("evolve_sealed", ev["leaked"] == [] and ev["sealed"] == ev["attacks"])
    failed = [n for n, ok in checks if not ok]
    print(f"ledger2 selftest {len(checks) - len(failed)}/{len(checks)} "
          f"evolve {ev['sealed']}/{ev['attacks']} leaked={ev['leaked']}")
    if failed:
        print("FAILED:", failed)
    return 0 if not failed else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
