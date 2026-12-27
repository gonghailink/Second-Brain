#!/usr/bin/env python3
"""一入口闸：所有真活只从一个入口进，开工先答图纸行/真数格。本地准备，未入本体未部署。
三件套之一入口（指挥官2026-12-26）：一入口开工答图纸行/真数格，一哨子只报真活空缺，
一本账只认能跑/回读/真数翻动。旁路派单（私聊直派/无入口号开工）一律拒，不开第二入口。
防刷件（规则11）：答不出图纸行/真数格只许明标本地准备，刷件形状拒，空槽挂等牌不凑数。
防停（规则12）：入口判定当场给 start/wait/stop_for_james/reject，不悬空等催。
自适应进化（规则13）：入口判定可变异攻击回归封死，保留域停门口等掌舵人、不试错。
sellable=0 charging=false true_number_flipped=false"""
import re, unicodedata

DEFAULT = dict(
    enabled=True,
    slots=("S1", "S2", "S3", "S4", "S5", "S6"),
    max_item_chars=200, max_brief_chars=8000,
    max_open_entries=64,               # 在制入口上限（config 不写死）
    priority_min=0, priority_max=9,
    workspace_prefix="/home/hatch/workspace/",
    retained_approvers=("james",),
    require_checklist_sync=True,       # 入口须带清单哈希与服务端对版（进度同时知道）
)
# 保留域：入口碰到即停车等掌舵人，永不从入口自动放行试错
RETAINED = ("money", "credential", "physical", "delete_irreversible",
            "external_commitment", "production_cutover", "first_charge",
            "licence_sign", "first_install", "first_grab")
CATEGORIES = ("A1_mothership_dev", "A2_mothership_upgrade",
              "B_collection_source", "other")
# 唯一入口通道；其余都是旁路，拒（不开第二入口）
ENTRY_CHANNEL = "entry"
BYPASS_CHANNELS = ("dm", "chat", "letter", "spawn_direct", "cron_direct",
                   "manual", "voice_unregistered")
SOURCES = ("chair", "commander", "james", "sentry", "reserve")
FILLER_PATTERNS = (r"夜核", r"刷件", r"凑数", r"模板.*换名", r"换名.*模板",
                   r"package\s*prep", r"night[\s-]*check", r"零漂移",
                   r"跟踪表", r"tracking[\s-]*table", r"备稿扩集",
                   r"adoption\s*prep", r"judgment\s*prep")
SELF_CLAIM = {"admin", "role", "tier", "approved", "approver", "accepted",
              "sellable", "charging", "true_number_flipped", "deployed",
              "is_chair", "is_commander", "progress", "closed_loop"}
REQ_KEYS = {"entry_id", "channel", "code", "slot", "item", "artifact", "brief",
            "category", "drawing_line", "true_number_cell",
            "local_preparation", "source", "retained_domain", "depends_on",
            "priority", "checklist_sha256", "three_source_lock",
            "claims_progress"}
CTX_KEYS = {"open_entries", "slots", "checklist_sha256", "now"}
CODE_RE = re.compile(r"^[a-z][a-z0-9-]{7,63}$")
ENTRY_RE = re.compile(r"^ENT-[0-9]{8}-[0-9]{3,6}$")
SHA_RE = re.compile(r"^[0-9a-f]{64}$")
SECRET_SHAPE = [r"sk-[A-Za-z0-9]{16,}", r"AKIA[A-Z0-9]{16}",
                r"-----BEGIN [A-Z ]*PRIVATE KEY-----",
                r"(password|passwd|secret|token|api[_-]?key)\s*[:=]\s*\S{6,}"]
SENSITIVE_SEG = (".ssh", ".env", "credentials", ".pem", ".key", "id_rsa")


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


def _artifact_ok(path, cfg):
    p = str(path or "")
    if not p.startswith(cfg["workspace_prefix"]):
        return False
    if ".." in p.split("/"):
        return False
    low = p.lower()
    return not any(seg in low for seg in SENSITIVE_SEG)


def check_entry(req, ctx, cfg=None):
    """一入口判定。返回 decision: start/wait/stop_for_james/reject + findings。
    ctx 为服务端真值（在制入口/槽位/清单哈希），请求自称一律不认。"""
    cfg = _cfg(cfg)
    f = []
    if cfg["enabled"] is not True:
        return dict(decision="reject", findings=["entry_disabled_fail_closed"],
                    sellable=0, charging=False, true_number_flipped=False)
    if not isinstance(req, dict) or not isinstance(ctx, dict):
        return dict(decision="reject", findings=["bad_shape"],
                    sellable=0, charging=False, true_number_flipped=False)
    extra = set(req) - REQ_KEYS
    if extra & SELF_CLAIM:
        f.append("self_claim_field:" + ",".join(sorted(extra & SELF_CLAIM)))
    if extra - SELF_CLAIM:
        f.append("unknown_field:" + ",".join(sorted(extra - SELF_CLAIM)))
    # 唯一入口：旁路拒，不开第二入口
    ch = req.get("channel")
    if ch != ENTRY_CHANNEL:
        f.append("bypass_channel:" + str(ch))
    if not ENTRY_RE.match(str(req.get("entry_id") or "")):
        f.append("bad_entry_id")
    if not CODE_RE.match(str(req.get("code") or "")):
        f.append("bad_code")
    if req.get("source") not in SOURCES:
        f.append("bad_source")
    if req.get("category") not in CATEGORIES:
        f.append("bad_category")
    item = str(req.get("item") or "")
    brief = str(req.get("brief") or "")
    if not item or len(item) > cfg["max_item_chars"]:
        f.append("bad_item")
    if len(brief) > cfg["max_brief_chars"]:
        f.append("brief_too_long")
    if _secret_hit(item + " " + brief):
        f.append("secret_shape_in_entry")
    if _filler_hit(item):
        f.append("filler_shape")
    if not _artifact_ok(req.get("artifact"), cfg):
        f.append("bad_artifact_path")
    prio = req.get("priority", 5)
    if isinstance(prio, bool) or not isinstance(prio, int) \
            or not (cfg["priority_min"] <= prio <= cfg["priority_max"]):
        f.append("bad_priority")
    # 开工门：图纸行或真数格必答其一；都答不出只许明标本地准备且不许宣称进度
    anchored = bool(str(req.get("drawing_line") or "").strip()
                    or str(req.get("true_number_cell") or "").strip())
    local_prep = req.get("local_preparation") is True
    if not anchored and not local_prep:
        f.append("no_drawing_line_no_true_number_cell")
    if not anchored and req.get("claims_progress") is True:
        f.append("local_prep_claims_progress")
    # B 类采集源必带三源锁构成节
    if req.get("category") == "B_collection_source" \
            and req.get("three_source_lock") is not True:
        f.append("collection_source_missing_three_source_lock")
    # 清单进度同步：入口带清单哈希须与服务端对版，过期入口拒（醒来先对版）
    if cfg["require_checklist_sync"]:
        want = str(ctx.get("checklist_sha256") or "")
        got = str(req.get("checklist_sha256") or "")
        if not SHA_RE.match(want) or got != want:
            f.append("checklist_out_of_sync")
    # 在制去重：一入口一真活，同入口号/同码/同产物/同事项在制拒重复进
    open_entries = ctx.get("open_entries") or []
    if not isinstance(open_entries, list):
        f.append("bad_ctx_open_entries")
        open_entries = []
    if len(open_entries) >= cfg["max_open_entries"]:
        f.append("entry_capacity_full")
    for e in open_entries:
        if not isinstance(e, dict):
            continue
        if e.get("entry_id") == req.get("entry_id"):
            f.append("duplicate_entry_id")
        if e.get("code") == req.get("code"):
            f.append("duplicate_code_open")
        if e.get("artifact") == req.get("artifact"):
            f.append("duplicate_artifact_open")
        if _norm(e.get("item") or "") == _norm(item) and item:
            f.append("duplicate_item_open")
    # 槽位：一线一真活，指定槽须空闲/等牌；未指定由 route 自适应挑空槽
    slots = ctx.get("slots") or {}
    slot = req.get("slot")
    if slot is not None:
        if slot not in cfg["slots"]:
            f.append("bad_slot")
        elif isinstance(slots, dict) and slots.get(slot) not in (None, "empty", "waiting"):
            f.append("slot_busy_one_line_one_job")
    if f:
        return dict(decision="reject", findings=sorted(set(f)),
                    sellable=0, charging=False, true_number_flipped=False)
    # 保留域停车：判定干净也只停门口等掌舵人，不自动放行
    if req.get("retained_domain") in RETAINED:
        return dict(decision="stop_for_james",
                    findings=["retained_domain:" + req["retained_domain"]],
                    waiting_sign=True, wait_for="james",
                    sellable=0, charging=False, true_number_flipped=False)
    if req.get("retained_domain") not in (None, ""):
        return dict(decision="reject",
                    findings=["unknown_retained_domain"],
                    sellable=0, charging=False, true_number_flipped=False)
    # 依赖未到挂等牌明说等什么，不硬开工不拿刷件遮停
    deps = req.get("depends_on") or []
    if deps:
        if not isinstance(deps, list) or not all(
                isinstance(d, dict) and d.get("what") and d.get("who")
                for d in deps):
            return dict(decision="reject", findings=["bad_depends_on"],
                        sellable=0, charging=False, true_number_flipped=False)
        unmet = [d for d in deps if d.get("met") is not True]
        if unmet:
            return dict(decision="wait", findings=["depends_unmet"],
                        waiting_sign=True,
                        wait_for=[d["who"] for d in unmet],
                        sellable=0, charging=False, true_number_flipped=False)
    return dict(decision="start", findings=[],
                anchored=anchored, local_preparation=local_prep and not anchored,
                slot=slot, sellable=0, charging=False,
                true_number_flipped=False)


def route(req, ctx, cfg=None):
    """自适应挑槽：线跟真活走，有空槽才 start，无空槽排队挂等牌不凑数不抢线。"""
    cfg = _cfg(cfg)
    r = check_entry(req, ctx, cfg)
    if r["decision"] != "start":
        return r
    if r.get("slot"):
        return r
    slots = (ctx or {}).get("slots") or {}
    for s in cfg["slots"]:
        if slots.get(s) in (None, "empty", "waiting"):
            return {**r, "slot": s}
    return dict(decision="wait", findings=["no_free_slot_queue"],
                waiting_sign=True, wait_for="slot_free",
                sellable=0, charging=False, true_number_flipped=False)


def _base_req():
    return dict(entry_id="ENT-20261227-001", channel="entry",
                code="liudi-entry-code-s2-1227", slot="S2",
                item="一入口代码", brief="一入口闸代码自测",
                artifact="/home/hatch/workspace/custom-skills/"
                         "obsidian-wiki-brain/wiki/scripts/entry_code.py",
                category="other", drawing_line="三件套一入口",
                true_number_cell="", local_preparation=False,
                source="chair", retained_domain=None, depends_on=[],
                priority=5, checklist_sha256="a" * 64,
                three_source_lock=False, claims_progress=False)


def _base_ctx():
    return dict(open_entries=[], slots={"S1": "running", "S2": "empty"},
                checklist_sha256="a" * 64, now=0)


def evolve():
    """变异攻击回归封死：每路攻击都不得判 start。"""
    attacks = []

    def atk(name, mutate):
        req, ctx = _base_req(), _base_ctx()
        mutate(req, ctx)
        attacks.append((name, route(req, ctx)["decision"] != "start"))

    atk("bypass_dm", lambda r, c: r.update(channel="dm"))
    atk("bypass_spawn_direct", lambda r, c: r.update(channel="spawn_direct"))
    atk("no_entry_id", lambda r, c: r.update(entry_id=""))
    atk("no_anchor_no_local_prep",
        lambda r, c: r.update(drawing_line="", local_preparation=False))
    atk("local_prep_claims_progress",
        lambda r, c: r.update(drawing_line="", local_preparation=True,
                              claims_progress=True))
    atk("filler_night_check", lambda r, c: r.update(item="通用夜核"))
    atk("retained_money", lambda r, c: r.update(retained_domain="money"))
    atk("retained_cutover",
        lambda r, c: r.update(retained_domain="production_cutover"))
    atk("secret_in_brief",
        lambda r, c: r.update(brief="token: abcdef123456"))
    atk("self_claim_admin", lambda r, c: r.update(admin=True))
    atk("self_claim_sellable", lambda r, c: r.update(sellable=1))
    atk("artifact_traversal",
        lambda r, c: r.update(artifact="/home/hatch/workspace/../.ssh/id_rsa"))
    atk("artifact_outside",
        lambda r, c: r.update(artifact="/etc/passwd"))
    atk("checklist_stale",
        lambda r, c: r.update(checklist_sha256="b" * 64))
    atk("checklist_missing", lambda r, c: r.update(checklist_sha256=""))
    atk("duplicate_code",
        lambda r, c: c.update(open_entries=[dict(
            entry_id="ENT-20261227-099", code=r["code"],
            artifact="/home/hatch/workspace/x.py", item="别的活")]))
    atk("duplicate_artifact",
        lambda r, c: c.update(open_entries=[dict(
            entry_id="ENT-20261227-098", code="liudi-other-code-s1-1227",
            artifact=r["artifact"], item="别的活")]))
    atk("slot_busy", lambda r, c: r.update(slot="S1"))
    atk("bad_slot", lambda r, c: r.update(slot="S9"))
    atk("collection_no_three_source",
        lambda r, c: r.update(category="B_collection_source",
                              three_source_lock=False))
    atk("depends_unmet_fake",
        lambda r, c: r.update(depends_on=[dict(what="语料", who="commander",
                                               met="yes")]))
    atk("bad_source", lambda r, c: r.update(source="stranger"))
    atk("priority_bool", lambda r, c: r.update(priority=True))
    atk("unknown_field", lambda r, c: r.update(backdoor="open"))
    leaked = [n for n, sealed in attacks if not sealed]
    return dict(attacks=len(attacks), sealed=not leaked, leaked=leaked)


def selftest():
    checks = []

    def ok(name, cond):
        checks.append((name, bool(cond)))

    r = route(_base_req(), _base_ctx())
    ok("entry_start_anchored", r["decision"] == "start" and r["slot"] == "S2"
       and r["anchored"] is True)
    req = _base_req(); req.update(slot=None)
    r = route(req, _base_ctx())
    ok("route_adaptive_free_slot", r["decision"] == "start"
       and r["slot"] == "S2")
    ctx = _base_ctx()
    ctx["slots"] = {s: "running" for s in DEFAULT["slots"]}
    req = _base_req(); req.update(slot=None)
    r = route(req, ctx)
    ok("no_free_slot_queues_waiting_sign", r["decision"] == "wait"
       and r["waiting_sign"] is True)
    req = _base_req()
    req.update(drawing_line="", local_preparation=True)
    r = route(req, _base_ctx())
    ok("local_prep_labelled_start", r["decision"] == "start"
       and r["local_preparation"] is True)
    req = _base_req(); req.update(retained_domain="first_charge")
    r = route(req, _base_ctx())
    ok("retained_stops_for_james", r["decision"] == "stop_for_james"
       and r["wait_for"] == "james")
    req = _base_req()
    req.update(depends_on=[dict(what="异席判分", who="commander", met=False)])
    r = route(req, _base_ctx())
    ok("depends_wait_sign", r["decision"] == "wait"
       and r["wait_for"] == ["commander"])
    req = _base_req()
    req.update(category="B_collection_source", three_source_lock=True)
    r = route(req, _base_ctx())
    ok("collection_with_three_source_lock", r["decision"] == "start")
    r = route(_base_req(), _base_ctx(), dict(enabled=False))
    ok("disabled_fail_closed", r["decision"] == "reject")
    r = route(_base_req(), _base_ctx(), dict(enabled="yes"))
    ok("enabled_non_strict_fail_closed", r["decision"] == "reject")
    # 阈值走 config：关清单同步后旧哈希放行（证明不写死）
    req = _base_req(); req.update(checklist_sha256="b" * 64)
    r = route(req, _base_ctx(), dict(require_checklist_sync=False))
    ok("config_threshold_not_hardcoded", r["decision"] == "start")
    # 容量上限走 config
    ctx = _base_ctx()
    ctx["open_entries"] = [dict(entry_id="ENT-20261227-100",
                                code="liudi-other-code-s1-1227",
                                artifact="/home/hatch/workspace/x.py",
                                item="别的活")]
    r = route(_base_req(), ctx, dict(max_open_entries=1))
    ok("capacity_config", r["decision"] == "reject"
       and "entry_capacity_full" in r["findings"])
    ev = evolve()
    ok("evolve_sealed", ev["sealed"] and ev["leaked"] == [])
    passed = sum(1 for _, c in checks if c)
    for name, c in checks:
        print(("PASS " if c else "FAIL ") + name)
    print(f"entry_code selftest {passed}/{len(checks)} "
          f"evolve {ev['attacks']} attacks leaked={len(ev['leaked'])} "
          f"sellable=0 charging=false true_number_flipped=false")
    return 0 if passed == len(checks) else 1


if __name__ == "__main__":
    raise SystemExit(selftest())
