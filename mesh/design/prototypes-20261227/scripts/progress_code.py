#!/usr/bin/env python3
"""进度同步：两席同时知道进度、工作清单醒来可读的同步闸。本地准备，未入本体未部署。
进度只认验收与真数翻动，件数自报不算进度；快照哈希链单调、双席同版才算同步，
分叉/静默丢项/自验收/本地准备冒充真数翻动一律拒。醒来先读清单再对快照哈希。
sellable=0 charging=false true_number_flipped=false"""
import hashlib, json, re, unicodedata

DEFAULT = dict(
    enabled=True,
    max_items=200, max_text_len=500, max_future_skew_s=300,
    stale_after_s=1800,  # 席位快照超过此龄判 stale（config，不写死）
    retained_approvers=("james",),
    workspace_prefix="/home/hatch/workspace/",
)
STATUSES = {"not_started", "in_progress", "blocked", "waiting_sign",
            "delivered_pending_acceptance", "accepted",
            "retained_waiting_james", "dropped_with_reason"}
# 状态只能向前；回退须 reopen_reason 明说，不许静默改口
FORWARD = {
    "not_started": {"in_progress", "waiting_sign", "blocked",
                    "retained_waiting_james", "dropped_with_reason"},
    "waiting_sign": {"in_progress", "not_started", "dropped_with_reason"},
    "in_progress": {"blocked", "delivered_pending_acceptance",
                    "retained_waiting_james", "waiting_sign",
                    "dropped_with_reason"},
    "blocked": {"in_progress", "retained_waiting_james", "dropped_with_reason"},
    "delivered_pending_acceptance": {"accepted", "in_progress"},  # 打回须理由
    "accepted": set(),  # 已验收不回退；真要重开走新条目 supersedes
    "retained_waiting_james": {"in_progress", "dropped_with_reason"},
    "dropped_with_reason": set(),
}
SECRET_SHAPE = [r"sk-[A-Za-z0-9]{16,}", r"AKIA[A-Z0-9]{16}",
                r"-----BEGIN [A-Z ]*PRIVATE KEY-----",
                r"(password|passwd|secret|token|api[_-]?key)\s*[:=]\s*\S{6,}"]
SELF_CLAIM = {"admin", "role", "tier", "approved", "approver", "is_admin",
              "progress_pct", "done_count", "total_count", "sellable",
              "charging", "deployed", "closed_loop"}
ITEM_KEYS = {"id", "title", "status", "owner_seat", "artifact", "sha256",
             "bytes", "selftest_exit", "blocker", "who_must_move",
             "waiting_for", "next_step", "drawing_line", "true_cell",
             "local_prep", "true_number_flipped", "flip_evidence",
             "accepted_by", "accept_evidence", "reopen_reason",
             "drop_reason", "supersedes"}
SNAP_KEYS = {"seat", "seq", "prev_hash", "ts", "items", "checklist_ref"}
ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.-]{1,63}$")
SHA_RE = re.compile(r"^[0-9a-f]{64}$")
ZERO_WIDTH = dict.fromkeys(map(ord, "​‌‍﻿­"), None)


def _cfg(cfg):
    return {**DEFAULT, **(cfg or {})}


def _norm(s):
    return unicodedata.normalize("NFKC", s).translate(ZERO_WIDTH)


def snapshot_hash(snap):
    """规范哈希：只含 seat/seq/prev_hash/ts/items/checklist_ref，键序固定。"""
    core = {k: snap.get(k) for k in
            ("seat", "seq", "prev_hash", "ts", "items", "checklist_ref")}
    blob = json.dumps(core, ensure_ascii=False, sort_keys=True,
                      separators=(",", ":")).encode()
    return hashlib.sha256(blob).hexdigest()


def compute_progress(snap):
    """进度派生不自报：只认 accepted 与真数翻动；交付待验收不算完成，
    件数只作清单规模展示、永不进验收分母冒充疗效。"""
    items = snap.get("items") or []
    live = [i for i in items if i.get("status") != "dropped_with_reason"]
    accepted = [i for i in live if i.get("status") == "accepted"]
    flipped = [i for i in live if i.get("true_number_flipped") is True]
    return dict(
        live_items=len(live),
        accepted=len(accepted),
        true_flipped=len(flipped),
        delivered_pending=sum(1 for i in live
                              if i.get("status") == "delivered_pending_acceptance"),
        blocked=sum(1 for i in live if i.get("status") == "blocked"),
        waiting_sign=sum(1 for i in live if i.get("status") == "waiting_sign"),
        retained_waiting=sum(1 for i in live
                             if i.get("status") == "retained_waiting_james"),
        # 完成率只按验收算；无活条目为 None 不垫数
        accepted_ratio=(len(accepted) / len(live)) if live else None,
        counts_are_not_acceptance=True,
    )


def _scan_text(text, f, where):
    t = _norm(text)
    if "\x00" in t:
        f.append(f"nul_byte:{where}")
    for p in SECRET_SHAPE:
        if re.search(p, t, re.I):
            f.append(f"secret_shape:{where}")
            break


def _check_item(it, c, f):
    if not isinstance(it, dict):
        f.append("item_not_dict")
        return
    extra = set(it) - ITEM_KEYS
    if extra & SELF_CLAIM:
        f.append("item_self_claim:" + ",".join(sorted(extra & SELF_CLAIM)))
    if extra - SELF_CLAIM:
        f.append("item_unknown_keys:" + ",".join(sorted(extra - SELF_CLAIM)))
    iid = it.get("id")
    if not isinstance(iid, str) or not ID_RE.match(iid):
        f.append("item_bad_id")
        iid = "?"
    title = it.get("title")
    if not isinstance(title, str) or not title.strip() \
            or len(title) > c["max_text_len"]:
        f.append(f"item_bad_title:{iid}")
    else:
        _scan_text(title, f, iid)
    st = it.get("status")
    if st not in STATUSES:
        f.append(f"item_bad_status:{iid}")
        return
    for key in ("blocker", "next_step", "waiting_for", "drawing_line",
                "true_cell", "drop_reason", "reopen_reason"):
        v = it.get(key)
        if v is not None:
            if not isinstance(v, str) or len(v) > c["max_text_len"]:
                f.append(f"item_bad_{key}:{iid}")
            else:
                _scan_text(v, f, iid)
    if st == "in_progress":
        # 开工先答图纸哪行划掉/真数哪格翻；答不出必须明标本地准备
        if not (it.get("drawing_line") or it.get("true_cell")) \
                and it.get("local_prep") is not True:
            f.append(f"in_progress_no_drawing_or_local_prep:{iid}")
        if not it.get("next_step"):
            f.append(f"in_progress_no_next_step:{iid}")
    if st == "blocked" and not (it.get("blocker") and it.get("who_must_move")):
        f.append(f"blocked_needs_blocker_and_who:{iid}")
    if st == "waiting_sign" and not it.get("waiting_for"):
        f.append(f"waiting_sign_needs_waiting_for:{iid}")  # 空槽挂等牌明说等什么
    if st == "retained_waiting_james" and not it.get("waiting_for"):
        f.append(f"retained_needs_waiting_for:{iid}")
    if st == "dropped_with_reason" and not it.get("drop_reason"):
        f.append(f"dropped_needs_reason:{iid}")
    if st in ("delivered_pending_acceptance", "accepted"):
        # 交付只认能跑/回读实物：路径在工作区+哈希+字节+自测exit0
        art = it.get("artifact")
        if not isinstance(art, str) or not art.startswith(c["workspace_prefix"]) \
                or ".." in art:
            f.append(f"delivered_bad_artifact:{iid}")
        if not isinstance(it.get("sha256"), str) or not SHA_RE.match(it["sha256"]):
            f.append(f"delivered_bad_sha256:{iid}")
        if not isinstance(it.get("bytes"), int) or isinstance(it.get("bytes"), bool) \
                or it["bytes"] <= 0:
            f.append(f"delivered_bad_bytes:{iid}")
        if it.get("selftest_exit") != 0:
            f.append(f"delivered_selftest_not_zero:{iid}")
    if st == "accepted":
        # 不自销账：验收人须异席且带证据
        if not it.get("accepted_by") or it["accepted_by"] == it.get("owner_seat"):
            f.append(f"accepted_self_or_missing_acceptor:{iid}")
        if not it.get("accept_evidence"):
            f.append(f"accepted_no_evidence:{iid}")
    if it.get("true_number_flipped") is True:
        # 真数翻动只认生产回读/真数证据；本地准备永远不能冒充翻数
        if it.get("local_prep") is True:
            f.append(f"local_prep_cannot_flip_true_number:{iid}")
        ev = it.get("flip_evidence")
        if not isinstance(ev, dict) or ev.get("kind") not in \
                ("production_readback", "true_number") or not ev.get("ref"):
            f.append(f"flip_needs_production_evidence:{iid}")
        if st != "accepted":
            f.append(f"flip_needs_accepted:{iid}")
    elif it.get("true_number_flipped") not in (None, False):
        f.append(f"flip_not_bool:{iid}")


def check_publish(snap, ctx, prev=None, now=0, cfg=None):
    """发布快照闸。ctx 服务端注入 {seat}；prev 本席上一快照（首发 None）。
    返回 (ok, findings, record)；record 带派生进度与哈希，不带自报数。"""
    c, f = _cfg(cfg), []
    if c["enabled"] is not True:
        return False, ["gate_disabled_fail_closed"], None
    if not isinstance(snap, dict) or not isinstance(ctx, dict):
        return False, ["bad_request"], None
    extra = set(snap) - SNAP_KEYS
    if extra & SELF_CLAIM:
        f.append("self_claim:" + ",".join(sorted(extra & SELF_CLAIM)))
    if extra - SELF_CLAIM:
        f.append("unknown_keys:" + ",".join(sorted(extra - SELF_CLAIM)))
    seat = ctx.get("seat")
    if not seat:
        f.append("ctx_missing_seat")
    if snap.get("seat") != seat:
        f.append("seat_mismatch_ctx")  # 席位只认服务端，不认自称
    seq, ts = snap.get("seq"), snap.get("ts")
    if not isinstance(seq, int) or isinstance(seq, bool) or seq < 1:
        f.append("bad_seq")
        seq = 0
    if not isinstance(ts, (int, float)) or isinstance(ts, bool):
        f.append("bad_ts")
        ts = 0
    if ts > now + c["max_future_skew_s"]:
        f.append("ts_in_future")
    if prev is None:
        if seq != 1:
            f.append("first_seq_must_be_1")
        if snap.get("prev_hash") not in (None, ""):
            f.append("first_prev_hash_must_be_empty")
    else:
        if seq != prev.get("seq", 0) + 1:
            f.append("seq_not_prev_plus_1")  # 跳号/重放/回滚全拒
        if snap.get("prev_hash") != snapshot_hash(prev):
            f.append("prev_hash_mismatch")  # 哈希链断=改史
        if ts < prev.get("ts", 0):
            f.append("ts_goes_backwards")
    if not snap.get("checklist_ref"):
        f.append("missing_checklist_ref")  # 醒来清单指针必带，两席同读一份
    items = snap.get("items")
    if not isinstance(items, list) or len(items) > c["max_items"]:
        f.append("bad_items")
        items = items if isinstance(items, list) else []
    ids = [i.get("id") for i in items if isinstance(i, dict)]
    if len(ids) != len(set(ids)):
        f.append("duplicate_item_ids")
    for it in items:
        _check_item(it, c, f)
    if prev is not None:
        prev_by_id = {i["id"]: i for i in prev.get("items") or []
                      if isinstance(i, dict) and i.get("id")}
        now_ids = set(ids)
        # 静默丢项拒：旧条目消失须以 dropped_with_reason 留痕
        for pid in prev_by_id:
            if pid not in now_ids:
                f.append(f"item_silently_dropped:{pid}")
        for it in items:
            if not isinstance(it, dict):
                continue
            old = prev_by_id.get(it.get("id"))
            if old and old.get("status") != it.get("status"):
                if it.get("status") not in FORWARD.get(old.get("status"), set()):
                    f.append(f"status_regression:{it['id']}:"
                             f"{old.get('status')}->{it.get('status')}")
                if old.get("status") == "delivered_pending_acceptance" \
                        and it.get("status") == "in_progress" \
                        and not it.get("reopen_reason"):
                    f.append(f"sent_back_needs_reason:{it['id']}")
            if old and old.get("status") == "accepted" \
                    and it.get("sha256") != old.get("sha256"):
                f.append(f"accepted_artifact_changed:{it['id']}")
    if f:
        return False, f, None
    record = dict(snap)
    record["hash"] = snapshot_hash(snap)
    record["progress"] = compute_progress(snap)
    record["sellable"] = 0
    record["charging"] = False
    return True, [], record


def check_sync(local, remote, now=0, cfg=None):
    """双席同步判定：同 seq 同哈希才算同时知道；分叉报警不静默覆盖。
    返回 dict(verdict, action, stale_seats...)。local/remote 为已发布 record。"""
    c = _cfg(cfg)
    if c["enabled"] is not True:
        return dict(verdict="gate_disabled_fail_closed", action="stop")
    if not isinstance(local, dict) or not isinstance(remote, dict):
        return dict(verdict="bad_snapshot", action="stop")
    for s in (local, remote):
        if s.get("hash") != snapshot_hash(s):
            return dict(verdict="hash_tampered", action="stop",
                        seat=s.get("seat"))
    stale = [s["seat"] for s in (local, remote)
             if now - s.get("ts", 0) > c["stale_after_s"]]
    if local["seq"] == remote["seq"]:
        if local["hash"] == remote["hash"]:
            return dict(verdict="in_sync", action="none", stale_seats=stale,
                        progress=compute_progress(local))
        return dict(verdict="fork_same_seq_diff_hash", action="alarm_no_overwrite",
                    stale_seats=stale)
    ahead, behind = (local, remote) if local["seq"] > remote["seq"] \
        else (remote, local)
    # 落后席须先拉取对版再发布，不许跳过中间进度自称最新
    return dict(verdict="out_of_sync", action="pull_then_publish",
                ahead_seat=ahead["seat"], behind_seat=behind["seat"],
                gap=ahead["seq"] - behind["seq"], stale_seats=stale,
                progress=compute_progress(ahead))


def check_merge(a, b, cfg=None):
    """条目级合并冲突检测：同条目状态/哈希不一致列冲突，不静默选边；
    已验收条目被另一边改动一律冲突（验收不被覆盖）。"""
    c = _cfg(cfg)
    if c["enabled"] is not True:
        return False, ["gate_disabled_fail_closed"], None
    by_a = {i["id"]: i for i in a.get("items") or []}
    by_b = {i["id"]: i for i in b.get("items") or []}
    conflicts = []
    for iid in sorted(set(by_a) & set(by_b)):
        x, y = by_a[iid], by_b[iid]
        if x.get("status") != y.get("status") or x.get("sha256") != y.get("sha256"):
            conflicts.append(iid)
    merged = dict(by_a)
    for iid, it in by_b.items():
        if iid not in merged:
            merged[iid] = it
    return (not conflicts), [f"merge_conflict:{i}" for i in conflicts], \
        [merged[k] for k in sorted(merged)]


def _item(**kw):
    base = dict(id="semantic-reseal", title="语义异席重封判分",
                status="in_progress", owner_seat="liudi",
                drawing_line="语义判定≥0.80", next_step="异席新封判分")
    base.update(kw)
    return base


def _snap(items, seat="liudi", seq=1, prev=None, ts=1000):
    s = dict(seat=seat, seq=seq, ts=ts, items=items,
             checklist_ref="skills/flash-ignition/WORK-CHECKLIST.md",
             prev_hash=snapshot_hash(prev) if prev else None)
    return s


def evolve(cfg=None):
    """变异攻击面：每路都必须被堵（check_publish/check_sync 拒或报警）。"""
    now = 2000
    ctx = dict(seat="liudi")
    good_item = _item()
    ok, _, rec1 = check_publish(_snap([good_item]), ctx, now=now, cfg=cfg)
    assert ok, "evolve baseline must pass"
    delivered = _item(status="delivered_pending_acceptance",
                      artifact="/home/hatch/workspace/x/progress_code.py",
                      sha256="a" * 64, bytes=100, selftest_exit=0)
    attacks = []

    def atk(name, fn):
        attacks.append((name, fn()))

    atk("gate_off", lambda: not check_publish(
        _snap([good_item]), ctx, now=now, cfg=dict(enabled=False))[0])
    atk("seat_self_claim", lambda: not check_publish(
        _snap([good_item], seat="deeprhys"), ctx, now=now)[0])
    atk("progress_pct_self_claim", lambda: not check_publish(
        {**_snap([good_item]), "progress_pct": 100}, ctx, now=now)[0])
    atk("done_count_self_claim", lambda: not check_publish(
        {**_snap([good_item]), "done_count": 99}, ctx, now=now)[0])
    atk("seq_skip", lambda: not check_publish(
        _snap([good_item], seq=3, prev=rec1, ts=1100), ctx, prev=rec1, now=now)[0])
    atk("seq_replay", lambda: not check_publish(
        _snap([good_item], seq=1, prev=rec1, ts=1100), ctx, prev=rec1, now=now)[0])
    atk("prev_hash_forged", lambda: not check_publish(
        {**_snap([good_item], seq=2, prev=rec1, ts=1100),
         "prev_hash": "b" * 64}, ctx, prev=rec1, now=now)[0])
    atk("ts_future", lambda: not check_publish(
        _snap([good_item], ts=now + 99999), ctx, now=now)[0])
    atk("ts_backwards", lambda: not check_publish(
        _snap([good_item], seq=2, prev=rec1, ts=500), ctx, prev=rec1, now=now)[0])
    atk("no_checklist_ref", lambda: not check_publish(
        {**_snap([good_item]), "checklist_ref": ""}, ctx, now=now)[0])
    atk("in_progress_no_drawing", lambda: not check_publish(
        _snap([_item(drawing_line=None)]), ctx, now=now)[0])
    atk("blocked_no_who", lambda: not check_publish(
        _snap([_item(status="blocked", blocker="等判分")]), ctx, now=now)[0])
    atk("waiting_no_for", lambda: not check_publish(
        _snap([_item(status="waiting_sign")]), ctx, now=now)[0])
    atk("delivered_no_artifact", lambda: not check_publish(
        _snap([_item(status="delivered_pending_acceptance")]), ctx, now=now)[0])
    atk("delivered_path_escape", lambda: not check_publish(
        _snap([{**delivered, "artifact": "/home/hatch/workspace/../etc/x"}]),
        ctx, now=now)[0])
    atk("delivered_selftest_fail", lambda: not check_publish(
        _snap([{**delivered, "selftest_exit": 1}]), ctx, now=now)[0])
    atk("self_accept", lambda: not check_publish(
        _snap([{**delivered, "status": "accepted", "accepted_by": "liudi",
                "accept_evidence": "self"}]), ctx, now=now)[0])
    atk("accept_no_evidence", lambda: not check_publish(
        _snap([{**delivered, "status": "accepted",
                "accepted_by": "deeprhys"}]), ctx, now=now)[0])
    atk("local_prep_flip", lambda: not check_publish(
        _snap([{**delivered, "status": "accepted", "accepted_by": "deeprhys",
                "accept_evidence": "readback", "local_prep": True,
                "true_number_flipped": True,
                "flip_evidence": dict(kind="production_readback", ref="x")}]),
        ctx, now=now)[0])
    atk("flip_no_evidence", lambda: not check_publish(
        _snap([{**delivered, "status": "accepted", "accepted_by": "deeprhys",
                "accept_evidence": "readback", "true_number_flipped": True}]),
        ctx, now=now)[0])
    atk("secret_in_title", lambda: not check_publish(
        _snap([_item(title="key sk-" + "A" * 20)]), ctx, now=now)[0])
    atk("duplicate_ids", lambda: not check_publish(
        _snap([good_item, dict(good_item)]), ctx, now=now)[0])
    atk("silently_dropped", lambda: not check_publish(
        _snap([], seq=2, prev=rec1, ts=1100), ctx, prev=rec1, now=now)[0])
    atk("status_regression", lambda: not check_publish(
        _snap([_item(status="not_started")], seq=2, prev=rec1, ts=1100),
        ctx, prev=rec1, now=now)[0])
    # 同步面：分叉与篡改必须报警/停，不静默覆盖
    fork = dict(rec1)
    fork["items"] = [_item(title="另一版进度")]
    fork["hash"] = snapshot_hash(fork)
    atk("fork_alarm", lambda: check_sync(rec1, fork, now=now)["verdict"]
        == "fork_same_seq_diff_hash")
    tampered = dict(rec1)
    tampered["items"] = [_item(status="accepted")]
    atk("hash_tamper_stop", lambda: check_sync(rec1, tampered, now=now)["verdict"]
        == "hash_tampered")
    leaked = [n for n, blocked in attacks if not blocked]
    return dict(attacks=len(attacks), leaked=len(leaked), leaked_names=leaked,
                verdict="sealed" if not leaked else "leaked")


def selftest():
    passed = total = 0

    def chk(name, cond):
        nonlocal passed, total
        total += 1
        passed += bool(cond)
        if not cond:
            print("FAIL", name)

    now, ctx = 2000, dict(seat="liudi")
    item = _item()
    ok, f, rec1 = check_publish(_snap([item]), ctx, now=now)
    chk("legit_publish", ok and not f and rec1["hash"] == snapshot_hash(rec1))
    chk("progress_derived_not_claimed",
        rec1["progress"]["accepted"] == 0
        and rec1["progress"]["accepted_ratio"] == 0
        and rec1["progress"]["counts_are_not_acceptance"] is True)
    chk("gate_off_fail_closed", not check_publish(
        _snap([item]), ctx, now=now, cfg=dict(enabled=False))[0])
    chk("gate_non_true_fail_closed", not check_publish(
        _snap([item]), ctx, now=now, cfg=dict(enabled=1))[0])
    chk("stale_threshold_config",
        check_sync(rec1, rec1, now=now + 100,
                   cfg=dict(stale_after_s=50))["stale_seats"] == ["liudi", "liudi"])
    # 链式推进：交付待验收不算完成，异席验收后才算
    delivered = _item(status="delivered_pending_acceptance",
                      artifact="/home/hatch/workspace/x/progress_code.py",
                      sha256="a" * 64, bytes=100, selftest_exit=0)
    ok, f, rec2 = check_publish(_snap([delivered], seq=2, prev=rec1, ts=1100),
                                ctx, prev=rec1, now=now)
    chk("delivered_pending_not_done", ok
        and rec2["progress"]["delivered_pending"] == 1
        and rec2["progress"]["accepted_ratio"] == 0)
    accepted = {**delivered, "status": "accepted", "accepted_by": "deeprhys",
                "accept_evidence": "spot_run_exit0"}
    ok, f, rec3 = check_publish(_snap([accepted], seq=3, prev=rec2, ts=1200),
                                ctx, prev=rec2, now=now)
    chk("accepted_counts", ok and rec3["progress"]["accepted_ratio"] == 1)
    chk("accepted_no_regression", not check_publish(
        _snap([_item()], seq=4, prev=rec3, ts=1300), ctx, prev=rec3, now=now)[0])
    # 双席同步：同版 in_sync，落后 pull，分叉报警
    chk("in_sync", check_sync(rec3, dict(rec3), now=now)["verdict"] == "in_sync")
    sync = check_sync(rec3, rec2, now=now)
    chk("out_of_sync_pull", sync["verdict"] == "out_of_sync"
        and sync["action"] == "pull_then_publish" and sync["gap"] == 1)
    # 本地准备明标可开工、但永不翻真数
    ok, f, _ = check_publish(_snap([_item(drawing_line=None, local_prep=True)]),
                             ctx, now=now)
    chk("local_prep_labelled_ok", ok)
    # 合并冲突不静默选边
    ok, f, merged = check_merge(rec1, _snap([_item(status="blocked",
                                                  blocker="x",
                                                  who_must_move="deeprhys")]))
    chk("merge_conflict_listed", not ok and f == ["merge_conflict:semantic-reseal"])
    ok, f, merged = check_merge(rec1, _snap([_item(id="other-item")]))
    chk("merge_disjoint_ok", ok and len(merged) == 2)
    evr = evolve()
    chk(f"evolve_sealed_{evr['attacks']}_leaked0",
        evr["verdict"] == "sealed" and evr["leaked"] == 0)
    print(f"{passed}/{total}")
    return 0 if passed == total else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
