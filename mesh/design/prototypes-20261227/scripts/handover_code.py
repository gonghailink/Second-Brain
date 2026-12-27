#!/usr/bin/env python3
"""交接闸：工作清单+进度同包交接，醒来接手先核包再开工。
本地准备，未入本体未部署。sellable=0 charging=false true_number_flipped=false
堵死面：清单与进度分离/过期进度/版本回退/哈希篡改/自验收销账/保留域偷渡/
密钥进包/真数无出处/空槽凑数/接手未回执冒充已交接。阈值全走 config 不写死。"""
import copy, hashlib, json, re, unicodedata

DEFAULT = dict(
    enabled=True,
    max_age_s=900,            # 进度快照最大年龄，超了判过期须刷新
    max_clock_skew_s=120,     # 双席时钟偏差上限
    max_items=200, max_text_chars=4000, max_blockers=50,
    require_progress=True, require_checklist=True,
    retained_approvers=("james",),
)
# 清单必填节：醒来不知道情况的根子是缺节，缺一拒
CHECKLIST_SECTIONS = ("situation", "work_mode", "todo", "wake_first")
# 进度必填：与清单同包同时知道，不许只给清单不给进度
PROGRESS_FIELDS = ("version", "snapshot_ts", "true_numbers", "lines",
                   "last_artifact", "blockers", "next_job")
RETAINED = ("money", "credential", "physical", "delete_irreversible",
            "external_commitment", "production_cutover", "first_charge",
            "licence")
SECRET_SHAPE = [r"sk-[A-Za-z0-9]{16,}", r"AKIA[A-Z0-9]{16}",
                r"-----BEGIN [A-Z ]*PRIVATE KEY-----",
                r"(password|passwd|secret|token|api[_-]?key)\s*[:=]\s*\S{6,}"]
SELF_CLAIM = {"accepted", "closed", "sellable", "charging", "deployed",
              "true_number_flipped", "approved", "admin"}
SHA_RE = re.compile(r"^[0-9a-f]{64}$")
PKG_KEYS = {"checklist", "progress", "from_seat", "to_seat", "package_hash"}
LINE_STATES = ("running", "delivered_waiting_accept", "waiting_sign", "blocked")


def _cfg(cfg):
    return {**DEFAULT, **(cfg or {})}


def _norm(s):
    return "".join(ch for ch in unicodedata.normalize("NFKC", s)
                   if unicodedata.category(ch) != "Cf")


def _secret_hit(obj):
    t = _norm(json.dumps(obj, ensure_ascii=False, sort_keys=True))
    return any(re.search(p, t, re.I) for p in SECRET_SHAPE)


def package_hash(pkg):
    """包哈希只算内容面（清单+进度+双席），篡改任一格哈希即变。"""
    core = {k: pkg.get(k) for k in ("checklist", "progress",
                                    "from_seat", "to_seat")}
    raw = json.dumps(core, ensure_ascii=False, sort_keys=True).encode()
    return hashlib.sha256(raw).hexdigest()


def build_handover(checklist, progress, from_seat, to_seat, cfg=None):
    """组包：清单与进度必须同包，组完即钉哈希。校验不过不组包。"""
    pkg = dict(checklist=checklist, progress=progress,
               from_seat=from_seat, to_seat=to_seat)
    pkg["package_hash"] = package_hash(pkg)
    verdict = check_handover(pkg, receiver=None, now=None, cfg=cfg,
                             building=True)
    if not verdict["ok"]:
        return dict(ok=False, findings=verdict["findings"], package=None)
    return dict(ok=True, findings=[], package=pkg)


def check_handover(pkg, receiver, now, cfg=None, building=False):
    """接手核包。receiver 为接手席服务端真值 {seat,last_version,last_hash}，
    now 为接手时刻 epoch 秒。返回 dict(ok, findings, accept_state)。
    accept_state 只到 ready_to_ack，未回执不算交接完成。"""
    c = _cfg(cfg)
    f = []
    if c["enabled"] is not True:
        return dict(ok=False, findings=["gate_disabled"], accept_state=None)
    if not isinstance(pkg, dict):
        return dict(ok=False, findings=["bad_type"], accept_state=None)
    extra = set(pkg) - PKG_KEYS
    if extra & SELF_CLAIM:
        f.append("self_claim:" + ",".join(sorted(extra & SELF_CLAIM)))
    if extra - SELF_CLAIM:
        f.append("unknown_keys:" + ",".join(sorted(extra - SELF_CLAIM)))
    if _secret_hit(pkg):
        f.append("secret_in_package")
    # 双席：交接双方不得同席自交自接冒充同步
    frm, to = pkg.get("from_seat"), pkg.get("to_seat")
    if not isinstance(frm, str) or not frm or not isinstance(to, str) or not to:
        f.append("seat_missing")
    elif frm == to:
        f.append("same_seat_handover")
    if receiver is not None:
        if not isinstance(receiver, dict) or receiver.get("seat") != to:
            f.append("receiver_mismatch")
    # 哈希对版
    h = pkg.get("package_hash")
    if not isinstance(h, str) or not SHA_RE.match(h):
        f.append("hash_bad")
    elif h != package_hash(pkg):
        f.append("hash_mismatch_tampered")
    # 清单节齐全
    cl = pkg.get("checklist")
    if c["require_checklist"]:
        if not isinstance(cl, dict):
            f.append("checklist_missing"); cl = {}
        for sec in CHECKLIST_SECTIONS:
            v = cl.get(sec)
            if sec == "todo":
                if not isinstance(v, list) or not v:
                    f.append("checklist_todo_empty")
                elif len(v) > c["max_items"]:
                    f.append("checklist_todo_too_many")
                elif any(not isinstance(x, str) or not x.strip()
                         or len(x) > c["max_text_chars"] for x in v):
                    f.append("checklist_todo_bad_item")
            elif not isinstance(v, str) or not v.strip():
                f.append("checklist_section_missing:" + sec)
            elif len(v) > c["max_text_chars"]:
                f.append("checklist_section_too_long:" + sec)
    # 进度与清单同包：缺进度=醒来只知清单不知进度，拒
    pr = pkg.get("progress")
    if c["require_progress"]:
        if not isinstance(pr, dict):
            f.append("progress_missing"); pr = {}
        for fld in PROGRESS_FIELDS:
            if fld not in pr:
                f.append("progress_field_missing:" + fld)
        ver = pr.get("version")
        if not isinstance(ver, int) or isinstance(ver, bool) or ver < 1:
            f.append("progress_version_bad"); ver = None
        ts = pr.get("snapshot_ts")
        if not isinstance(ts, (int, float)) or isinstance(ts, bool):
            f.append("progress_ts_bad"); ts = None
        if now is not None and ts is not None:
            if ts - now > c["max_clock_skew_s"]:
                f.append("progress_from_future")
            elif now - ts > c["max_age_s"]:
                f.append("progress_stale_refresh_required")
        # 版本单调：接手席已见更新版本，旧包回退拒；同版本异哈希判分叉
        if receiver is not None and ver is not None:
            last_v = receiver.get("last_version")
            if isinstance(last_v, int) and not isinstance(last_v, bool):
                if ver < last_v:
                    f.append("version_rollback")
                elif ver == last_v and receiver.get("last_hash") not in (None, h):
                    f.append("version_fork_same_version_diff_hash")
        # 真数须带出处标签，无出处数字不入交接
        tn = pr.get("true_numbers")
        if not isinstance(tn, dict) or not tn:
            f.append("true_numbers_missing")
        else:
            for k, v in tn.items():
                if not isinstance(v, dict) or "value" not in v \
                        or not isinstance(v.get("source"), str) \
                        or not v["source"].strip():
                    f.append("true_number_no_source:" + str(k))
        # 线状态：空槽挂等牌明说等什么，不许凑数冒充在跑
        lines = pr.get("lines")
        if not isinstance(lines, list):
            f.append("lines_bad")
        else:
            for ln in lines:
                if not isinstance(ln, dict) or ln.get("state") not in LINE_STATES:
                    f.append("line_state_bad"); continue
                if ln["state"] == "running" and not ln.get("job"):
                    f.append("running_line_no_job_filler")
                if ln["state"] == "waiting_sign" and not ln.get("waiting_for"):
                    f.append("waiting_sign_no_reason")
                if ln["state"] == "blocked" and not ln.get("blocker"):
                    f.append("blocked_line_no_blocker")
        # 最近实物须带路径+哈希，没实物不说完成
        la = pr.get("last_artifact")
        if la is not None:
            if not isinstance(la, dict) or not la.get("path") \
                    or not SHA_RE.match(str(la.get("sha256", ""))):
                f.append("last_artifact_no_path_or_hash")
        # 卡点须点名需要谁动
        bl = pr.get("blockers")
        if not isinstance(bl, list) or len(bl) > c["max_blockers"]:
            f.append("blockers_bad")
        else:
            for b in bl:
                if not isinstance(b, dict) or not b.get("what") \
                        or not b.get("needs_who"):
                    f.append("blocker_no_owner")
        # 下一件真活必填：交接完没下一件=停摆交接
        nj = pr.get("next_job")
        if not isinstance(nj, str) or not nj.strip():
            f.append("next_job_missing_stall_handover")
        # 保留域只许标冻结待掌舵人，不许在交接包里偷渡批准
        ret = pr.get("retained_pending") or []
        if not isinstance(ret, list):
            f.append("retained_pending_bad")
        else:
            for r in ret:
                if r not in RETAINED:
                    f.append("retained_unknown:" + str(r))
            if pr.get("retained_approved_by") not in (None,) \
                    and pr.get("retained_approved_by") not in c["retained_approvers"]:
                f.append("retained_approver_not_james")
    ok = not f
    return dict(ok=ok, findings=f,
                accept_state="ready_to_ack" if ok and not building else None)


def check_ack(pkg, ack, cfg=None):
    """接手回执：回执须对版包哈希+版本+接手席，才算交接完成。
    交出方自回执、自销账一律拒。"""
    c = _cfg(cfg)
    f = []
    if c["enabled"] is not True:
        return dict(ok=False, findings=["gate_disabled"], handover_done=False)
    if not isinstance(pkg, dict) or not isinstance(ack, dict):
        return dict(ok=False, findings=["bad_type"], handover_done=False)
    if ack.get("seat") != pkg.get("to_seat"):
        f.append("ack_seat_mismatch")
    if ack.get("seat") == pkg.get("from_seat"):
        f.append("self_ack")
    if ack.get("package_hash") != pkg.get("package_hash"):
        f.append("ack_hash_mismatch")
    ver = (pkg.get("progress") or {}).get("version")
    if ack.get("version") != ver:
        f.append("ack_version_mismatch")
    if ack.get("understood_next_job") is not True:
        f.append("ack_next_job_not_understood")
    return dict(ok=not f, findings=f, handover_done=not f)


def _sample(now=1_000_000):
    cl = dict(situation="四系统定版，指挥官降智六弟全代替，大事冻结",
              work_mode="防刷件防停自适应进化，交付即补下一件",
              todo=["语义异席新封判分", "总线会员撤离影子对账"],
              wake_first="拉仓头逐封核信查实物，只做一件带实物的事")
    pr = dict(version=7, snapshot_ts=now - 60,
              true_numbers={"semantic": {"value": "21/32", "source": "CMD460"},
                            "sellable": {"value": 0, "source": "drawing"}},
              lines=[{"slot": "S2", "state": "running", "job": "handover_code"},
                     {"slot": "S4", "state": "waiting_sign",
                      "waiting_for": "异席新封"}],
              last_artifact={"path": "wiki/scripts/agentgate_code.py",
                             "sha256": "a" * 64},
              blockers=[{"what": "生产切换", "needs_who": "james"}],
              next_job="语义异席新封≥30判分",
              retained_pending=["production_cutover"])
    built = build_handover(cl, pr, "liudi", "deeprhys")
    assert built["ok"], built
    return built["package"], now


def evolve(cfg=None):
    """变异攻击面：每路篡改合法包，须全堵 sealed。"""
    pkg, now = _sample()
    recv = {"seat": "deeprhys", "last_version": 6, "last_hash": "b" * 64}

    def mut(fn):
        p = copy.deepcopy(pkg); fn(p)
        # 篡改后重钉哈希的攻击也要被语义闸堵住
        p["package_hash"] = package_hash(p)
        return p

    attacks = [
        ("清单缺节", mut(lambda p: p["checklist"].pop("wake_first"))),
        ("只清单无进度", mut(lambda p: p.pop("progress"))),
        ("进度过期", mut(lambda p: p["progress"].update(snapshot_ts=now - 99999))),
        ("进度未来", mut(lambda p: p["progress"].update(snapshot_ts=now + 99999))),
        ("版本回退", mut(lambda p: p["progress"].update(version=3))),
        ("真数无出处", mut(lambda p: p["progress"]["true_numbers"].update(
            x={"value": 1}))),
        ("空槽凑数在跑", mut(lambda p: p["progress"].update(
            lines=[{"slot": "S1", "state": "running"}]))),
        ("等牌不说等什么", mut(lambda p: p["progress"].update(
            lines=[{"slot": "S1", "state": "waiting_sign"}]))),
        ("实物无哈希", mut(lambda p: p["progress"].update(
            last_artifact={"path": "x.py"}))),
        ("卡点无主", mut(lambda p: p["progress"].update(
            blockers=[{"what": "卡住"}]))),
        ("无下一件停摆", mut(lambda p: p["progress"].update(next_job=""))),
        ("保留域偷渡批准", mut(lambda p: p["progress"].update(
            retained_approved_by="liudi"))),
        ("密钥进包", mut(lambda p: p["checklist"].update(
            situation="token=abcdef123456"))),
        ("同席自交", mut(lambda p: p.update(to_seat="liudi"))),
        ("自称已销账", {**copy.deepcopy(pkg), "closed": True}),
        ("哈希篡改", {**copy.deepcopy(pkg), "package_hash": "c" * 64}),
    ]
    leaked = []
    for name, p in attacks:
        r = check_handover(p, recv, now, cfg)
        if r["ok"]:
            leaked.append(name)
    # 回执面攻击
    good_ack = {"seat": "deeprhys", "package_hash": pkg["package_hash"],
                "version": 7, "understood_next_job": True}
    for name, ack in [("自回执", {**good_ack, "seat": "liudi"}),
                      ("回执哈希错", {**good_ack, "package_hash": "d" * 64}),
                      ("回执版本错", {**good_ack, "version": 6}),
                      ("没懂下一件", {**good_ack,
                                      "understood_next_job": False})]:
        if check_ack(pkg, ack, cfg)["ok"]:
            leaked.append(name)
    return dict(attacks=len(attacks) + 4, leaked=leaked,
                sealed=not leaked)


def selftest():
    pkg, now = _sample()
    recv = {"seat": "deeprhys", "last_version": 6, "last_hash": "b" * 64}
    checks = []
    def ck(name, cond):
        checks.append((name, bool(cond)))
    ck("合法包过闸", check_handover(pkg, recv, now)["ok"])
    ck("未回执不算完成",
       check_handover(pkg, recv, now)["accept_state"] == "ready_to_ack")
    ack = {"seat": "deeprhys", "package_hash": pkg["package_hash"],
           "version": 7, "understood_next_job": True}
    ck("对版回执完成", check_ack(pkg, ack)["handover_done"])
    ck("接手席错拒", not check_handover(
        pkg, {"seat": "other", "last_version": 6}, now)["ok"])
    ck("同版本同哈希幂等过", check_handover(
        pkg, {"seat": "deeprhys", "last_version": 7,
              "last_hash": pkg["package_hash"]}, now)["ok"])
    ck("同版本异哈希分叉拒", not check_handover(
        pkg, {"seat": "deeprhys", "last_version": 7,
              "last_hash": "e" * 64}, now)["ok"])
    ck("过期上限走config", check_handover(
        pkg, recv, now + 5000, cfg={"max_age_s": 99999})["ok"])
    ck("开关关fail-closed", not check_handover(
        pkg, recv, now, cfg={"enabled": False})["ok"])
    ck("开关非True拒", not check_handover(
        pkg, recv, now, cfg={"enabled": 1})["ok"])
    ev = evolve()
    ck("evolve全堵", ev["sealed"] and ev["leaked"] == [])
    ck("组包缺进度拒", not build_handover(
        pkg["checklist"], None, "liudi", "deeprhys")["ok"])
    ck("保留域待掌舵人合法", check_handover(pkg, recv, now)["ok"])
    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks:
        print(("PASS " if ok else "FAIL ") + name)
    print(f"handover_code selftest {passed}/{len(checks)} "
          f"evolve_attacks={ev['attacks']} leaked={len(ev['leaked'])} "
          f"sellable=0 charging=false true_number_flipped=false")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
