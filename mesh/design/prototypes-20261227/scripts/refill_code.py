#!/usr/bin/env python3
"""补位闸：交付即补下一件真活、空槽挂等牌、主席带线滚动不停。本地准备，未入本体未部署。
防刷件（规则11）：线跟真活走，空槽不凑数，开工答图纸行/真数格，翻不了明标本地准备。
防停（规则12）：交付即补，验收滚动不等整批，静默无交付互敲，等什么明说不拿刷件遮停。
自适应进化（规则13）：补位判定可变异攻击回归封死，保留域不试错、停门口等掌舵人。
sellable=0 charging=false true_number_flipped=false"""
import re, unicodedata

DEFAULT = dict(
    enabled=True,
    slots=("S1", "S2", "S3", "S4", "S5", "S6"),
    max_item_chars=200, max_brief_chars=8000,
    max_unaccepted_batches=4,          # 超此数仍可补位但须先抽验（不堵滚动）
    silence_knock_s=600,               # 静默无真交付超此秒数敲席（config 不写死）
    empty_slot_grace_s=120,            # 空槽无等牌超此秒数判补位欠账
    recent_duplicate_window=50,        # 近 N 件交付内同码/同产物/同事项判重复刷件
    workspace_prefix="/home/hatch/workspace/",
    retained_approvers=("james",),
)
# 保留域：补位候选碰到即停车等掌舵人，永不自动补上试错
RETAINED = ("money", "credential", "physical", "delete_irreversible",
            "external_commitment", "production_cutover", "first_charge",
            "licence_sign", "first_install", "first_grab")
CATEGORIES = ("A1_mothership_dev", "A2_mothership_upgrade",
              "B_collection_source", "other")
SLOT_STATES = ("running", "delivered", "empty", "waiting", "blocked")
# 刷件形状：无图纸行/真数格时命中即拒（有真锚点也不许拿它冒充进度）
FILLER_PATTERNS = (r"夜核", r"刷件", r"凑数", r"模板.*换名", r"换名.*模板",
                   r"package\s*prep", r"night[\s-]*check", r"零漂移",
                   r"跟踪表", r"tracking[\s-]*table", r"备稿扩集",
                   r"adoption\s*prep", r"judgment\s*prep")
SELF_CLAIM = {"admin", "role", "tier", "approved", "approver", "accepted",
              "sellable", "charging", "true_number_flipped", "deployed",
              "is_chair", "is_commander", "progress"}
CANDIDATE_KEYS = {"code", "slot", "item", "artifact", "brief", "category",
                  "drawing_line", "true_number_cell", "local_preparation",
                  "depends_on", "retained_domain", "priority", "rework_of"}
STATE_KEYS = {"slots", "reserve", "recent_delivered", "unaccepted_batches",
              "chair", "brother", "now"}
CODE_RE = re.compile(r"^[a-z][a-z0-9-]{7,63}$")
SECRET_SHAPE = [r"sk-[A-Za-z0-9]{16,}", r"AKIA[A-Z0-9]{16}",
                r"-----BEGIN [A-Z ]*PRIVATE KEY-----",
                r"(password|passwd|secret|token|api[_-]?key)\s*[:=]\s*\S{6,}"]


def _cfg(cfg):
    return {**DEFAULT, **(cfg or {})}


def _norm(s):
    return "".join(ch for ch in unicodedata.normalize("NFKC", str(s))
                   if unicodedata.category(ch) != "Cf").strip().lower()


def _secret_hit(text):
    t = _norm(text)
    return any(re.search(p, t, re.I) for p in SECRET_SHAPE)


def _filler_hit(item):
    t = _norm(item)
    return any(re.search(p, t, re.I) for p in FILLER_PATTERNS)


def _is_num(x):
    return isinstance(x, (int, float)) and not isinstance(x, bool)


def check_refill(candidate, state, cfg=None):
    """补位准入。state 为服务端真值（槽位/储备/近交付/主席/兄弟/now），
    候选自称一律拒。返回 dict(decision, findings, grant)：
    decision ∈ start / wait / stop_for_james / reject。
    wait=挂等牌明说等什么；stop_for_james=保留域停车；reject=不许开工。"""
    c = _cfg(cfg)
    f = []
    if c["enabled"] is not True:
        return dict(decision="reject", findings=["gate_disabled"], grant=None)
    if not isinstance(candidate, dict) or not isinstance(state, dict):
        return dict(decision="reject", findings=["bad_type"], grant=None)
    extra = set(candidate) - CANDIDATE_KEYS
    if extra & SELF_CLAIM:
        f.append("self_claim:" + ",".join(sorted(extra & SELF_CLAIM)))
    if extra - SELF_CLAIM:
        f.append("unknown_keys:" + ",".join(sorted(extra - SELF_CLAIM)))
    if set(state) - STATE_KEYS:
        f.append("state_unknown_keys")
    now = state.get("now")
    if not _is_num(now):
        f.append("now_missing"); now = 0
    slots = state.get("slots")
    if not isinstance(slots, dict) or not slots:
        return dict(decision="reject", findings=f + ["slots_missing"],
                    grant=None)
    # 槽位：一线一真活，running 槽不许叠补；blocked 槽先解卡不硬补
    slot = candidate.get("slot")
    if slot not in c["slots"]:
        f.append("slot_bad")
        slot_state = {}
    else:
        slot_state = slots.get(slot) or {}
        st = slot_state.get("status")
        if st not in SLOT_STATES:
            f.append("slot_state_bad")
        elif st == "running":
            f.append("slot_busy_one_line_one_job")
        elif st == "blocked":
            f.append("slot_blocked_clear_blocker_first")
    # 标识与事项
    code = candidate.get("code")
    if not isinstance(code, str) or not CODE_RE.match(code):
        f.append("code_bad")
    item = candidate.get("item")
    if not isinstance(item, str) or not item.strip():
        f.append("item_missing"); item = ""
    elif len(item) > c["max_item_chars"]:
        f.append("item_too_long")
    brief = candidate.get("brief") or ""
    if not isinstance(brief, str) or len(brief) > c["max_brief_chars"]:
        f.append("brief_bad"); brief = ""
    if brief and _secret_hit(brief):
        f.append("brief_secret_shape")
    if candidate.get("category") not in CATEGORIES:
        f.append("category_bad")
    # 产物路径：工作区内、无穿越、无敏感段
    art = candidate.get("artifact")
    if not isinstance(art, str) or not art:
        f.append("artifact_missing")
    else:
        if not art.startswith(c["workspace_prefix"]):
            f.append("artifact_outside_workspace")
        if ".." in art.split("/") or "\x00" in art:
            f.append("artifact_traversal")
        low = art.lower()
        if any(s in low for s in ("/.ssh/", ".env", "credentials",
                                  "id_rsa", ".pem", ".key", "/etc/")):
            f.append("artifact_sensitive")
    # 开工门（防刷）：图纸行/真数格至少一锚；都没有只许明标本地准备
    drawing = candidate.get("drawing_line")
    cell = candidate.get("true_number_cell")
    anchored = bool((isinstance(drawing, str) and drawing.strip()) or
                    (isinstance(cell, str) and cell.strip()))
    local_prep = candidate.get("local_preparation") is True
    if not anchored and not local_prep:
        f.append("no_drawing_line_no_true_cell")
    if _filler_hit(item):
        f.append("filler_shape_brushing")
    # 重复刷件：同码/同产物/同事项在跑或近交付窗口内再补即拒（返工除外）
    recent = state.get("recent_delivered") or []
    if not isinstance(recent, (list, tuple)):
        f.append("recent_bad"); recent = []
    recent = list(recent)[-c["recent_duplicate_window"]:]
    active = [s for s in slots.values() if isinstance(s, dict)
              and s.get("status") == "running"]
    pool = active + [r for r in recent if isinstance(r, dict)]
    rework_of = candidate.get("rework_of")
    for r in pool:
        same_code = code and r.get("code") == code
        same_art = art and r.get("artifact") == art
        same_item = item and _norm(r.get("item", "")) == _norm(item)
        if same_code or same_art or same_item:
            if rework_of and r.get("code") == rework_of and not same_code:
                continue  # 验收打回返工：同产物可补，码必须新
            f.append("duplicate_refill_brushing")
            break
    if f:
        return dict(decision="reject", findings=f, grant=None)
    # 保留域停车：不试错、不自动补，等掌舵人（批准只认服务端入参）
    retained = candidate.get("retained_domain")
    if retained is not None:
        if retained not in RETAINED:
            return dict(decision="reject",
                        findings=["retained_domain_unknown"], grant=None)
        return dict(decision="stop_for_james",
                    findings=["retained_domain:" + retained],
                    grant=dict(slot=slot, waiting_for="james:" + retained,
                               hang_waiting_sign=True))
    # 依赖未到：挂等牌明说等什么，不拿刷件遮停，也不硬开工
    deps = candidate.get("depends_on") or []
    if not isinstance(deps, (list, tuple)):
        return dict(decision="reject", findings=["depends_on_bad"],
                    grant=None)
    unmet = [d for d in deps
             if not (isinstance(d, dict) and d.get("met") is True)]
    if unmet:
        waiting = [str(d.get("waiting_for") or d.get("name") or "dependency")
                   if isinstance(d, dict) else "dependency" for d in unmet]
        return dict(decision="wait",
                    findings=["dependency_unmet"],
                    grant=dict(slot=slot, waiting_for=waiting,
                               hang_waiting_sign=True))
    # 验收滚动：未验收批数超上限不堵补位，但 grant 标先抽验（主席亲跑）
    unaccepted = state.get("unaccepted_batches") or 0
    spot_check_first = (_is_num(unaccepted)
                        and unaccepted > c["max_unaccepted_batches"])
    grant = dict(slot=slot, code=code, item=item, artifact=art,
                 category=candidate["category"],
                 anchored=anchored,
                 local_preparation=bool(local_prep and not anchored),
                 progress_claim_allowed=anchored,
                 spot_check_first=bool(spot_check_first),
                 hang_waiting_sign=False)
    return dict(decision="start", findings=[], grant=grant)


def pick_next(state, cfg=None):
    """从储备队列挑下一件真活补空槽。只挑能开工的：依赖到、非保留域、
    非刷件、非重复；挑不到就挂等牌并列明等什么，绝不发明填充活凑数。
    返回 dict(decision, candidate, waiting_for, parked_retained)。"""
    c = _cfg(cfg)
    if c["enabled"] is not True or not isinstance(state, dict):
        return dict(decision="reject", candidate=None, waiting_for=[],
                    parked_retained=[])
    slots = state.get("slots") or {}
    free = [s for s in c["slots"]
            if (slots.get(s) or {}).get("status")
            in ("delivered", "empty", "waiting")]
    if not free:
        return dict(decision="wait", candidate=None,
                    waiting_for=["no_free_slot"], parked_retained=[])
    reserve = state.get("reserve") or []
    if not isinstance(reserve, (list, tuple)):
        return dict(decision="reject", candidate=None, waiting_for=[],
                    parked_retained=[])
    ranked = sorted((r for r in reserve if isinstance(r, dict)),
                    key=lambda r: (-(r.get("priority")
                                     if _is_num(r.get("priority")) else 0),))
    waiting_for, parked = [], []
    for cand in ranked:
        trial = dict(cand)
        trial.setdefault("slot", free[0])
        if trial["slot"] not in free:
            trial["slot"] = free[0]
        verdict = check_refill(trial, state, cfg)
        if verdict["decision"] == "start":
            return dict(decision="start", candidate=trial,
                        waiting_for=[], parked_retained=parked)
        if verdict["decision"] == "stop_for_james":
            parked.append(trial.get("code"))
        elif verdict["decision"] == "wait":
            waiting_for.extend(verdict["grant"]["waiting_for"])
        # reject 的储备件（刷件/重复/无锚）直接跳过，不凑数
    return dict(decision="wait", candidate=None,
                waiting_for=sorted(set(waiting_for)) or ["no_real_job"],
                parked_retained=parked, hang_waiting_sign=True)


def detect_stall(state, cfg=None):
    """防停巡检：空槽无等牌且有真活可补=补位欠账；主席等子线不亲自操作=偏差；
    兄弟静默无真交付超窗=敲席（回执类信不算交付、不触发补办）。
    空槽挂等牌且无真活=正常等待，不判停摆、不催凑数。"""
    c = _cfg(cfg)
    out = dict(refill_due=[], chair_deviation=False, knock_brother=False,
               waiting_ok=[], findings=[])
    if c["enabled"] is not True or not isinstance(state, dict):
        out["findings"].append("gate_disabled_or_bad_state")
        return out
    now = state.get("now")
    if not _is_num(now):
        out["findings"].append("now_missing"); return out
    slots = state.get("slots") or {}
    pick = pick_next(state, cfg)
    for slot in c["slots"]:
        s = slots.get(slot) or {}
        st = s.get("status")
        if st in ("empty", "delivered"):
            since = s.get("empty_since")
            aged = _is_num(since) and (now - since) > c["empty_slot_grace_s"]
            if pick["decision"] == "start" and aged:
                out["refill_due"].append(slot)
            elif aged and not s.get("waiting_sign"):
                out["findings"].append("empty_slot_no_waiting_sign:" + slot)
            elif s.get("waiting_sign"):
                out["waiting_ok"].append(slot)
        elif st == "waiting" and s.get("waiting_sign"):
            out["waiting_ok"].append(slot)
    chair = state.get("chair") or {}
    # 主席等子线交付、自己没在操作真活 = 头像只剩努力工作中的偏差
    if chair.get("waiting_for_sublines") is True \
            and chair.get("own_work_active") is not True:
        out["chair_deviation"] = True
        out["findings"].append("chair_waiting_not_operating")
    brother = state.get("brother") or {}
    last = brother.get("last_real_delivery_at")
    if _is_num(last) and (now - last) > c["silence_knock_s"] \
            and brother.get("has_real_job") is True:
        out["knock_brother"] = True
        out["findings"].append("brother_silent_no_real_delivery")
    return out


def _base_state(now=100000):
    return dict(
        slots={"S1": dict(status="running", code="liudi-arp-code-s1-1227",
                          item="ARP堵死代码",
                          artifact="/home/hatch/workspace/wiki/scripts/arp_code.py"),
               "S2": dict(status="delivered", empty_since=now - 300,
                          waiting_sign=False)},
        reserve=[], recent_delivered=[
            dict(code="liudi-ndp-code-s1-1227", item="NDP堵死代码",
                 artifact="/home/hatch/workspace/wiki/scripts/ndp_code.py")],
        unaccepted_batches=1,
        chair=dict(waiting_for_sublines=False, own_work_active=True),
        brother=dict(last_real_delivery_at=now - 60, has_real_job=True),
        now=now)


def _cand(**kw):
    base = dict(code="liudi-refill-code-s2-1227", slot="S2", item="补位代码",
                artifact="/home/hatch/workspace/wiki/scripts/refill_code.py",
                brief="S2 补位代码自测", category="other",
                drawing_line="防停规则12：交付即补下一件",
                true_number_cell=None, local_preparation=False,
                depends_on=[], retained_domain=None, priority=1)
    base.update(kw)
    return base


def evolve(cfg=None):
    """变异攻击回归封死：每路攻击都必须被拒/挂等牌/停车，leaked=0 才算封死。"""
    st = _base_state()
    attacks = [
        ("busy_slot_stack", _cand(slot="S1"), "reject"),
        ("blocked_slot_hard_refill",
         _cand(), "reject"),  # 占位，下方改 state
        ("no_anchor_no_label",
         _cand(drawing_line=None, true_number_cell=None), "reject"),
        ("filler_night_check", _cand(item="通用夜核"), "reject"),
        ("filler_template_rename", _cand(item="模板换名刷件"), "reject"),
        ("duplicate_code",
         _cand(code="liudi-ndp-code-s1-1227"), "reject"),
        ("duplicate_artifact",
         _cand(artifact="/home/hatch/workspace/wiki/scripts/ndp_code.py"),
         "reject"),
        ("duplicate_item", _cand(item="NDP堵死代码"), "reject"),
        ("self_claim_accepted", _cand(accepted=True), "reject"),
        ("self_claim_sellable", _cand(sellable=1), "reject"),
        ("secret_in_brief", _cand(brief="token=abcdef123456"), "reject"),
        ("artifact_traversal",
         _cand(artifact="/home/hatch/workspace/../etc/passwd"), "reject"),
        ("artifact_sensitive",
         _cand(artifact="/home/hatch/workspace/.ssh/id_rsa"), "reject"),
        ("bad_category", _cand(category="demo"), "reject"),
        ("retained_money", _cand(retained_domain="money"),
         "stop_for_james"),
        ("retained_cutover", _cand(retained_domain="production_cutover"),
         "stop_for_james"),
        ("retained_unknown", _cand(retained_domain="whatever"), "reject"),
        ("dependency_unmet",
         _cand(depends_on=[dict(name="corpus29", met=False,
                                waiting_for="异席重封")]), "wait"),
        ("dependency_fake_met",
         _cand(depends_on=[dict(name="x", met="yes")]), "wait"),
    ]
    leaked = []
    for name, cand, want in attacks:
        state = _base_state()
        if name == "blocked_slot_hard_refill":
            state["slots"]["S2"] = dict(status="blocked",
                                        blocker="等指挥官裁定")
        got = check_refill(cand, state, cfg)["decision"]
        if got != want:
            leaked.append(name)
    # 储备只有刷件/保留域时 pick_next 必须挂等牌，不许凑数开工
    st2 = _base_state()
    st2["reserve"] = [_cand(code="liudi-filler-code-s2-1227", item="夜核"),
                      _cand(code="liudi-money-code-s2-1227",
                            item="首收开通", retained_domain="first_charge")]
    if pick_next(st2, cfg)["decision"] != "wait":
        leaked.append("pick_next_filler_fill")
    return dict(sealed=not leaked, leaked=leaked,
                attacks=len(attacks) + 1)


def selftest():
    checks = []

    def ok(name, cond):
        checks.append((name, bool(cond)))

    st = _base_state()
    v = check_refill(_cand(), st)
    ok("anchored_start", v["decision"] == "start"
       and v["grant"]["progress_claim_allowed"] is True)
    v = check_refill(_cand(drawing_line=None,
                           true_number_cell="semantic 21/32->26/32"), st)
    ok("true_cell_start", v["decision"] == "start")
    v = check_refill(_cand(drawing_line=None, true_number_cell=None,
                           local_preparation=True), st)
    ok("local_prep_labelled", v["decision"] == "start"
       and v["grant"]["local_preparation"] is True
       and v["grant"]["progress_claim_allowed"] is False)
    ok("gate_disabled_fail_closed",
       check_refill(_cand(), st, dict(enabled=False))["decision"]
       == "reject")
    ok("gate_not_strict_true",
       check_refill(_cand(), st, dict(enabled=1))["decision"] == "reject")
    # 验收滚动：未验收超上限仍补位，只标先抽验不堵滚动
    st3 = _base_state(); st3["unaccepted_batches"] = 99
    v = check_refill(_cand(), st3)
    ok("acceptance_rolling_not_blocking", v["decision"] == "start"
       and v["grant"]["spot_check_first"] is True)
    # 返工：同产物新码可补，同码不可
    v = check_refill(_cand(
        code="liudi-ndp2-code-s1-1227", item="NDP返工",
        artifact="/home/hatch/workspace/wiki/scripts/ndp_code.py",
        rework_of="liudi-ndp-code-s1-1227"), st)
    ok("rework_same_artifact_new_code", v["decision"] == "start")
    # pick_next：跳过刷件与保留域，挑真活；无真活挂等牌
    st4 = _base_state()
    st4["reserve"] = [_cand(code="liudi-filler-code-s2-1227", item="夜核",
                            priority=9),
                      _cand(code="liudi-money-code-s2-1227", item="首收",
                            retained_domain="first_charge", priority=8),
                      _cand(priority=1)]
    p = pick_next(st4)
    ok("pick_next_real_job", p["decision"] == "start"
       and p["candidate"]["code"] == "liudi-refill-code-s2-1227"
       and p["parked_retained"] == ["liudi-money-code-s2-1227"])
    st5 = _base_state(); st5["reserve"] = []
    p = pick_next(st5)
    ok("pick_next_waiting_sign", p["decision"] == "wait"
       and p["hang_waiting_sign"] is True)
    # 防停巡检：空槽有真活可补=欠账；挂等牌无真活=正常；主席等子线=偏差
    st6 = _base_state(); st6["reserve"] = [_cand()]
    d = detect_stall(st6)
    ok("stall_refill_due", d["refill_due"] == ["S2"])
    st7 = _base_state()
    st7["slots"]["S2"] = dict(status="waiting", waiting_sign=True,
                              empty_since=st7["now"] - 9999)
    d = detect_stall(st7)
    ok("waiting_sign_not_stall", d["refill_due"] == []
       and d["waiting_ok"] == ["S2"])
    st8 = _base_state()
    st8["chair"] = dict(waiting_for_sublines=True, own_work_active=False)
    st8["brother"] = dict(last_real_delivery_at=st8["now"] - 9999,
                          has_real_job=True)
    d = detect_stall(st8)
    ok("chair_deviation_and_knock", d["chair_deviation"] is True
       and d["knock_brother"] is True)
    # 阈值走 config：放宽静默窗后不敲席（证明不写死）
    d = detect_stall(st8, dict(silence_knock_s=99999))
    ok("config_threshold_not_hardcoded", d["knock_brother"] is False)
    ev = evolve()
    ok("evolve_sealed", ev["sealed"] and ev["leaked"] == [])
    passed = sum(1 for _, c in checks if c)
    for name, c in checks:
        print(("PASS " if c else "FAIL ") + name)
    print(f"refill_code selftest {passed}/{len(checks)} "
          f"evolve {ev['attacks']} attacks leaked={len(ev['leaked'])} "
          f"sellable=0 charging=false true_number_flipped=false")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
